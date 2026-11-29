import { attachmentsSchema, mediaKindSchema } from './media'
import { z } from 'zod'

/**
 * What somebody sends us from inside the app: a bug they hit, or a feature
 * they want.
 *
 * It goes three places: a row in `feedback`, a mail to the address the API's
 * `SUPPORT_EMAIL` names, and a prefilled link to open it as an issue on the
 * repository.
 *
 * The row is the newest of the three and was argued against for a long time —
 * "a second copy of a decision made somewhere else, and one nobody would ever
 * go back and close". What changed is that there is now a screen that closes
 * it, and that the row is not a copy: its `_id` is the id the bounty link
 * carries, so the row, the link and the ledger's `refId` are one string, and a
 * report paid from the panel and the same report paid from a forwarded mail
 * are the same payment rather than two.
 *
 * That is also why no amount appears on the screen that posts here. What a
 * confirmed report is worth is a judgement made per report; the bounds below
 * are the range that judgement is made *within*, and they are read by the
 * award page the email links to, never by the app.
 */
export const FEEDBACK_KINDS = ['bug', 'feature'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

export const feedbackKindSchema = z.enum(FEEDBACK_KINDS)

/**
 * What a confirmed bug or an accepted request can pay.
 *
 * A floor so that a report worth answering is never paid a token or two —
 * the receipt says the number out loud, in three places — and a ceiling
 * because the award page is reached with a link from an inbox: a mistyped
 * amount there is a payout nothing else in the system would stop. Neither
 * number is shown in the app.
 *
 * 500 until 23 Sept 2026. A report can be real and small at the same time,
 * and the floor was turning every small one into a 500.
 */
export const BOUNTY_MIN = 100
export const BOUNTY_MAX = 5000

/** What the award page posts back: how much, for the report the link names. */
export const bountyAwardSchema = z.object({
  amount: z.coerce.number().int().min(BOUNTY_MIN).max(BOUNTY_MAX),
})
export type BountyAwardInput = z.infer<typeof bountyAwardSchema>

/**
 * The most one operator gift may carry. Not a policy — the amount is the
 * operator's call — but a typo guard: an extra zero or two is caught here
 * rather than in somebody's wallet, where an `adjustment` would be the only
 * way back.
 */
export const ADMIN_TOKEN_GIFT_MAX = 100_000

/** Tokens from the panel's user screen. The note is for the audit log only. */
export const adminTokenGiftSchema = z.object({
  amount: z.coerce.number().int().min(1).max(ADMIN_TOKEN_GIFT_MAX),
  note: z.string().trim().max(500).optional(),
})
export type AdminTokenGiftInput = z.infer<typeof adminTokenGiftSchema>

/**
 * Long enough to be acted on. "It crashes" is not a report anyone can work
 * from, and the reply asking for the rest costs more than the field refusing
 * it while the person is still looking at it.
 */
export const FEEDBACK_MIN_LENGTH = 20

/** Room for steps to reproduce; past this it belongs in the mail thread. */
export const FEEDBACK_MAX_LENGTH = 2000

export const feedbackSchema = z.object({
  kind: feedbackKindSchema,
  body: z.string().trim().min(FEEDBACK_MIN_LENGTH).max(FEEDBACK_MAX_LENGTH),
  /** Screenshots and screen recordings. Optional — proof helps, it is not the report. */
  attachments: attachmentsSchema.optional(),
})
export type FeedbackInput = z.infer<typeof feedbackSchema>

/** Same shape as the feed's, kept apart because the two sign different key prefixes. */
export const feedbackUploadUrlSchema = z.object({
  kind: mediaKindSchema,
  contentType: z.string().trim().min(1),
})
export type FeedbackUploadUrlInput = z.infer<typeof feedbackUploadUrlSchema>
