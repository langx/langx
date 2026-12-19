import {
  APP_PLATFORM_HEADER,
  APP_VERSION_HEADER,
  BOUNTY_MIN,
  DEFAULT_APP_CONFIG,
  ERROR_CODES,
  REPORTS_TO_FREEZE_XP,
  ADMIN_TOKEN_GIFT_MAX,
  SUSPENSION_FOREVER,
  type AppConfig,
  type AppConfigResponse,
} from '@langx/shared'
import type { FastifyInstance } from 'fastify'
import { ObjectId } from 'mongodb'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import { createAuth } from '../auth'
import { connectToDatabase, type DbHandle } from '../db/client'
import { COLLECTIONS } from '../db/collections'
import { ensureIndexes } from '../db/indexes'
import { loadEnv } from '../env'
import { createRevenueCatClientFromEnv } from '../modules/billing/createRevenueCatClient'
import { withJobHealth, type JobHealth } from '../modules/admin/jobHealth'
import { verifyBountyToken } from '../email/bountyToken'
import { signReviewToken } from '../email/reviewToken'
import {
  PULSE_POINTS,
  PULSE_SLOT_MS,
  countOnline,
  listOnline,
  readAdminPulse,
  recordPresenceSample,
  type AdminPulse,
} from '../modules/admin/pulse'
import { forgetAdminStats, readAdminStats, type AdminStats } from '../modules/admin/stats'
import { resetPublicStatsCache } from '../modules/insight/publicStats'
import type { Message } from '../modules/chat/conversations'
import type { Profile } from '../modules/profiles/profiles'
import { ensureOfficialAccounts } from '../modules/official/accounts'
import { createStorageProvider } from '../storage/createStorageProvider'
import { CapturingEmailSender, signUpAndSignIn, type SignedUpUser } from '../testSupport/authFlow'
import { createTranslationProvider } from '../translation/createTranslationProvider'

const PASSWORD = 'correct horse battery staple'
/** Where our own files live, as far as `assertOwnBucket` is concerned. */
const MEDIA_BASE = 'https://media.example.com'

