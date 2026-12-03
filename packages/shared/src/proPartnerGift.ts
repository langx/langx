import { z } from 'zod'

/**
 * A week of Pro, given by a paying Pro subscriber to somebody they talk to,
 * behind `flags.proPerks`.
 *
 * The gift goes through the same `proGifts` row and RevenueCat grant every
 * other gift of Pro does (`source: 'partner'`), so it ends on its own date,
 * stacks on a running gift, and is announced by @langx in the recipient's
 * language. Nothing is charged to anybody: it is part of what the giver's
 * subscription pays for.
 *
 * Only a plan bought in a store and past its free week can give
 * (`isPaidPurchase`) — never a gift of Pro, or a week given this way could
 * be handed on around a circle of friends with nobody paying.
 */
export const PRO_PARTNER_GIFT_RULES = {
  /** How long the gift is. */
  weeks: 1,
  /** Gifts one subscriber may give in a calendar month (UTC). The key space holds it. */
  sendsPerMonth: 1,
} as const

/**
 * Why a gift was refused — the `reason` on a `PRO_PARTNER_GIFT_REFUSED`
 * error, and the options' `refusal`.
 *
 * - `disabled` — `flags.proPerks` is off, or this deployment has no billing.
 * - `notPaying` — the giver is not paying for Pro in a store.
 * - `monthlyLimit` — this month's gift is given.
 * - `keepTalking` — the thread has not reached the sticker gift's threshold.
 * - `alreadyPro` — the other person already has Pro, by any road.
 * - `unavailable` — everything about the other person that is theirs to
 *   keep: suspended, deleted, a report between the two, two accounts that
 *   look like one person's. One word on purpose, as for a sticker gift.
 */
export const PRO_PARTNER_GIFT_REFUSALS = [
  'disabled',
  'notPaying',
  'monthlyLimit',
  'keepTalking',
  'alreadyPro',
  'unavailable',
] as const
export type ProPartnerGiftRefusal = (typeof PRO_PARTNER_GIFT_REFUSALS)[number]

/** `POST /me/pro-gift` — the recipient is the conversation's other participant. */
export const giveProPartnerGiftSchema = z.object({
  conversationId: z.string().trim().min(1),
})
export type GiveProPartnerGiftInput = z.infer<typeof giveProPartnerGiftSchema>

export const proPartnerGiftResultSchema = z.object({
  displayName: z.string(),
  /** When the recipient's Pro ends; `null` while RevenueCat has not answered. */
  endsAt: z.string().nullable(),
  status: z.enum(['granted', 'pending']),
})
export type ProPartnerGiftResult = z.infer<typeof proPartnerGiftResultSchema>

export const PRO_PARTNER_GIFT_PARTNER_STATES = [
  'ready',
  'keepTalking',
  'alreadyPro',
  'unavailable',
] as const
export type ProPartnerGiftPartnerState = (typeof PRO_PARTNER_GIFT_PARTNER_STATES)[number]

/** `GET /me/pro-gift/options` */
export const proPartnerGiftOptionsSchema = z.object({
  /** `null` when a gift can be given now. The card is not drawn for `disabled` and `notPaying`. */
  refusal: z.enum(PRO_PARTNER_GIFT_REFUSALS).nullable(),
  /** The first instant of next month (UTC), when `monthlyLimit` lifts. */
  nextAt: z.string(),
  partners: z.array(
    z.object({
      userId: z.string(),
      conversationId: z.string(),
      displayName: z.string(),
      handle: z.string(),
      avatarUrl: z.string().nullable(),
      state: z.enum(PRO_PARTNER_GIFT_PARTNER_STATES),
    }),
  ),
})
export type ProPartnerGiftOptions = z.infer<typeof proPartnerGiftOptionsSchema>

/** The first instant of the calendar month after `now`, in UTC. */
export function nextMonthStartUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
}
