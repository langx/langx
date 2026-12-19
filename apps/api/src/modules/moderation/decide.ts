import {
  REVIEW_ACTIONS_BY_KIND,
  type ReviewAction,
  type ReviewDecision,
  type ReviewKind,
} from '@langx/shared'
import type { FastifyInstance } from 'fastify'
import type { ObjectId } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { suspendedEmail, suspensionUpdatedEmail } from '../../email/templates'
import { endCallsOf } from '../calls/service'
import { setCommentHidden } from '../feed/comments'
import { setPostHidden } from '../feed/feed'
import { emailFor } from '../profiles/emailFor'
import { localeFor } from '../profiles/localeFor'
import { getProfile } from '../profiles/profiles'
import { findTestimonialById, setTestimonialModeratorHidden } from '../testimonials/testimonials'
import {
  actionReport,
  closeAppeal,
  dismissReport,
  liftSuspension,
  shortenSuspension,
  suspensionStatus,
  suspendUser,
} from './suspension'

/**
 * One moderation decision, with no page around it.
 *
 * This is the body of `POST /moderation/review` lifted out of the route so
 * that the signed link in the report email and the admin panel are the same
 * decision rather than two that drift. Everything that made the emailed
 * version safe is here — the kind check, the reversible post actions, the
 * best-effort notice — and the callers differ only in what they render:
 * a sentence of HTML for the mailbox, JSON for the panel.
 *
 * It writes nothing itself. The five repository functions in `suspension.ts`
 * already did all of it, and adding a sixth here would have been the drift
 * this exists to prevent.
 */

export type ReviewOutcome =
  | { action: 'hide_post' | 'unhide_post'; hidden: boolean; changed: boolean }
  | { action: 'hide_comment' | 'unhide_comment'; hidden: boolean; changed: boolean }
  | { action: 'hide_testimonial' | 'unhide_testimonial'; hidden: boolean; changed: boolean }
  | { action: 'dismiss' }
  | { action: 'keep' }
  | { action: 'suspend' | 'permanent'; until: Date; permanent: boolean; reason: string }
  | { action: 'shorten'; until: Date }
  | { action: 'lift' }

/**
 * Why a decision could not be made. Each maps to a different sentence and a
 * different status code, so the callers word them rather than this.
 */
export type ReviewRefusal =
  | 'action_not_allowed'
  | 'account_gone'
  | 'not_a_post'
  | 'post_gone'
  | 'not_a_comment'
  | 'comment_gone'
  | 'not_a_testimonial'
  | 'testimonial_gone'

export type ReviewDecisionResult =
  | { ok: false; refusal: ReviewRefusal }
  | { ok: true; handle: string | null; outcome: ReviewOutcome }

/**
 * The decision itself is `reviewDecisionSchema`'s own shape — the same object
 * the emailed form posts and the panel sends — plus who it is about.
 */
export interface ReviewDecisionInput extends ReviewDecision {
  kind: ReviewKind
  userId: string
  /** The report being decided, or `null` for an appeal with none behind it. */
  reportId: ObjectId | null
  /**
   * Who decided, when that is knowable. The panel knows; the emailed link does
   * not, because it authorises whoever holds it.
   */
  byAdminId?: string
  /**
   * The reason to record, for a suspension with no report behind it — the
   * panel's search-box path, where there is nothing to read one from. A
   * report's own reason always wins: this decision is about *that* report, and
   * the person is about to be told which one it was.
   */
  reason?: string
  /**
   * The reason a moderator wrote, when `byAdminId` is one. Stored on the
   * suspension so the operator reviewing it reads it beside what was decided.
   */
  moderatorNote?: string
}

