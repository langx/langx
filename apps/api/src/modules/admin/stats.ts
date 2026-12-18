import {
  shiftDayKey,
  utcDayKey,
  type AdminMemberSegment,
  type AppConfig,
  type PublicStats,
} from '@langx/shared'
import type { Db, Document } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { getAppConfig } from '../appConfig/appConfig'
import { readJobHealth, type JobHealth } from './jobHealth'
import { countDeletionReasons, type DeletionReasonCount } from '../account/deletionFeedback'
import { countActiveToday } from '../tokens/dailyActivity'
import { DAILY_POOL_JOB, type JobRun, type PoolResult } from '../tokens/pool'
import { WINDOW_DAYS, readPublicStats } from '../insight/publicStats'
import type { EmailSuppression } from '../notifications/suppressions'
import type { Profile } from '../profiles/profiles'

/**
 * The numbers the operator panel opens on.
 *
 * **Separate from `insight/publicStats.ts` on purpose, and nothing here may
 * move there.** That module is served unauthenticated from `/public/stats` to
 * anybody who asks, and `docs/insight.md` draws the line it lives behind:
 * members, messages, corrections, languages and streaks are publishable;
 * revenue, subscriptions, plan mix, conversion and retention are not. This is
 * the private half. It *reads* the public one rather than recomputing it —
 * that function already caches for ten minutes and already runs the three
 * expensive scans.
 *
 * What is here was chosen by what it costs. Totals come from
 * `estimatedDocumentCount`, which reads collection metadata rather than
 * counting; daily grain comes from `dailyActivity` and `tokenLedger`, both of
 * which have a bare `day` index; the pool's history is one keyed `jobRuns`
 * read per day. What is deliberately absent is "messages / conversations /
 * subscriptions / referrals in the last seven days": none of those
 * collections has a bare `createdAt` index, so each would be a collection
 * scan on every open of the dashboard, and this is a screen that gets opened.
 */

/**
 * ## One clock: UTC
 *
 * Every day on this panel is a UTC day. Most of what it reads is stored on
 * that clock already — `dailyActivity`, `assistantUsage`, the ledger's `day`
 * and the pool are all keyed by a UTC day — and the public page it reads from
 * is UTC by necessity. Cutting the rest in the reader's own zone made the
 * screen a mix of two clocks that had to be labelled apart; one standard clock
 * for every number means any two of them can be compared as they stand.
 */

/**
 * How far back the pool is looked for. Everything else on the dashboard runs
 * over the public module's `WINDOW_DAYS`.
 */
export const STATS_DAYS = 7

/**
 * Long enough that opening the panel twice does not recompute, short enough
 * that "how many signed up today" is worth reading. The public stats behind it
 * keep their own ten-minute memory.
 */
export const ADMIN_STATS_TTL_MS = 60 * 1000

export interface DayCount {
  day: string
  count: number
}

export interface AdminStats {
  generatedAt: string
  queue: {
    reports: number
    appeals: number
    feedback: number
    /** Moderators' decisions no operator has reviewed yet. */
    modActions: number
  }
  audience: {
    /** Metadata counts, not scans — close enough for a headline, free to read. */
    profiles: number
    messages: number
    activeToday: number
    activeDaily: DayCount[]
    seenLastMonth: number
    joinedToday: number
    joinedLastMonth: number
    builds: { platform: string; version: string; count: number }[]
  }
  money: {
    /**
     * `gifted` and `trial` are the parts of `pro` nobody pays for yet: lifetime
     * grants and gifts, and free weeks still running. They do not overlap.
     */
    tiers: { total: number; pro: number; gifted: number; trial: number; free: number }
    pool: PoolResult | null
    tokensDaily: DayCount[]
  }
  system: {
    jobs: JobHealth[]
    suppressions: { total: number; unsubscribed: number; bounced: number; complained: number }
    purge: { accounts: number; analytics: number }
    /** Why purged accounts said they left, every reason listed, zeroes included. */
    leaving: DeletionReasonCount[]
    assistantCallsToday: number
    campaigns: { id: string; status: string; sent: number; total: number }[]
    config: AppConfig
  }
  public: PublicStats
}

let memory: { at: number; stats: AdminStats } | null = null

export async function readAdminStats(db: Db, now: Date = new Date()): Promise<AdminStats> {
  if (memory && now.getTime() - memory.at < ADMIN_STATS_TTL_MS) return memory.stats
  const stats = await computeAdminStats(db, now)
  memory = { at: now.getTime(), stats }
  return stats
}

/** For the tests, and for anything that has just written what it wants to read. */
export function forgetAdminStats(): void {
  memory = null
}

