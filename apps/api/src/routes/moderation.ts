import {
  APPEALS_PER_SUSPENSION,
  APPEAL_REPLY_MAX_LENGTH,
  SUSPENSION_MAX_DAYS,
  appealSchema,
  attachmentsOf,
  blockSchema,
  isImageContentType,
  isVideoContentType,
  moderationListQuerySchema,
  reportSchema,
  reviewDecisionSchema,
  type Media,
  type ReviewAction,
} from '@langx/shared'
import { ObjectId, type Db } from 'mongodb'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { appealEmail, reportEmail } from '../email/templates'
import {
  REVIEW_TOKEN_TTL_MS,
  reviewUrl,
  signReviewToken,
  verifyReviewToken,
} from '../email/reviewToken'
import { COLLECTIONS } from '../db/collections'
import { publicApiUrl } from '../env'
import { requireAuth, requireMember } from '../middleware/requireAuth'
import type { PostCommentDoc } from '../modules/feed/documents'
import type { Post } from '../modules/feed/feed'
import { blockUser, listBlocked, reportUser, unblockUser } from '../modules/moderation/blocks'
import {
  applyReviewDecision,
  type ReviewOutcome,
  type ReviewRefusal,
} from '../modules/moderation/decide'
import { endCallsBetween } from '../modules/calls/service'
import { getViewers } from '../modules/moderation/profileViews'
import { appealsUsed, submitAppeal, suspensionStatus } from '../modules/moderation/suspension'
import { getProfile, type Profile, type SuspensionAppeal } from '../modules/profiles/profiles'
import { findTestimonialById, type TestimonialDoc } from '../modules/testimonials/testimonials'
import { escapeHtml, html, page, submitButton, who } from './operatorPage'

/** As much of somebody as the report email can show; a profile may be missing. */
function party(userId: string, profile: Profile | null) {
  return {
    userId,
    handle: profile?.handle ?? null,
    displayName: profile?.displayName ?? null,
  }
}

/** An id that came out of a URL. `new ObjectId` throws on anything else. */
function toObjectId(value: string | null): ObjectId | null {
  if (!value) return null
  try {
    return new ObjectId(value)
  } catch {
    return null
  }
}

const REVIEW_TITLE = 'Review'

/** A number-of-days field with the button that uses it, as one row. */
function daysForm(token: string, action: ReviewAction, label: string, value: number): string {
  return `<form method="post" action="/moderation/review?token=${encodeURIComponent(token)}" style="margin:0 0 12px;">
            <input type="hidden" name="action" value="${action}" />
            <input type="number" name="days" value="${value}" min="1" max="${SUSPENSION_MAX_DAYS}" required
                   style="font-size:18px;padding:10px;width:100px;border:1px solid #ccc;border-radius:8px;margin-right:8px;" />
            ${submitButton(label)}
          </form>`
}

function actionForm(token: string, action: ReviewAction, label: string): string {
  return `<form method="post" action="/moderation/review?token=${encodeURIComponent(token)}" style="margin:0 0 12px;">
            <input type="hidden" name="action" value="${action}" />
            ${submitButton(label)}
          </form>`
}

/**
 * The appeal's decisions as one form, so the reply typed above them goes with
 * whichever button is pressed. The days box only means something to
 * "Shorten"; the schema ignores it for the other two.
 */
function appealDecisionForm(token: string): string {
  const button = (action: ReviewAction, label: string) =>
    `<button type="submit" name="action" value="${action}" style="background:#111;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-weight:600;font-size:15px;cursor:pointer;margin:0 8px 12px 0;">${escapeHtml(label)}</button>`
  return `<form method="post" action="/moderation/review?token=${encodeURIComponent(token)}" style="margin:0 0 12px;">
            <label style="display:block;margin:0 0 6px;"><strong>Reply</strong> <span style="color:#888;">(optional — they read it in the app and by email)</span></label>
            <textarea name="reply" rows="5" maxlength="${APPEAL_REPLY_MAX_LENGTH}"
                      style="width:100%;box-sizing:border-box;font-size:16px;padding:10px;border:1px solid #ccc;border-radius:8px;margin:0 0 12px;"></textarea>
            <div style="margin:0 0 12px;">
              <input type="number" name="days" value="7" min="1" max="${SUSPENSION_MAX_DAYS}"
                     style="font-size:18px;padding:10px;width:100px;border:1px solid #ccc;border-radius:8px;margin-right:8px;" />
              ${button('shorten', 'Shorten to N days')}
            </div>
            ${button('lift', 'Lift now')}
            ${button('keep', 'Keep as is')}
          </form>`
}

