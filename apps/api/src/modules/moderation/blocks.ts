import {
  ERROR_CODES,
  REPORT_COOLDOWN_MS,
  MODERATION_PAGE_SIZE_DEFAULT,
  REPORTS_TO_FREEZE_XP,
  type ModerationListQuery,
  type ReportInput,
} from '@langx/shared'
import { MongoServerError, ObjectId, type Db, type Filter } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { ApiError } from '../../lib/ApiError'
import { decodeDateIdCursor, encodeDateIdCursor } from '../../lib/dateIdCursor'
import { pairKeyFor, type Conversation, type Message } from '../chat/conversations'
import type { Post, PostCommentDoc } from '../feed/documents'
import type { Profile } from '../profiles/profiles'
import { findTestimonialById } from '../testimonials/testimonials'

export interface Block {
  _id: ObjectId
  blockerId: string
  blockedId: string
  createdAt: Date
}

export interface Report {
  _id: ObjectId
  reporterId: string
  reportedId: string
  reason: string
  details?: string
  conversationId?: ObjectId
  /** The specific message, when the report was raised from one. */
  messageId?: ObjectId
  /** The post, when the report was raised from the feed. */
  postId?: ObjectId
  /**
   * The comment, when the report was raised from one. **Never beside
   * `postId`**: the post a comment sits under is read from the comment, and a
   * `postId` here would offer "Hide this post" against somebody who was never
   * reported.
   */
  commentId?: ObjectId
  /**
   * The review ("testimonial"), when the report was raised from one. Never
   * beside `postId` or `commentId`, for the reason `commentId` drops `postId`.
   * Its author is always `reportedId` — `reportUser` checks.
   */
  testimonialId?: ObjectId
  status: 'open' | 'reviewing' | 'actioned' | 'dismissed'
  createdAt: Date
  /**
   * The tokens the reporter was thanked with, from the panel. Written only by
   * the award that happened — see `rewardReporter` — so it is the panel's
   * "already paid" without a ledger read.
   */
  reward?: { amount: number; at: Date; by: string }
  /**
   * The warning the reported account was sent from @langx over this report —
   * the rung before a suspension. Written once, by `warnReported`, so the
   * panel can say "already warned" here and on the next report against them.
   */
  warning?: { at: Date; by: string; messageId?: ObjectId }
}

function isDuplicateKeyError(error: unknown, indexName: string): boolean {
  return (
    error instanceof MongoServerError && error.code === 11000 && error.message.includes(indexName)
  )
}

/**
 * Every id the viewer must not see, in one query: people they blocked *and*
 * people who blocked them.
 *
 * This is the single source every listing filters through — discovery, the
 * conversation list, the leaderboard, profile views. Duplicating the two-sided
 * `$or` at each call site is how one of them eventually gets it half right and
 * a blocked user reappears somewhere.
 */
export async function blockedUserIds(db: Db, viewerId: string): Promise<string[]> {
  const rows = await db
    .collection<Block>(COLLECTIONS.blocks)
    .find({ $or: [{ blockerId: viewerId }, { blockedId: viewerId }] })
    .toArray()

  const ids = new Set<string>()
  for (const row of rows) {
    ids.add(row.blockerId === viewerId ? row.blockedId : row.blockerId)
  }
  return [...ids]
}

export async function blockUser(db: Db, blockerId: string, blockedId: string): Promise<Block> {
  if (blockerId === blockedId) {
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'You cannot block yourself')
  }

  const block: Block = { _id: new ObjectId(), blockerId, blockedId, createdAt: new Date() }
  try {
    await db.collection<Block>(COLLECTIONS.blocks).insertOne(block)
  } catch (error) {
    if (isDuplicateKeyError(error, 'blocker_blocked_unique')) {
      const existing = await db
        .collection<Block>(COLLECTIONS.blocks)
        .findOne({ blockerId, blockedId })
      if (existing) return existing // idempotent: blocking twice is not an error
    }
    throw error
  }
  return block
}

export async function unblockUser(db: Db, blockerId: string, blockedId: string): Promise<void> {
  await db.collection<Block>(COLLECTIONS.blocks).deleteOne({ blockerId, blockedId })
}

