import { z } from 'zod'
import { walletSchema } from './cosmetics'
import { shiftDayKey, utcDayKey } from './periods'

/**
 * The token is a point, not a currency. It cannot be traded, withdrawn or
 * bought, and it can never buy a Pro feature — otherwise farming tokens becomes
 * a substitute for the subscription. The only sinks are a streak freeze and
 * cosmetics.
 *
 * v1 shipped the same name wrapped in on-chain framing (wallets, checkouts, a
 * `/token` leaderboard). That framing is gone in v2; the balances are not —
 * they migrate at `TOKEN_RULES.legacyTokenDivisor`.
 * The ledger below is still append-only, idempotent and period-bucketed —
 * that is correct engineering for any point economy (audit, dispute,
 * recompute), and it leaves the door open without committing to it.
 */

export const TOKEN_KINDS = [
  'message',
  'correction',
  /**
   * A completed Echo review session.
   *
   * Deliberately **outside the daily pool**: everything the pool scores is
   * done with another person, the pool is zero-sum, and a solitary repeatable
   * action would dilute the people it exists to reward. So this pays its five
   * and calls no `recordActivity` — the same bargain a pronunciation answer
   * strikes, for the same reason.
   *
   * It is also small on purpose. Five a session and five sessions a day is
   * twenty-five, an eighth of the message cap, so reviewing alone can never
   * outpay talking to somebody.
   */
  'echo',
  /**
   * A recorded answer to a pronunciation request.
   *
   * Its own kind rather than `correction`, because `refId` uniqueness, the
   * daily pool and every report need the two acts distinguishable. It also
   * earns its own line in the token history, which is the honest answer to
   * "where did these come from".
   *
   * A separate kind, not a lesser one: the profile's correction count and the
   * badges above it read recordings and written corrections together. See
   * `countCorrectionsWritten`.
   */
  'pronunciation',
  'streak',
  'dailyPool',
  'adjustment',
  /** One-off credit for a v1 token balance, at `TOKEN_RULES.legacyTokenDivisor`. */
  'legacyTokenConversion',
  /** One-off bonus for a returning v1 user completing their restore. */
  'welcomeBack',
  /** One-off starting balance, so a new account has something to spend. */
  'signupBonus',
  /**
   * Paid to the *referrer* when somebody they invited becomes real: verified,
   * onboarded, and in a two-way conversation with somebody other than the
   * referrer. Never paid at sign-up — see `settleReferral`.
   *
   * Earned, so it ranks: this and every other reward below credit all four
   * period buckets. Only the grants in
   * `TOKEN_GRANT_KINDS` stay off the week, month and year tables.
   */
  'referral',
  /**
   * The second and last thing one invitee can ever pay their referrer: a
   * top-up, once, if that invitee starts a paid plan. `refId` is the invitee
   * on both kinds, so the ledger's unique index caps the pair at
   * `TOKEN_RULES.referral.maxPerInvitee` without a check anywhere.
   */
  'referralSubscription',
  /**
   * The invitee's side of the same moment: paid to the *invited* person once,
   * when they are activated — the same gate as `referral`, so it is still not
   * a payment for signing up. `refId` is the invitee's own id, which makes
   * the unique index cap it at one per person.
   */
  'referralWelcome',
  /**
   * The hourly gift: a small random amount handed out on request, at most
   * once per `TOKEN_RULES.gift.cooldownMs`. It counts in every period like
   * any other reward — the leaderboard shows what somebody actually
   * received, not a subset. `refId` is the claim's own timestamp, which the
   * atomic claim makes unique per user.
   */
  'gift',
  /**
   * Paid to whoever sent a bug report we could reproduce, or a feature request
   * we took.
   *
   * Not earned in the app at all: the amount is decided by a person reading
   * the report, in the link its email carries, and `refId` is that report's id
   * — so the ledger's unique index is what stops one report being paid twice,
   * however many times the link is opened.
   *
   * A reward, not a grant: it was paid for something the person did, so it
   * ranks in every period like a message does.
   */
  'bounty',
  /**
   * Paid to somebody whose report about another member was looked into, from
   * the operator panel — the moderation twin of `bounty`.
   *
   * The same bargain: the amount is a person's judgement within
   * `BOUNTY_MIN`–`BOUNTY_MAX`, and `refId` is the report's id, so the unique
   * index pays one report once however often the button is pressed. Its own
   * kind rather than `bounty` because the wallet names it, and a report about
   * a person is not a bug. Ranks in every period, for the reason `bounty` does.
   */
  'reportReward',
  /**
   * Paid to a moderator for one decision an operator reviewed, from the
   * operator panel. `reportReward`'s bargain one step along: the amount is a
   * person's judgement within `BOUNTY_MIN`–`BOUNTY_MAX`, and `refId` is the
   * decision's id in `moderatorActions`, so the unique index pays one decision
   * once. Ranks in every period, for the reason `bounty` does.
   */
  'moderatorReward',
  /**
   * Tokens an operator gives somebody from the panel's user screen — a thank
   * you for a support thread, a make-good after an outage. No report or
   * decision stands behind it, so `refId` is the gift's own id and nothing
   * but the operator's confirmation stops a second one; that is the point of
   * the button. Ranks in every period, for the reason `bounty` does: the
   * leaderboard and the wallet must agree on what somebody received.
   */
  'adminGift',
  /**
   * What a paying Pro subscriber is given each calendar month (UTC):
   * `TOKEN_RULES.proMonthly`, behind `flags.proPerks`. `refId` is the month
   * key, so the ledger's unique index pays one month once however often the
   * pass runs. Only for a plan bought in a store and past its free week
   * (`isPaidPurchase`): a gift of Pro, a store trial and the v1 lifetime grant
   * earn nothing here.
   *
   * This is the one place money puts tokens in the payer's own wallet, and
   * it was decided as that — see `docs/decisions.md` → _Paying for Pro
   * brings tokens each month_. A grant (`TOKEN_GRANT_KINDS`), so it is
   * spendable but moves nobody up the week, month or year tables.
   */
  'proMonthly',
  /**
   * The only kind with a negative `amount`. Spends are recorded in the ledger
   * for audit but deliberately do **not** touch `tokenAggregates`: the
   * leaderboard ranks token *earned*, so buying a frame must never drop someone
   * down the table. Balance is `earned - spent`, tracked separately.
   */
  'spend',
] as const
export type TokenKind = (typeof TOKEN_KINDS)[number]