/** The rounds before the current appeal, each with what was written back. */
function pastAppealsHtml(past: SuspensionAppeal[]): string {
  return past
    .map(
      (appeal, index) =>
        `<p style="margin:0 0 4px;color:#888;">Appeal ${index + 1} · ${escapeHtml(new Date(appeal.at).toISOString())}</p>
         <blockquote style="white-space:pre-wrap;border-left:3px solid #eee;margin:0 0 8px;padding:0 0 0 12px;color:#555;">${escapeHtml(appeal.text)}</blockquote>
         ${
           appeal.reply
             ? `<blockquote style="white-space:pre-wrap;border-left:3px solid #cde;margin:0 0 16px 24px;padding:0 0 0 12px;color:#555;">${escapeHtml(appeal.reply)}</blockquote>`
             : '<p style="margin:0 0 16px 24px;color:#888;">(answered without a reply)</p>'
         }`,
    )
    .join('')
}

/**
 * The reported post, shown before the decisions about its author.
 *
 * Shown at all because the mail before it carries only an id and a link, and
 * following that link means signing in as somebody who can see the post — the
 * decision should not depend on being able to. The sentence is what is being
 * judged, so it is on the page that judges it.
 *
 * Nothing here for a report raised from a profile or a message: a post-shaped
 * empty box on those would suggest one is missing.
 */
function postSection(token: string, post: Post | null): string {
  if (!post) return ''
  const attachments = attachmentsOf(post)
  const files =
    attachments.length > 0
      ? ` · ${attachments.length} attachment${attachments.length > 1 ? 's' : ''}`
      : ''
  return `<p style="margin:24px 0 8px;"><strong>The post</strong> <span style="color:#888;">${escapeHtml(post.language)}${files}</span></p>
          ${
            post.body.trim()
              ? `<blockquote style="white-space:pre-wrap;border-left:3px solid #ddd;margin:0 0 12px;padding:0 0 0 12px;color:#333;">${escapeHtml(post.body)}</blockquote>`
              : '<p style="color:#888;margin:0 0 12px;">(no caption)</p>'
          }
          ${attachmentsHtml(attachments)}
          ${
            post.hiddenAt
              ? `<p style="background:#fff3cd;padding:12px;border-radius:8px;">Hidden since <strong>${escapeHtml(post.hiddenAt.toISOString())}</strong>. Nobody can see it, its author included.</p>
                 ${actionForm(token, 'unhide_post', 'Show it again')}`
              : actionForm(token, 'hide_post', 'Hide this post')
          }`
}

/**
 * A reported comment, read unfiltered, with the opening of the post it sits
 * under — the comment is what is judged, the post is only where it was said.
 *
 * Its own read rather than a field on the report: a comment report stores no
 * `postId` (see `Report.commentId`), so the post is found through the comment.
 * `null` when the report named no comment or the comment has since gone.
 */
async function readReportedComment(
  db: Db,
  commentId: ObjectId | undefined,
): Promise<{ comment: PostCommentDoc; postBody: string | null } | null> {
  if (!commentId) return null
  const comment = await db
    .collection<PostCommentDoc>(COLLECTIONS.postComments)
    .findOne({ _id: commentId })
  if (!comment) return null
  const post = await db
    .collection<Post>(COLLECTIONS.posts)
    .findOne({ _id: comment.postId }, { projection: { body: 1 } })
  return { comment, postBody: post?.body ?? null }
}

/**
 * The reported comment, shown before the decisions about its author — the
 * same bargain `postSection` makes, one level down. The post is quoted small
 * and above it, for context and nothing else: it was not reported, so there
 * is no button for it.
 *
 * A tombstone (its author deleted the words, replies kept it) says so rather
 * than quoting nothing.
 */
