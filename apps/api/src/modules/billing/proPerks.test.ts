import { PRO_PARTNER_GIFT_RULES, STICKER_GIFT_RULES, TOKEN_RULES, aggregateId } from '@langx/shared'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { ObjectId, type Db } from 'mongodb'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { connectToDatabase, type DbHandle } from '../../db/client'
import { COLLECTIONS } from '../../db/collections'
import { ensureIndexes } from '../../db/indexes'
import { ApiError } from '../../lib/ApiError'
import { setAppConfigFlag } from '../appConfig/appConfig'
import type { Conversation } from '../chat/conversations'
import type { Profile } from '../profiles/profiles'
import type { TokenLedgerEntry } from '../tokens/ledger'
import { runProMonthlyTokensPass } from './proMonthlyTokens'
import type { ProGift } from './proGifts'
import { getProPartnerGiftOptions, giveProPartnerGift } from './proPartnerGifts'

const DAY = 24 * 60 * 60 * 1000
const id = (): string => new ObjectId().toHexString()

const PAID: Partial<Profile['entitlement']> = {
  tier: 'pro',
  store: 'app_store',
  periodType: 'normal',
  willRenew: true,
  expiresAt: new Date(Date.now() + 30 * DAY),
}

function person(userId: string, entitlement: Partial<Profile['entitlement']> = {}): Profile {
  const now = Date.now()
  return {
    _id: userId,
    handle: `h${userId.slice(-6)}`,
    displayName: `Person ${userId.slice(-4)}`,
    birthDate: '1995-06-15',
    gender: 'undisclosed',
    nativeLanguages: [{ code: 'en' }],
    learning: [{ code: 'tr', level: 'intermediate', priority: 1 }],
    interests: [],
    settings: { discoverable: true, notifications: true },
    privacy: { incognito: false },
    entitlement: { tier: 'free', updatedAt: new Date(now), ...entitlement },
    quota: { initiations: [], translations: [], media: [] },
    streak: { current: 0, longest: 0, lastQualifiedDay: null },
    stats: { lastActiveAt: new Date(now), messagesSent: 0 },
    createdAt: new Date(now - 60 * DAY),
    updatedAt: new Date(now),
  }
}

function thread(
  a: string,
  b: string,
  each: number = STICKER_GIFT_RULES.messagesEach,
): Conversation {
  const now = new Date()
  return {
    _id: new ObjectId(),
    participants: [a, b],
    pairKey: `${[a, b].sort().join(':')}:${id()}`,
    lastMessage: { body: 'hi', senderId: a, createdAt: now },
    unread: {},
    firstMessageBy: a,
    firstMessageAt: new Date(now.getTime() - 10 * DAY),
    bothSpoke: true,
    messageCount: each * 2,
    messageCountBy: { [a]: each, [b]: each },
    createdAt: new Date(now.getTime() - 10 * DAY),
    updatedAt: now,
  }
}