/**
 * The credits that are not a reward for anything done in a period: the three
 * that mark an account's arrival (a sign-up, a return from v1, and the v1
 * balance that comes with it) and the month a Pro subscription pays for
 * (`proMonthly`). Ranking that last one would let money buy a place on a
 * table other people climb by writing corrections.
 *
 * These credit the all-time total — which is where a spendable balance comes
 * from — but deliberately not the week, month or year buckets the leaderboard
 * ranks. Counting them would put whoever signed up (or came back from v1)
 * most recently above whoever actually talked to people. On launch week that
 * is not a hypothetical: a returning user's converted v1 balance would top the
 * weekly table with tokens earned in 2023.
 *
 * Nothing earned is here. The hourly gift, a bounty, a report reward and the
 * referral payouts used to be, on the argument that the ranked periods should
 * show practising only; that left the leaderboard disagreeing with the wallet
 * about how many tokens a person had received this week, and the table now
 * counts every reward — see `docs/decisions.md` → _The leaderboard counts
 * every reward_. `adjustment` is not here either: it exists to correct a real
 * award, so it has to land in the same periods that award did.
 */
export const TOKEN_GRANT_KINDS = [
  'legacyTokenConversion',
  'welcomeBack',
  'signupBonus',
  'proMonthly',
] as const satisfies readonly TokenKind[]

export function isGrantKind(kind: TokenKind): boolean {
  return (TOKEN_GRANT_KINDS as readonly TokenKind[]).includes(kind)
}
export const tokenKindSchema = z.enum(TOKEN_KINDS)

