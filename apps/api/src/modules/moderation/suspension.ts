import {
  APPEALS_PER_SUSPENSION,
  ERROR_CODES,
  SUSPENSION_FOREVER,
  type ReportReason,
  type SuspensionStatus,
} from '@langx/shared'
import type { Db, Document, ObjectId } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { ApiError } from '../../lib/ApiError'
import type { Report } from './blocks'
import type { Profile, SuspensionAppeal } from '../profiles/profiles'

/**
 * Suspension, which is one field and one comparison.
 *
 * There is no cron and nothing to sweep: a suspension is over when
 * `suspension.until` is in the past, and every read works that out for itself.
 * A permanent one stores `SUSPENSION_FOREVER` so that same comparison covers
 * it — see the note on that constant for why permanence is a date here rather
 * than a flag.
 *
 * Decisions reach these functions two ways and write the same thing either
 * way: the signed link in the report email (`email/reviewToken.ts`), which
 * needs no session and works when nobody can sign in, and the operator panel
 * (`routes/admin.ts`). Both go through `applyReviewDecision`, which is what
 * keeps them one decision rather than two. Nothing below knows which door it
 * came through, except that `byAdminId` is absent for the link — the mailbox
 * authorises whoever holds it and can name nobody.
 */

/** The suspension a profile is under right now, or none. */
export function isSuspended(
  profile: Pick<Profile, 'suspension'> | null | undefined,
  now: Date = new Date(),
): boolean {
  const until = profile?.suspension?.until
  return until !== undefined && new Date(until).getTime() > now.getTime()
}

/**
 * The same question as a Mongo fragment, for the reads that must not return a
 * suspended account at all — discovery, the boosted strip, handle search, the
 * three leaderboards and the signed-out shared link.
 *
 * `$not: { $gt: now }` rather than `$lte: now`, because a field that is not
 * there has to pass: almost every profile has never been suspended and must
 * not need anything written to be visible. `$lte` matches nothing when the
 * field is missing; `$not` of a match matches it.
 */
export function notSuspended(now: Date = new Date()): Document {
  return { 'suspension.until': { $not: { $gt: now } } }
}

export interface SuspendInput {
  userId: string
  /** Days from now, or permanent — one or the other, never both. */
  days?: number
  permanent?: boolean
  reason: string
  reportId?: ObjectId
  /**
   * The moderator who decided it, when one is known. Absent for the emailed
   * link, which authorises whoever holds it and can name nobody — so this
   * answers "who suspended this account" without a join, for the decisions
   * that can answer it at all.
   */
  byAdminId?: string
  /** Set when `byAdminId` is a moderator: the reason they wrote, kept beside it. */
  moderatorNote?: string
}

/**
 * Suspends an account and closes the report that led to it.
 *
 * `$set` of the whole sub-document, deliberately: a second decision replaces
 * the first, appeal included. That is the same thing the review page shows —
 * what is in force — rather than a history nothing would ever read, and it
 * means shortening a suspension does not leave a stale appeal behind that
 * would refuse the person a new one.
 */
export async function suspendUser(db: Db, input: SuspendInput): Promise<Date> {
  const now = new Date()
  const permanent = input.permanent === true
  const until = permanent
    ? new Date(SUSPENSION_FOREVER)
    : new Date(now.getTime() + (input.days ?? 0) * 24 * 60 * 60 * 1000)

  await db.collection<Profile>(COLLECTIONS.profiles).updateOne(
    { _id: input.userId },
    {
      $set: {
        suspension: {
          at: now,
          until,
          permanent,
          reason: input.reason,
          ...(input.reportId ? { reportId: input.reportId } : {}),
          ...(input.byAdminId ? { by: input.byAdminId } : {}),
          ...(input.moderatorNote ? { byModerator: true, note: input.moderatorNote } : {}),
        },
      },
    },
  )

  if (input.reportId) {
    await db
      .collection<Report>(COLLECTIONS.reports)
      .updateOne({ _id: input.reportId }, { $set: { status: 'actioned' } })
  }
  return until
}

export async function dismissReport(db: Db, reportId: ObjectId): Promise<void> {
  await db
    .collection<Report>(COLLECTIONS.reports)
    .updateOne({ _id: reportId }, { $set: { status: 'dismissed' } })
}

/**
 * Closes a report that was decided by something other than a suspension —
 * today, hiding the post it named. `suspendUser` writes the same status
 * inline, because there it is one line of the write it is already making.
 */
export async function actionReport(db: Db, reportId: ObjectId): Promise<void> {
  await db
    .collection<Report>(COLLECTIONS.reports)
    .updateOne({ _id: reportId }, { $set: { status: 'actioned' } })
}

/** Moves the end date in, leaving everything else — the reason, the appeal — as it was. */
export async function shortenSuspension(db: Db, userId: string, days: number): Promise<Date> {
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  await db
    .collection<Profile>(COLLECTIONS.profiles)
    .updateOne(
      { _id: userId },
      { $set: { 'suspension.until': until, 'suspension.permanent': false } },
    )
  return until
}