async function computeAdminStats(db: Db, now: Date): Promise<AdminStats> {
  const today = utcDayKey(now)
  // The strips and the counts run over the same month as the three charts from
  // the public module rather than over the week: a week was too short to show
  // a trend.
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) => shiftDayKey(today, -i)).reverse()
  const monthAgo = new Date(now.getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000)

  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const midnight = new Date(`${today}T00:00:00.000Z`)

  const [
    reports,
    appeals,
    feedback,
    modActions,
    profileCount,
    messageCount,
    activeDaily,
    seenLastMonth,
    joinedToday,
    joinedLastMonth,
    builds,
    tiers,
    pool,
    tokensDaily,
    jobs,
    suppressions,
    purgeAccounts,
    purgeAnalytics,
    leaving,
    assistantCallsToday,
    campaigns,
    config,
    publicStats,
  ] = await Promise.all([
    db.collection(COLLECTIONS.reports).countDocuments({ status: { $in: ['open', 'reviewing'] } }),
    profiles.countDocuments({
      'suspension.appeal.at': { $exists: true },
      'suspension.appeal.decidedAt': { $exists: false },
    }),
    db.collection(COLLECTIONS.feedback).countDocuments({ status: 'open' }),
    db.collection(COLLECTIONS.moderatorActions).countDocuments({ 'review.status': null }),
    profiles.estimatedDocumentCount(),
    db.collection(COLLECTIONS.messages).estimatedDocumentCount(),
    Promise.all(
      days.map(async (day) => ({
        day,
        count: await countActiveToday(db, new Date(`${day}T12:00:00.000Z`)),
      })),
    ),
    profiles.countDocuments({ 'stats.lastActiveAt': { $gte: monthAgo } }),
    profiles.countDocuments({ createdAt: { $gte: midnight }, guest: { $exists: false } }),
    profiles.countDocuments({ createdAt: { $gte: monthAgo }, guest: { $exists: false } }),
    countBuilds(db),
    countTiers(db, now),
    lastPool(db, today),
    tokensPerDay(db, days),
    readJobHealth(db),
    countSuppressions(db),
    profiles.countDocuments({ deletedAt: { $exists: true } }),
    db.collection(COLLECTIONS.analyticsDeletions).countDocuments({}),
    countDeletionReasons(db, now),
    assistantCalls(db, today),
    listCampaignProgress(db),
    getAppConfig(db),
    readPublicStats(db, now),
  ])

  return {
    generatedAt: now.toISOString(),
    queue: { reports, appeals, feedback, modActions },
    audience: {
      profiles: profileCount,
      messages: messageCount,
      activeToday: activeDaily[activeDaily.length - 1]?.count ?? 0,
      activeDaily,
      seenLastMonth,
      joinedToday,
      joinedLastMonth,
      builds,
    },
    money: { tiers, pool, tokensDaily },
    system: {
      jobs,
      suppressions,
      purge: { accounts: purgeAccounts, analytics: purgeAnalytics },
      leaving,
      assistantCallsToday,
      campaigns,
      config,
    },
    public: publicStats,
  }
}

/** The plan mix, live rather than ever-sold — see `memberSegmentFilter`. */
async function countTiers(db: Db, now: Date): Promise<AdminStats['money']['tiers']> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const count = (segment: AdminMemberSegment) =>
    profiles.countDocuments(memberSegmentFilter(segment, now))
  const [total, pro, gifted, trial] = await Promise.all([
    count('all'),
    count('pro'),
    count('gifted'),
    count('trial'),
  ])
  return { total, pro, gifted, trial, free: total - pro }
}

/** Where an entitlement nobody pays for is recorded — see `revenueCatClient`. */
export const GIFT_STORES = ['promotional', 'gift'] as const

/** Accounts a person can be behind: not a guest, not deleted. */
const MEMBER_FILTER: Document = { guest: { $exists: false }, deletedAt: { $exists: false } }

/**
 * Who one tile of the money row counts — and, through `listMembers`, who the
 * list behind it shows. One function for both is the whole guarantee that
 * tapping a number opens that many people.
 *
 * - **trial** is Pro on a store's free week: it has not been paid for and may
 *   never be. Gifts are excluded so the two can be subtracted from `pro`
 *   without counting anyone twice. An entitlement with no `periodType`
 *   (written before it was recorded) counts as paid — the only error
 *   available, and one that shrinks as those renew.
 * - **paid** is spelled out rather than left as `pro − gifted − trial`, so it
 *   can be listed; its two clauses are exactly that subtraction. `$nin` and
 *   `$ne` both match an absent field, as the subtraction does.
 * - **free** is every member the `pro` clause does not hold, which is the
 *   tile's `total − pro`.
 */