export interface TokenRules {
  /** Direct, immediate awards — the feedback loop. */
  award: {
    message: number
    correction: number
    /**
     * Paid once per request per person, keyed on the request rather than on the
     * answer — so deleting an answer and writing a new one does not pay twice.
     */
    pronunciation: number
    /** Granted once per conversation, the first time both sides have spoken. */
    mutualConversation: number
    /**
     * One completed Echo session — `SRS_RULES.sessionSize` cards graded in a
     * day. Not per card: a single card is "open the app and tap once" under
     * another name.
     */
    echoSession: number
  }
  caps: {
    /**
     * Max messages that pay per **UTC** day. This counts messages, not
     * tokens — at the current rate they happen to be the same number, but the
     * cap is on rows: the 201st message of the day awards nothing.
     *
     * Deliberately UTC, unlike the streak. A cap is a ceiling on ledger rows,
     * and ledger rows are bucketed by UTC day/week/month; if the cap reset on
     * the user's local day, moving the device clock east would open a second
     * cap window inside the same UTC day and pay both awards into the same
     * leaderboard bucket. That is exactly the "farm a period twice by flying
     * east" exploit periods.ts warns about. Only the streak is local.
     */
    messagesPerDay: number
    /** Max paying messages per partner per UTC day — blocks single-partner farming. */
    messagesPerPartnerPerDay: number
    /**
     * Max paying corrections of one person's words per **UTC** day — a chat
     * partner's messages and their posts together, counted against whoever
     * wrote the sentence being corrected.
     *
     * Per partner only. There is still no daily ceiling on corrections
     * overall: teaching many people is the behaviour the economy pays most
     * for, and nothing about it needs bounding. What does is one pair: how
     * much one person's sentences can pay one corrector, which is what
     * `messagesPerPartnerPerDay` bounds for messages. UTC for the reason
     * `messagesPerDay` is.
     *
     * It counts sentences, not attempts: a correction of a sentence that had
     * already paid gives its slot back, so going over one message again does
     * not use up the day. A correction past the cap does count, the same way
     * a message past the cap still counts towards it. Sending is never
     * refused; only paying stops.
     */
    correctionsPerPartnerPerDay: number
    /**
     * Paying Echo sessions per **local** day.
     *
     * Local, unlike the message caps above, and the difference is what is
     * being counted. Those bound ledger rows against a UTC leaderboard bucket,
     * where a clock moved east would open a second window. This one bounds a
     * person's own practice, which happens in their own evening — and the
     * streak it feeds is already local, so a UTC cap here would disagree with
     * the square it fills.
     */
    echoSessionsPerDay: number
  }
  /** Bonus token at streak milestones, keyed by day count. */
  streakMilestones: Record<number, number>
  /** Daily pool, paid out after the day closes in proportion to activity. */
  pool: {
    total: number
    /** Ceiling on one user's share, as a fraction of the pool. */
    maxShareOfPool: number
    /** Accounts younger than this earn no pool share. */
    accountAgeRampUpHours: number
    /**
     * Hour of the **UTC** day at which the previous day is paid out.
     *
     * The day itself still closes at 00:00 UTC — this only says when the
     * payout runs, and the gap is deliberate. A share is a number about
     * everyone, so it cannot be computed until every writer has finished with
     * the day, and midnight UTC is exactly when the day's last messages, a
     * redeploy and the cap counters are all still settling. Four hours later
     * nothing is still moving, and the deposit lands at one predictable time
     * rather than whenever the process happened to tick past midnight.
     */
    payoutHourUtc: number
    weights: {
      mutualConversations: number
      corrections: number
      messages: number
      distinctPartners: number
    }
    /** `messages` term is clamped to this before weighting. */
    messageCountCap: number
  }
  sinks: {
    streakFreeze: number
    /** How many freezes a user may bank at once — a freeze stockpile would make the streak meaningless. */
    maxBankedStreakFreezes: number
    /**
     * Price to fill in one missed day on the activity map.
     *
     * Dearer than a freeze, which is the point of the pair: a freeze is bought
     * ahead of a day you might miss and costs you the foresight; a repair is
     * bought after one you did miss and costs nothing but tokens. Pricing the
     * retrospective one lower would make the freeze pointless.
     *
     * Read it against what a day is worth rather than against the freeze alone.
     * `messagesPerDay` caps a day's earning at 200, so this is roughly three
     * days of committed use to buy one day back — which is the ratio that keeps
     * the foresight discount worth having. At 300 it was a day and a half, and
     * a freeze at 200 was barely cheaper than simply not bothering.
     */
    dayRepair: number
    /** How far back a day can still be repaired. */
    dayRepairMaxAgeDays: number
    /**
     * Repairs allowed per calendar month.
     *
     * The cap, not the price, is what stops a balance buying a streak
     * outright: at two a month even a rich account cannot manufacture a run it
     * did not live, and the streak keeps meaning what it says.
     */
    dayRepairPerMonth: number
  }
  /**
   * v1 token balances are credited to **earned** token, divided by this.
   *
   * The two economies are not on the same scale. v1's balances run to a median
   * of 20 and a maximum of 2,277,521, while a very active day in v2 is about
   * 700 tokens — so a 1:1 credit would put the top account roughly nine years ahead
   * and freeze the all-time table permanently. Dividing by 100 leaves it about
   * 32 days ahead: still a head start, but one a new user can close.
   *
   * The cost is that everyone below 100 tokens — over half of them, since the
   * median is 20 — converts to nothing. That is accepted, because the
   * welcome-back bonus is what actually rewards a median user for returning;
   * the conversion is there to recognise the people who genuinely accumulated.
   */
  legacyTokenDivisor: number
  /** Flat bonus when a returning v1 user's profile is restored. */
  welcomeBackBonus: number
  /**
   * What a brand-new account starts with, so the token store is not inert on
   * day one. Set to the price of a streak freeze plus change: the freeze is
   * the one thing worth owning before you have earned anything, because it
   * protects the first day you miss — and buying it is how someone finds out
   * the economy is real.
   *
   * Deliberately below the cheapest cosmetic (500). A starting grant that buys
   * a frame outright would make the cheapest frame mean nothing.
   */
  signupBonus: number
  /**
   * The referral programme.
   *
   * There is no generated code: the referral code *is* the handle, because a
   * handle is already a public address (`/<handle>`), already unique, already
   * memorable enough to say out loud, and already the thing people share. A
   * second identifier would be a second thing to keep unique, a second thing
   * to reserve, and a second thing to explain.
   *
   * Deliberately absent: a per-referrer lifetime cap. "Never hard-code a
   * threshold" does not mean "invent thresholds you do not enforce" — the
   * activation gate below already charges a farmer one real conversation with
   * one real person per fake account, and a cap would buy a support surface
   * ("why did my 51st invite pay nothing") for nothing. The ledger is
   * append-only, so if one is ever needed it can be computed retroactively.
   */
  referral: {
    /**
     * Paid when the invitee is **activated** — email verified, onboarding
     * finished, and a two-way conversation with somebody other than the person
     * who invited them. Deliberately not at sign-up: an award for creating an account is an
     * award for creating accounts. Same reasoning as
     * `pool.accountAgeRampUpHours`, expressed as a person rather than a clock.
     *
     * Large next to a message's 2 because it is not a wage for an action. It
     * is what one new *user* is worth, and it is capped at one payment per
     * person for the life of both accounts.
     */
    activation: number
    /**
     * Additional, once, if that invitee ever starts a paid plan. Only on
     * `INITIAL_PURCHASE`, never on a renewal — see `processRevenueCatWebhook`.
     *
     * This does **not** break "tokens cannot be bought". Nobody can buy their
     * own: the subscriber receives zero, and the only account this moves is
     * one that spent nothing. `welcomePack.ts` still stands word for word —
     * money buys items and never token, *for the person who paid*.
     *
     * Not paid until the invitee is activated, which is the whole guard on the
     * one path where real money touches this economy: a stolen card on a
     * throwaway account would otherwise be worth this much for no human
     * effort.
     */
    subscription: number
    /**
     * Paid to the invitee themselves, once, at the same activation moment —
     * added on 5 September 2026 so that taking an invite is worth something
     * to the person who took it, not only to the person who sent it. Sized so
     * that with `signupBonus` an invited newcomer starts on `inviteeTotal`.
     * Behind the same gate as `activation`, so "nothing is paid for signing
     * up" stays true: the sign-up bonus is what signing up pays, this is what
     * writing to somebody pays.
     */
    inviteeActivation: number
    /**
     * What an invited person has once they are activated, sign-up bonus
     * included — the number the invite page quotes. Stored, like
     * `maxPerInvitee`, so the copy reads one figure and a test keeps the
     * arithmetic honest.
     */
    inviteeTotal: number
    /**
     * The most one invitee can ever earn their referrer, and the number every
     * piece of public copy quotes. Stored rather than derived so there is one
     * place the promise lives; `rules.test.ts` asserts
     * `activation + subscription === maxPerInvitee`.
     */
    maxPerInvitee: number
    /**
     * How many activations a single referrer is paid for in one calendar
     * month (UTC). Past it the invitee's own welcome still lands, but the
     * referrer's `activation` is not paid and the activation does not count
     * towards their referral gifts of Pro. Calendar rather than rolling for
     * the reason `queueReferralGifts` counts a calendar year: an operator can
     * check it with a date range, and the year's count is a sum of months.
     */
    maxActivationsPerMonth: number
  }
  /**
   * Tokens a paying Pro subscriber is given each calendar month — see the
   * `proMonthly` kind. Seven and a half freezes, three of the cheapest
   * frame; about a week and a half of days at the message cap.
   */
  proMonthly: number
  /**
   * The hourly gift in the wallet's store. Free, on request, and random: the
   * server rolls the amount from `tiers` and refuses a second claim inside
   * `cooldownMs`. The weights are shaped so that most opens give a handful
   * and the top of the range is rare — a small, frequent pleasure rather than
   * a way to earn. Its tokens count in every leaderboard period like any
   * other reward (#1758); see the `gift` kind above.
   */
  gift: {
    /** One claim per window, measured from the last successful claim. */
    cooldownMs: number
    /**
     * Weighted, inclusive integer ranges, in ascending order and contiguous.
     * Weights are relative, not percentages; `gift.test.ts` pins the shape.
     */
    tiers: readonly { weight: number; min: number; max: number }[]
    /**
     * Reserved: a ceiling on claims per UTC day. `undefined` means none, which
     * is where it starts — the cooldown alone caps a day at 24 opens.
     */
    maxClaimsPerDay?: number
  }
}