function commentSection(
  token: string,
  reported: { comment: PostCommentDoc; postBody: string | null } | null,
): string {
  if (!reported) return ''
  const { comment, postBody } = reported
  const words = comment.deletedAt
    ? '<p style="color:#888;">Its author has since removed the words; the replies to it remain.</p>'
    : `<blockquote style="white-space:pre-wrap;border-left:3px solid #ddd;margin:0 0 12px;padding:0 0 0 12px;color:#333;">${escapeHtml(comment.body ?? '')}</blockquote>`
  return `<p style="margin:24px 0 8px;"><strong>The comment</strong>${comment.parentId ? ' <span style="color:#888;">a reply in a thread</span>' : ''}</p>
          ${postBody !== null ? `<p style="color:#888;margin:0 0 8px;">Under the post: ${escapeHtml(postBody.slice(0, 140))}</p>` : ''}
          ${words}
          ${
            comment.hiddenAt
              ? `<p style="background:#fff3cd;padding:12px;border-radius:8px;">Hidden since <strong>${escapeHtml(comment.hiddenAt.toISOString())}</strong>. Nobody can see it, its author included.</p>
                 ${actionForm(token, 'unhide_comment', 'Show it again')}`
              : actionForm(token, 'hide_comment', 'Hide this comment')
          }`
}

/**
 * A reported review, read unfiltered — the one reader that must still find one
 * a moderator already hid — with the handle of whose profile it sits on.
 * `null` when the report named no review or it went with a purged account.
 */
async function readReportedTestimonial(
  db: Db,
  testimonialId: ObjectId | undefined,
): Promise<{ testimonial: TestimonialDoc; subject: string } | null> {
  if (!testimonialId) return null
  const testimonial = await findTestimonialById(db, testimonialId)
  if (!testimonial) return null
  const subject = await getProfile(db, testimonial.subjectId)
  return { testimonial, subject: who(subject?.handle, testimonial.subjectId) }
}

/**
 * The reported review, before the decisions about its author, as
 * `commentSection` does for a comment. The owner having hidden it is said
 * too: a moderator deciding whether it should come down wants to know it is
 * already off the profile, though the owner can put it back.
 */
function testimonialSection(
  token: string,
  reported: { testimonial: TestimonialDoc; subject: string } | null,
): string {
  if (!reported) return ''
  const { testimonial, subject } = reported
  return `<p style="margin:24px 0 8px;"><strong>The review</strong> <span style="color:#888;">on ${escapeHtml(subject)}'s profile</span></p>
          <blockquote style="white-space:pre-wrap;border-left:3px solid #ddd;margin:0 0 12px;padding:0 0 0 12px;color:#333;">${escapeHtml(testimonial.body)}</blockquote>
          ${
            testimonial.ownerHiddenAt && !testimonial.moderatorHiddenAt
              ? `<p style="color:#888;">${escapeHtml(subject)} has hidden it from their profile; they can show it again.</p>`
              : ''
          }
          ${
            testimonial.moderatorHiddenAt
              ? `<p style="background:#fff3cd;padding:12px;border-radius:8px;">Removed since <strong>${escapeHtml(testimonial.moderatorHiddenAt.toISOString())}</strong>. Nobody sees it on the profile, and neither side can bring it back.</p>
                 ${actionForm(token, 'unhide_testimonial', 'Show it again')}`
              : actionForm(token, 'hide_testimonial', 'Remove this review')
          }`
}

/**
 * What the post carried, shown rather than counted.
 *
 * A photo is most of what a photo post says, and a report about one cannot be
 * judged from "1 attachment". Pictures are drawn, small; a clip or a voice
 * note is a link, because a player on this page would start fetching it for
 * whoever merely opened the review. Opening this page is already a decision
 * to look — the report mail, which arrives unasked, links everything instead.
 */
function attachmentsHtml(attachments: readonly Media[]): string {
  if (attachments.length === 0) return ''
  const items = attachments.map((item, index) => {
    const url = escapeHtml(item.url)
    if (isImageContentType(item.contentType)) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="Attachment ${index + 1}" style="width:120px;height:120px;object-fit:cover;border-radius:8px;border:1px solid #ddd;" /></a>`
    }
    const kind = isVideoContentType(item.contentType) ? 'Video' : 'Audio'
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 12px;border:1px solid #ddd;border-radius:8px;color:#111;">${kind} ${index + 1}</a>`
  })
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px;">${items.join('')}</div>`
}

