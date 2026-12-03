import { z } from 'zod'

/**
 * Gifts of Pro: months of the paid plan given rather than bought.
 *
 * Five doors, one mechanism. An operator gives one from the panel; a streak
 * crossing a milestone earns one; every few invitees who become real users
 * earn their referrer one (or, under `giveAWeek`, every one earns a week for
 * both sides); a gift code typed into the paywall redeems one
 * (`giftCode.ts`); and, behind its switch, a new account starts with the Pro
 * Week (`proWeek.ts`). Each writes a `proGifts` row and the
 * scheduler turns the row into a RevenueCat promotional grant — so the rules
 * of *who* gets *what* are here, and the API only carries them out.
 *
 * Kept apart from `PLAN_LIMITS` and `TOKEN_RULES` because these are neither:
 * nothing here limits a plan and nothing pays a token. They are the one place
 * the product gives away the thing it sells, which is why the numbers are
 * small and every one of them is capped.
 */

/** What an operator may give, in months. Short on purpose: a year is the ceiling. */
export const PRO_GIFT_MONTHS = [1, 3, 6, 12] as const
export type ProGiftMonths = (typeof PRO_GIFT_MONTHS)[number]

/**
 * The shorter gifts, in weeks: a thank-you for a bug report is worth a week,
 * not a month. Written on the row as `months: 0` plus `weeks`, the shape the
 * streak's first rung already has.
 */
export const PRO_GIFT_WEEKS = [1, 2] as const
export type ProGiftWeeks = (typeof PRO_GIFT_WEEKS)[number]

/**
 * `welcome` is the Pro Week (`proWeek.ts`): one week to every new account
 * whose app can show it, and a second for a seven-day streak inside it. It is
 * the one source with no letter — the app's own first moment is the news.
 */
/**
 * `partner` is a week a paying subscriber gave somebody they talk to
 * (`proPartnerGift.ts`); the row's `giverId` says who.
 */
export const PRO_GIFT_SOURCES = [
  'admin',
  'referral',
  'streak',
  'code',
  'welcome',
  'partner',
] as const
export type ProGiftSource = (typeof PRO_GIFT_SOURCES)[number]

export const PRO_GIFT_RULES = {
  /**
   * Streak milestones, each paid once in an account's life.
   *
   * "At least", not "exactly": a streak already past a milestone on the day
   * this shipped — a v1 restore of four hundred days, say — earns every rung
   * below it on its next real action, once. So a streak of 400 is owed a
   * week + 1 + 3.
   *
   * A rung's length is `months` plus `weeks`. The first rung is the one most
   * people reach, so it is a taste rather than a month: a week, the same
   * length as the store's free trial.
   */
  streak: [
    { days: 7, months: 0, weeks: 1 },
    { days: 100, months: 1, weeks: 0 },
    { days: 365, months: 3, weeks: 0 },
  ],
  /**
   * Every `activationsPerGift` invitees who become real users in a calendar
   * year earn the referrer `monthsPerGift`, up to `maxGiftsPerYear` of them.
   *
   * Counted per calendar year (UTC) rather than rolling, so the cap is a date
   * anybody can read off a calendar: it opens again on 1 January.
   */
  referral: { activationsPerGift: 3, monthsPerGift: 1, maxGiftsPerYear: 3 },
  /**
   * "Give a week, get a week" — what replaces `referral` above while
   * `flags.giveAWeek` is on. Every invitee who becomes a real user earns the
   * referrer `referrerWeeks` and gives the invitee `inviteeWeeks`, once each.
   *
   * `maxReferrerWeeksPerYear` caps the referrer's side, counted per calendar
   * year in UTC like `referral`; the invitee's side has no cap of its own,
   * because a person is somebody's invitee once in their life. The value is a
   * proposal until Behic confirms it.
   */
  giveAWeek: { referrerWeeks: 1, inviteeWeeks: 1, maxReferrerWeeksPerYear: 12 },
  /**
   * The two reminders before a gift runs out, nearest first. Informational,
   * never a sales letter — a nudge to buy is marketing, and marketing needs a
   * consent this reminder does not ask for.
   */
  reminders: [
    { key: 'day', daysBefore: 1 },
    { key: 'week', daysBefore: 7 },
  ],
} as const

export type ProGiftReminderKey = (typeof PRO_GIFT_RULES.reminders)[number]['key']

/** An operator's gift. The note is for the audit trail and is never shown to the recipient. */
export const adminGiftProSchema = z.union([
  z.object({
    months: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({
    weeks: z.union([z.literal(1), z.literal(2)]),
    note: z.string().trim().max(500).optional(),
  }),
])
export type AdminGiftProInput = z.infer<typeof adminGiftProSchema>

/**
 * `months` calendar months after `from`, in UTC, landing on the last day of a
 * shorter month rather than spilling into the next — 31 January plus one is
 * the 28th or 29th of February, not 3 March.
 */
export function addMonthsUtc(from: Date, months: number): Date {
  const out = new Date(from.getTime())
  const day = out.getUTCDate()
  out.setUTCDate(1)
  out.setUTCMonth(out.getUTCMonth() + months)
  const lastDay = new Date(
    Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0, 0, 0, 0, 0),
  ).getUTCDate()
  out.setUTCDate(Math.min(day, lastDay))
  return out
}

/** The streak milestones a streak of `current` has reached and has not yet been paid for. */
export function streakGiftsOwed(
  current: number,
  alreadyGiven: readonly number[] = [],
): { days: number; months: number; weeks: number }[] {
  return PRO_GIFT_RULES.streak.filter(
    (rung) => current >= rung.days && !alreadyGiven.includes(rung.days),
  )
}

/**
 * How many referrer weeks fit in one calendar year: the cap is written in
 * weeks, and each activation is one grant of `referrerWeeks`. A grant never
 * goes over the cap, so a remainder is left unused rather than paid short.
 */
export function referralWeekSlotsPerYear(): number {
  const { referrerWeeks, maxReferrerWeeksPerYear } = PRO_GIFT_RULES.giveAWeek
  return Math.floor(maxReferrerWeeksPerYear / referrerWeeks)
}

/** How many referral gifts `activations` in one calendar year have earned, capped. */
export function referralGiftSlots(activations: number): number {
  const { activationsPerGift, maxGiftsPerYear } = PRO_GIFT_RULES.referral
  return Math.min(maxGiftsPerYear, Math.floor(Math.max(0, activations) / activationsPerGift))
}
