import type { RevenueCatEvent } from '@langx/shared'
import { ObjectId, type Db } from 'mongodb'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectToDatabase, type DbHandle } from '../../db/client'
import { COLLECTIONS } from '../../db/collections'
import { ensureIndexes } from '../../db/indexes'
import { CapturingEmailSender } from '../../testSupport/authFlow'
import { forgetAdminStats, readAdminStats } from '../admin/stats'
import type { Profile } from '../profiles/profiles'
import { createFakeRevenueCat, type FakeRevenueCat } from './fakeRevenueCat'
import type { BillingNotifier } from './notify'
import { processRevenueCatWebhook } from './webhook'

/**
 * A subscription moving between two accounts, end to end against a real
 * database and the fake store.
 *
 * RevenueCat sends a `TRANSFER` to the receiving account only. The account it
 * left used to keep Pro until its own `expiresAt`, so on 17 December 2026 the
 * dashboard showed two trials where one person had one, moved to their second
 * account on the same Apple ID three weeks earlier.
 */
describe('a TRANSFER between two accounts', () => {
  let replSet: MongoMemoryReplSet
  let handle: DbHandle
  let db: Db
  let store: FakeRevenueCat
  let email: CapturingEmailSender
  let notify: BillingNotifier

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    handle = await connectToDatabase(replSet.getUri(), 'langx_transfer_test')
    db = handle.db
    // `subscriptions.eventId`'s unique index is what makes a redelivery a no-op.
    await ensureIndexes(db)
  }, 120_000)

  afterAll(async () => {
    await handle?.close()
    await replSet?.stop()
  })

  beforeEach(async () => {
    for (const name of [COLLECTIONS.profiles, COLLECTIONS.user, COLLECTIONS.subscriptions]) {
      await db.collection(name).deleteMany({})
    }
    forgetAdminStats()
    store = createFakeRevenueCat()
    email = new CapturingEmailSender()
    notify = {
      email,
      push: { send: () => Promise.resolve({ invalidTokens: [] }) },
      logger: { error: vi.fn() },
    }
  })

  async function member(): Promise<string> {
    const _id = new ObjectId()
    const userId = _id.toHexString()
    const now = new Date()
    await db
      .collection(COLLECTIONS.user)
      .insertOne({ _id, email: `${userId}@example.com`, emailVerified: true })
    await db.collection<Profile>(COLLECTIONS.profiles).insertOne({
      _id: userId,
      handle: `u${userId.slice(-8)}`,
      displayName: 'Sofia',
      birthDate: '1995-06-15',
      gender: 'undisclosed',
      nativeLanguages: [{ code: 'tr' }],
      learning: [{ code: 'en', level: 'intermediate', priority: 1 }],
      interests: [],
      settings: { discoverable: true, notifications: true },
      privacy: { incognito: false },
      entitlement: { tier: 'free', updatedAt: now },
      quota: { initiations: [], translations: [], media: [] },
      streak: { current: 0, longest: 0, lastQualifiedDay: null },
      stats: { lastActiveAt: now, messagesSent: 0 },
      createdAt: now,
      updatedAt: now,
    })
    return userId
  }

  const profile = (id: string) => db.collection<Profile>(COLLECTIONS.profiles).findOne({ _id: id })

  /**
   * The fake labels every event `SANDBOX`, and a sandbox event records no
   * churn by design. These are production events, as the real case was.
   */
  function live(event: RevenueCatEvent | null, extra: Partial<RevenueCatEvent> = {}) {
    if (!event) throw new Error('the fake store produced no event')
    return { ...event, environment: 'PRODUCTION', ...extra }
  }

  /** A free week bought on `from`, then moved to `to` — the 26 November case. */
  async function trialThenTransfer(from: string, to: string): Promise<RevenueCatEvent> {
    await processRevenueCatWebhook(
      db,
      live(store.purchase(from, '$rc_monthly'), { period_type: 'TRIAL' }),
      store,
      notify,
    )
    return live(store.transfer(from, to))
  }

  async function tiers() {
    forgetAdminStats()
    return (await readAdminStats(db)).money.tiers
  }

  it('moves Pro to the recipient and drops the account it left to free at once', async () => {
    const a = await member()
    const b = await member()

    const transfer = await trialThenTransfer(a, b)
    expect(await profile(a)).toMatchObject({ entitlement: { tier: 'pro', periodType: 'trial' } })
    expect(await tiers()).toMatchObject({ pro: 1, trial: 1 })

    // The real payload's shape: nobody in `app_user_id`, nothing to read off it.
    expect(transfer.app_user_id).toBeUndefined()
    expect(transfer.entitlement_ids).toBeUndefined()
    expect(await processRevenueCatWebhook(db, transfer, store, notify)).toEqual({
      processed: true,
    })

    expect((await profile(b))?.entitlement).toMatchObject({ tier: 'pro', store: 'fake_store' })
    const left = await profile(a)
    expect(left?.entitlement.tier).toBe('free')
    expect(left?.entitlement.periodType).toBeUndefined()

    // The fall is recorded as an EXPIRATION records it, and nothing is said
    // here: the letter is `runPlanEndedPass`'s, half an hour later.
    expect(left?.churnedFrom).toMatchObject({ tier: 'pro' })
    expect((await profile(b))?.churnedFrom).toBeUndefined()
    expect(email.messages).toHaveLength(0)

    // One account on Pro, and it is the recipient. The fake does not model a
    // free week, so `b` counts as paid; what matters is that `a` is in
    // neither number.
    expect(await tiers()).toMatchObject({ pro: 1, trial: 0 })
  })

  it('is applied once however often RevenueCat redelivers it', async () => {
    const a = await member()
    const b = await member()
    const transfer = await trialThenTransfer(a, b)

    await processRevenueCatWebhook(db, transfer, store, notify)
    const fellAt = (await profile(a))?.churnedFrom?.at

    expect(await processRevenueCatWebhook(db, transfer, store, notify)).toEqual({
      processed: false,
    })
    expect((await profile(a))?.entitlement.tier).toBe('free')
    expect((await profile(a))?.churnedFrom?.at).toEqual(fellAt)
    expect((await profile(b))?.entitlement.tier).toBe('pro')
    expect(
      await db.collection(COLLECTIONS.subscriptions).countDocuments({ eventId: transfer.id }),
    ).toBe(1)
  })

  /**
   * RevenueCat is asked, not the event: a transfer takes the store
   * subscription, and a promotional grant underneath it stays where it was.
   */
  it('leaves the account it left on a lifetime gift it still holds', async () => {
    const a = await member()
    const b = await member()
    await store.grantLifetimeEntitlement(a, 'pro')
    const transfer = await trialThenTransfer(a, b)

    await processRevenueCatWebhook(db, transfer, store, notify)

    expect((await profile(a))?.entitlement).toMatchObject({ tier: 'pro', store: 'promotional' })
    expect((await profile(b))?.entitlement.tier).toBe('pro')
  })

  /** No key, or the API down: the event's own reading, as an EXPIRATION falls back to. */
  it('still drops the account it left when RevenueCat cannot be asked', async () => {
    const a = await member()
    const b = await member()
    const transfer = await trialThenTransfer(a, b)

    await processRevenueCatWebhook(db, transfer, undefined, notify)

    expect((await profile(a))?.entitlement.tier).toBe('free')
    expect((await profile(a))?.churnedFrom).toMatchObject({ tier: 'pro' })
    expect((await profile(b))?.entitlement.tier).toBe('pro')
  })
})