/** Why a decision could not be made, as this page says it. */
const REFUSALS: Record<ReviewRefusal, [number, string]> = {
  action_not_allowed: [400, 'That link cannot make that decision.'],
  account_gone: [404, 'That account no longer exists.'],
  not_a_post: [400, 'That report is not about a post.'],
  post_gone: [404, 'That post no longer exists.'],
  not_a_comment: [400, 'That report is not about a comment.'],
  comment_gone: [404, 'That comment no longer exists.'],
  not_a_testimonial: [400, 'That report is not about a review.'],
  testimonial_gone: [404, 'That review no longer exists.'],
}

/** What was decided, in the one sentence this page answers with. */
function decided(outcome: ReviewOutcome, name: string): string {
  switch (outcome.action) {
    case 'hide_post':
      return `<p>Hidden. Nobody can see it, ${name} included${outcome.changed ? '' : ' — it already was'}.</p>`
    case 'unhide_post':
      return `<p>Back in the feed${outcome.changed ? '' : ' — it was never hidden'}.</p>`
    case 'hide_comment':
      return `<p>Hidden. Nobody can see the comment, ${name} included${outcome.changed ? '' : ' — it already was'}.</p>`
    case 'unhide_comment':
      return `<p>The comment is back${outcome.changed ? '' : ' — it was never hidden'}.</p>`
    case 'hide_testimonial':
      return `<p>Removed. The review is off the profile${outcome.changed ? '' : ' — it already was'}.</p>`
    case 'unhide_testimonial':
      return `<p>The review is back${outcome.changed ? '' : ' — it was never removed'}.</p>`
    case 'dismiss':
      return `<p>Dismissed. Nothing changes on ${name}.</p>`
    case 'keep':
      return `<p>Kept as it is. ${name} was not told.</p>`
    case 'suspend':
    case 'permanent':
      return `<p>${name} is suspended ${
        outcome.permanent
          ? '<strong>permanently</strong>'
          : `until <strong>${escapeHtml(outcome.until.toISOString())}</strong>`
      }.</p>`
    case 'shorten':
      return `<p>${name} is now suspended until <strong>${escapeHtml(outcome.until.toISOString())}</strong>.</p>`
    case 'lift':
      return `<p>Lifted. ${name} can use the app again.</p>`
  }
}

/**
 * Blocks, reports, and what a report can lead to.
 *
 * The two routes at the bottom are decided from the signed link in the report
 * email rather than from a session — see `email/reviewToken.ts` for what
 * authorises them, and `feedback.ts` for the same trade made for a bounty.
 * They are **not** the only way any more: `routes/admin.ts` decides the same
 * reports from the operator panel. This one stays because it is the path that
 * still works when nobody can sign in, and the one that can be handed to
 * somebody without an account.
 *
 * Both call `applyReviewDecision`. Nothing about a decision lives in this
 * file except the sentence it is rendered as.
 */