export function memberSegmentFilter(segment: AdminMemberSegment, now: Date): Document {
  const notGift = { 'entitlement.store': { $nin: [...GIFT_STORES] } }
  switch (segment) {
    case 'all':
      return MEMBER_FILTER
    case 'pro':
      return { ...MEMBER_FILTER, ...holdsLivePro(now) }
    case 'gifted':
      return {
        ...MEMBER_FILTER,
        ...holdsLivePro(now),
        'entitlement.store': { $in: [...GIFT_STORES] },
      }
    case 'trial':
      return {
        ...MEMBER_FILTER,
        ...holdsLivePro(now),
        ...notGift,
        'entitlement.periodType': 'trial',
      }
    case 'paid':
      return {
        ...MEMBER_FILTER,
        ...holdsLivePro(now),
        ...notGift,
        'entitlement.periodType': { $ne: 'trial' },
      }
    case 'free':
      return { ...MEMBER_FILTER, $nor: [holdsLivePro(now)] }
  }
}

/**
 * A Pro entitlement that has not lapsed. `live` is the same expression
 * `scripts/count-paid-subscribers.ts` uses: no expiry, or one that has not
 * passed yet. A lapsed Pro is a free account with a row about last month in it.
 */
function holdsLivePro(now: Date): Document {
  return {
    // Both spellings until `scripts/merge-pro-tiers.ts` has run: `pro_plus`
    // is the retired Polyglot, and it is Pro.
    'entitlement.tier': { $in: ['pro', 'pro_plus'] },
    $or: [
      { 'entitlement.expiresAt': { $exists: false } },
      { 'entitlement.expiresAt': { $gt: now } },
    ],
  }
}

/** Which builds people are actually on — see `Profile.stats.appVersion`. */
async function countBuilds(db: Db): Promise<AdminStats['audience']['builds']> {
  return db
    .collection<Profile>(COLLECTIONS.profiles)
    .aggregate<{ platform: string; version: string; count: number }>([
      { $match: { 'stats.appVersion': { $exists: true } } },
      {
        $group: {
          _id: { platform: '$stats.appPlatform', version: '$stats.appVersion' },
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          platform: '$_id.platform',
          version: '$_id.version',
          count: 1,
        },
      },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ])
    .toArray()
}

/**
 * Yesterday's pool, or the newest one that actually ran.
 *
 * One keyed read per day against `jobRuns`'s unique `{job, periodKey}`. The
 * run record is operational rather than ledger — it can be absent for a day
 * nobody paid — so this walks back until it finds one, and gives up rather
 * than scanning.
 */
async function lastPool(db: Db, today: string): Promise<PoolResult | null> {
  const runs = db.collection<JobRun>(COLLECTIONS.jobRuns)
  for (let back = 1; back <= STATS_DAYS; back++) {
    const run = await runs.findOne({ job: DAILY_POOL_JOB, periodKey: shiftDayKey(today, -back) })
    if (run?.result) return run.result
  }
  return null
}

/**
 * Tokens awarded per day. The ledger's `day` is the UTC day the row was
 * written on, and it has a bare index, so this is a keyed read.
 */
async function tokensPerDay(db: Db, days: string[]): Promise<DayCount[]> {
  const rows = await db
    .collection(COLLECTIONS.tokenLedger)
    .aggregate<{ _id: string; count: number }>([
      { $match: { day: { $in: days } } },
      { $group: { _id: '$day', count: { $sum: '$amount' } } },
    ])
    .toArray()
  const byDay = new Map(rows.map((row) => [row._id, row.count]))
  // Zeros included: a chart needs the gaps, and a missing day reads as missing
  // data rather than as a quiet one.
  return days.map((day) => ({ day, count: byDay.get(day) ?? 0 }))
}

async function countSuppressions(db: Db): Promise<AdminStats['system']['suppressions']> {
  const rows = await db
    .collection<EmailSuppression>(COLLECTIONS.emailSuppressions)
    .aggregate<{ _id: string; count: number }>([{ $group: { _id: '$reason', count: { $sum: 1 } } }])
    .toArray()
  const of = (reason: string) => rows.find((row) => row._id === reason)?.count ?? 0
  return {
    total: rows.reduce((sum, row) => sum + row.count, 0),
    unsubscribed: of('unsubscribed'),
    bounced: of('bounced'),
    complained: of('complained'),
  }
}

async function assistantCalls(db: Db, today: string): Promise<number> {
  const usage = await db
    .collection<{ _id: string; calls: number }>(COLLECTIONS.assistantUsage)
    .findOne({ _id: today })
  return usage?.calls ?? 0
}

/** Email campaigns that are not finished, so a stuck drip is visible. */
async function listCampaignProgress(db: Db): Promise<AdminStats['system']['campaigns']> {
  const rows = await db
    .collection<{ _id: string; status: string; sent?: number; total?: number }>(
      COLLECTIONS.campaignQueue,
    )
    .find({ status: { $ne: 'done' } })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray()
  return rows.map((row) => ({
    id: row._id,
    status: row.status,
    sent: row.sent ?? 0,
    total: row.total ?? 0,
  }))
}