/**
 * Starting values only. The right pool size and weights can only be found with
 * real activity data, which is why every one of these is config and the ledger
 * is append-only — a recompute is always possible.
 *
 * These are visible to anyone reading this public repository. That is fine:
 * every rule here is enforced server-side with atomic writes and a unique
 * `{userId, kind, refId}` ledger index, not by being secret.
 */
export const TOKEN_RULES: TokenRules = {
  award: {
    message: 1,
    // Weighted above messages on purpose: teaching is the behaviour worth paying for.
    correction: 10,
    // The same as a correction, because it is the same act in a different
    // medium: somebody spending their own time on a stranger's sentence.
    pronunciation: 10,
    mutualConversation: 15,
    /*
     * Five, against a message's one and a correction's ten. Reviewing is
     * worth paying for — in a cold start it is the one kind of practice that
     * does not need somebody else awake — but it is done alone, so it sits
     * below the two acts that need another person.
     */
    echoSession: 5,
  },
  caps: {
    /*
     * Two hundred, not a hundred: it moved with `award.message` going from 2
     * to 1, so a day at the cap is still worth 200 token and every price
     * quoted in days means what it always did — a freeze is a day, a repair
     * three. The cap is on *token earned*, and halving the rate without
     * doubling the count would have silently repriced the whole shop.
     *
     * `messagesPerPartnerPerDay` doubled with it, so the ceiling still takes
     * four partners to reach. The two caps are a ratio, not two numbers:
     * moving one alone changes how many people you have to be talking to
     * before the day's ceiling is even reachable, which is a different rule
     * from how much a day is worth.
     */
    messagesPerDay: 200,
    /*
     * Sixty, holding the 200/60 ratio that 100/30 had: four partners to reach
     * a full day. It is the anti-farming number — a pair typing at each other
     * all day still stops earning at the same fraction of the ceiling they
     * always did.
     */
    messagesPerPartnerPerDay: 60,
    /*
     * Ten: a hundred token from one person's sentences a day, half a day at
     * the message cap. That keeps the ratio the message caps hold — one
     * partner can never be worth a whole day's ceiling — while leaving a real
     * lesson untouched: ten sentences of one person put right in a day is
     * a lot of teaching, and an eleventh still sends and still counts in the
     * thread, it just does not pay.
     */
    correctionsPerPartnerPerDay: 10,
    // Twenty-five token a day at the top, an eighth of the message cap.
    echoSessionsPerDay: 5,
  },
  /*
   * Every payout here must be **distinct**. `streakMilestoneDates` dates a
   * badge by mapping a ledger row's amount back to the milestone that paid it,
   * because the row records the day and the amount but not which milestone it
   * was for. Two milestones sharing an amount would silently attribute both to
   * the earlier row. `badges.test.ts` holds the rule.
   */
  streakMilestones: {
    7: 50,
    30: 250,
    100: 1000,
    180: 1500,
    365: 5000,
    730: 12_000,
    1095: 25_000,
  },
  pool: {
    /*
     * Halved from 10,000. With `maxShareOfPool` left at 5% this is what sets
     * the number that actually binds at this population: the most one person
     * can take out of a day is now 250 rather than 500. The fraction stayed
     * put on purpose — it is the shape of the split, and moving both at once
     * would have changed how many people a day needs before the cap stops
     * flattening everyone onto it (still 1 / 0.05 = 20).
     */
    total: 5_000,
    maxShareOfPool: 0.05,
    accountAgeRampUpHours: 24,
    payoutHourUtc: 4,
    weights: {
      mutualConversations: 5,
      corrections: 3,
      messages: 1,
      distinctPartners: 4,
    },
    messageCountCap: 50,
  },
  sinks: {
    streakFreeze: 200,
    maxBankedStreakFreezes: 2,
    dayRepair: 600,
    dayRepairMaxAgeDays: 14,
    dayRepairPerMonth: 2,
  },
  legacyTokenDivisor: 100,
  welcomeBackBonus: 250,
  signupBonus: 250,
  referral: {
    activation: 1000,
    subscription: 4000,
    inviteeActivation: 750,
    inviteeTotal: 1000,
    maxPerInvitee: 5000,
    maxActivationsPerMonth: 10,
  },
  proMonthly: 1500,
  gift: {
    cooldownMs: 60 * 60 * 1000,
    /*
     * Roughly 11 token per open on average, and nine opens in ten give 30 or
     * fewer. The ceiling for somebody opening every hour of the day is about
     * 270 — beside the 200 a day that messages pay at their cap, so the gift
     * cannot out-earn practising by much even for the most devoted opener.
     *
     * That comparison is the reason `messagesPerDay` doubled when
     * `award.message` halved: leaving it at 100 would have left this box
     * paying 2.7× a full day of writing, which inverts the one incentive the
     * economy is shaped around.
     */
    tiers: [
      { weight: 350, min: 0, max: 0 }, // 35.0 % — empty
      { weight: 350, min: 1, max: 10 }, // 35.0 %
      { weight: 230, min: 11, max: 30 }, // 23.0 %
      { weight: 50, min: 31, max: 60 }, //  5.0 %
      { weight: 15, min: 61, max: 120 }, //  1.5 %
      { weight: 4, min: 121, max: 200 }, //  0.4 %
      { weight: 1, min: 201, max: 250 }, //  0.1 %
    ],
  },
}