// eslint-disable-next-line @typescript-eslint/require-await -- Fastify plugin signature
export const moderationRoutes: FastifyPluginAsyncZod = async (app) => {
  /*
   * The review page posts a form, and Fastify parses JSON and nothing else
   * until it is told to. Registered inside this plugin, so it is these routes
   * that gain a form parser and not every POST in the API — the same thing
   * `feedback.ts` does for the award page.
   */
  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_request, body: string, done) => {
      done(null, Object.fromEntries(new URLSearchParams(body)))
    },
  )

  /** None of it under `NODE_ENV=test` — see the same helper in `feedback.ts`. */
  const limit = (max: number, timeWindow: string) =>
    app.env.NODE_ENV === 'test' ? false : { max, timeWindow }

  app.post(
    '/blocks',
    { preHandler: requireMember, schema: { body: blockSchema } },
    async (request, reply) => {
      const block = await blockUser(app.mongo.db, request.userId, request.body.userId)
      /*
       * A block cuts off everything between two people from the moment it is
       * written, because every request re-checks it. A call in progress makes
       * no requests, so it has to be ended here or it would simply carry on.
       * Never fatal to the answer: the block is written, and a call that
       * failed to end here still ends when its lease does.
       */
      await endCallsBetween(app, request.userId, request.body.userId, 'blocked').catch(
        (error: unknown) => request.log.warn({ err: error }, 'ending a call on block failed'),
      )
      return reply.code(201).send(block)
    },
  )

  app.get(
    '/blocks',
    { preHandler: requireAuth, schema: { querystring: moderationListQuerySchema } },
    async (request, reply) => {
      return reply.send(await listBlocked(app.mongo.db, request.userId, request.query))
    },
  )

  app.delete('/blocks/:userId', { preHandler: requireMember }, async (request, reply) => {
    const { userId } = request.params as { userId: string }
    await unblockUser(app.mongo.db, request.userId, userId)
    return reply.code(204).send()
  })

  app.post(
    '/reports',
    { preHandler: requireMember, schema: { body: reportSchema } },
    async (request, reply) => {
      const result = await reportUser(app.mongo.db, request.userId, request.body)

      /*
       * Somebody has to be told, and — since this mail now carries the link
       * that decides the report — it is also the only way the decision can be
       * made at all.
       *
       * Never fatal, unlike `POST /feedback`, where the mail *is* the record
       * and a failed send means the report is genuinely lost. Here the row and
       * the freeze are already written: turning a mail provider's bad minute
       * into a 500 would tell somebody their report of harassment failed when
       * it did not, and invite a retry that files it twice.
       */
      const [reporter, reported, post] = await Promise.all([
        getProfile(app.mongo.db, request.userId),
        getProfile(app.mongo.db, request.body.userId),
        result.report.postId
          ? app.mongo.db
              .collection<Post>(COLLECTIONS.posts)
              .findOne(
                { _id: result.report.postId },
                { projection: { body: 1, attachments: 1, media: 1 } },
              )
          : null,
      ])
      const reportedComment = await readReportedComment(app.mongo.db, result.report.commentId)
      const reportedTestimonial = result.report.testimonialId
        ? await findTestimonialById(app.mongo.db, result.report.testimonialId)
        : null
      const testimonialSubject = reportedTestimonial
        ? await getProfile(app.mongo.db, reportedTestimonial.subjectId)
        : null
      try {
        await app.email.send({
          to: app.env.SUPPORT_EMAIL,
          ...reportEmail({
            comment: reportedComment
              ? {
                  postId: reportedComment.comment.postId.toHexString(),
                  body: reportedComment.comment.deletedAt
                    ? null
                    : (reportedComment.comment.body ?? null),
                  postBody: reportedComment.postBody,
                }
              : null,
            testimonial: reportedTestimonial
              ? {
                  body: reportedTestimonial.body,
                  subject: party(reportedTestimonial.subjectId, testimonialSubject),
                }
              : null,
            reportId: result.report._id.toHexString(),
            reason: request.body.reason,
            details: result.report.details ?? null,
            reporter: party(request.userId, reporter),
            reported: party(request.body.userId, reported),
            xpFrozen: result.xpFrozen,
            context: {
              conversationId: result.report.conversationId?.toHexString() ?? null,
              messageId: result.report.messageId?.toHexString() ?? null,
              postId: result.report.postId?.toHexString() ?? null,
            },
            postBody: post?.body ?? null,
            postAttachments: post ? attachmentsOf(post) : [],
            reviewUrl: reviewUrl(
              publicApiUrl(app.env),
              signReviewToken(app.env.BETTER_AUTH_SECRET, {
                kind: 'report',
                userId: request.body.userId,
                reportId: result.report._id.toHexString(),
                expiresAt: Date.now() + REVIEW_TOKEN_TTL_MS,
              }),
            ),
          }),
        })
      } catch (error) {
        request.log.warn(
          { err: error, reportId: result.report._id },
          'report notification email failed',
        )
      }

      // `xpFrozen` is deliberately not echoed to the reporter: whether someone
      // else's earning is suspended is not the reporter's business, and
      // telling them turns the threshold into a game to probe. Nor is the
      // outcome, later — see `docs/community-guidelines.md`.
      return reply.code(201).send({ id: result.report._id, status: result.report.status })
    },
  )

  app.get(
    '/me/viewers',
    { preHandler: requireAuth, schema: { querystring: moderationListQuerySchema } },
    async (request, reply) => {
      return reply.send(await getViewers(app.mongo.db, request.userId, request.query))
    },
  )

  /**
   * The page the report email's button opens: what was reported, what is
   * already in force, and the three decisions.
   *
   * A GET that only asks. Mail clients and link scanners follow links in a
   * mailbox on their own, so the page a link opens must never be the thing
   * that suspends somebody — that is the POST below, behind a button a person
   * pressed.
   */
  app.get(
    '/moderation/review',
    { config: { rateLimit: limit(30, '1 minute') } },
    async (request, reply) => {
      const token = (request.query as { token?: string }).token
      const claim = verifyReviewToken(app.env.BETTER_AUTH_SECRET, token)
      if (!claim || !token) {
        return html(reply.code(400), page(REVIEW_TITLE, 'That link is no longer valid.'))
      }

      const profile = await getProfile(app.mongo.db, claim.userId)
      if (!profile) {
        return html(reply.code(404), page(REVIEW_TITLE, 'That account no longer exists.'))
      }

      const name = escapeHtml(who(profile.handle, claim.userId))
      const suspension = profile.suspension
      const inForce = suspension
        ? `<p style="background:#fff3cd;padding:12px;border-radius:8px;">Already suspended ${
            suspension.permanent
              ? '<strong>permanently</strong>'
              : `until <strong>${escapeHtml(new Date(suspension.until).toISOString())}</strong>`
          }, for ${escapeHtml(suspension.reason)}. Deciding again replaces that.</p>`
        : ''

      if (claim.kind === 'appeal') {
        const appeal = suspension?.appeal
        if (!appeal) {
          return html(reply.code(404), page(REVIEW_TITLE, 'That appeal is no longer on file.'))
        }
        return html(
          reply,
          page(
            REVIEW_TITLE,
            `<p><strong>${name}</strong> has appealed.</p>
           ${inForce}
           ${pastAppealsHtml(suspension?.pastAppeals ?? [])}
           <p style="margin:0 0 8px;"><strong>Appeal ${suspension ? appealsUsed(suspension) : 1} of ${APPEALS_PER_SUSPENSION}</strong>${appeal.decidedAt ? ' <span style="color:#888;">(already answered)</span>' : ''}</p>
           <blockquote style="white-space:pre-wrap;border-left:3px solid #ddd;margin:0 0 20px;padding:0 0 0 12px;color:#333;">${escapeHtml(appeal.text)}</blockquote>
           ${appealDecisionForm(token)}`,
          ),
        )
      }

      const reportId = toObjectId(claim.reportId)
      const report = reportId
        ? await app.mongo.db.collection('reports').findOne<{
            reason: string
            details?: string
            postId?: ObjectId
            commentId?: ObjectId
            testimonialId?: ObjectId
          }>({
            _id: reportId,
          })
        : null

      /*
       * The post itself, when the report named one — read unfiltered, because
       * this is the one reader that must still find a post it has already
       * hidden. Everything else treats hidden as missing.
       */
      const post = report?.postId
        ? await app.mongo.db.collection<Post>(COLLECTIONS.posts).findOne({ _id: report.postId })
        : null
      const reportedComment = await readReportedComment(app.mongo.db, report?.commentId)
      const reportedTestimonial = await readReportedTestimonial(app.mongo.db, report?.testimonialId)

      return html(
        reply,
        page(
          REVIEW_TITLE,
          `<p><strong>${name}</strong> was reported${
            report ? ` for <strong>${escapeHtml(report.reason.replace(/_/g, ' '))}</strong>` : ''
          }.</p>
         ${report?.details ? `<blockquote style="white-space:pre-wrap;border-left:3px solid #ddd;margin:0 0 20px;padding:0 0 0 12px;color:#333;">${escapeHtml(report.details)}</blockquote>` : '<p style="color:#888;">No details were given.</p>'}
         ${postSection(token, post)}
         ${commentSection(token, reportedComment)}
         ${testimonialSection(token, reportedTestimonial)}
         ${
           /* Two groups of buttons now, and "hide this sentence" and "suspend
              this person forever" are not things to mistake for each other. A
              heading is what keeps the second from reading as more of the
              first — but only when there is a first. */
           post || reportedComment || reportedTestimonial
             ? '<p style="margin:24px 0 8px;"><strong>The account</strong></p>'
             : ''
         }
         ${inForce}
         ${daysForm(token, 'suspend', 'Suspend for N days', 7)}
         ${actionForm(token, 'permanent', 'Suspend permanently')}
         ${actionForm(token, 'dismiss', 'Dismiss the report')}`,
        ),
      )
    },
  )

  /** And this is what decides. */
  app.post(
    '/moderation/review',
    { config: { rateLimit: limit(30, '1 minute') } },
    async (request, reply) => {
      const body = (request.body ?? {}) as {
        token?: string
        action?: unknown
        days?: unknown
        reply?: unknown
      }
      const token = (request.query as { token?: string }).token ?? body.token
      const claim = verifyReviewToken(app.env.BETTER_AUTH_SECRET, token)
      if (!claim) return html(reply.code(400), page(REVIEW_TITLE, 'That link is no longer valid.'))

      const parsed = reviewDecisionSchema.safeParse({
        action: body.action,
        // An untouched box posts "", and an empty days box would fail `min(1)`
        // for a decision that never reads it.
        days: body.days === '' ? undefined : body.days,
        reply: body.reply === '' ? undefined : body.reply,
      })
      if (!parsed.success) {
        return html(
          reply.code(400),
          page(REVIEW_TITLE, 'That is not a decision this page can make.'),
        )
      }

      const result = await applyReviewDecision(app, {
        kind: claim.kind,
        userId: claim.userId,
        reportId: toObjectId(claim.reportId),
        action: parsed.data.action,
        days: parsed.data.days,
        ...(parsed.data.reply ? { reply: parsed.data.reply } : {}),
      })
      if (!result.ok) {
        const [status, sentence] = REFUSALS[result.refusal]
        return html(reply.code(status), page(REVIEW_TITLE, sentence))
      }

      return html(
        reply,
        page(REVIEW_TITLE, decided(result.outcome, escapeHtml(who(result.handle, claim.userId)))),
      )
    },
  )

  /**
   * The one route a suspended account may read, beside the appeal below.
   *
   * It answers for everybody, not only the suspended: the app asks it after a
   * 403 and again on "Check again", and an unsuspended answer is how the
   * screen knows to let go.
   */
  app.get('/me/suspension', { preHandler: requireAuth }, async (request, reply) => {
    const profile = await getProfile(app.mongo.db, request.userId)
    return reply.send(suspensionStatus(profile))
  })

  app.post(
    '/me/suspension/appeal',
    {
      preHandler: requireAuth,
      schema: { body: appealSchema },
      config: { rateLimit: limit(5, '1 hour') },
    },
    async (request, reply) => {
      const at = await submitAppeal(app.mongo.db, request.userId, request.body.text)
      const profile = await getProfile(app.mongo.db, request.userId)

      // Same try/catch as the report route: the appeal is stored, and a
      // failed send must not tell somebody their appeal did not go.
      try {
        await app.email.send({
          to: app.env.SUPPORT_EMAIL,
          ...appealEmail({
            text: request.body.text,
            user: party(request.userId, profile),
            until: profile?.suspension?.permanent
              ? null
              : profile?.suspension
                ? new Date(profile.suspension.until)
                : null,
            reason: profile?.suspension?.reason ?? '',
            round: profile?.suspension ? appealsUsed(profile.suspension) : 1,
            reviewUrl: reviewUrl(
              publicApiUrl(app.env),
              signReviewToken(app.env.BETTER_AUTH_SECRET, {
                kind: 'appeal',
                userId: request.userId,
                reportId: profile?.suspension?.reportId?.toHexString() ?? null,
                expiresAt: Date.now() + REVIEW_TOKEN_TTL_MS,
              }),
            ),
          }),
          ...(request.userEmail ? { headers: { 'Reply-To': request.userEmail } } : {}),
        })
      } catch (error) {
        request.log.warn({ err: error, userId: request.userId }, 'appeal email failed')
      }

      return reply.code(202).send({ appealedAt: at.toISOString() })
    },
  )
}
