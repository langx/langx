import {
  ERROR_CODES,
  PRO_PARTNER_GIFT_RULES,
  STICKER_GIFT_PARTNERS_MAX,
  effectivePlanTier,
  monthKey,
  nextMonthStartUtc,
  shortDisplayName,
  stickerGiftThreadOpen,
  type ProPartnerGiftOptions,
  type ProPartnerGiftPartnerState,
  type ProPartnerGiftRefusal,
} from '@langx/shared'
import type { Db } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { ApiError } from '../../lib/ApiError'
import { getAppConfig } from '../appConfig/appConfig'
import { assertConversationAccess } from '../chat/access'
import type { Conversation } from '../chat/conversations'
import { blockedUserIds } from '../moderation/blocks'
import { isSuspended } from '../moderation/suspension'
import { isOfficialId } from '../official/accounts'
import type { Profile } from '../profiles/profiles'
import { isPaidPurchase, sharedOrigin } from '../referrals/settle'
import { recipientClosed, reportedAmong } from '../tokens/stickerGifts'
import { proGiftKey, queueProGift, type ProGift } from './proGifts'

/**
 * A week of Pro from a paying subscriber to somebody they talk to — see
 * `PRO_PARTNER_GIFT_RULES`. This file decides *whether* and writes the
 * `proGifts` row; the row is granted, announced and ended by `proGifts.ts`
 * exactly as every other gift of Pro is.
 *
 * The person checks are the sticker gift's (`stickerGifts.ts`): the same
 * thread threshold, the same reasons a person is `unavailable`, and
 * "keep talking" asked first so an unopened thread reveals nothing about
 * the other end. The one difference is who may give: a paid plan, because
 * this is something the subscription pays for, not something tokens buy.
 */

const PERSON_PROJECTION = {
  handle: 1,
  displayName: 1,
  avatarUrl: 1,
  guest: 1,
  official: 1,
  deletedAt: 1,
  suspension: 1,
  tokenFrozenAt: 1,
  entitlement: 1,
} as const

function refuse(reason: ProPartnerGiftRefusal, message: string): never {
  throw new ApiError(ERROR_CODES.PRO_PARTNER_GIFT_REFUSED, message, { reason })
}

function giverMayGive(profile: Profile | null, now: Date): boolean {
  if (!profile || profile.guest || profile.deletedAt || profile.official) return false
  if (isSuspended(profile, now)) return false
  return isPaidPurchase(profile.entitlement)
}

function holdsPro(profile: Profile): boolean {
  return (
    effectivePlanTier(profile.entitlement?.tier ?? 'free', profile.entitlement?.expiresAt) !==
    'free'
  )
}