describe('the operator panel', () => {
  let replSet: MongoMemoryReplSet
  let handle: DbHandle
  let app: FastifyInstance
  let emailSender: CapturingEmailSender
  let seq = 0

  async function newUser(): Promise<SignedUpUser> {
    seq++
    const user = await signUpAndSignIn(app, emailSender, {
      email: `admin-${seq}@example.com`,
      password: PASSWORD,
      name: 'Test',
    })
    const response = await app.inject({
      method: 'POST',
      url: '/profiles',
      headers: { cookie: user.cookie },
      payload: {
        handle: `adminuser${seq}`,
        displayName: `User ${seq}`,
        birthDate: '1995-06-15',
        gender: 'undisclosed',
        nativeLanguages: [{ code: 'tr' }],
        learning: [{ code: 'en', level: 'intermediate', priority: 1 }],
      },
    })
    if (response.statusCode !== 201) {
      throw new Error(`onboarding failed (${response.statusCode}): ${response.body}`)
    }
    return user
  }

  const profiles = () => handle.db.collection<Profile>(COLLECTIONS.profiles)

  async function makeAdmin(user: SignedUpUser): Promise<void> {
    await profiles().updateOne({ _id: user.userId }, { $set: { admin: true } })
  }

  // Always a payload, even an empty one: a conditional spread makes `inject`
  // resolve to a union of its overloads, and `.json<T>()` on that union is an
  // error type rather than a response. The routes with no body schema ignore it.
  const post = (user: SignedUpUser, url: string, payload: unknown = {}) =>
    app.inject({
      method: 'POST',
      url,
      headers: { cookie: user.cookie },
      payload: payload as Record<string, unknown>,
    })

  const get = (user: SignedUpUser | null, url: string) =>
    app.inject({
      method: 'GET',
      url,
      ...(user ? { headers: { cookie: user.cookie } } : {}),
    })

  const patch = (user: SignedUpUser, url: string, payload: unknown = {}) =>
    app.inject({
      method: 'PATCH',
      url,
      headers: { cookie: user.cookie },
      payload: payload as Record<string, unknown>,
    })

  const del = (user: SignedUpUser, url: string) =>
    app.inject({ method: 'DELETE', url, headers: { cookie: user.cookie } })

  const put = (user: SignedUpUser, url: string, payload: unknown = {}) =>
    app.inject({
      method: 'PUT',
      url,
      headers: { cookie: user.cookie },
      payload: payload as Record<string, unknown>,
    })

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    handle = await connectToDatabase(replSet.getUri(), 'langx_admin_test')
    const env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URI: replSet.getUri(),
      MONGODB_DB: 'langx_admin_test',
      LOG_LEVEL: 'silent',
      BETTER_AUTH_SECRET: 'a'.repeat(32),
      BETTER_AUTH_URL: 'http://localhost:4000',
      // Only the public base: it is what `assertOwnBucket` compares against,
      // and nothing in here uploads anything.
      STORAGE_PUBLIC_BASE_URL: MEDIA_BASE,
      // The gift of Pro needs something to grant through; the fake store is
      // that, in memory, and refused under production by `loadEnv`.
      REVENUECAT_FAKE_STORE: 'true',
    })
    await ensureIndexes(handle.db)
    emailSender = new CapturingEmailSender()
    const auth = await createAuth({ env, db: handle.db, client: handle.client, emailSender })
    app = await buildApp({
      env,
      client: handle.client,
      db: handle.db,
      auth,
      email: emailSender,
      storage: createStorageProvider(env),
      translation: createTranslationProvider(env),
      revenueCat: createRevenueCatClientFromEnv(env),
    })
    await app.ready()
    // `index.ts` does this at boot; `buildApp` does not, and the panel can
    // send from @langx.
    await ensureOfficialAccounts(handle.db, 'http://localhost:4000')
    for (let attempt = 1; attempt <= 5; attempt++) {
      const warmUp = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-up/email',
        payload: { email: `warmup-${attempt}@example.com`, password: PASSWORD, name: 'Warm Up' },
      })
      if (warmUp.statusCode === 200) break
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    emailSender.messages.length = 0
  }, 120_000)

  afterAll(async () => {
    await app?.close()
    await handle?.close()
    await replSet?.stop()
  })

  // The stats endpoint memoises for a minute, which is right in production and
  // wrong inside a test that has just written the thing it is about to read.
  beforeEach(() => {
    forgetAdminStats()
  })

  describe('the guard', () => {
    it('refuses in the right order: unauthenticated, then suspended, then not an admin', async () => {
      expect((await get(null, '/admin/stats')).statusCode).toBe(401)

      const member = await newUser()
      const refused = await get(member, '/admin/stats')
      expect(refused.statusCode).toBe(403)
      expect(refused.json<{ code: string }>().code).toBe(ERROR_CODES.ADMIN_REQUIRED)

      const admin = await newUser()
      await makeAdmin(admin)
      expect((await get(admin, '/admin/stats')).statusCode).toBe(200)

      /*
       * A suspended moderator is told they are suspended rather than being let
       * in to moderate their way out of it. This is the assertion that pins the
       * order of the two 403s; without it either arrangement passes.
       */
      await profiles().updateOne(
        { _id: admin.userId },
        {
          $set: {
            suspension: {
              at: new Date(),
              until: new Date(SUSPENSION_FOREVER),
              permanent: true,
              reason: 'spam',
            },
          },
        },
      )
      const suspended = await get(admin, '/admin/stats')
      expect(suspended.statusCode).toBe(403)
      expect(suspended.json<{ code: string }>().code).toBe(ERROR_CODES.ACCOUNT_SUSPENDED)

      await profiles().updateOne({ _id: admin.userId }, { $unset: { suspension: '' } })
    })

    it('answers a guest with ADMIN_REQUIRED, not the offer to create an account', async () => {
      const guest = await app.inject({ method: 'POST', url: '/api/auth/sign-in/anonymous' })
      const cookie = guest.headers['set-cookie']
      const refused = await app.inject({
        method: 'GET',
        url: '/admin/stats',
        headers: { cookie: Array.isArray(cookie) ? cookie.join('; ') : (cookie ?? '') },
      })
      expect(refused.statusCode).toBe(403)
      expect(refused.json<{ code: string }>().code).toBe(ERROR_CODES.ADMIN_REQUIRED)
    })
  })

  describe('the flag', () => {
    it('reaches its owner and nobody else', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const other = await newUser()

      expect((await get(admin, '/profiles/me')).json<{ admin?: true }>().admin).toBe(true)

      const asMember = await get(other, `/profiles/${admin.userId}`)
      expect(asMember.statusCode).toBe(200)
      expect(asMember.json()).not.toHaveProperty('admin')

      const adminProfile = await profiles().findOne({ _id: admin.userId })
      const signedOut = await get(null, `/public/profiles/${adminProfile?.handle}`)
      expect(signedOut.statusCode).toBe(200)
      expect(signedOut.json()).not.toHaveProperty('admin')
    })
  })

  describe('the dashboard', () => {
    it('counts what it says it counts, and survives a database with nothing in it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      const stats = (await get(admin, '/admin/stats')).json<AdminStats>()

      // Every profile made in this file joined today, so the two agree.
      expect(stats.audience.joinedToday).toBeGreaterThan(0)
      expect(stats.audience.joinedToday).toBe(stats.audience.joinedLastMonth)
      expect(stats.audience.profiles).toBeGreaterThan(0)
      expect(stats.audience.seenLastMonth).toBeGreaterThan(0)

      // A full strip, oldest first, zeros included rather than absent — a
      // missing day in a chart reads as missing data, not as a quiet one.
      expect(stats.audience.activeDaily).toHaveLength(30)
      expect(stats.money.tokensDaily).toHaveLength(30)
      expect(stats.audience.activeDaily.at(-1)!.day > stats.audience.activeDaily[0]!.day).toBe(true)

      // Nothing has been reported, appealed, sent, suspended or paid here.
      expect(stats.queue).toEqual({ reports: 0, appeals: 0, feedback: 0, modActions: 0 })
      expect(stats.money.pool).toBeNull()
      expect(stats.system.suppressions.total).toBe(0)
      expect(stats.system.campaigns).toEqual([])

      // The plan mix adds up, which is the only thing that can be asserted
      // about it without pinning the tier of every fixture in the file.
      const { total, pro, gifted, trial, free } = stats.money.tiers
      expect(pro + free).toBe(total)
      expect(gifted + trial).toBeLessThanOrEqual(pro)

      // Read from the public module rather than recomputed beside it.
      expect(stats.public.totals.members).toBeGreaterThan(0)
    })
  })

  describe('the day the dashboard is cut in', () => {
    /*
     * UTC, whoever reads it. The case is a Toronto evening on purpose: 21:47
     * on Monday the 21st there is 01:47 on Tuesday the 22nd in UTC, the hour
     * when a panel cut in the reader's zone and one cut in UTC disagree about
     * what "today" is.
     *
     * Through `readAdminStats` rather than the route, because the clock is the
     * subject: the function takes `now`, so the case can be that evening
     * exactly instead of whenever the suite happens to run.
     */
    const THAT_EVENING = new Date('2026-09-22T01:47:00.000Z')

    it('ends every strip on the UTC day', async () => {
      forgetAdminStats()
      resetPublicStatsCache()
      const stats = await readAdminStats(handle.db, THAT_EVENING)

      for (const strip of [
        stats.audience.activeDaily,
        stats.money.tokensDaily,
        stats.public.daily,
      ]) {
        expect(strip).toHaveLength(30)
        expect(strip.at(0)?.day).toBe('2026-08-24')
        expect(strip.at(-1)?.day).toBe('2026-09-22')
      }
    })

    it('starts "joined today" at midnight UTC', async () => {
      const joinedToday = async (): Promise<number> => {
        forgetAdminStats()
        return (await readAdminStats(handle.db, THAT_EVENING)).audience.joinedToday
      }

      /*
       * A delta rather than an absolute: the suite's own fixtures join at
       * whatever time it runs, and all of them are after this midnight.
       */
      const before = await joinedToday()

      // 19:30 in Toronto on the Monday, but the Monday in UTC too: not today.
      const monday = await newUser()
      await profiles().updateOne(
        { _id: monday.userId },
        { $set: { createdAt: new Date('2026-09-21T23:30:00.000Z') } },
      )
      // Still the Monday evening in Toronto, and already Tuesday in UTC: today.
      const tuesday = await newUser()
      await profiles().updateOne(
        { _id: tuesday.userId },
        { $set: { createdAt: new Date('2026-09-22T01:30:00.000Z') } },
      )

      expect(await joinedToday()).toBe(before + 1)
    })
  })

  describe('the live count', () => {
    it('is behind the same guard as the rest of the panel', async () => {
      expect((await get(null, '/admin/pulse')).statusCode).toBe(401)
      const member = await newUser()
      const refused = await get(member, '/admin/pulse')
      expect(refused.statusCode).toBe(403)
      expect(refused.json<{ code: string }>().code).toBe(ERROR_CODES.ADMIN_REQUIRED)
    })

    it('counts who is here now and draws the hour behind it, gaps included', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await profiles().updateOne(
        { _id: admin.userId },
        { $set: { 'stats.lastActiveAt': new Date() } },
      )

      await recordPresenceSample(handle.db)
      const pulse = (await get(admin, '/admin/pulse')).json<AdminPulse>()

      expect(pulse.online).toBeGreaterThan(0)

      /*
       * A fixed number of evenly spaced slots, oldest first, whatever was
       * recorded — the chart's x axis is time, so a minute nobody sampled has
       * to take up its minute of width rather than closing the gap.
       */
      expect(pulse.history).toHaveLength(PULSE_POINTS)
      const spacing = pulse.history
        .slice(1)
        .map((point, i) => Date.parse(point.at) - Date.parse(pulse.history[i]!.at))
      expect(new Set(spacing)).toEqual(new Set([pulse.bucketMs]))

      // Only this minute was sampled, so it is the only slot with a number in
      // it — and the rest are null rather than zero, which would claim the app
      // was empty at times nobody looked.
      const recorded = pulse.history.filter((point) => point.online !== null)
      expect(recorded).toHaveLength(1)
      expect(recorded[0]!.at).toBe(pulse.history.at(-1)!.at)
      expect(recorded[0]!.online).toBe(pulse.online)
    })

    it('lists the people it counted, behind the same guard', async () => {
      expect((await get(null, '/admin/online')).statusCode).toBe(401)
      const member = await newUser()
      expect((await get(member, '/admin/online')).statusCode).toBe(403)

      const admin = await newUser()
      await makeAdmin(admin)
      const now = new Date()
      await profiles().updateOne(
        { _id: admin.userId },
        { $set: { 'stats.lastActiveAt': now, avatarUrl: 'https://cdn.example/face.jpg' } },
      )
      // Somebody who was here half an hour ago is not in the app now.
      const away = await newUser()
      await profiles().updateOne(
        { _id: away.userId },
        { $set: { 'stats.lastActiveAt': new Date(now.getTime() - 30 * 60 * 1000) } },
      )

      const { items } = (await get(admin, '/admin/online')).json<{
        items: { userId: string; handle: string; avatarUrl: string | null; lastActiveAt: string }[]
      }>()
      const ids = items.map((row) => row.userId)
      expect(ids).toContain(admin.userId)
      // The photo comes with the row, so the list shows faces and not initials.
      expect(items.find((row) => row.userId === admin.userId)?.avatarUrl).toBe(
        'https://cdn.example/face.jpg',
      )
      expect(ids).not.toContain(away.userId)

      // Most recently seen first, which is the only order this list has.
      const seen = items.map((row) => Date.parse(row.lastActiveAt))
      expect(seen).toEqual([...seen].sort((a, b) => b - a))

      /*
       * The list and the number on the card above it are one question asked
       * twice, and a list that disagreed with its own headline would be worse
       * than no list. Both on one clock, because the window is five minutes
       * wide and two calls a moment apart could otherwise straddle its edge.
       */
      expect(await listOnline(handle.db, now)).toHaveLength(await countOnline(handle.db, now))
    })

    it('keeps one row per minute however many instances sample it', async () => {
      const samples = handle.db.collection(COLLECTIONS.presenceSamples)
      await samples.deleteMany({})

      // The two machines in production, both ticking inside the same minute.
      await recordPresenceSample(handle.db)
      await recordPresenceSample(handle.db)

      expect(await samples.countDocuments({})).toBe(1)
    })

    it('draws the day as quarter hours, each its busiest minute', async () => {
      const samples = handle.db.collection<{ _id: string; at: Date; online: number }>(
        COLLECTIONS.presenceSamples,
      )
      await samples.deleteMany({})

      const now = new Date('2026-10-02T14:03:30Z')
      const minute = (iso: string, online: number) => ({
        _id: new Date(iso).toISOString(),
        at: new Date(iso),
        online,
      })
      await samples.insertMany([
        // Three minutes in the current quarter hour: the column is the busiest,
        // so the card's "peak" is a number somebody was actually there for.
        minute('2026-10-02T14:00:00Z', 3),
        minute('2026-10-02T14:01:00Z', 9),
        minute('2026-10-02T14:02:00Z', 5),
        // The oldest slot on the chart, twenty-three and three quarter hours back.
        minute('2026-10-01T14:16:00Z', 4),
        // Just behind the left edge: a day ago is not in a day's chart.
        minute('2026-10-01T14:14:00Z', 50),
      ])

      const { history, bucketMs } = await readAdminPulse(handle.db, now)
      expect(bucketMs).toBe(PULSE_SLOT_MS)
      expect(history).toHaveLength(PULSE_POINTS)
      expect(history.at(-1)).toEqual({ at: '2026-10-02T14:00:00.000Z', online: 9 })
      expect(history[0]).toEqual({ at: '2026-10-01T14:15:00.000Z', online: 4 })
      expect(history.filter((point) => point.online !== null)).toHaveLength(2)
    })
  })

  describe('the funnel', () => {
    it('is behind the guard, and says why it is empty rather than failing', async () => {
      expect((await get(null, '/admin/funnel')).statusCode).toBe(401)

      const admin = await newUser()
      await makeAdmin(admin)

      /*
       * The test env has no `POSTHOG_QUERY_API_KEY`, which is the shape most
       * instances run in: no analytics is a supported way to run LangX, so the
       * panel gets a reason and a 200 rather than an error it would have to
       * draw as a broken screen.
       */
      const answer = await get(admin, '/admin/funnel')
      expect(answer.statusCode).toBe(200)
      expect(answer.json<{ reason: string; window: string }>()).toMatchObject({
        reason: 'unconfigured',
        window: '30d',
      })

      expect((await get(admin, '/admin/funnel?window=all')).json<{ window: string }>().window).toBe(
        'all',
      )
      // Only the two windows the panel offers; anything else is a 400 rather
      // than a date this route would have to choose.
      expect((await get(admin, '/admin/funnel?window=7d')).statusCode).toBe(400)
    })
  })

  describe('the list behind a plan tile', () => {
    it('shows who the count counts, newest first, and pages the rest', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const current = await newUser()
      const newer = await newUser()
      const lapsed = await newUser()
      const other = await newUser()

      const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      const past = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const day = 24 * 60 * 60 * 1000
      await profiles().updateOne(
        { _id: current.userId },
        {
          $set: {
            // In a free week: Pro, and not yet paying.
            entitlement: {
              tier: 'pro',
              expiresAt: future,
              store: 'app_store',
              periodType: 'trial',
              updatedAt: new Date(Date.now() - 2 * day),
            },
          },
        },
      )
      await profiles().updateOne(
        { _id: newer.userId },
        {
          $set: {
            entitlement: {
              tier: 'pro',
              expiresAt: future,
              willRenew: true,
              store: 'app_store',
              updatedAt: new Date(Date.now() - day),
            },
          },
        },
      )
      // A lapsed Pro is a free account with a row about last month in it.
      await profiles().updateOne(
        { _id: lapsed.userId },
        { $set: { entitlement: { tier: 'pro', expiresAt: past, updatedAt: new Date() } } },
      )
      await profiles().updateOne(
        { _id: other.userId },
        // A v1 lifetime gift from while there were two plans, not merged yet.
        {
          $set: {
            entitlement: { tier: 'pro_plus', store: 'promotional', updatedAt: new Date() },
          },
        },
      )

      type Page = {
        items: { userId: string; tier: string; gift: boolean; willRenew: boolean | null }[]
        nextCursor: string | null
      }
      const pro = (await get(admin, '/admin/members?tier=pro')).json<Page>()
      expect(pro.items.map((row) => row.userId)).toEqual([
        other.userId,
        newer.userId,
        current.userId,
      ])
      // One tier on the wire, and the gift told apart from the paid.
      expect(pro.items.map((row) => row.tier)).toEqual(['pro', 'pro', 'pro'])
      expect(pro.items.map((row) => row.gift)).toEqual([true, false, false])
      expect(pro.items[1]!.willRenew).toBe(true)
      expect(pro.nextCursor).toBeNull()

      // The tile and the list are the same filter.
      const stats = (await get(admin, '/admin/stats')).json<AdminStats>()
      expect(stats.money.tiers.pro).toBe(pro.items.length)
      expect(stats.money.tiers.gifted).toBe(1)
      expect(stats.money.tiers.trial).toBe(1)

      const first = (await get(admin, '/admin/members?tier=pro&limit=2')).json<Page>()
      expect(first.items.map((row) => row.userId)).toEqual([other.userId, newer.userId])
      expect(first.nextCursor).not.toBeNull()
      const rest = (
        await get(admin, `/admin/members?tier=pro&limit=2&cursor=${first.nextCursor}`)
      ).json<Page>()
      expect(rest.items.map((row) => row.userId)).toEqual([current.userId])
      expect(rest.nextCursor).toBeNull()

      // A panel built before the single plan still asks for `pro_plus`; it
      // gets the one list there is rather than a validation error.
      const old = (await get(admin, '/admin/members?tier=pro_plus')).json<Page>()
      expect(old.items).toHaveLength(3)

      expect((await get(null, '/admin/members?tier=pro')).statusCode).toBe(401)
    })

    it('opens every tile of the money row on exactly the people it counts', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const paying = await newUser()
      const trying = await newUser()
      const gifted = await newUser()
      const day = 24 * 60 * 60 * 1000
      const future = new Date(Date.now() + 30 * day)
      // The same instant twice, so the pager has a tie to break.
      const tied = new Date(Date.now() - 3 * day)

      const entitle = (userId: string, entitlement: Profile['entitlement']) =>
        profiles().updateOne({ _id: userId }, { $set: { entitlement } })
      await entitle(paying.userId, {
        tier: 'pro',
        store: 'play_store',
        periodType: 'normal',
        willRenew: true,
        expiresAt: future,
        updatedAt: tied,
      })
      await entitle(trying.userId, {
        tier: 'pro',
        store: 'app_store',
        periodType: 'trial',
        willRenew: true,
        expiresAt: future,
        updatedAt: tied,
      })
      await entitle(gifted.userId, {
        tier: 'pro',
        store: 'gift',
        willRenew: false,
        expiresAt: future,
        updatedAt: new Date(),
      })

      const charged = new Date(Date.now() - 2 * day)
      const event = (type: string, createdAt: Date, extra: Record<string, unknown> = {}) => ({
        eventId: `evt-${type}-${createdAt.getTime()}-${Math.random()}`,
        userId: paying.userId,
        type,
        store: 'PLAY_STORE',
        productId: 'langx_fluent_monthly:monthly',
        expiresAt: future,
        environment: 'PRODUCTION',
        createdAt,
        ...extra,
      })
      await handle.db.collection(COLLECTIONS.subscriptions).insertMany([
        event('INITIAL_PURCHASE', new Date(Date.now() - 9 * day), { periodType: 'trial' }),
        event('RENEWAL', charged, { periodType: 'normal' }),
        // A TestFlight purchase is not money and stays out of the story.
        event('RENEWAL', new Date(), { periodType: 'normal', environment: 'SANDBOX' }),
      ])

      type Row = {
        userId: string
        store: string | null
        billing: { plan: string | null; charges: number; firstChargeAt: string | null } | null
      }
      type Page = { items: Row[]; nextCursor: string | null }
      const listAll = async (segment: string, limit = 100): Promise<Row[]> => {
        const rows: Row[] = []
        let cursor: string | null = null
        do {
          const query: string = `segment=${segment}&limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
          const page = (await get(admin, `/admin/members?${query}`)).json<Page>()
          rows.push(...page.items)
          cursor = page.nextCursor
        } while (cursor)
        return rows
      }

      const { tiers } = (await get(admin, '/admin/stats')).json<AdminStats>().money
      const lists = {
        pro: await listAll('pro'),
        paid: await listAll('paid'),
        trial: await listAll('trial'),
        gifted: await listAll('gifted'),
        free: await listAll('free'),
        all: await listAll('all'),
      }
      expect(lists.pro).toHaveLength(tiers.pro)
      expect(lists.paid).toHaveLength(tiers.pro - tiers.gifted - tiers.trial)
      expect(lists.trial).toHaveLength(tiers.trial)
      expect(lists.gifted).toHaveLength(tiers.gifted)
      expect(lists.free).toHaveLength(tiers.free)
      expect(lists.all).toHaveLength(tiers.total)

      const ids = (rows: Row[]) => rows.map((row) => row.userId)
      expect(ids(lists.paid)).toContain(paying.userId)
      expect(ids(lists.paid)).not.toContain(trying.userId)
      expect(ids(lists.trial)).toContain(trying.userId)
      expect(ids(lists.gifted)).toContain(gifted.userId)
      expect(ids(lists.free)).toContain(admin.userId)
      expect(ids(lists.free)).not.toContain(paying.userId)

      const row = lists.paid.find((r) => r.userId === paying.userId)
      expect(row?.store).toBe('play_store')
      expect(row?.billing).toMatchObject({
        plan: 'monthly',
        charges: 1,
        firstChargeAt: charged.toISOString(),
      })
      expect(lists.gifted.find((r) => r.userId === gifted.userId)?.billing).toBeNull()

      // One row a page walks the same people, ties included.
      expect(ids(await listAll('pro', 1)).sort()).toEqual(ids(lists.pro).sort())
    })
  })

  describe('job health', () => {
    it('records a pass that worked, a pass that threw, and clears the error after', async () => {
      const health = () =>
        handle.db.collection<JobHealth>(COLLECTIONS.jobHealth).findOne({ _id: 'test pass' })

      await withJobHealth(handle.db, 'test pass', () => Promise.resolve({ sent: 3 }))
      expect(await health()).toMatchObject({ lastResult: { sent: 3 }, lastError: null, runs: 1 })

      // It rethrows: every scheduler already catches and carries on, and this
      // must not take that over.
      await expect(
        withJobHealth(handle.db, 'test pass', () =>
          Promise.reject(new Error('the pass fell over')),
        ),
      ).rejects.toThrow('the pass fell over')
      expect(await health()).toMatchObject({
        lastError: 'the pass fell over',
        runs: 2,
        failures: 1,
      })

      // A stale error beside a fresh success would read as a job still broken.
      await withJobHealth(handle.db, 'test pass', () => Promise.resolve({ sent: 0 }))
      expect(await health()).toMatchObject({ lastError: null, runs: 3, failures: 1 })

      forgetAdminStats()
      const admin = await newUser()
      await makeAdmin(admin)
      const jobs = (await get(admin, '/admin/stats')).json<AdminStats>().system.jobs
      expect(jobs.map((job) => job._id)).toContain('test pass')
    })
  })

  describe('reports', () => {
    it('is the same decision through the panel as through the emailed link', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      // Two reports, two targets, so the two decisions cannot interfere — and
      // two reporters, since one account may file only one inside the cooldown.
      const viaPanel = await newUser()
      const viaLink = await newUser()
      for (const target of [viaPanel, viaLink]) {
        const reporter = await newUser()
        expect(
          (await post(reporter, '/reports', { userId: target.userId, reason: 'spam' })).statusCode,
        ).toBe(201)
      }

      const queue = (await get(admin, '/admin/reports?status=open')).json<{
        items: { id: string; reported: { userId: string } }[]
      }>()
      expect(queue.items).toHaveLength(2)
      const reportFor = (user: SignedUpUser) =>
        queue.items.find((item) => item.reported.userId === user.userId)!.id

      // The panel.
      const decided = await post(admin, `/admin/reports/${reportFor(viaPanel)}/decision`, {
        action: 'suspend',
        days: 3,
      })
      expect(decided.statusCode).toBe(200)

      // The emailed form, which posts urlencoded and carries a signed token.
      const token = signReviewToken('a'.repeat(32), {
        kind: 'report',
        userId: viaLink.userId,
        reportId: reportFor(viaLink),
        expiresAt: Date.now() + 60_000,
      })
      const page = await app.inject({
        method: 'POST',
        url: `/moderation/review?token=${encodeURIComponent(token)}`,
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        payload: 'action=suspend&days=3',
      })
      expect(page.statusCode).toBe(200)

      const [a, b] = await Promise.all([
        profiles().findOne({ _id: viaPanel.userId }),
        profiles().findOne({ _id: viaLink.userId }),
      ])
      // Identical but for `by`, which only the panel can know: the mailbox
      // authorises whoever holds the link and can name nobody.
      expect(a?.suspension?.by).toBe(admin.userId)
      expect(b?.suspension?.by).toBeUndefined()
      expect(a?.suspension?.permanent).toBe(b?.suspension?.permanent)
      expect(a?.suspension?.reason).toBe(b?.suspension?.reason)
      expect(a?.suspension?.reportId).toBeDefined()
      expect(b?.suspension?.reportId).toBeDefined()

      // Both reports are closed, and both people were told the same thing.
      const closed = (await get(admin, '/admin/reports?status=actioned')).json<{
        items: unknown[]
      }>()
      expect(closed.items).toHaveLength(2)
    })

    it('writes what it did, and shows it on the account it did it to', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const reporter = await newUser()
      await post(reporter, '/reports', { userId: target.userId, reason: 'harassment' })

      const queue = (await get(admin, '/admin/reports?status=open')).json<{
        items: { id: string }[]
      }>()
      await post(admin, `/admin/reports/${queue.items[0]!.id}/decision`, { action: 'dismiss' })

      const detail = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { actions: { action: string; adminId: string }[] }
      }>()
      expect(detail.user.actions[0]).toMatchObject({
        action: 'report.decide',
        adminId: admin.userId,
      })
    })

    it('thanks the reporter once, however many times it is pressed', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const reporter = await newUser()
      await post(reporter, '/reports', { userId: target.userId, reason: 'harassment' })
      const queue = (await get(admin, '/admin/reports?status=open')).json<{
        items: { id: string; reported: { userId: string } }[]
      }>()
      const id = queue.items.find((item) => item.reported.userId === target.userId)!.id

      // Decided first, as the panel does it: the thanks is not part of the
      // decision, and a report that has been decided can still be thanked.
      await post(admin, `/admin/reports/${id}/decision`, { action: 'permanent' })

      // The bounty's bounds.
      expect(
        (await post(admin, `/admin/reports/${id}/reward`, { amount: BOUNTY_MIN - 1 })).statusCode,
      ).toBe(400)

      const paid = await post(admin, `/admin/reports/${id}/reward`, { amount: BOUNTY_MIN })
      expect(paid.json()).toEqual({ awarded: true, amount: BOUNTY_MIN })
      const again = await post(admin, `/admin/reports/${id}/reward`, { amount: BOUNTY_MIN })
      expect(again.json<{ awarded: boolean }>().awarded).toBe(false)

      const ledger = await handle.db
        .collection(COLLECTIONS.tokenLedger)
        .find({ userId: reporter.userId, kind: 'reportReward' })
        .toArray()
      expect(ledger).toHaveLength(1)
      expect(ledger[0]).toMatchObject({ amount: BOUNTY_MIN, refId: id })

      // The panel says it is done without asking the ledger.
      const detail = (await get(admin, `/admin/reports/${id}`)).json<{
        reward: { amount: number } | null
      }>()
      expect(detail.reward?.amount).toBe(BOUNTY_MIN)

      // One thank-you from @langx, in the reporter's native language — every
      // account in this suite speaks Turkish — and naming the amount.
      const thanks = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .find({ clientId: `reportReward:${id}` })
        .toArray()
      expect(thanks).toHaveLength(1)
      expect(thanks[0]?.body).toContain(`${BOUNTY_MIN} jeton`)

      const audit = (await get(admin, `/admin/users/${reporter.userId}`)).json<{
        user: { actions: { action: string; adminId: string }[] }
      }>()
      expect(audit.user.actions[0]).toMatchObject({
        action: 'report.reward',
        adminId: admin.userId,
      })

      expect(
        (
          await post(admin, `/admin/reports/${new ObjectId().toHexString()}/reward`, {
            amount: BOUNTY_MIN,
          })
        ).statusCode,
      ).toBe(404)
    })

    it('warns once, and the next report against them says so', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const first = await newUser()
      const second = await newUser()
      await post(first, '/reports', { userId: target.userId, reason: 'scam' })

      const open = () =>
        get(admin, '/admin/reports?status=open').then((response) =>
          response.json<{ items: { id: string; reported: { userId: string } }[] }>(),
        )
      const firstId = (await open()).items.find(
        (item) => item.reported.userId === target.userId,
      )!.id

      const body = 'Asking for money is against our rules. Questions: hi@langx.io'
      // The inbox too: warn-then-suspend is the usual order, and a suspended
      // account cannot open the thread the warning is in.
      const mailed = () =>
        emailSender.messages.filter((m) => m.to === target.email && m.text.includes(body))
      const warned = await post(admin, `/admin/reports/${firstId}/warn`, { body })
      expect(warned.json()).toEqual({ warned: true, emailed: true })
      expect(mailed()).toHaveLength(1)
      // A second press sends nothing — no message, no mail — and says so.
      const again = await post(admin, `/admin/reports/${firstId}/warn`, { body })
      expect(again.json()).toEqual({ warned: false, emailed: false })
      expect(mailed()).toHaveLength(1)

      const sent = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .find({ clientId: `reportWarning:${firstId}` })
        .toArray()
      expect(sent).toHaveLength(1)
      expect(sent[0]?.body).toBe(body)

      // Warning decided the report, and the report remembers it.
      const detail = (await get(admin, `/admin/reports/${firstId}`)).json<{
        status: string
        warned: boolean
        warning: { at: string } | null
      }>()
      expect(detail).toMatchObject({ status: 'actioned', warned: true })
      expect(detail.warning).not.toBeNull()

      // The next report against the same account arrives already knowing.
      await post(second, '/reports', { userId: target.userId, reason: 'spam' })
      const secondId = (await open()).items.find(
        (item) => item.reported.userId === target.userId,
      )!.id
      const next = (await get(admin, `/admin/reports/${secondId}`)).json<{
        warning: unknown
        earlierWarnings: { reason: string }[]
      }>()
      expect(next.warning).toBeNull()
      expect(next.earlierWarnings).toEqual([expect.objectContaining({ reason: 'scam' })])

      const audit = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { actions: { action: string }[] }
      }>()
      expect(audit.user.actions.filter((entry) => entry.action === 'report.warn')).toHaveLength(1)

      expect(
        (await post(admin, `/admin/reports/${new ObjectId().toHexString()}/warn`, { body }))
          .statusCode,
      ).toBe(404)
    })
  })

  describe('appeals', () => {
    it('leaves the queue when it is answered, however it is answered', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()

      await post(admin, `/admin/users/${target.userId}/suspend`, { reason: 'spam', days: 7 })
      expect(
        (
          await post(target, '/me/suspension/appeal', {
            text: 'It was not me, and I would like this looked at again.',
          })
        ).statusCode,
      ).toBe(202)

      const waiting = () =>
        get(admin, '/admin/appeals').then((response) =>
          response.json<{ items: { userId: string }[] }>(),
        )
      expect((await waiting()).items.map((item) => item.userId)).toContain(target.userId)

      // `keep` is the one that used to leave it behind: `lift` removes the
      // whole sub-document and always looked answered.
      const kept = await post(admin, `/admin/appeals/${target.userId}/decision`, { action: 'keep' })
      expect(kept.statusCode).toBe(200)
      expect((await waiting()).items.map((item) => item.userId)).not.toContain(target.userId)

      const profile = await profiles().findOne({ _id: target.userId })
      expect(profile?.suspension?.appeal?.decidedBy).toBe(admin.userId)
      // Still suspended — answering an appeal is not lifting one.
      expect(profile?.suspension?.until).toBeDefined()
    })
  })

  describe('the two things a report was the only way to reach', () => {
    it('thaws an account whose earning three reports froze', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()

      for (let i = 0; i < REPORTS_TO_FREEZE_XP; i++) {
        const reporter = await newUser()
        await post(reporter, '/reports', { userId: target.userId, reason: 'spam' })
      }
      expect((await profiles().findOne({ _id: target.userId }))?.tokenFrozenAt).toBeDefined()

      const thawed = await post(admin, `/admin/users/${target.userId}/unfreeze-tokens`)
      expect(thawed.json<{ thawed: boolean }>().thawed).toBe(true)
      expect((await profiles().findOne({ _id: target.userId }))?.tokenFrozenAt).toBeUndefined()
    })

    it('carries a reported post’s files, so a picture can be judged from the picture', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const author = await newUser()
      const reporter = await newUser()
      const _id = new ObjectId()
      const photo = {
        url: `https://cdn.example.com/posts/${author.userId}/1.jpg`,
        contentType: 'image/jpeg',
        sizeBytes: 1024,
      }
      // Written directly: a post with no words has no writer yet.
      await handle.db.collection(COLLECTIONS.posts).insertOne({
        _id,
        authorId: author.userId,
        body: '',
        language: 'en',
        correctionCount: 0,
        attachments: [photo],
        media: photo,
        createdAt: new Date(),
      })
      const filed = await post(reporter, '/reports', {
        userId: author.userId,
        reason: 'inappropriate_content',
        postId: _id.toHexString(),
      })
      expect(filed.statusCode, filed.body).toBe(201)
      const reportId = filed.json<{ id: string }>().id

      const detail = (await get(admin, `/admin/reports/${reportId}`)).json<{
        post: { body: string; attachments: { url: string }[] } | null
      }>()
      expect(detail.post?.body).toBe('')
      expect(detail.post?.attachments.map((item) => item.url)).toEqual([photo.url])
    })

    /*
     * A row from before `reportUser` checked a post's author: it names the
     * accused and somebody else's post. Neither door may hide that post.
     */
    it('hides nothing when an older report names somebody else’s post', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const author = await newUser()
      const accused = await newUser()
      const reporter = await newUser()
      const postId = new ObjectId()
      await handle.db.collection(COLLECTIONS.posts).insertOne({
        _id: postId,
        authorId: author.userId,
        body: 'not the accused’s words',
        language: 'en',
        correctionCount: 0,
        createdAt: new Date(),
      })
      const reportId = new ObjectId()
      await handle.db.collection(COLLECTIONS.reports).insertOne({
        _id: reportId,
        reporterId: reporter.userId,
        reportedId: accused.userId,
        reason: 'inappropriate_content',
        postId,
        status: 'open',
        createdAt: new Date(),
      })
      const hiddenAt = async () =>
        (
          await handle.db
            .collection<{ hiddenAt?: Date }>(COLLECTIONS.posts)
            .findOne({ _id: postId })
        )?.hiddenAt

      // The panel.
      const viaPanel = await post(admin, `/admin/reports/${reportId.toHexString()}/decision`, {
        action: 'hide_post',
      })
      expect(viaPanel.statusCode, viaPanel.body).toBe(404)
      expect(await hiddenAt()).toBeUndefined()

      // The emailed form.
      const token = signReviewToken('a'.repeat(32), {
        kind: 'report',
        userId: accused.userId,
        reportId: reportId.toHexString(),
        expiresAt: Date.now() + 60_000,
      })
      const viaLink = await app.inject({
        method: 'POST',
        url: `/moderation/review?token=${encodeURIComponent(token)}`,
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        payload: 'action=hide_post',
      })
      expect(viaLink.statusCode, viaLink.body).toBe(404)
      expect(await hiddenAt()).toBeUndefined()

      const report = await handle.db.collection(COLLECTIONS.reports).findOne({ _id: reportId })
      expect(report?.status).toBe('open')
    })

    it('brings the end of their conversation, up to the report and no further', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const reporter = await newUser()
      const conversationId = new ObjectId()
      // Written directly: what is under test is which messages are read, and
      // twelve real sends would be a test of the quota.
      await handle.db.collection(COLLECTIONS.conversations).insertOne({
        _id: conversationId,
        pairKey: [target.userId, reporter.userId].sort().join('_'),
        participants: [target.userId, reporter.userId],
        createdAt: new Date(),
      })
      const start = Date.now() - 60 * 60_000
      await handle.db.collection<Message>(COLLECTIONS.messages).insertMany(
        Array.from({ length: 12 }, (_, index) => ({
          _id: new ObjectId(),
          conversationId,
          senderId: index % 2 ? reporter.userId : target.userId,
          type: 'text' as const,
          body: index === 11 ? '' : `line ${index}`,
          ...(index === 11 ? { deletedAt: new Date() } : {}),
          createdAt: new Date(start + index * 60_000),
        })),
      )

      // From the profile, naming no conversation: the thread is found anyway.
      const filed = await post(reporter, '/reports', {
        userId: target.userId,
        reason: 'harassment',
      })
      expect(filed.statusCode, filed.body).toBe(201)
      const reportId = filed.json<{ id: string }>().id
      // Said after the report, so not part of what was reported.
      await handle.db.collection<Message>(COLLECTIONS.messages).insertOne({
        _id: new ObjectId(),
        conversationId,
        senderId: target.userId,
        type: 'text',
        body: 'after the report',
        createdAt: new Date(Date.now() + 60_000),
      })

      const detail = (await get(admin, `/admin/reports/${reportId}`)).json<{
        thread: {
          conversationId: string
          messages: { senderId: string; body: string; deleted: boolean }[]
        } | null
      }>()
      expect(detail.thread?.conversationId).toBe(conversationId.toHexString())
      expect(detail.thread?.messages.map((message) => message.body)).toEqual([
        ...Array.from({ length: 9 }, (_, index) => `line ${index + 2}`),
        '',
      ])
      expect(detail.thread?.messages.at(-1)).toMatchObject({ deleted: true })
      expect(detail.thread?.messages[0]?.senderId).toBe(target.userId)

      // Two people who never talked: no thread, and no error.
      const stranger = await newUser()
      const other = await post(stranger, '/reports', { userId: target.userId, reason: 'spam' })
      const none = (await get(admin, `/admin/reports/${other.json<{ id: string }>().id}`)).json<{
        thread: unknown
      }>()
      expect(none.thread).toBeNull()
    })

    it('can still close a report whose account was deleted under it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const author = await newUser()
      const gone = await newUser()
      const postId = (await post(author, '/posts', { body: 'a sentence', language: 'en' })).json<{
        _id: string
      }>()._id
      const commentId = (
        await post(gone, `/posts/${postId}/comments`, { body: 'Something rude.' })
      ).json<{ _id: string }>()._id
      for (const reason of ['harassment', 'hate_speech']) {
        const reporter = await newUser()
        const filed = await post(reporter, '/reports', { userId: gone.userId, reason, commentId })
        expect(filed.statusCode, filed.body).toBe(201)
      }
      // A purge from before it swept comments: the profile went, the words stayed.
      await handle.db.collection<Profile>(COLLECTIONS.profiles).deleteOne({ _id: gone.userId })

      // Other tests leave open reports behind, so only this account's count.
      const openAgainst = async () =>
        (await get(admin, '/admin/reports?status=open'))
          .json<{ items: { id: string; reported: { userId: string } }[] }>()
          .items.filter((item) => item.reported.userId === gone.userId)
      const [first, second] = await openAgainst()
      const decide = (id: string, action: string) =>
        post(admin, `/admin/reports/${id}/decision`, { action, days: 30 })

      // Nothing to suspend, and it says so rather than failing blind.
      expect((await decide(first!.id, 'suspend')).statusCode).toBe(404)
      // But the comment can come down, and the rest can be closed.
      expect((await decide(first!.id, 'hide_comment')).statusCode).toBe(200)
      expect((await decide(second!.id, 'dismiss')).statusCode).toBe(200)
      expect(await openAgainst()).toHaveLength(0)
    })

    it('hides a post nobody reported, and can put it back', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const author = await newUser()
      const created = await post(author, '/posts', {
        body: 'something worth hiding',
        language: 'en',
      })
      expect(created.statusCode).toBe(201)
      const postId = created.json<{ _id: string }>()._id

      const hidden = await post(admin, `/admin/posts/${postId}/hide`)
      expect(hidden.json<{ hidden: boolean; changed: boolean }>()).toEqual({
        hidden: true,
        changed: true,
      })
      // Hiding it twice changes nothing and says so.
      expect(
        (await post(admin, `/admin/posts/${postId}/hide`)).json<{ changed: boolean }>().changed,
      ).toBe(false)
      expect(
        (await post(admin, `/admin/posts/${postId}/unhide`)).json<{ hidden: boolean }>().hidden,
      ).toBe(false)
    })
  })

  describe('the support questions', () => {
    it("says which filter empties this person's Discover", async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const lonely = await newUser()

      const { discovery } = (await get(admin, `/admin/users/${lonely.userId}`)).json<{
        discovery: { matches: number; steps: { filter: string; remaining: number }[] }
      }>()

      // Cumulative and in order, so the step where it collapses is the answer.
      expect(discovery.steps.map((step) => step.filter)).toEqual([
        'everybody',
        'discoverable',
        'not suspended',
        'not blocked either way',
        'language fit',
      ])
      expect(discovery.steps.at(-1)!.remaining).toBe(discovery.matches)
      for (let i = 1; i < discovery.steps.length; i++) {
        expect(discovery.steps[i]!.remaining).toBeLessThanOrEqual(discovery.steps[i - 1]!.remaining)
      }
    })

    it('resolves the notification switches rather than printing what is stored', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()

      // The oldest of the three stored shapes: one boolean for everything.
      await profiles().updateOne(
        { _id: target.userId },
        { $set: { 'settings.notifications': false } },
      )

      const { push } = (await get(admin, `/admin/users/${target.userId}`)).json<{
        push: { prefs: { type: string; push: boolean; email: boolean }[] }
      }>()
      expect(push.prefs.length).toBeGreaterThan(0)
      expect(push.prefs.every((pref) => !pref.push && !pref.email)).toBe(true)
    })

    it('finds somebody by the address a support thread came from', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()

      const found = await get(admin, `/admin/users?q=${encodeURIComponent(target.email)}`)
      expect(found.statusCode).toBe(200)
      expect(found.json<{ user: { userId: string; email: string } }>().user.userId).toBe(
        target.userId,
      )
    })

    it('finds a handle or an address typed with capitals, an @ and spaces', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const { handle } = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { handle: string }
      }>().user

      for (const typed of [
        handle.toUpperCase(),
        ` @${handle.toUpperCase()} `,
        `@${handle}`,
        target.email.toUpperCase(),
      ]) {
        const found = await get(admin, `/admin/users?q=${encodeURIComponent(typed)}`)
        expect(found.statusCode, typed).toBe(200)
        expect(found.json<{ user: { userId: string } }>().user.userId).toBe(target.userId)
      }
      expect((await get(admin, '/admin/users?q=nobody_here')).statusCode).toBe(404)
    })

    it('lists everybody whose handle starts with a partial one, suspended included', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const { handle } = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { handle: string }
      }>().user
      await profiles().updateOne(
        { _id: target.userId },
        {
          $set: {
            suspension: {
              at: new Date(),
              until: new Date(Date.now() + 86_400_000),
              permanent: false,
              reason: 'spam',
            },
          },
        },
      )

      const partial = `@${handle.slice(0, -1).toUpperCase()}`
      const found = await get(admin, `/admin/users/search?q=${encodeURIComponent(partial)}`)
      expect(found.statusCode).toBe(200)
      expect(
        found.json<{ items: { userId: string }[] }>().items.map((item) => item.userId),
      ).toContain(target.userId)

      const member = await newUser()
      expect((await get(member, `/admin/users/search?q=${handle}`)).statusCode).toBe(403)
    })
  })

  describe('bug reports', () => {
    it('is the same object as the link in the mail, and pays once across both', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const finder = await newUser()

      const sent = await post(finder, '/feedback', {
        kind: 'bug',
        body: 'The compose button does nothing on a cold start.',
      })
      expect(sent.statusCode).toBe(202)

      const queue = (await get(admin, '/admin/feedback?status=open')).json<{
        items: { _id: string; kind: string; sender: { userId: string } }[]
      }>()
      expect(queue.items).toHaveLength(1)
      const row = queue.items[0]!
      expect(row.kind).toBe('bug')
      expect(row.sender.userId).toBe(finder.userId)

      /*
       * The row's id is the id the emailed bounty link carries. This is the
       * assertion the whole design rests on: if these two ever differ, paying
       * from the panel and paying from the mail become two payments.
       */
      const mail = emailSender.messages.find((message) =>
        message.subject.startsWith('Bug report from'),
      )
      expect(mail).toBeDefined()
      const token = decodeURIComponent(
        /\/feedback\/award\?token=([^"'&\s]+)/.exec(mail?.html ?? '')?.[1] ?? '',
      )
      expect(verifyBountyToken('a'.repeat(32), token)?.reportId).toBe(row._id)

      const paid = await post(admin, `/admin/feedback/${row._id}/award`, { amount: BOUNTY_MIN })
      expect(paid.json<{ awarded: boolean; amount: number }>()).toEqual({
        awarded: true,
        amount: BOUNTY_MIN,
      })

      // Paying again — from either door — pays nothing and says so.
      const again = await post(admin, `/admin/feedback/${row._id}/award`, { amount: BOUNTY_MIN })
      expect(again.json<{ awarded: boolean }>().awarded).toBe(false)

      const ledger = await handle.db
        .collection(COLLECTIONS.tokenLedger)
        .countDocuments({ userId: finder.userId, kind: 'bounty', refId: row._id })
      expect(ledger).toBe(1)

      // Paying moves it to `triaged`, not `closed`: it says the report was
      // real, not that the fix shipped.
      const triaged = (await get(admin, '/admin/feedback?status=triaged')).json<{
        items: { _id: string; bounty: { amount: number } | null }[]
      }>()
      expect(triaged.items[0]?._id).toBe(row._id)
      expect(triaged.items[0]?.bounty?.amount).toBe(BOUNTY_MIN)
    })

    it('writes back from @langx and by mail, with the issue in the draft once it exists', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const finder = await newUser()
      await post(finder, '/feedback', { kind: 'feature', body: 'Let me pin a chat to the top.' })

      const open = () =>
        get(admin, '/admin/feedback?status=open').then((r) =>
          r.json<{ items: { _id: string; replyDraft: string; repliedAt: string | null }[] }>(),
        )
      const row = (await open()).items[0]!
      // No token in tests, so there is only the prefilled form — which is ours
      // to press, never a link to hand the sender.
      expect(row.replyDraft).not.toContain('github.com')
      // In their native language (Turkish here), not the panel's.
      expect(row.replyDraft).toContain('Fikrin için teşekkürler')

      const issue = 'https://github.com/langx/langx/issues/4242'
      await handle.db
        .collection(COLLECTIONS.feedback)
        .updateOne({ _id: row._id as never }, { $set: { issueUrl: issue } })
      const draft = (await open()).items[0]!.replyDraft
      expect(draft).toContain(issue)

      emailSender.messages.length = 0
      const sent = await post(admin, `/admin/feedback/${row._id}/reply`, { body: draft })
      expect(sent.statusCode, sent.body).toBe(201)
      expect(sent.json<{ emailed: boolean }>().emailed).toBe(true)

      // A whole word of the mail, not a substring — CodeQL reads `includes` on
      // a URL as a host check.
      const mail = emailSender.messages.find((m) => m.to === finder.email)
      expect(mail?.text.split(/\s+/)).toContain(issue)
      const message = await handle.db
        .collection(COLLECTIONS.messages)
        .findOne({ body: draft }, { sort: { _id: -1 } })
      expect(message).not.toBeNull()

      // Answered, and still open: writing back is not paying.
      expect((await open()).items[0]?.repliedAt).not.toBeNull()

      // Out of the open queue, so the next test's queue starts empty.
      await handle.db
        .collection(COLLECTIONS.feedback)
        .updateOne({ _id: row._id as never }, { $set: { status: 'closed' } })
    })

    it('shows the oldest open report first, because it is a queue and not a feed', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const sender = await newUser()

      for (const body of ['The first thing that went wrong.', 'The second thing.']) {
        await post(sender, '/feedback', { kind: 'bug', body })
      }

      const queue = (await get(admin, '/admin/feedback?status=open')).json<{
        items: { body: string }[]
      }>()
      expect(queue.items[0]?.body).toBe('The first thing that went wrong.')
    })
  })

  describe('speaking as @langx', () => {
    /*
     * A suspended account takes no messages from people — `recordMessage`
     * refuses them — but a note from us is not what suspension protects
     * anybody from, and it is how somebody can be told something before a
     * lift.
     */
    it('still reaches somebody who is suspended', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const recipient = await newUser()
      await profiles().updateOne(
        { _id: recipient.userId },
        {
          $set: {
            suspension: {
              at: new Date(),
              until: new Date(SUSPENSION_FOREVER),
              permanent: true,
              reason: 'spam',
            },
          },
        },
      )

      const sent = await post(admin, `/admin/users/${recipient.userId}/message`, {
        body: 'About your suspension: replies go to hi@langx.io.',
      })
      expect(sent.statusCode).toBe(201)
    })

    /*
     * The thread is the one place a suspended account cannot open, so every
     * note puts the same words in the inbox as well — not only when asked.
     */
    it('mails every note too', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const recipient = await newUser()
      // By the words rather than a count: sign-up's welcome mail lands
      // whenever it lands, and is not what this is about.
      const mailed = (words: string) =>
        emailSender.messages.filter((m) => m.to === recipient.email && m.text.includes(words))

      const sent = await post(admin, `/admin/users/${recipient.userId}/message`, {
        body: 'Your account is suspended.\n\nReplies go to hi@langx.io.',
      })
      expect(sent.statusCode).toBe(201)
      expect(sent.json()).toMatchObject({ emailed: true })
      expect(mailed('Replies go to hi@langx.io.')).toHaveLength(1)
    })

    it('delivers one message, which the person cannot reply to', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const recipient = await newUser()

      const sent = await post(admin, `/admin/users/${recipient.userId}/message`, {
        body: 'Your report was received. Replies go to hi@langx.io.',
      })
      expect(sent.statusCode).toBe(201)
      const conversationId = sent.json<{ conversationId: string }>().conversationId

      /*
       * It lands in the thread the welcome is already in — one conversation per
       * pair, forever, which is what `pairKey` is for. So this looks through
       * the thread rather than at the top of it.
       */
      const thread = await get(recipient, `/conversations/${conversationId}/messages`)
      expect(thread.statusCode).toBe(200)
      const bodies = thread.json<{ items: { body: string }[] }>().items.map((item) => item.body)
      expect(bodies.some((body) => body.includes('Your report was received'))).toBe(true)

      /*
       * And it is one way. `OFFICIAL_WRITABLE.langx` is false, so
       * `recordMessage` refuses anything addressed back — a deliberate product
       * decision, asserted here so that turning @langx into a support inbox
       * becomes a choice somebody makes rather than something that happens.
       *
       * Against the repository rather than a route because text messages are
       * sent over the socket, and the guard is below both.
       */
      // A typo in the URL opens no conversation with a participant who is not
      // there — the id that reaches the write is the one the lookup returned.
      expect(
        (await post(admin, '/admin/users/nobody-by-that-id/message', { body: 'hello?' }))
          .statusCode,
      ).toBe(404)

      const { sendTextMessage } = await import('../modules/chat/messages')
      await expect(
        sendTextMessage(handle.db, recipient.userId, {
          conversationId,
          body: 'thanks!',
          clientId: 'reply-attempt',
        }),
      ).rejects.toThrow(/does not take messages/i)

      /*
       * And a reaction is not the way around it. It is addressed to whoever
       * wrote the bubble exactly as a reply is, so the one account that reads
       * nothing refuses it too — otherwise the emoji strip is the one thing on
       * the screen that still points at a process.
       */
      const messages = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .find({ conversationId: new ObjectId(conversationId) })
        .toArray()
      const announcement = messages.find((message) => message.body.includes('was received'))
      const { reactToMessage } = await import('../modules/chat/mutations')
      await expect(
        reactToMessage(handle.db, recipient.userId, {
          conversationId,
          messageId: String(announcement?._id),
          emoji: '👍',
        }),
      ).rejects.toThrow(/does not take reactions/i)
    })
  })

  describe('broadcasts', () => {
    it('is a draft first, and the slug cannot be used twice', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      const created = await post(admin, '/admin/broadcasts', {
        id: 'autumn-news',
        bodies: { en: 'Something new is here.' },
      })
      expect(created.statusCode).toBe(201)
      expect(created.json<{ status: string; total: number }>().status).toBe('draft')
      expect(created.json<{ total: number }>().total).toBeGreaterThan(0)

      // Sent to the operator alone, before anybody else can see it — and it
      // is what unlocks arming, so it comes first here for a reason.
      const tested = await post(admin, '/admin/broadcasts/autumn-news/test')
      expect(tested.json<{ delivered: boolean }>().delivered).toBe(true)

      const armed = await post(admin, '/admin/broadcasts/autumn-news/start')
      expect(armed.json<{ status: string }>().status).toBe('queued')

      // Starting it again is refused rather than silently ignored.
      expect((await post(admin, '/admin/broadcasts/autumn-news/start')).statusCode).toBe(400)

      const again = await post(admin, '/admin/broadcasts', {
        id: 'autumn-news',
        bodies: { en: 'A different message under the same name.' },
      })
      expect(again.statusCode).toBe(400)
    })

    it('will not arm a draft nobody has read, and the test send is what unlocks it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      await post(admin, '/admin/broadcasts', {
        id: 'untested-news',
        bodies: { en: 'Nobody has seen this yet.' },
      })

      const early = await post(admin, '/admin/broadcasts/untested-news/start')
      expect(early.statusCode).toBe(400)
      // The message has to say which of the two refusals this is: reload the
      // screen, or go and read the message.
      expect(early.json<{ message: string }>().message).toContain('Send it to yourself first')
      expect(
        (await get(admin, '/admin/broadcasts/untested-news')).json<{ status: string }>().status,
      ).toBe('draft')

      await post(admin, '/admin/broadcasts/untested-news/test')
      expect(
        (await get(admin, '/admin/broadcasts/untested-news')).json<{ testedAt?: string }>()
          .testedAt,
      ).toBeTruthy()

      const armed = await post(admin, '/admin/broadcasts/untested-news/start')
      expect(armed.json<{ status: string }>().status).toBe('queued')
    })

    it('un-tests a draft when it is rewritten, and only a draft can be rewritten', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      await post(admin, '/admin/broadcasts', {
        id: 'typo-news',
        bodies: { en: 'Somehting new is here.' },
      })
      await post(admin, '/admin/broadcasts/typo-news/test')

      const fixed = await patch(admin, '/admin/broadcasts/typo-news', {
        bodies: { en: 'Something new is here.' },
      })
      expect(fixed.statusCode).toBe(200)
      expect(fixed.json<{ bodies: { en: string } }>().bodies.en).toBe('Something new is here.')
      // The point of the edit endpoint: the old test was of the old words.
      expect(fixed.json<{ testedAt?: string }>().testedAt).toBeUndefined()

      const early = await post(admin, '/admin/broadcasts/typo-news/start')
      expect(early.statusCode).toBe(400)
      expect(early.json<{ message: string }>().message).toContain('Send it to yourself first')

      await post(admin, '/admin/broadcasts/typo-news/test')
      expect((await post(admin, '/admin/broadcasts/typo-news/start')).statusCode).toBe(200)

      // Armed is past editing: what it says is what somebody may already have.
      const late = await patch(admin, '/admin/broadcasts/typo-news', {
        bodies: { en: 'Too late.' },
      })
      expect(late.statusCode).toBe(400)
      expect(late.json<{ message: string }>().message).toContain('Only a draft can be edited')
    })

    it('deletes a draft, and refuses once it has been armed', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      await post(admin, '/admin/broadcasts', {
        id: 'never-mind',
        bodies: { en: 'On second thoughts.' },
      })
      expect((await del(admin, '/admin/broadcasts/never-mind')).statusCode).toBe(204)
      expect((await get(admin, '/admin/broadcasts/never-mind')).statusCode).toBe(404)

      await post(admin, '/admin/broadcasts', {
        id: 'gone-out',
        bodies: { en: 'This one went.' },
      })
      await post(admin, '/admin/broadcasts/gone-out/test')
      await post(admin, '/admin/broadcasts/gone-out/start')
      expect((await del(admin, '/admin/broadcasts/gone-out')).statusCode).toBe(400)
    })

    it('puts a picture on a draft, and takes the test with it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/broadcasts', {
        id: 'illustrated-news',
        bodies: { en: 'There is a chart above this.' },
      })
      await post(admin, '/admin/broadcasts/illustrated-news/test')

      const attached = await put(admin, '/admin/broadcasts/illustrated-news/image', {
        media: {
          url: `${MEDIA_BASE}/broadcasts/chart.png`,
          contentType: 'image/png',
          sizeBytes: 9,
        },
      })
      expect(attached.statusCode).toBe(200)
      expect(attached.json<{ images: { en: { url: string } } }>().images.en.url).toBe(
        `${MEDIA_BASE}/broadcasts/chart.png`,
      )
      // The picture is part of what the message says, so the draft is untested
      // again — the arming controls have to go away until somebody has seen it.
      expect(attached.json<{ testedAt?: string }>().testedAt).toBeUndefined()

      // And off again.
      const cleared = await put(admin, '/admin/broadcasts/illustrated-news/image', { media: null })
      expect(cleared.json<{ images?: unknown }>().images).toBeUndefined()
    })

    it('refuses a picture that is not in our own bucket', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/broadcasts', {
        id: 'foreign-picture',
        bodies: { en: 'Where is this hosted?' },
      })

      /*
       * The whole point of the check: an operator account could otherwise
       * point an announcement at any host on the internet, and everybody's app
       * would load it.
       */
      const refused = await put(admin, '/admin/broadcasts/foreign-picture/image', {
        media: {
          url: 'https://example.com/tracker.png',
          contentType: 'image/png',
          sizeBytes: 9,
        },
      })
      expect(refused.statusCode).toBe(400)
      expect(
        (await get(admin, '/admin/broadcasts/foreign-picture')).json<{ images?: unknown }>().images,
      ).toBeUndefined()
    })

    it('refuses a picture once the broadcast has been armed', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/broadcasts', {
        id: 'late-picture',
        bodies: { en: 'This one has gone.' },
      })
      await post(admin, '/admin/broadcasts/late-picture/test')
      await post(admin, '/admin/broadcasts/late-picture/start')

      const late = await put(admin, '/admin/broadcasts/late-picture/image', {
        media: { url: `${MEDIA_BASE}/broadcasts/late.png`, contentType: 'image/png', sizeBytes: 9 },
      })
      expect(late.statusCode).toBe(400)
      expect(late.json<{ message: string }>().message).toContain('Only a draft can be edited')
    })

    it('refuses a broadcast with no English body, because English is the fallback', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const created = await post(admin, '/admin/broadcasts', {
        id: 'turkish-only',
        bodies: { tr: 'Sadece Türkçe' },
      })
      expect(created.statusCode).toBe(400)
    })
  })

  describe('taking down an avatar', () => {
    it('removes it, records who did, and says so when there was nothing to remove', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      await profiles().updateOne(
        { _id: target.userId },
        { $set: { avatarUrl: `${MEDIA_BASE}/avatars/${target.userId}/a.jpg` } },
      )

      const removed = await post(admin, `/admin/users/${target.userId}/remove-avatar`)
      expect(removed.statusCode).toBe(200)
      expect(removed.json()).toEqual({ removed: true })
      expect((await profiles().findOne({ _id: target.userId }))?.avatarUrl).toBeUndefined()

      const detail = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { actions: { action: string; adminId: string }[] }
      }>()
      expect(detail.user.actions[0]).toMatchObject({
        action: 'user.removeAvatar',
        adminId: admin.userId,
      })

      const again = await post(admin, `/admin/users/${target.userId}/remove-avatar`)
      expect(again.json()).toEqual({ removed: false })
    })

    it('leaves an official account alone, because its avatar comes from code', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const official = await profiles().findOne({ handle: 'langx' })
      const refused = await post(admin, `/admin/users/${official!._id}/remove-avatar`)
      expect(refused.statusCode).toBe(400)
      expect((await profiles().findOne({ _id: official!._id }))?.avatarUrl).toBe(
        official!.avatarUrl,
      )
    })

    it('is the operator’s alone', async () => {
      const member = await newUser()
      const other = await newUser()
      await profiles().updateOne(
        { _id: other.userId },
        { $set: { avatarUrl: `${MEDIA_BASE}/avatars/${other.userId}/a.jpg` } },
      )
      const refused = await post(member, `/admin/users/${other.userId}/remove-avatar`)
      expect(refused.statusCode).toBe(403)
      expect((await profiles().findOne({ _id: other.userId }))?.avatarUrl).toBeDefined()
    })
  })

  describe('taking down a gallery photo', () => {
    it('removes that one photo, records it, and is the operator’s alone', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const target = await newUser()
      const keep = `${MEDIA_BASE}/photos/${target.userId}/keep.jpg`
      const drop = `${MEDIA_BASE}/photos/${target.userId}/drop.jpg`
      await profiles().updateOne(
        { _id: target.userId },
        {
          $set: {
            photos: [
              { url: keep, createdAt: new Date() },
              { url: drop, createdAt: new Date() },
            ],
          },
        },
      )

      const member = await newUser()
      expect(
        (await post(member, `/admin/users/${target.userId}/remove-photo`, { url: drop }))
          .statusCode,
      ).toBe(403)

      const detail = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { photos: string[] }
      }>()
      expect(detail.user.photos).toEqual([keep, drop])

      const removed = await post(admin, `/admin/users/${target.userId}/remove-photo`, {
        url: drop,
      })
      expect(removed.json()).toEqual({ removed: true })
      const after = (await get(admin, `/admin/users/${target.userId}`)).json<{
        user: { photos: string[]; actions: { action: string }[] }
      }>()
      expect(after.user.photos).toEqual([keep])
      expect(after.user.actions[0]).toMatchObject({ action: 'user.removePhoto' })

      const again = await post(admin, `/admin/users/${target.userId}/remove-photo`, { url: drop })
      expect(again.json()).toEqual({ removed: false })
    })
  })

  describe('giving Pro', () => {
    it('grants the months at once, writes the letter and records who gave it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()

      const response = await post(admin, `/admin/users/${member.userId}/gift`, {
        months: 3,
        note: 'Wrote three bug reports',
      })
      expect(response.statusCode).toBe(200)
      const body = response.json<{ created: boolean; gift: { status: string; endsAt: string } }>()
      expect(body.created).toBe(true)
      expect(body.gift.status).toBe('granted')

      const profile = await profiles().findOne({ _id: member.userId })
      expect(profile?.entitlement).toMatchObject({ tier: 'pro', store: 'gift' })

      const message = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .findOne({ clientId: { $regex: `^proGift:admin:${member.userId}:` } })
      expect(message).not.toBeNull()

      const action = await handle.db
        .collection(COLLECTIONS.adminActions)
        .findOne({ action: 'user.giftPro', subjectUserId: member.userId })
      expect(action).toMatchObject({
        adminId: admin.userId,
        payload: { months: 3, note: 'Wrote three bug reports', status: 'granted' },
      })

      // The panel's view of the person lists it.
      const view = await get(admin, `/admin/users/${member.userId}`)
      const detail = view.json<{ user: { gifts: { months: number; status: string }[] } }>()
      expect(detail.user.gifts).toMatchObject([{ months: 3, status: 'granted' }])
    })

    it('answers a double click with the gift it already gave', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()

      const [first, second] = await Promise.all([
        post(admin, `/admin/users/${member.userId}/gift`, { months: 1 }),
        post(admin, `/admin/users/${member.userId}/gift`, { months: 1 }),
      ])
      expect([first.statusCode, second.statusCode]).toEqual([200, 200])
      const created = [first, second].map((r) => r.json<{ created: boolean }>().created)
      expect(created.sort()).toEqual([false, true])
      expect(
        await handle.db.collection(COLLECTIONS.proGifts).countDocuments({ userId: member.userId }),
      ).toBe(1)
      expect(
        await handle.db
          .collection(COLLECTIONS.adminActions)
          .countDocuments({ action: 'user.giftPro', subjectUserId: member.userId }),
      ).toBe(1)
    })

    it('refuses somebody who holds Pro for life, and any other length', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()
      await profiles().updateOne(
        { _id: member.userId },
        {
          $set: {
            entitlement: { tier: 'pro', store: 'promotional', updatedAt: new Date() },
          },
        },
      )

      const lifetime = await post(admin, `/admin/users/${member.userId}/gift`, { months: 1 })
      expect(lifetime.statusCode).toBe(400)
      const odd = await post(admin, `/admin/users/${member.userId}/gift`, { months: 2 })
      expect(odd.statusCode).toBe(400)
      expect(
        await handle.db.collection(COLLECTIONS.proGifts).countDocuments({ userId: member.userId }),
      ).toBe(0)
    })

    it('gives weeks as well as months, and says weeks in the letter', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()

      const before = Date.now()
      const response = await post(admin, `/admin/users/${member.userId}/gift`, { weeks: 2 })
      expect(response.statusCode).toBe(200)
      const body = response.json<{ created: boolean; gift: { status: string; endsAt: string } }>()
      expect(body).toMatchObject({ created: true, gift: { status: 'granted' } })
      const days = (Date.parse(body.gift.endsAt) - before) / (24 * 60 * 60 * 1000)
      expect(days).toBeGreaterThan(13.9)
      expect(days).toBeLessThan(14.1)

      const row = await handle.db
        .collection<{ _id: string }>(COLLECTIONS.proGifts)
        .findOne({ userId: member.userId })
      expect(row).toMatchObject({ months: 0, weeks: 2, source: 'admin' })
      expect(row?._id).toMatch(/:2w$/)

      const message = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .findOne({ clientId: `proGift:${row?._id}` })
      // The test accounts read Turkish; the weeks sentence, not the months one.
      expect(message?.body).toContain('2 hafta LangX Pro')

      // A month the same day is another gift, not the same one again.
      const month = await post(admin, `/admin/users/${member.userId}/gift`, { months: 1 })
      expect(month.json<{ created: boolean }>().created).toBe(true)

      const odd = await post(admin, `/admin/users/${member.userId}/gift`, { weeks: 3 })
      expect(odd.statusCode).toBe(400)
    })

    it('is the operator’s alone', async () => {
      const member = await newUser()
      const other = await newUser()
      const refused = await post(member, `/admin/users/${other.userId}/gift`, { months: 1 })
      expect(refused.statusCode).toBe(403)
    })
  })

  describe('giving tokens', () => {
    it('credits the wallet, tells them from @langx and records the note', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()

      const response = await post(admin, `/admin/users/${member.userId}/tokens`, {
        amount: 1234,
        note: 'Reported the translate outage',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({ awarded: true, amount: 1234 })

      const rows = await handle.db
        .collection(COLLECTIONS.tokenLedger)
        .find({ userId: member.userId, kind: 'adminGift' })
        .toArray()
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ amount: 1234 })

      const message = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .findOne({ clientId: `adminGift:${rows[0]?.refId}` })
      expect(message?.body).toContain('1234 jeton')

      const action = await handle.db
        .collection(COLLECTIONS.adminActions)
        .findOne({ action: 'user.giftTokens', subjectUserId: member.userId })
      expect(action).toMatchObject({
        adminId: admin.userId,
        payload: { amount: 1234, note: 'Reported the translate outage' },
      })

      // A second press is a second gift: thanking somebody twice is allowed.
      await post(admin, `/admin/users/${member.userId}/tokens`, { amount: 10 })
      expect(
        await handle.db
          .collection(COLLECTIONS.tokenLedger)
          .countDocuments({ userId: member.userId, kind: 'adminGift' }),
      ).toBe(2)
    })

    it('refuses nothing, a typo of a number and an official account', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()
      const official = await profiles().findOne({ handle: 'langx' })

      for (const amount of [0, -5, ADMIN_TOKEN_GIFT_MAX + 1]) {
        const refused = await post(admin, `/admin/users/${member.userId}/tokens`, { amount })
        expect(refused.statusCode).toBe(400)
      }
      const toOfficial = await post(admin, `/admin/users/${official!._id}/tokens`, { amount: 5 })
      expect(toOfficial.statusCode).toBe(400)
      expect(
        await handle.db
          .collection(COLLECTIONS.tokenLedger)
          .countDocuments({ kind: 'adminGift', userId: { $in: [member.userId, official!._id] } }),
      ).toBe(0)
    })

    it('is the operator’s alone', async () => {
      const member = await newUser()
      const other = await newUser()
      const refused = await post(member, `/admin/users/${other.userId}/tokens`, { amount: 5 })
      expect(refused.statusCode).toBe(403)
    })
  })

  describe('gift codes', () => {
    it('makes a code, lists it, and records who made it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      const created = await post(admin, '/admin/gift-codes', {
        code: 'spring-launch',
        months: 2,
        maxRedemptions: 50,
        note: 'Poster at the Uni fair',
      })
      expect(created.statusCode).toBe(201)
      const code = created.json<{ _id: string; code: string; active: boolean }>()
      expect(code).toMatchObject({ code: 'SPRING-LAUNCH', active: true })

      // One spelling per code, whatever case it was typed in.
      const twice = await post(admin, '/admin/gift-codes', { code: 'Spring-Launch', months: 1 })
      expect(twice.statusCode).toBe(400)

      const list = await get(admin, '/admin/gift-codes')
      const items = list.json<{ items: { code: string; redemptions: number }[] }>().items
      expect(items.find((item) => item.code === 'SPRING-LAUNCH')).toMatchObject({
        redemptions: 0,
      })

      const action = await handle.db
        .collection(COLLECTIONS.adminActions)
        .findOne({ action: 'giftCode.create', refId: code._id })
      expect(action).toMatchObject({
        adminId: admin.userId,
        payload: { code: 'SPRING-LAUNCH', months: 2, maxRedemptions: 50 },
      })
    })

    it('redeems from the paywall, grants at once, and shows up in the detail', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()
      const created = await post(admin, '/admin/gift-codes', { code: 'FAIRDAY', months: 3 })
      const code = created.json<{ _id: string }>()

      const redeemed = await post(member, '/me/gift-code', { code: 'fairday' })
      expect(redeemed.statusCode).toBe(200)
      expect(redeemed.json<{ months: number; status: string; endsAt: string }>()).toMatchObject({
        months: 3,
        status: 'granted',
      })
      const profile = await profiles().findOne({ _id: member.userId })
      expect(profile?.entitlement).toMatchObject({ tier: 'pro', store: 'gift' })

      // Once per person: a clear reason, not a second gift.
      const again = await post(member, '/me/gift-code', { code: 'FAIRDAY' })
      expect(again.statusCode).toBe(409)
      expect(again.json()).toMatchObject({ code: ERROR_CODES.GIFT_CODE_REJECTED, reason: 'used' })

      const detail = await get(admin, `/admin/gift-codes/${code._id}`)
      const body = detail.json<{
        code: { redemptions: number }
        redemptions: { userId: string; giftStatus: string }[]
      }>()
      expect(body.code.redemptions).toBe(1)
      expect(body.redemptions).toMatchObject([{ userId: member.userId, giftStatus: 'granted' }])
    })

    it('stops a code when it is switched off, and starts it again', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const member = await newUser()
      const code = (await post(admin, '/admin/gift-codes', { code: 'STOPME', months: 1 })).json<{
        _id: string
      }>()

      const off = await patch(admin, `/admin/gift-codes/${code._id}`, { active: false })
      expect(off.statusCode).toBe(200)
      expect(off.json<{ active: boolean }>().active).toBe(false)
      const refused = await post(member, '/me/gift-code', { code: 'STOPME' })
      expect(refused.json()).toMatchObject({ reason: 'inactive' })

      await patch(admin, `/admin/gift-codes/${code._id}`, { active: true })
      expect((await post(member, '/me/gift-code', { code: 'STOPME' })).statusCode).toBe(200)

      const actions = await handle.db
        .collection(COLLECTIONS.adminActions)
        .find({ refId: code._id, action: { $in: ['giftCode.activate', 'giftCode.deactivate'] } })
        .toArray()
      expect(actions.map((row) => row.action as string).sort()).toEqual([
        'giftCode.activate',
        'giftCode.deactivate',
      ])
    })

    it('answers an unknown code with its own reason, and a guest not at all', async () => {
      const member = await newUser()
      const unknown = await post(member, '/me/gift-code', { code: 'NO-SUCH-CODE' })
      expect(unknown.statusCode).toBe(409)
      expect(unknown.json()).toMatchObject({
        code: ERROR_CODES.GIFT_CODE_REJECTED,
        reason: 'unknown',
      })
      const anonymous = await app.inject({
        method: 'POST',
        url: '/me/gift-code',
        payload: { code: 'X' },
      })
      expect(anonymous.statusCode).toBe(401)
    })

    it('is the operator’s alone to make and to read', async () => {
      const member = await newUser()
      expect(
        (await post(member, '/admin/gift-codes', { code: 'MINE', months: 1 })).statusCode,
      ).toBe(403)
      expect((await get(member, '/admin/gift-codes')).statusCode).toBe(403)
    })
  })

  describe('the update banner', () => {
    it('raises it for one platform and leaves the others where they were', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      const ios = await post(admin, '/admin/app-config/latest-version', {
        platform: 'ios',
        version: '2.3',
      })
      expect(ios.statusCode).toBe(200)
      expect(ios.json<AppConfig>().latestVersion).toEqual({
        ios: '2.3',
        android: '0.0.0',
        web: '0.0.0',
      })

      // The second platform reads the first one back rather than the value it
      // replaced — the ten-second config cache is dropped on every write.
      const android = await post(admin, '/admin/app-config/latest-version', {
        platform: 'android',
        version: '2.3',
      })
      expect(android.json<AppConfig>().latestVersion).toEqual({
        ios: '2.3',
        android: '2.3',
        web: '0.0.0',
      })

      // Nothing here may block anybody. This is the half of the version story
      // that only ever offers.
      expect(android.json<AppConfig>().minVersion).toEqual({
        ios: '0.0.0',
        android: '0.0.0',
        web: '0.0.0',
      })
    })

    it('is what a client on the old build is then told', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/app-config/latest-version', { platform: 'ios', version: '2.3' })

      const old = await app.inject({
        method: 'GET',
        url: '/app-config',
        headers: { [APP_VERSION_HEADER]: '2.2', [APP_PLATFORM_HEADER]: 'ios' },
      })
      expect(old.json<AppConfigResponse>().updateAvailable).toBe(true)
      expect(old.json<AppConfigResponse>().updateRequired).toBe(false)

      const current = await app.inject({
        method: 'GET',
        url: '/app-config',
        headers: { [APP_VERSION_HEADER]: '2.3', [APP_PLATFORM_HEADER]: 'ios' },
      })
      expect(current.json<AppConfigResponse>().updateAvailable).toBe(false)
    })

    it('shows on the dashboard at once, not when its minute is up', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      // Read first, so the dashboard's one-minute memory holds the old value
      // and the write has something to invalidate.
      const before = await get(admin, '/admin/stats')
      expect(before.json<AdminStats>().system.config.latestVersion.android).not.toBe('2.4')

      await post(admin, '/admin/app-config/latest-version', { platform: 'android', version: '2.4' })

      const after = await get(admin, '/admin/stats')
      expect(after.json<AdminStats>().system.config.latestVersion.android).toBe('2.4')
    })

    it('refuses something that is not a version, rather than storing it', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      for (const version of ['v2.3', '2.3-beta', 'latest', '']) {
        const response = await post(admin, '/admin/app-config/latest-version', {
          platform: 'ios',
          version,
        })
        expect(response.statusCode, `"${version}" was accepted`).toBe(400)
      }

      // And a platform that is not one of the three, which would otherwise
      // become a fourth key nothing reads.
      const platform = await post(admin, '/admin/app-config/latest-version', {
        platform: 'windows',
        version: '2.3',
      })
      expect(platform.statusCode).toBe(400)
    })

    it('is not something an ordinary member can do', async () => {
      const member = await newUser()
      const response = await post(member, '/admin/app-config/latest-version', {
        platform: 'ios',
        version: '9.9',
      })
      expect(response.statusCode).toBe(403)
    })

    it('leaves a trace, because a banner nobody remembers raising is a mystery', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/app-config/latest-version', { platform: 'web', version: '2.3' })

      // By this admin, not just by action: the tests above this one raised
      // the banner too, and `findOne` would answer with whichever came first.
      const row = await handle.db
        .collection(COLLECTIONS.adminActions)
        .findOne({ action: 'appConfig.latestVersion', adminId: admin.userId })
      expect(row?.payload).toEqual({ platform: 'web', version: '2.3' })
    })
  })

  describe('POST /admin/app-config/min-version', () => {
    it('forces an update on a build below it, once the store has that build', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/app-config/latest-version', { platform: 'android', version: '2.8' })

      const response = await post(admin, '/admin/app-config/min-version', {
        platform: 'android',
        version: '2.8',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json<AppConfig>().minVersion.android).toBe('2.8')

      const old = await app.inject({
        method: 'GET',
        url: '/app-config',
        headers: { [APP_VERSION_HEADER]: '2.7', [APP_PLATFORM_HEADER]: 'android' },
      })
      expect(old.json<AppConfigResponse>().updateRequired).toBe(true)

      const current = await app.inject({
        method: 'GET',
        url: '/app-config',
        headers: { [APP_VERSION_HEADER]: '2.8', [APP_PLATFORM_HEADER]: 'android' },
      })
      expect(current.json<AppConfigResponse>().updateRequired).toBe(false)

      // Put back, so the tests after this one are not gated.
      await post(admin, '/admin/app-config/min-version', { platform: 'android', version: '0.0.0' })
    })

    it('refuses a minimum above the latest version, which nobody could install', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/app-config/latest-version', { platform: 'ios', version: '2.8' })

      const response = await post(admin, '/admin/app-config/min-version', {
        platform: 'ios',
        version: '2.9',
      })
      expect(response.statusCode).toBe(400)
      expect(
        (await get(admin, '/admin/stats')).json<AdminStats>().system.config.minVersion.ios,
      ).not.toBe('2.9')
    })

    it('refuses something that is not a version', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const response = await post(admin, '/admin/app-config/min-version', {
        platform: 'ios',
        version: 'latest',
      })
      expect(response.statusCode).toBe(400)
    })

    it('is not something an ordinary member can do', async () => {
      const member = await newUser()
      const response = await post(member, '/admin/app-config/min-version', {
        platform: 'ios',
        version: '0.0.1',
      })
      expect(response.statusCode).toBe(403)
    })

    it('leaves a trace in the audit log', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/app-config/latest-version', { platform: 'web', version: '2.8' })
      await post(admin, '/admin/app-config/min-version', { platform: 'web', version: '0.0.0' })

      const row = await handle.db
        .collection(COLLECTIONS.adminActions)
        .findOne({ action: 'appConfig.minVersion', adminId: admin.userId })
      expect(row?.payload).toEqual({ platform: 'web', version: '0.0.0' })
    })
  })

  describe('POST /admin/app-config/captcha-required', () => {
    it('turns the Turnstile requirement on and off, leaving the other flags as they were', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      const on = await post(admin, '/admin/app-config/captcha-required', { required: true })
      expect(on.statusCode).toBe(200)
      const flags = (await get(admin, '/admin/stats')).json<AdminStats>().system.config.flags
      expect(flags).toEqual({ ...DEFAULT_APP_CONFIG.flags, captchaRequired: true })

      const off = await post(admin, '/admin/app-config/captcha-required', { required: false })
      expect(off.json<AppConfig>().flags.captchaRequired).toBe(false)

      const rows = await handle.db
        .collection<{ payload: unknown }>(COLLECTIONS.adminActions)
        .find({ action: 'appConfig.captchaRequired', adminId: admin.userId })
        .toArray()
      expect(rows.map((row) => row.payload)).toEqual(
        expect.arrayContaining([{ required: true }, { required: false }]),
      )
    })

    it('keeps a switch made a moment earlier, however stale the cache is', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      // As in the Flags route's test: warm this process's cache, then switch
      // another flag behind its back, as another machine would. The first
      // write makes sure there is a document to write behind, whatever ran
      // before this.
      await post(admin, '/admin/app-config/captcha-required', { required: false })
      await get(admin, '/admin/stats')
      const behind = await handle.db
        .collection(COLLECTIONS.appConfig)
        .updateOne({ _id: 'current' as never }, { $set: { 'flags.copilotEnabled': true } })
      expect(behind.matchedCount).toBe(1)

      const response = await post(admin, '/admin/app-config/captcha-required', { required: true })
      expect(response.json<AppConfig>().flags).toMatchObject({
        copilotEnabled: true,
        captchaRequired: true,
      })

      await post(admin, '/admin/app-config/captcha-required', { required: false })
      await post(admin, '/admin/app-config/flags', { flag: 'copilotEnabled', value: false })
    })

    it('is not something an ordinary member can do', async () => {
      const member = await newUser()
      const response = await post(member, '/admin/app-config/captcha-required', { required: true })
      expect(response.statusCode).toBe(403)
    })
  })

  describe('POST /admin/app-config/flags', () => {
    it('switches one flag, leaving the others as they were, and reads back', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      const on = await post(admin, '/admin/app-config/flags', {
        flag: 'streakRepairPush',
        value: true,
      })
      expect(on.statusCode).toBe(200)
      expect(on.json<AppConfig>().flags.streakRepairPush).toBe(true)
      const flags = (await get(admin, '/admin/stats')).json<AdminStats>().system.config.flags
      expect(flags).toEqual({ ...DEFAULT_APP_CONFIG.flags, streakRepairPush: true })

      const off = await post(admin, '/admin/app-config/flags', {
        flag: 'streakRepairPush',
        value: false,
      })
      expect(off.json<AppConfig>().flags).toEqual(DEFAULT_APP_CONFIG.flags)
    })

    it('records every switch with the flag and the value', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      await post(admin, '/admin/app-config/flags', { flag: 'proWeek', value: true })
      await post(admin, '/admin/app-config/flags', { flag: 'proWeek', value: false })

      const rows = await handle.db
        .collection<{ payload: unknown }>(COLLECTIONS.adminActions)
        .find({ action: 'appConfig.flag', adminId: admin.userId })
        .toArray()
      expect(rows.map((row) => row.payload)).toEqual(
        expect.arrayContaining([
          { flag: 'proWeek', value: true },
          { flag: 'proWeek', value: false },
        ]),
      )
    })

    it('refuses a flag the schema does not know, and writes nothing', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      const before = (await get(admin, '/admin/stats')).json<AdminStats>().system.config.flags

      for (const flag of ['notAFlag', '__proto__', 'constructor', 'captchaRequired']) {
        const response = await post(admin, '/admin/app-config/flags', { flag, value: true })
        expect(response.statusCode, flag).toBe(400)
      }

      const after = (await get(admin, '/admin/stats')).json<AdminStats>().system.config.flags
      expect(after).toEqual(before)
      const rows = await handle.db
        .collection(COLLECTIONS.adminActions)
        .countDocuments({ action: 'appConfig.flag', adminId: admin.userId })
      expect(rows).toBe(0)
    })

    it('refuses a value that is not a boolean, and any key beside the two', async () => {
      const admin = await newUser()
      await makeAdmin(admin)

      for (const body of [
        { flag: 'streakRepairPush', value: 'true' },
        { flag: 'streakRepairPush', value: 1 },
        { flag: 'streakRepairPush' },
        { flag: 'streakRepairPush', value: true, maintenance: { enabled: true } },
      ]) {
        const response = await post(admin, '/admin/app-config/flags', body)
        expect(response.statusCode, JSON.stringify(body)).toBe(400)
      }
    })

    it('keeps a switch made a moment earlier, however stale the cache is', async () => {
      const admin = await newUser()
      await makeAdmin(admin)
      // Warm this process's cache, then write behind its back, as another
      // machine would.
      await get(admin, '/admin/stats')
      await handle.db
        .collection(COLLECTIONS.appConfig)
        .updateOne({ _id: 'current' as never }, { $set: { 'flags.callsEnabled': false } })

      const response = await post(admin, '/admin/app-config/flags', {
        flag: 'proWeek',
        value: true,
      })
      expect(response.json<AppConfig>().flags).toMatchObject({ callsEnabled: false, proWeek: true })

      await post(admin, '/admin/app-config/flags', { flag: 'callsEnabled', value: true })
      await post(admin, '/admin/app-config/flags', { flag: 'proWeek', value: false })
    })

    it('needs a session', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/app-config/flags',
        payload: { flag: 'streakRepairPush', value: true },
      })
      expect(response.statusCode).toBe(401)
    })

    it('is not something an ordinary member can do', async () => {
      const member = await newUser()
      const response = await post(member, '/admin/app-config/flags', {
        flag: 'streakRepairPush',
        value: true,
      })
      expect(response.statusCode).toBe(403)
    })
  })
})
