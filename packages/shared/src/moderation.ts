import { z } from 'zod'

/**
 * Blocking is symmetric in effect and one-sided in record: only the blocker
 * has a row, but neither party can see or reach the other afterwards. Making
 * it one-sided would let a blocked user keep messaging, and making it
 * two-sided would tell the blocked user they were blocked — both wrong.
 */
export const blockSchema = z.object({
  userId: z.string().trim().min(1),
})
export type BlockInput = z.infer<typeof blockSchema>

/**
 * The order is the order the report screen lists them in, so it is a product
 * decision rather than an alphabetisation.
 *
 * `hate_speech` sits next to `harassment` because it is a kind of it, and
 * separating them out is the point: somebody reporting an attack on who they
 * are should not have to file it under a word that describes the volume rather
 * than the reason. What we can count, we can eventually act on.
 *
 * `scam` sits next to `spam` for the same reason. Asking for money was the
 * report we actually received, and it arrived as `other` with "fraud" typed
 * into the details — a reason nobody could count.
 */
export const REPORT_REASONS = [
  'spam',
  'scam',
  'harassment',
  'hate_speech',
  'inappropriate_content',
  'fake_profile',
  'underage',
  'other',
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export const reportReasonSchema = z.enum(REPORT_REASONS)

export const REPORT_DETAILS_MAX_LENGTH = 1000

/**
 * How long one account waits between two reports, whoever they are about.
 *
 * Prod showed the same person filed three times within a minute — each
 * repeat with no details, so the second and third said nothing the first had
 * not, and each one mailed the support inbox and froze nothing new. Filing
 * again does not make a report weigh more; this says so by refusing it. Two
 * minutes is short enough that a second, different person can still be
 * reported in the same sitting.
 */
export const REPORT_COOLDOWN_MS = 2 * 60 * 1000

export const reportSchema = z.object({
  userId: z.string().trim().min(1),
  reason: reportReasonSchema,
  details: z.string().trim().max(REPORT_DETAILS_MAX_LENGTH).optional(),
  /**
   * Optional pointer to the conversation the reported behaviour happened in.
   * It has to be the reporter's own conversation with the reported person,
   * which the server checks; so does the message below have to sit in it.
   */
  conversationId: z.string().trim().min(1).optional(),
  /**
   * Optional pointer to the specific message. Narrower than `conversationId`
   * and kept alongside it rather than replacing it: a report raised from a
   * profile has neither, and one raised from a thread has both.
   */
  messageId: z.string().trim().min(1).optional(),
  /**
   * Optional pointer to the post the report is about. A post is public and
   * has no conversation, so it is a third place a report can be raised from,
   * alongside a profile and a message. The post has to be the reported
   * person's own, which the server checks.
   */
  postId: z.string().trim().min(1).optional(),
  /**
   * Optional pointer to one comment. The comment has to be the reported
   * person's own, which the server checks, and the post it sits under is
   * looked up from it rather than trusted from `postId`: a comment report is
   * about the comment, and a stray `postId` beside it would offer a moderator
   * "Hide this post" on somebody who was never reported.
   */
  commentId: z.string().trim().min(1).optional(),
  /**
   * Optional pointer to one review ("testimonial" in code) on somebody's
   * profile. The reported person is its author, which the server checks, and
   * no `postId` or `commentId` is kept beside it for the reason `commentId`
   * drops its `postId`: a review report is about the review, and a stray
   * pointer would offer a moderator an action on something never reported.
   */
  testimonialId: z.string().trim().min(1).optional(),
})
export type ReportInput = z.infer<typeof reportSchema>

/**
 * How many distinct reporters it takes to suspend a user's token automatically.
 *
 * Deliberately not one: a single report is too easy to weaponise against
 * someone who simply declined a conversation. Freezing token is reversible and
 * invisible to everyone else, which is what makes an automatic threshold
 * acceptable at all — nothing here bans anyone, that stays a human decision.
 */
export const REPORTS_TO_FREEZE_XP = 3

export const REPORT_STATUSES = ['open', 'reviewing', 'actioned', 'dismissed'] as const
export type ReportStatus = (typeof REPORT_STATUSES)[number]

/**
 * Paging for the two moderation lists.
 *
 * `GET /me/viewers` used to take the newest 100 and stop, which a Pro user
 * paying to see the list would experience as the list being wrong — the
 * `total` beside it counted everyone. `GET /blocks` had no limit at all.
 */
export const MODERATION_PAGE_SIZE_DEFAULT = 30
export const MODERATION_PAGE_SIZE_MAX = 100

export const moderationListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MODERATION_PAGE_SIZE_MAX)
    .default(MODERATION_PAGE_SIZE_DEFAULT),
})
export type ModerationListQuery = z.infer<typeof moderationListQuerySchema>

/**
 * The longest a suspension may be set for in one decision. A year is longer
 * than any temporary suspension should need, and the review page's input is
 * bounded by it so a slipped keypress cannot hand out a century.
 */
export const SUSPENSION_MAX_DAYS = 365

/**
 * A permanent suspension is a date, not a flag.
 *
 * "Suspended" is `suspension.until > now`, computed on every check — that is
 * what makes expiry need no cron. A separate `permanent: true` would give
 * every one of those checks a second branch, and every Mongo filter a second
 * clause, for a state that behaves identically. So permanent stores a
 * far-future sentinel instead and one comparison covers both. The flag is
 * still stored beside it, but only so the app can say "permanently" rather
 * than print the year 9999.
 */