describe('what paying for Pro brings', () => {
  let replSet: MongoMemoryReplSet
  let handle: DbHandle
  let db: Db

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    handle = await connectToDatabase(replSet.getUri(), 'langx_pro_perks_test')
    db = handle.db
    await ensureIndexes(db)
  }, 120_000)

  afterAll(async () => {
    await handle?.close()
    await replSet?.stop()
  })

  beforeEach(async () => {
    for (const name of [
      COLLECTIONS.profiles,
      COLLECTIONS.conversations,
      COLLECTIONS.blocks,
      COLLECTIONS.reports,
      COLLECTIONS.session,
      COLLECTIONS.tokenLedger,
      COLLECTIONS.tokenAggregates,
      COLLECTIONS.proGifts,
    ]) {
      await db.collection(name).deleteMany({})
    }
    await setAppConfigFlag(db, 'proPerks', true)
  })

  const profiles = () => db.collection<Profile>(COLLECTIONS.profiles)

  async function reasonOf(promise: Promise<unknown>): Promise<string | undefined> {
    try {
      await promise
    } catch (error) {
      if (error instanceof ApiError) return error.reason
      throw error
    }
    return undefined
  }

  describe('monthly tokens', () => {
    it('pays a paying subscriber once a month, as a grant that does not rank', async () => {
      const payer = id()
      await profiles().insertOne(person(payer, PAID))
      const now = new Date('2026-12-01T10:00:00Z')

      expect(await runProMonthlyTokensPass(db, now)).toEqual({ sent: 1, skipped: 0 })
      expect(await runProMonthlyTokensPass(db, now)).toEqual({ sent: 0, skipped: 0 })
      // Even with the stamp gone, the ledger pays a month once.
      await profiles().updateOne({ _id: payer }, { $unset: { proMonthlyTokensMonth: '' } })
      expect(await runProMonthlyTokensPass(db, now)).toEqual({ sent: 0, skipped: 1 })

      const rows = await db
        .collection<TokenLedgerEntry>(COLLECTIONS.tokenLedger)
        .find({ userId: payer })
        .toArray()
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ kind: 'proMonthly', amount: TOKEN_RULES.proMonthly })
      const aggregates = db.collection(COLLECTIONS.tokenAggregates)
      expect(
        await aggregates.findOne({ _id: aggregateId(payer, 'all', 'all') as never }),
      ).toMatchObject({ tokens: TOKEN_RULES.proMonthly })
      expect(await aggregates.countDocuments({ userId: payer, periodType: { $ne: 'all' } })).toBe(0)

      // The next month is paid again.
      const next = new Date('2027-01-01T10:00:00Z')
      await profiles().updateOne(
        { _id: payer },
        { $set: { 'entitlement.expiresAt': new Date(next.getTime() + 30 * DAY) } },
      )
      expect(await runProMonthlyTokensPass(db, next)).toEqual({ sent: 1, skipped: 0 })
    })

    it('pays nobody who did not pay: a free week, a gift, a lapsed plan, or with the flag off', async () => {
      const now = new Date()
      await profiles().insertMany([
        person(id(), { ...PAID, periodType: 'trial' }),
        person(id(), { tier: 'pro', store: 'gift', expiresAt: new Date(now.getTime() + DAY) }),
        person(id(), { ...PAID, expiresAt: new Date(now.getTime() - DAY) }),
        person(id()),
      ])
      expect((await runProMonthlyTokensPass(db, now)).sent).toBe(0)

      await profiles().insertOne(person(id(), PAID))
      await setAppConfigFlag(db, 'proPerks', false)
      expect(await runProMonthlyTokensPass(db, now)).toEqual({ sent: 0, skipped: 0 })
    })
  })

  describe('a week of Pro for a partner', () => {
    async function pair(
      giverEntitlement: Partial<Profile['entitlement']> = PAID,
      each?: number,
    ): Promise<{ giver: string; friend: string; conversation: Conversation }> {
      const giver = id()
      const friend = id()
      const conversation = thread(giver, friend, each)
      await profiles().insertMany([person(giver, giverEntitlement), person(friend)])
      await db.collection<Conversation>(COLLECTIONS.conversations).insertOne(conversation)
      return { giver, friend, conversation }
    }

    it('queues a week for the partner, once a month, and answers a second tap with the same gift', async () => {
      const { giver, friend, conversation } = await pair()
      const conversationId = conversation._id.toHexString()

      const { gift } = await giveProPartnerGift(db, giver, conversationId)
      expect(gift).toMatchObject({
        userId: friend,
        giverId: giver,
        source: 'partner',
        months: 0,
        weeks: PRO_PARTNER_GIFT_RULES.weeks,
        status: 'pending',
      })
      expect((await giveProPartnerGift(db, giver, conversationId)).gift._id).toBe(gift._id)
      expect(await db.collection<ProGift>(COLLECTIONS.proGifts).countDocuments()).toBe(1)

      // A second partner the same month is refused.
      const other = id()
      const second = thread(giver, other)
      await profiles().insertOne(person(other))
      await db.collection<Conversation>(COLLECTIONS.conversations).insertOne(second)
      expect(await reasonOf(giveProPartnerGift(db, giver, second._id.toHexString()))).toBe(
        'monthlyLimit',
      )
      expect((await getProPartnerGiftOptions(db, giver)).refusal).toBe('monthlyLimit')
    })

    it('refuses a giver who is not paying: a free week, or Pro that was itself a gift', async () => {
      for (const entitlement of [
        { ...PAID, periodType: 'trial' as const },
        { tier: 'pro' as const, store: 'gift', expiresAt: new Date(Date.now() + DAY) },
      ]) {
        const { giver, conversation } = await pair(entitlement)
        expect(await reasonOf(giveProPartnerGift(db, giver, conversation._id.toHexString()))).toBe(
          'notPaying',
        )
        expect((await getProPartnerGiftOptions(db, giver)).refusal).toBe('notPaying')
      }
    })

    it('says keep talking before anything about the other person, and refuses somebody already Pro', async () => {
      const early = await pair(PAID, 3)
      await profiles().updateOne({ _id: early.friend }, { $set: { entitlement: PAID as never } })
      expect(
        await reasonOf(giveProPartnerGift(db, early.giver, early.conversation._id.toHexString())),
      ).toBe('keepTalking')

      const { giver, friend, conversation } = await pair()
      await profiles().updateOne(
        { _id: friend },
        {
          $set: { 'entitlement.tier': 'pro', 'entitlement.expiresAt': new Date(Date.now() + DAY) },
        },
      )
      expect(await reasonOf(giveProPartnerGift(db, giver, conversation._id.toHexString()))).toBe(
        'alreadyPro',
      )
      const options = await getProPartnerGiftOptions(db, giver)
      expect(options.partners.map((partner) => partner.state)).toEqual(['alreadyPro'])
    })

    it('is refused as disabled while the flag is off', async () => {
      const { giver, conversation } = await pair()
      await setAppConfigFlag(db, 'proPerks', false)
      expect(await reasonOf(giveProPartnerGift(db, giver, conversation._id.toHexString()))).toBe(
        'disabled',
      )
    })
  })
})