export interface ActivityCounters {
  mutualConversations: number
  corrections: number
  messages: number
  distinctPartners: number
}

/** Pure, so the cron and its test compute the identical number. */
export function activityScore(counters: ActivityCounters, rules: TokenRules = TOKEN_RULES): number {
  const { weights, messageCountCap } = rules.pool
  return (
    weights.mutualConversations * counters.mutualConversations +
    weights.corrections * counters.corrections +
    weights.messages * Math.min(counters.messages, messageCountCap) +
    weights.distinctPartners * counters.distinctPartners
  )
}

/**
 * Share of the daily pool for one user, floored to a whole number and clamped
 * to `maxShareOfPool`. Returns 0 when nobody was active, so a quiet day
 * distributes nothing rather than dividing by zero.
 */
export function poolShare(
  score: number,
  totalScore: number,
  rules: TokenRules = TOKEN_RULES,
): number {
  if (totalScore <= 0 || score <= 0) return 0
  const { total, maxShareOfPool } = rules.pool
  return Math.floor(Math.min(total * (score / totalScore), total * maxShareOfPool))
}

/**
 * The most recent day whose payout window has opened, as a day key.
 *
 * A day closes at 00:00 UTC but is not paid until `pool.payoutHourUtc` that
 * morning, so between midnight and the payout hour the newest payable day is
 * the one before yesterday. Pure, so the scheduler and its test agree on the
 * boundary rather than each computing it.
 */