export const SUSPENSION_FOREVER = '9999-01-01T00:00:00.000Z'

/**
 * How many appeals one suspension allows, the first included.
 *
 * A second appeal opens only once the one before it was answered, so this is
 * a conversation of at most three rounds with whoever decides, not three
 * messages in a row. A new suspension starts the count again: it replaces the
 * sub-document the count lives in (see `suspendUser`).
 */
export const APPEALS_PER_SUSPENSION = 3

/**
 * Long enough that "unfair" alone does not send, short enough to read.
 *
 * Appeals are few, so each is a real chance to say something — a floor that
 * forces a sentence is worth more here than on a bug report.
 */
export const APPEAL_MIN_LENGTH = 20
export const APPEAL_MAX_LENGTH = 1000
export const APPEAL_REPLY_MAX_LENGTH = 2000

export const appealSchema = z.object({
  text: z.string().trim().min(APPEAL_MIN_LENGTH).max(APPEAL_MAX_LENGTH),
})
export type AppealInput = z.infer<typeof appealSchema>

/**
 * What `GET /me/suspension` answers — the only route a suspended account may
 * read, and the whole of what it is told.
 *
 * The reporter is never named: `community-guidelines.md` says so, and a
 * suspension notice that identified whoever raised it would turn every report
 * into a thing with consequences for the person who filed it.
 */
export const suspensionStatusSchema = z.object({
  suspended: z.boolean(),
  /** ISO, or `null` when permanent — the sentinel never leaves the server. */
  until: z.string().nullable(),
  permanent: z.boolean(),
  reason: reportReasonSchema.nullable(),
  /** When the latest appeal was sent, or `null` when there has been none. */
  appealedAt: z.string().nullable(),
  /** The latest appeal has been decided — the next one may be sent, if any are left. */
  appealAnswered: z.boolean(),
  /** What the person deciding wrote back to the latest appeal, if anything. */
  appealReply: z.string().nullable(),
  /** Appeals still unused on this suspension, out of `APPEALS_PER_SUSPENSION`. */
  appealsLeft: z.number().int().min(0),
})
export type SuspensionStatus = z.infer<typeof suspensionStatusSchema>

/** Which signed link a review page was opened with. */
export const REVIEW_KINDS = ['report', 'appeal'] as const
export type ReviewKind = (typeof REVIEW_KINDS)[number]

/**
 * Deciding a report, and deciding an appeal against the decision.
 *
 * `hide_post` and `unhide_post` act on the thing reported rather than on the
 * account behind it, which is most of what a report about a post actually
 * wants: one sentence is the problem and suspending its author is not
 * proportionate. Both are offered only when the report names a post.
 *
 * There is deliberately no `delete_post`. The signed link's whole bargain —
 * see `email/reviewToken.ts` — is that a forwarded or stolen one can do
 * nothing a person cannot undo, and a hard delete takes the post, its
 * corrections and its attachments with it. Hiding is the reversible half of
 * the same intent; a genuine deletion stays a script run by hand.
 *
 * `hide_comment` and `unhide_comment` are the same pair one level down, for a
 * report that names a comment, and for the same reasons: one remark is the
 * problem, and hiding it is undone by the next click.
 *
 * `hide_testimonial` and `unhide_testimonial` do the same for a review left on
 * a profile, offered only when the report names one. Hiding sets the review's
 * own moderator flag rather than the owner's, so the profile's owner cannot
 * undo it and the author cannot edit it back.
 */
export const REPORT_REVIEW_ACTIONS = [
  'suspend',
  'permanent',
  'dismiss',
  'hide_post',
  'unhide_post',
  'hide_comment',
  'unhide_comment',
  'hide_testimonial',
  'unhide_testimonial',
] as const
export const APPEAL_REVIEW_ACTIONS = ['shorten', 'lift', 'keep'] as const
export const REVIEW_ACTIONS = [...REPORT_REVIEW_ACTIONS, ...APPEAL_REVIEW_ACTIONS] as const
export type ReviewAction = (typeof REVIEW_ACTIONS)[number]

/**
 * Which actions each kind of link may drive.
 *
 * The token says which report or which appeal it is for; this says what may
 * be done with it. Both halves are checked, so a report link cannot lift a
 * suspension it was never shown.
 */
export const REVIEW_ACTIONS_BY_KIND = {
  report: REPORT_REVIEW_ACTIONS,
  appeal: APPEAL_REVIEW_ACTIONS,
} as const satisfies Record<ReviewKind, readonly ReviewAction[]>

export const reviewDecisionSchema = z
  .object({
    action: z.enum(REVIEW_ACTIONS),
    /** Required by `suspend` and `shorten`, meaningless to the other six. */
    days: z.coerce.number().int().min(1).max(SUSPENSION_MAX_DAYS).optional(),
    /**
     * Words for the person who appealed, read by them in the app and in the
     * mail that tells them the answer. Only an appeal's actions use it; a
     * report's decision is never explained to anyone it names.
     */
    reply: z.string().trim().max(APPEAL_REPLY_MAX_LENGTH).optional(),
  })
  .refine((d) => !(d.action === 'suspend' || d.action === 'shorten') || d.days !== undefined, {
    message: 'A number of days is required',
    path: ['days'],
  })
export type ReviewDecision = z.infer<typeof reviewDecisionSchema>