/** Escapes nothing a key can hold, but a regex is a regex. */
function slotPrefix(giverId: string, month: string): RegExp {
  const escaped = `partner:${giverId}:${month}:`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped}`)
}

/** This month's gifts by this giver, read off the key space (`_id` prefix, so the index serves it). */
function givenThisMonth(db: Db, giverId: string, now: Date): Promise<ProGift[]> {
  return db
    .collection<ProGift>(COLLECTIONS.proGifts)
    .find({ _id: slotPrefix(giverId, monthKey(now)) })
    .toArray()
}

function threadOpen(conversation: Conversation, now: Date): boolean {
  return stickerGiftThreadOpen({
    participants: conversation.participants,
    messageCountBy: conversation.messageCountBy,
    firstMessageAt: conversation.firstMessageAt,
    now,
  })
}

/**
 * Queues the week for the other person in `conversationId`. Every refusal
 * comes before the row; the row's key is the giver's slot this month, so a
 * double tap lands on the gift the first tap wrote and is answered with it.
 * The caller grants it (`grantProGiftNow`) so the answer can say it landed.
 */
export async function giveProPartnerGift(
  db: Db,
  giverId: string,
  conversationId: string,
  now: Date = new Date(),
): Promise<{ gift: ProGift; recipient: Profile }> {
  if (!(await getAppConfig(db)).flags.proPerks) refuse('disabled', 'Gifting Pro is not available')

  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const giver = await profiles.findOne({ _id: giverId }, { projection: PERSON_PROJECTION })
  if (!giverMayGive(giver, now)) refuse('notPaying', 'Only a paid Pro plan can give Pro')

  // Participancy and blocks, both directions — the gate every
  // conversation-scoped operation goes through.
  const conversation = await assertConversationAccess(db, conversationId, giverId)
  const recipientId = conversation.participants.find((id) => id !== giverId)
  if (!recipientId || isOfficialId(recipientId)) refuse('unavailable', 'Nobody to give Pro to')

  const given = await givenThisMonth(db, giverId, now)
  // The same person asked for again: the gift that exists is the answer.
  const again = given.find((gift) => gift.userId === recipientId)
  const recipient = await profiles.findOne({ _id: recipientId }, { projection: PERSON_PROJECTION })
  if (again && recipient) return { gift: again, recipient }
  if (given.length >= PRO_PARTNER_GIFT_RULES.sendsPerMonth) {
    refuse('monthlyLimit', 'This month’s gift of Pro is given')
  }

  if (!threadOpen(conversation, now)) refuse('keepTalking', 'Talk a little longer first')
  if (!recipient || recipientClosed(recipient, now)) refuse('unavailable', 'Cannot give to them')
  if ((await reportedAmong(db, giverId, [recipientId])).size > 0) {
    refuse('unavailable', 'Cannot give to them')
  }
  if (holdsPro(recipient)) refuse('alreadyPro', 'They already have Pro')
  // Two accounts that look like one person's: refused and never explained,
  // for the reason the sticker gift gives.
  if (await sharedOrigin(db, giverId, recipientId)) refuse('unavailable', 'Cannot give to them')

  const { gift, created } = await queueProGift(
    db,
    {
      _id: proGiftKey.partner(giverId, monthKey(now), given.length),
      userId: recipientId,
      months: 0,
      weeks: PRO_PARTNER_GIFT_RULES.weeks,
      source: 'partner',
      giverId,
    },
    now,
  )
  // A second tap that raced this one to the slot, for somebody else.
  if (!created && gift.userId !== recipientId) {
    refuse('monthlyLimit', 'This month’s gift of Pro is given')
  }
  return { gift, recipient }
}

/**
 * What the plan screen's card and picker draw: whether this person may give,
 * and their recent chat partners with what a gift to each would meet. The
 * rules `giveProPartnerGift` enforces, minus the linked-account check — too
 * heavy for a list, and never explained anyway.
 */
export async function getProPartnerGiftOptions(
  db: Db,
  giverId: string,
  now: Date = new Date(),
): Promise<ProPartnerGiftOptions> {
  const nextAt = nextMonthStartUtc(now).toISOString()
  const none = (refusal: ProPartnerGiftRefusal): ProPartnerGiftOptions => ({
    refusal,
    nextAt,
    partners: [],
  })

  if (!(await getAppConfig(db)).flags.proPerks) return none('disabled')
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const giver = await profiles.findOne({ _id: giverId }, { projection: PERSON_PROJECTION })
  if (!giverMayGive(giver, now)) return none('notPaying')
  if ((await givenThisMonth(db, giverId, now)).length >= PRO_PARTNER_GIFT_RULES.sendsPerMonth) {
    return none('monthlyLimit')
  }

  const conversations = await db
    .collection<Conversation>(COLLECTIONS.conversations)
    .find({ participants: giverId, [`deletedBy.${giverId}`]: { $exists: false } })
    .sort({ 'lastMessage.createdAt': -1 })
    .limit(STICKER_GIFT_PARTNERS_MAX)
    .toArray()

  const blocked = new Set(await blockedUserIds(db, giverId))
  const threads = conversations.flatMap((conversation) => {
    const other = conversation.participants.find((id) => id !== giverId)
    return other && !blocked.has(other) && !isOfficialId(other) ? [{ conversation, other }] : []
  })
  const others = threads.map((thread) => thread.other)
  const [people, reported] = await Promise.all([
    profiles.find({ _id: { $in: others } }, { projection: PERSON_PROJECTION }).toArray(),
    reportedAmong(db, giverId, others),
  ])
  const byId = new Map(people.map((person) => [person._id, person]))

  const partners: ProPartnerGiftOptions['partners'] = []
  for (const { conversation, other } of threads) {
    const person = byId.get(other)
    if (!person || person.deletedAt) continue
    let state: ProPartnerGiftPartnerState = 'ready'
    if (!threadOpen(conversation, now)) state = 'keepTalking'
    else if (recipientClosed(person, now) || reported.has(other)) state = 'unavailable'
    else if (holdsPro(person)) state = 'alreadyPro'
    partners.push({
      userId: other,
      conversationId: conversation._id.toHexString(),
      displayName: shortDisplayName(person.displayName ?? person.handle),
      handle: person.handle,
      avatarUrl: person.avatarUrl ?? null,
      state,
    })
  }
  return { refusal: null, nextAt, partners }
}