export function newestPayableDay(now: Date, rules: TokenRules = TOKEN_RULES): string {
  const today = utcDayKey(now)
  return shiftDayKey(today, now.getUTCHours() >= rules.pool.payoutHourUtc ? -1 : -2)
}

/**
 * When the account's *first* pool share can land, as a UTC instant — or null
 * once one already has.
 *
 * Two rules stack, and the app has to state their combination rather than
 * either half. A day is paid at `pool.payoutHourUtc` the morning after it
 * closes, and an account younger than `pool.accountAgeRampUpHours` at that
 * close earns nothing for it. So an account created today (UTC) is not paid
 * for today at all: its first payable day is tomorrow, settled the morning
 * after that.
 *
 * This exists because "No share yet" was indistinguishable from a broken
 * feature. Somebody who signed up, sent messages and got replies had done
 * everything the screen asks for and was told nothing had happened — which is
 * true, correct, and reads exactly like a bug.
 */
export function firstPayoutAt(
  createdAt: Date,
  now: Date,
  rules: TokenRules = TOKEN_RULES,
): Date | null {
  const rampUpMs = rules.pool.accountAgeRampUpHours * 60 * 60 * 1000

  /** Midnight UTC at the end of `day` — the instant its activity is final. */
  const closeOf = (day: string): number => Date.parse(`${shiftDayKey(day, 1)}T00:00:00.000Z`)

  // Walk forward from today to the first day that both closes after the
  // ramp-up has elapsed and is settled in the future. Two steps is always
  // enough: today fails only on the ramp-up, and tomorrow's close is a further
  // 24 hours out, which is the ramp-up's own length.
  for (let ahead = 0; ahead <= 2; ahead++) {
    const day = shiftDayKey(utcDayKey(now), ahead)
    if (closeOf(day) - createdAt.getTime() < rampUpMs) continue
    const paidAt = closeOf(day) + rules.pool.payoutHourUtc * 60 * 60 * 1000
    if (paidAt > now.getTime()) return new Date(paidAt)
  }
  return null
}

/**
 * The UTC day a ledger row belongs to *for the reader*.
 *
 * Every other kind is filed on the day it was written, but a pool share is
 * written at the instant its day closes — `dayCloseAt(D)` is `D+1T00:00Z`, so
 * `entry.day` for a pool award is already the day *after* the one it rewards.
 * The history has to show it against the day that earned it, which `refId`
 * holds. Shared because the aggregation and its test must agree.
 */
export function earnedDayOf(entry: { kind: TokenKind; day: string; refId?: string }): string {
  return entry.kind === 'dailyPool' && entry.refId ? entry.refId : entry.day
}

/**
 * How long a user must wait before changing their timezone again.
 *
 * The streak runs on the user's local day, so an unrestricted timezone field
 * is a streak-repair button: set the clock back a day, act, and a broken
 * streak looks continuous. Seven days is long enough that real travel is
 * unaffected in practice and short enough that a genuine relocation isn't
 * stuck for a month.
 */
export const TIMEZONE_UPDATE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000

export function streakMilestoneBonus(day: number, rules: TokenRules = TOKEN_RULES): number {
  return rules.streakMilestones[day] ?? 0
}