/**
 * Who a block is against, as the blocker's own list shows them. Everywhere
 * else a blocked profile is a 404, so without this the list could only show an
 * id's tail — and nobody can tell whom they are about to unblock from that.
 * Name and handle only: no picture, no languages, nothing a block is meant to
 * stop the blocker from browsing.
 */
export interface BlockedListItem extends Block {
  blocked?: { handle: string; displayName: string }
}

export interface BlockedPage {
  items: BlockedListItem[]
  /** Everyone blocked, not the page: the number the settings row shows. */
  total: number
  nextCursor: string | null
}

/**
 * Paged. This used to have no limit at all — one query and one response body
 * sized by however many people someone had blocked.
 *
 * `total` rides along on every page rather than only the first, because it is
 * one indexed count and the row that shows it reads whichever page is cached.
 */
export async function listBlocked(
  db: Db,
  blockerId: string,
  query: ModerationListQuery = { limit: MODERATION_PAGE_SIZE_DEFAULT },
): Promise<BlockedPage> {
  const filter: Filter<Block> = { blockerId }
  if (query.cursor) {
    const { date, id } = decodeDateIdCursor(query.cursor)
    filter.$or = [{ createdAt: { $lt: date } }, { createdAt: date, _id: { $lt: id } }]
  }

  const blocks = db.collection<Block>(COLLECTIONS.blocks)
  // One extra to know whether a next page exists without a second round trip.
  const [page, total] = await Promise.all([
    blocks
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit + 1)
      .toArray(),
    blocks.countDocuments({ blockerId }),
  ])

  const hasMore = page.length > query.limit
  const rows = hasMore ? page.slice(0, query.limit) : page
  const last = rows.at(-1)

  // A deleted account has no one left to name; its row keeps the id's tail.
  const people = await db
    .collection<Pick<Profile, '_id' | 'handle' | 'displayName' | 'deletedAt'>>(COLLECTIONS.profiles)
    .find(
      { _id: { $in: rows.map((row) => row.blockedId) }, deletedAt: { $exists: false } },
      { projection: { handle: 1, displayName: 1 } },
    )
    .toArray()
  const byId = new Map(people.map((p) => [p._id, p]))
  const items = rows.map((row): BlockedListItem => {
    const person = byId.get(row.blockedId)
    return person
      ? { ...row, blocked: { handle: person.handle, displayName: person.displayName } }
      : row
  })

  return {
    items,
    total,
    nextCursor: hasMore && last ? encodeDateIdCursor(last.createdAt, last._id) : null,
  }
}

export interface ReportResult {
  report: Report
  /** True when this report crossed the threshold and suspended the target's token. */
  xpFrozen: boolean
}

/**
 * Files a report and, past `REPORTS_TO_FREEZE_XP` *distinct* reporters,
 * suspends the target's token earning.
 *
 * Distinct reporters, not reports: otherwise one person could freeze anyone by
 * reporting them three times. Freezing stops the payout only — messages still
 * send and activity counters still move, so a human reviewer who clears the
 * report can reconcile what was withheld from history that was never lost.
 */