/**
 * Marks an appeal as answered, whatever the answer was, with what was written
 * back to it.
 *
 * Without this the appeal queue never empties. `lift` has always cleared it by
 * removing the whole sub-document, but `keep` and `shorten` leave the appeal
 * exactly as they found it — so an appeal that was read and refused is
 * indistinguishable from one nobody has looked at, and the emailed flow has
 * had that hole since it shipped. The stamp is also what opens the next
 * appeal: see `submitAppeal`.
 *
 * Filtered on the appeal being unanswered rather than read first, so
 * answering twice moves neither the date nor the reply — and says `false`,
 * which is how the caller knows not to tell the person a second time.
 */
export async function closeAppeal(
  db: Db,
  userId: string,
  byAdminId?: string,
  reply?: string,
): Promise<boolean> {
  const result = await db.collection<Profile>(COLLECTIONS.profiles).updateOne(
    {
      _id: userId,
      'suspension.appeal': { $exists: true },
      'suspension.appeal.decidedAt': { $exists: false },
    },
    {
      $set: {
        'suspension.appeal.decidedAt': new Date(),
        ...(byAdminId ? { 'suspension.appeal.decidedBy': byAdminId } : {}),
        ...(reply ? { 'suspension.appeal.reply': reply } : {}),
      },
    },
  )
  return result.modifiedCount > 0
}

/**
 * Appeals used on a suspension. Rows from before a second appeal existed carry
 * no count, and there an appeal on file is the one they had.
 */
export function appealsUsed(suspension: NonNullable<Profile['suspension']>): number {
  return suspension.appealCount ?? (suspension.appeal ? 1 : 0)
}

/**
 * Lifts it entirely, by removing the record.
 *
 * `$unset` rather than a past date: the person is not "suspended until
 * yesterday", they are not suspended, and leaving the sub-document behind
 * would keep an appeal on file that refuses them a second one if this ever
 * happens again.
 */
export async function liftSuspension(db: Db, userId: string): Promise<void> {
  await db
    .collection<Profile>(COLLECTIONS.profiles)
    .updateOne({ _id: userId }, { $unset: { suspension: '' } })
}

/**
 * Stores an appeal: the first, or the next once the last was answered, up to
 * `APPEALS_PER_SUSPENSION`.
 *
 * The answered one moves to `pastAppeals` so whoever reads the new one sees
 * the rounds before it. The filter is what enforces both rules — the last
 * appeal answered, appeals left — not a read followed by a write, so two taps
 * that race cannot both land, and the second is told why rather than silently
 * overwriting the first. It reads the count the way `appealsUsed` does, so a
 * row from before the count existed is still held to the same limit.
 */
export async function submitAppeal(db: Db, userId: string, text: string): Promise<Date> {
  const at = new Date()
  const used = {
    $ifNull: [
      '$suspension.appealCount',
      { $cond: [{ $ifNull: ['$suspension.appeal', false] }, 1, 0] },
    ],
  }
  const result = await db.collection<Profile>(COLLECTIONS.profiles).updateOne(
    {
      _id: userId,
      suspension: { $exists: true },
      $or: [
        { 'suspension.appeal': { $exists: false } },
        { 'suspension.appeal.decidedAt': { $exists: true } },
      ],
      $expr: { $lt: [used, APPEALS_PER_SUSPENSION] },
    },
    [
      {
        $set: {
          'suspension.pastAppeals': {
            $concatArrays: [
              { $ifNull: ['$suspension.pastAppeals', []] },
              { $cond: [{ $ifNull: ['$suspension.appeal', false] }, ['$suspension.appeal'], []] },
            ],
          },
          'suspension.appealCount': { $add: [used, 1] },
          // `$literal`: the text is the person's, and one that starts with a
          // `$` would otherwise be read as a field path.
          'suspension.appeal': { $literal: { at, text } satisfies SuspensionAppeal },
        },
      },
    ],
  )
  if (result.matchedCount === 0) {
    throw new ApiError(
      ERROR_CODES.VALIDATION_FAILED,
      'No appeal can be sent on this suspension now',
    )
  }
  return at
}

/** What the suspended person is told about their own suspension. */
export function suspensionStatus(
  profile: Pick<Profile, 'suspension'> | null | undefined,
  now: Date = new Date(),
): SuspensionStatus {
  const suspension = profile?.suspension
  if (!suspension || !isSuspended(profile, now)) {
    return {
      suspended: false,
      until: null,
      permanent: false,
      reason: null,
      appealedAt: null,
      appealAnswered: false,
      appealReply: null,
      appealsLeft: 0,
    }
  }
  const appeal = suspension.appeal
  return {
    suspended: true,
    // The sentinel is ours, not theirs: permanent says `null` and the app
    // words it, rather than shipping a date no screen should ever print.
    until: suspension.permanent ? null : new Date(suspension.until).toISOString(),
    permanent: suspension.permanent,
    reason: (suspension.reason as ReportReason) || null,
    appealedAt: appeal ? new Date(appeal.at).toISOString() : null,
    appealAnswered: Boolean(appeal?.decidedAt),
    appealReply: appeal?.reply ?? null,
    appealsLeft: Math.max(0, APPEALS_PER_SUSPENSION - appealsUsed(suspension)),
  }
}