/** `GET /me/tokens` — the user's own totals, streak and today's live counters. */
export const tokenSummarySchema = z.object({
  streak: z.object({
    current: z.number().int(),
    longest: z.number().int(),
    lastQualifiedDay: z.string().nullable(),
    /** True when today has already been credited — drives the "send 1 message" nudge. */
    qualifiedToday: z.boolean(),
    /**
     * The milestones whose gift of Pro this account would still be given
     * (`PRO_GIFT_RULES.streak`), by day count.
     *
     * The streak screen's ladder names the Pro beside a rung only when it is
     * listed here. The tokens of a milestone are paid every time a run reaches
     * it; its Pro is given once in an account's life, and never to a lifetime
     * plan (`grantProGift` skips those). Without this the ladder would promise a
     * second week of Pro to everybody who reached seven days once before.
     *
     * Optional because an older API sends none, which the app reads as no Pro
     * on any rung — the understatement, never the false promise.
     */
    proGiftRungs: z.array(z.number().int()).optional(),
  }),
  tokens: z.object({
    all: z.number().int(),
    year: z.number().int(),
    month: z.number().int(),
    week: z.number().int(),
  }),
  wallet: walletSchema,
  today: z.object({
    /** UTC day, matching the ledger buckets and the pool cron — not the local streak day. */
    day: z.string(),
    messages: z.number().int(),
    corrections: z.number().int(),
    mutualConversations: z.number().int(),
    distinctPartners: z.number().int(),
    /** Provisional; the real share is only known when the pool closes the day. */
    activityScore: z.number(),
  }),
  /**
   * The pool as the app is allowed to state it: how busy today is, and what the
   * last closed day actually paid this user.
   *
   * There is deliberately **no** projected share for today. The obvious card
   * draws one — score over everyone's score, live — but that number is a
   * promise the cron will not keep: it moves all day as other people act, it
   * ignores the eligibility the payout applies at day close, and an account
   * inside `accountAgeRampUpHours` would watch a share climb all day and be
   * paid nothing. `lastPayout` is a number that already happened.
   */
  pool: z.object({
    /** Users with a positive activity score so far today. */
    activeToday: z.number().int(),
    /**
     * The most recent pool share credited to this user, and the day it was
     * earned for — not the day it was paid. Null until the first payout lands,
     * which for a new account is the morning after their first active day.
     */
    lastPayout: z
      .object({
        day: z.string(),
        amount: z.number().int(),
        /** How many people that day's run paid. Absent when the run record is gone. */
        participants: z.number().int().optional(),
      })
      .nullable(),
  }),
  /**
   * All-time counts that are not token totals.
   *
   * Corrections are counted from the ledger rather than kept on the profile:
   * the same reasoning as the note on `getTokenSummary` — a denormalized copy
   * of a number written from several code paths is a drift generator, and the
   * `{userId, kind}` index prefix already makes the count a single scan.
   */
  lifetime: z.object({
    corrections: z.number().int(),
    /**
     * Posts up, not hidden — the other half of the Me tab's feed tile. Kept
     * apart from `corrections`, which badges read as a count of teaching.
     * Optional because an API older than it leaves it out.
     */
    posts: z.number().int().optional(),
  }),
  /**
   * The seven days ending on the reader's own today, oldest first, for the
   * profile chart — their calendar on both counts: which days, and what each
   * one holds. A day here is their midnight to their midnight, so it does not
   * line up with `today` above, which is and stays the pool's UTC day.
   *
   * Always exactly seven entries: a day with no activity is a zero row rather
   * than a gap, so the client can index by position instead of matching dates,
   * and a quiet Tuesday draws as a short bar rather than shifting the week.
   */
  week: z
    .array(
      z.object({
        day: z.string(),
        messages: z.number().int(),
        corrections: z.number().int(),
      }),
    )
    .length(7),
  /**
   * Present only while the account is in its first week (`isInFirstWeek`),
   * and the one thing the Me tab's first-week checklist cannot read off
   * anything else it fetches: whether anybody has corrected this person yet —
   * a sentence of theirs in a thread, or one of their posts. Every other step
   * on that list is already in a response the app makes.
   *
   * Only asked inside the week, which is what keeps it cheap: a week-old
   * account has written little, so the lookup is bounded by how little.
   * Optional, so a client newer than its API keeps parsing the summary — the
   * checklist simply does not show — and an older client ignores it.
   */
  firstWeek: z.object({ corrected: z.boolean() }).optional(),
})
export type TokenSummary = z.infer<typeof tokenSummarySchema>

/**
 * token credited for a v1 token balance. Floors, so anything under the divisor
 * converts to nothing and — since `awardTokens` writes no row for a zero amount —
 * leaves no ledger entry at all rather than a meaningless one.
 */
export function convertLegacyTokens(balance: number, rules: TokenRules = TOKEN_RULES): number {
  if (!Number.isFinite(balance) || balance <= 0) return 0
  return Math.floor(balance / rules.legacyTokenDivisor)
}

/** `GET /me/activity` — an inclusive local-day range. */
/** How many days of history one page of `GET /me/tokens/history` returns. */
export const TOKEN_HISTORY_PAGE_DAYS = 30

export const tokenHistoryDaySchema = z.object({
  /**
   * The UTC day this row is filed under — the day the token was *earned for*,
   * which for a pool share is the day it rewards rather than the morning it
   * was credited. See `earnedDayOf`.
   */
  day: z.string(),
  /** Sum of everything credited that day. */
  earned: z.number().int(),
  /** Sum of everything spent that day, as a positive number. */
  spent: z.number().int(),
  /**
   * Per-kind totals, signed the way the ledger stores them, so `spend` is
   * negative. Only kinds that moved appear — a day with no corrections has no
   * `correction` entry rather than a zero one, so the client can render the
   * list without filtering.
   */
  breakdown: z.array(z.object({ kind: tokenKindSchema, amount: z.number().int() })),
})
export type TokenHistoryDay = z.infer<typeof tokenHistoryDaySchema>

export const tokenHistorySchema = z.object({
  /** Newest day first. */
  days: z.array(tokenHistoryDaySchema),
  /**
   * Pass as `before` to get the next page, or null at the end. A day key
   * rather than an offset: the ledger is append-only and pages are read
   * newest-first, so a cursor cannot be shifted by a write landing mid-scroll.
   */
  nextCursor: z.string().nullable(),
})
export type TokenHistory = z.infer<typeof tokenHistorySchema>

export const tokenHistoryQuerySchema = z.object({
  /** Exclusive upper bound, as a day key. */
  before: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
})

/**
 * The furthest back `GET /me/activity` will look.
 *
 * The range is caller-supplied and was never bounded, while the client carried
 * a comment saying the server clamped it. A little over the half-year the map
 * draws, so the map keeps working and a request for a decade does not.
 */
export const ACTIVITY_MAX_RANGE_DAYS = 400

export const activityRangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