export async function reportUser(
  db: Db,
  reporterId: string,
  input: ReportInput,
): Promise<ReportResult> {
  if (reporterId === input.userId) {
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'You cannot report yourself')
  }

  const reports = db.collection<Report>(COLLECTIONS.reports)

  /*
   * One report per `REPORT_COOLDOWN_MS`, whoever it is about. In prod the same
   * person was being reported three times inside a minute by one account —
   * each repeat a fresh row, a fresh mail to support, and nothing the first
   * had not said. A read before the write rather than a unique key: two taps
   * landing in the same millisecond are the client's `isPending` to stop, and
   * what this answers is the deliberate second try. Served by the
   * `reporter_reported` index's leading field.
   */
  const last = await reports.findOne(
    { reporterId, createdAt: { $gt: new Date(Date.now() - REPORT_COOLDOWN_MS) } },
    { sort: { createdAt: -1 }, projection: { createdAt: 1 } },
  )
  if (last) {
    throw new ApiError(ERROR_CODES.RATE_LIMITED, 'You just sent a report. Try again shortly.', {
      retryAt: new Date(last.createdAt.getTime() + REPORT_COOLDOWN_MS).toISOString(),
    })
  }

  const report: Report = {
    _id: new ObjectId(),
    reporterId,
    reportedId: input.userId,
    reason: input.reason,
    status: 'open',
    createdAt: new Date(),
  }
  if (input.details !== undefined) report.details = input.details
  if (input.conversationId !== undefined) {
    try {
      report.conversationId = new ObjectId(input.conversationId)
    } catch {
      throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'Malformed conversation id')
    }
  }
  if (input.messageId !== undefined) {
    try {
      report.messageId = new ObjectId(input.messageId)
    } catch {
      throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'Malformed message id')
    }
  }
  if (report.conversationId || report.messageId) {
    /*
     * Both have to be the reporter's own conversation with the reported
     * person, and the message has to sit in it. The client only ever sends
     * those, but the ids are the client's word: unchecked, a report between
     * two people could carry any conversation's message, and the operator
     * panel would show a stranger's private words as the evidence.
     */
    const conversation = await db
      .collection<Conversation>(COLLECTIONS.conversations)
      .findOne({ pairKey: pairKeyFor(reporterId, input.userId) }, { projection: { _id: 1 } })
    if (report.conversationId && !conversation?._id.equals(report.conversationId)) {
      throw new ApiError(ERROR_CODES.NOT_FOUND, 'Conversation not found')
    }
    if (report.messageId) {
      // Unfiltered, so a message already deleted can still be reported.
      const message = conversation
        ? await db
            .collection<Message>(COLLECTIONS.messages)
            .findOne(
              { _id: report.messageId, conversationId: conversation._id },
              { projection: { _id: 1 } },
            )
        : null
      if (!message) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Message not found')
    }
  }
  if (input.testimonialId !== undefined) {
    /*
     * Checked before the comment and the post and stored instead of both: a
     * review report is about the review. Its author has to be the reported
     * person, for the reason a comment's does — the profile it sits on is
     * somebody else's, and naming them would be reporting the wrong account.
     * Unfiltered, so one a moderator already hid can be reported again.
     */
    const testimonial = ObjectId.isValid(input.testimonialId)
      ? await findTestimonialById(db, new ObjectId(input.testimonialId))
      : null
    if (!testimonial || testimonial.authorId !== input.userId) {
      throw new ApiError(ERROR_CODES.NOT_FOUND, 'Testimonial not found')
    }
    report.testimonialId = testimonial._id
  } else if (input.commentId !== undefined) {
    /*
     * The comment has to be the reported person's own. A report is about an
     * account, and one that names somebody else's comment would put a stranger's
     * words in front of the moderator as evidence against the wrong person.
     * Read unfiltered: a comment already hidden can still be reported again.
     */
    const comment = ObjectId.isValid(input.commentId)
      ? await db
          .collection<PostCommentDoc>(COLLECTIONS.postComments)
          .findOne({ _id: new ObjectId(input.commentId) }, { projection: { authorId: 1 } })
      : null
    if (!comment || comment.authorId !== input.userId) {
      throw new ApiError(ERROR_CODES.NOT_FOUND, 'Comment not found')
    }
    report.commentId = comment._id
  } else if (input.postId !== undefined) {
    /*
     * The post has to be the reported person's own, as a comment does: the
     * panel's "Hide this post" acts on `postId`, so somebody else's would be
     * hidden over a report that never named them. Unfiltered, so a post a
     * moderator already hid can be reported again.
     */
    const post = ObjectId.isValid(input.postId)
      ? await db
          .collection<Post>(COLLECTIONS.posts)
          .findOne({ _id: new ObjectId(input.postId) }, { projection: { authorId: 1 } })
      : null
    if (!post || post.authorId !== input.userId) {
      throw new ApiError(ERROR_CODES.NOT_FOUND, 'Post not found')
    }
    report.postId = post._id
  }
  await reports.insertOne(report)

  const distinctReporters = await reports.distinct('reporterId', {
    reportedId: input.userId,
    status: { $in: ['open', 'reviewing'] },
  })

  let xpFrozen = false
  if (distinctReporters.length >= REPORTS_TO_FREEZE_XP) {
    const result = await db
      .collection(COLLECTIONS.profiles)
      .updateOne(
        { _id: input.userId as unknown as never, tokenFrozenAt: { $exists: false } },
        { $set: { tokenFrozenAt: new Date() } },
      )
    xpFrozen = result.modifiedCount > 0
  }

  return { report, xpFrozen }
}