export async function applyReviewDecision(
  app: FastifyInstance,
  input: ReviewDecisionInput,
): Promise<ReviewDecisionResult> {
  const { kind, userId, reportId, action, days, byAdminId } = input
  // Only an appeal is answered in words; a report's decision explains itself
  // to nobody it names. An empty box is no reply.
  const reply = kind === 'appeal' && input.reply ? input.reply : undefined

  /*
   * The token (or the route) says *which* report or appeal; this says what may
   * be done with it. Both halves are checked, so a report link cannot lift a
   * suspension it was never shown, and an appeal link cannot open a new one.
   */
  if (!(REVIEW_ACTIONS_BY_KIND[kind] as readonly ReviewAction[]).includes(action)) {
    return { ok: false, refusal: 'action_not_allowed' }
  }

  /*
   * Not required yet. A report can outlive the account it names — the purge
   * deletes the profile but has never touched reports *against* it, and
   * content from before the purge swept comments is still up — and refusing
   * everything then left the moderator with a case no button could close:
   * not the comment still on show, not even dismissing it. Only the decisions
   * about the account itself need the account; they check below.
   */
  const profile = await getProfile(app.mongo.db, userId)
  const handle = profile?.handle ?? null

  /*
   * The two decisions about the post rather than the account, handled before
   * the address lookups below because neither needs one: hiding is silent,
   * which is the whole shape of it.
   */
  if (action === 'hide_post' || action === 'unhide_post') {
    const report = reportId
      ? await app.mongo.db
          .collection(COLLECTIONS.reports)
          .findOne<{ postId?: ObjectId; reportedId: string }>({ _id: reportId })
      : null
    if (!report?.postId) return { ok: false, refusal: 'not_a_post' }

    const hidden = action === 'hide_post'
    /*
     * Only the reported person's own post. `reportUser` checks that now, but
     * rows filed before it did can name anybody's, and hiding that would act
     * on somebody the report never named. A mismatch is answered as a post
     * that is gone: from this report's side, the post it is about is.
     */
    const before = await setPostHidden(
      app.mongo.db,
      report.postId.toHexString(),
      hidden,
      report.reportedId,
    )
    if (!before) return { ok: false, refusal: 'post_gone' }
    /*
     * Hiding decides the report; showing it again does not reopen it. The
     * second is a correction of the first, and a report that bounced back to
     * `open` would arrive in the next list as work nobody owes.
     */
    if (hidden && reportId) await actionReport(app.mongo.db, reportId)
    return {
      ok: true,
      handle,
      outcome: { action, hidden, changed: Boolean(before.hiddenAt) !== hidden },
    }
  }

  // The same pair one level down, for a report that named a comment.
  if (action === 'hide_comment' || action === 'unhide_comment') {
    const report = reportId
      ? await app.mongo.db
          .collection(COLLECTIONS.reports)
          .findOne<{ commentId?: ObjectId }>({ _id: reportId })
      : null
    if (!report?.commentId) return { ok: false, refusal: 'not_a_comment' }

    const hidden = action === 'hide_comment'
    const before = await setCommentHidden(app.mongo.db, report.commentId, hidden)
    if (!before) return { ok: false, refusal: 'comment_gone' }
    if (hidden && reportId) await actionReport(app.mongo.db, reportId)
    return {
      ok: true,
      handle,
      outcome: { action, hidden, changed: Boolean(before.hiddenAt) !== hidden },
    }
  }

  /*
   * And for a review on somebody's profile. The moderator's own flag, not the
   * owner's: the owner must not be able to undo it, nor the author edit it
   * back. Looked up first because the setter only says whether anything
   * changed, and "already hidden" and "purged with an account" are different
   * answers to give.
   */
  if (action === 'hide_testimonial' || action === 'unhide_testimonial') {
    const report = reportId
      ? await app.mongo.db
          .collection(COLLECTIONS.reports)
          .findOne<{ testimonialId?: ObjectId }>({ _id: reportId })
      : null
    if (!report?.testimonialId) return { ok: false, refusal: 'not_a_testimonial' }
    if (!(await findTestimonialById(app.mongo.db, report.testimonialId))) {
      return { ok: false, refusal: 'testimonial_gone' }
    }

    const hidden = action === 'hide_testimonial'
    const changed = await setTestimonialModeratorHidden(app.mongo.db, report.testimonialId, hidden)
    if (hidden && reportId) await actionReport(app.mongo.db, reportId)
    return { ok: true, handle, outcome: { action, hidden, changed } }
  }

  /**
   * Telling the person is never fatal to the decision. The suspension is
   * already written; a mail provider's bad minute must not turn it into a 500
   * that invites the same button being pressed again.
   */
  const tell = async (send: () => Promise<void>) => {
    try {
      await send()
    } catch (error) {
      app.log.warn({ err: error, userId }, 'suspension email failed')
    }
  }

  if (action === 'dismiss') {
    if (reportId) await dismissReport(app.mongo.db, reportId)
    return { ok: true, handle, outcome: { action } }
  }

  if (!profile) return { ok: false, refusal: 'account_gone' }

  const address = await emailFor(app.mongo.db, userId)
  const locale = await localeFor(app.mongo.db, userId)

  if (action === 'keep') {
    // Refusing an appeal still answers it. Without this the appeal queue never
    // empties — see `closeAppeal`.
    const answered = await closeAppeal(app.mongo.db, userId, byAdminId, reply)
    /*
     * Told now, where it used to be silent: an answered appeal is what lets
     * the next one be sent, and a person who is never told theirs was read
     * would wait on it rather than write again.
     */
    if (answered && address?.verified) {
      const after = await getProfile(app.mongo.db, userId)
      await tell(() =>
        app.email.send({
          to: address.email,
          ...suspensionUpdatedEmail(locale, {
            until: null,
            kept: true,
            reply: reply ?? null,
            canAppealAgain: suspensionStatus(after).appealsLeft > 0,
          }),
        }),
      )
    }
    return { ok: true, handle, outcome: { action } }
  }

  if (action === 'suspend' || action === 'permanent') {
    const permanent = action === 'permanent'
    /*
     * The reason comes from the report being decided, not from whatever a
     * previous decision stored: this decision is about *this* report, and the
     * person is about to be told which one it was.
     */
    const report = reportId
      ? await app.mongo.db
          .collection(COLLECTIONS.reports)
          .findOne<{ reason: string }>({ _id: reportId })
      : null
    const reason = report?.reason ?? input.reason ?? profile.suspension?.reason ?? 'other'
    const until = await suspendUser(app.mongo.db, {
      userId,
      reason,
      ...(permanent ? { permanent: true } : { days: days ?? 1 }),
      ...(reportId ? { reportId } : {}),
      ...(byAdminId ? { byAdminId } : {}),
      ...(input.moderatorNote ? { moderatorNote: input.moderatorNote } : {}),
    })
    /*
     * Whatever call they are in ends with the account's access. The socket's
     * own re-check would cut their signalling within half a minute, but the
     * media travels between two devices and asks this server for nothing —
     * so the call is ended by name, and the other person's screen is told.
     * Never fatal to the decision, for the reason `tell` below is not.
     */
    await endCallsOf(app, userId, 'suspended').catch((error: unknown) =>
      app.log.warn({ err: error, userId }, 'ending a call on suspension failed'),
    )
    if (address?.verified) {
      await tell(() =>
        app.email.send({
          to: address.email,
          ...suspendedEmail(locale, { until: permanent ? null : until, reason }),
        }),
      )
    }
    return { ok: true, handle, outcome: { action, until, permanent, reason } }
  }

  // `shorten` and `lift` — the two an appeal can drive.
  const until =
    action === 'shorten' ? await shortenSuspension(app.mongo.db, userId, days ?? 1) : null
  // Shortening answers the appeal; lifting removes the sub-document the appeal
  // lives in, so it needs no stamp and must not be given one after the fact.
  if (action === 'shorten') await closeAppeal(app.mongo.db, userId, byAdminId, reply)
  if (action === 'lift') await liftSuspension(app.mongo.db, userId)
  if (address?.verified) {
    const after = until ? await getProfile(app.mongo.db, userId) : null
    await tell(() =>
      app.email.send({
        to: address.email,
        ...suspensionUpdatedEmail(locale, {
          until,
          kept: false,
          reply: reply ?? null,
          canAppealAgain: until ? suspensionStatus(after).appealsLeft > 0 : false,
        }),
      }),
    )
  }
  return until
    ? { ok: true, handle, outcome: { action: 'shorten', until } }
    : { ok: true, handle, outcome: { action: 'lift' } }
}