/**
 * `POST /me/activity/repair`.
 *
 * The day is in the body rather than the path, matching `/me/wallet/purchase`:
 * path params are not zod-validated anywhere in this API, and a spend is not
 * the place to start trusting one.
 */
export const repairDaySchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

/**
 * The streak that a set of filled days implies, counting back from today.
 *
 * In shared because both sides need the same answer for different reasons: the
 * server writes it after a repair, and the client has to *predict* it before
 * one, to say what the purchase will do. Two implementations of this would be
 * two different promises.
 *
 * Yesterday is where an unfinished today starts from — a user who has not sent
 * anything yet today still has the run that ended yesterday.
 */
/**
 * Whether a missed day is still inside the window a repair can reach.
 *
 * Two dates and nothing else. It used to take a timezone and a clock as well,
 * and derive today from them — but every caller already knows what today is,
 * because everything else about a streak is keyed on that same day string. The
 * extra arguments were a second way to compute the same answer, which is a
 * second way to get it wrong.
 *
 * `firstDay` is the account's creation day, keyed in the same zone as
 * `today` — `localDayKey(createdAt, timezone)`.
 */
export function isRepairable(day: string, today: string, firstDay?: string | null): boolean {
  // Today is earned rather than bought, and tomorrow has not happened.
  if (day >= today) return false
  /*
   * Nor the days before the account existed. A repair buys back a day that
   * could have been kept, and nobody could have kept a day they had no
   * account on — without this, a week-old account was sold the fortnight
   * window whole. Optional so a caller with no creation day refuses nothing
   * more than it did; the server always passes it.
   */
  if (firstDay && day < firstDay) return false
  return day >= shiftDayKey(today, -TOKEN_RULES.sinks.dayRepairMaxAgeDays)
}

export function streakFromDays(days: Set<string>, today: string): number {
  let cursor = streakHeadDay(days, today)
  if (cursor === null) return 0
  let length = 0
  while (days.has(cursor)) {
    length++
    cursor = shiftDayKey(cursor, -1)
  }
  return length
}

/**
 * The newest day of the run `streakFromDays` counts, or `null` when there is no
 * run at all.
 *
 * This is what `streak.lastQualifiedDay` has to become after a repair, and it
 * shares the "yesterday is where an unfinished today starts from" rule above by
 * construction rather than by being written out twice. Getting the two out of
 * step is not a cosmetic bug: `recordQualifyingAction` reads
 * `lastQualifiedDay` to decide both whether the streak continues and whether a
 * banked freeze is owed, so a stale value silently undoes a purchase.
 */
export function streakHeadDay(days: Set<string>, today: string): string | null {
  const head = days.has(today) ? today : shiftDayKey(today, -1)
  return days.has(head) ? head : null
}

/**
 * `POST /me/check-in` — what opening the app does to the streak.
 *
 * `milestoneXp` is here and is always `0`, rather than being left out: a client
 * reading the same shape from a check-in and from a message would otherwise
 * have to know which one it asked for to know whether a bonus is missing or
 * simply absent.
 */
export const checkInResultSchema = z.object({
  current: z.number().int().nonnegative(),
  longest: z.number().int().nonnegative(),
  lastQualifiedDay: z.string(),
  /** True only for the first check-in of a day that nothing else had credited. */
  advanced: z.boolean(),
  /** True when a banked freeze was spent to bridge yesterday's gap. */
  freezeUsed: z.boolean(),
})
export type CheckInResult = z.infer<typeof checkInResultSchema>

/**
 * What one real action did to the streak, as the response of that action
 * reports it: the check-in's fields plus `milestoneXp`, the token paid for
 * crossing a milestone with this action.
 */
export const streakAwardSchema = z.object({
  current: z.number().int().nonnegative(),
  longest: z.number().int().nonnegative(),
  lastQualifiedDay: z.string(),
  /** True only for the action that actually credited today. */
  advanced: z.boolean(),
  /** Token paid for crossing a milestone with this action; 0 otherwise. */
  milestoneXp: z.number().int().nonnegative(),
  /** True when a banked freeze was spent to bridge a single missed day. */
  freezeUsed: z.boolean(),
})
export type StreakAward = z.infer<typeof streakAwardSchema>

/**
 * What a send earned, answered with the send and never stored on the message.
 *
 * On the socket it is `award` in the ack, a sibling of `data`: `data` is the
 * message view the echo carries too, the sender draws from whichever of the two
 * arrives first, and a reward inside it would be cached and replayed as if it
 * had just happened. Over REST it is an `award` key on the response body.
 *
 * Optional wherever it appears: a send answered from its retry key was paid by
 * the first attempt, and the second reports nothing rather than computing the
 * payout again.
 */
export const sendAwardSchema = z.object({
  /** Token credited to the sender for this send, milestone and mutual bonus included. */
  tokens: z.number().int().nonnegative(),
  /** Null when the thread is outside the economy (an official account's). */
  streak: streakAwardSchema.nullable(),
  /**
   * True when this send crossed a cap: the daily or per-partner message cap
   * for a message, the per-partner correction cap for a correction.
   */
  capped: z.boolean(),
})
export type SendAward = z.infer<typeof sendAwardSchema>
