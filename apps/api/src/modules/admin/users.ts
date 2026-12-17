import {
  NOTIFICATION_TYPES,
  notificationsAllowed,
  type AdminMemberListQuery,
  type NotificationType,
  normalizePlanTier,
  type PlanTier,
} from '@langx/shared'
import type { Db, Document } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { readAdminActions, type AdminAction } from './auditLog'
import { GIFT_STORES, onPaidTier } from './stats'
import { blockedUserIds } from '../moderation/blocks'
import { resolveDiscoveryScope } from '../discovery/discovery'
import { escapeRegex } from '../discovery/handleSearch'
import { nameTokens } from '../profiles/nameTokens'
import { effectiveTier } from '../profiles/entitlement'
import type { Device } from '../push/devices'
import type { EmailSuppression } from '../notifications/suppressions'
import { emailFor } from '../profiles/emailFor'
import {
  holdsLifetime,
  holdsStoreSubscription,
  listProGifts,
  type ProGift,
} from '../billing/proGifts'
import { findProfileByHandleOrId, type Profile } from '../profiles/profiles'

/**
 * One account, as the person answering a support thread needs to see it.
 *
 * The support mailbox asks the same four questions over and over — "my
 * Discover is empty", "I get no notifications", "my mail never arrives", "my
 * old data did not come back" — and every one of them is answerable from this
 * database with an indexed read. Until now answering meant opening a shell and
 * writing the query by hand, which is why they mostly went unanswered.
 */

/**
 * Built by naming fields, the way `toPublicProfile` is, rather than by
 * removing them: a field added to `Profile` later is private here by default
 * instead of being published by an omission nobody noticed.
 */
export interface AdminUserView {
  userId: string
  handle: string
  previousHandle: string | null
  displayName: string
  avatarUrl: string | null
  /** The gallery, in the order the profile shows it — so an operator can take one down. */
  photos: string[]
  bio: string | null
  country: string | null
  cityName: string | null
  birthDate: string | null
  gender: string
  createdAt: string
  lastActiveAt: string | null
  build: { version: string; platform: string } | null
  tier: PlanTier
  /**
   * What the Pro, if any, stands on — the gift form needs it: a lifetime is
   * refused and a running subscription is warned about.
   */
  plan: {
    store: string | null
    expiresAt: string | null
    willRenew: boolean
    lifetime: boolean
    subscribed: boolean
  }
  /** Gifts of Pro, newest first — without the operator's lease bookkeeping. */
  gifts: Pick<
    ProGift,
    '_id' | 'months' | 'weeks' | 'source' | 'status' | 'endsAt' | 'createdAt' | 'note' | 'grantedBy'
  >[]
  official: boolean
  admin: boolean
  /** Since when, or `null` for somebody who is not a moderator. */
  moderatorSince: string | null
  guest: boolean
  /** The point of a support lookup, and the reason this view is admin-only. */
  email: string | null
  emailVerified: boolean
  deletedAt: string | null
  tokenFrozenAt: string | null
  suspension: Profile['suspension'] | null
  counts: { reportsAgainst: number; reportsFiled: number; blockedBy: number }
  /** What has been done to this account, and by whom. */
  actions: AdminAction[]
}

export interface DiscoveryDiagnosis {
  /** What Discover would return for them right now. */
  matches: number
  /**
   * The same filter built up one clause at a time, so the step where the
   * number collapses is the answer. Cumulative, in the order Discover applies
   * them.
   */
  steps: { filter: string; remaining: number }[]
  discoverable: boolean
  nativeLanguages: string[]
  learning: string[]
}

export interface PushDiagnosis {
  devices: {
    platform: string
    pushEnabled: boolean
    hasDeviceId: boolean
    locale: string | null
    updatedAt: string | null
  }[]
  /** Per kind, per channel, resolved through the one reader — see `notificationsAllowed`. */
  prefs: { type: NotificationType; push: boolean; email: boolean }[]
  /** Why no mail can reach them, when that is the answer. */
  suppression: { reason: string; at: string } | null
}

export interface LegacyDiagnosis {
  /** A v1 row staged by the ETL under a handle they may not have claimed yet. */
  staged: boolean
  reserved: boolean
  restored: boolean
  previousHandle: string | null
}

export interface AdminUserDetail {
  user: AdminUserView
  discovery: DiscoveryDiagnosis
  push: PushDiagnosis
  legacy: LegacyDiagnosis
}

/** One row of the list behind a plan tile: who, and what their subscription is doing. */
export interface AdminMemberRow {
  userId: string
  handle: string
  displayName: string
  avatarUrl: string | null
  tier: PlanTier
  /** Held as a lifetime grant or a gift rather than paid for. */
  gift: boolean
  /** When the current entitlement was last written — a purchase, a renewal, a grant. */
  since: string
  expiresAt: string | null
  willRenew: boolean | null
  store: string | null
  periodType: string | null
  lastActiveAt: string | null
}

/**
 * Everybody on one paid tier, newest entitlement first.
 *
 * The same filter as the dashboard's count, so the number on the tile and the
 * length of this list agree. No index leads with `entitlement`, and none is
 * added: the count already walks the collection once a minute for the
 * dashboard, and a list opened by hand is rarer than that.
 */
export async function listMembers(
  db: Db,
  query: AdminMemberListQuery,
  now: Date = new Date(),
): Promise<{ items: AdminMemberRow[]; nextCursor: string | null }> {
  const rows = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .find({
      ...onPaidTier(now),
      ...(query.cursor ? { 'entitlement.updatedAt': { $lt: new Date(query.cursor) } } : {}),
    })
    .sort({ 'entitlement.updatedAt': -1 })
    .limit(query.limit + 1)
    .toArray()

  const page = rows.slice(0, query.limit)
  return {
    items: page.map((profile) => ({
      userId: profile._id,
      handle: profile.handle,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl ?? null,
      tier: normalizePlanTier(profile.entitlement.tier),
      gift: (GIFT_STORES as readonly string[]).includes(profile.entitlement.store ?? ''),
      since: profile.entitlement.updatedAt.toISOString(),
      expiresAt: profile.entitlement.expiresAt?.toISOString() ?? null,
      willRenew: profile.entitlement.willRenew ?? null,
      store: profile.entitlement.store ?? null,
      periodType: profile.entitlement.periodType ?? null,
      lastActiveAt: profile.stats.lastActiveAt?.toISOString() ?? null,
    })),
    nextCursor:
      rows.length > query.limit ? (page.at(-1)?.entitlement.updatedAt.toISOString() ?? null) : null,
  }
}

/** Handle, previous handle, user id, or the email address a support thread came from. */
export async function findAdminUser(db: Db, q: string): Promise<Profile | null> {
  const key = q.trim()
  const direct = await findProfileByHandleOrId(db, key, { includeDeleted: true })
  if (direct) return direct
  // Handles are stored lower case (`handleSchema`), but an operator types
  // "@Sofia" the way the name is shown. The exact form goes first because an
  // id is matched as typed.
  const lower = key.toLowerCase()
  if (lower !== key) {
    const folded = await findProfileByHandleOrId(db, lower, { includeDeleted: true })
    if (folded) return folded
  }

  const user = await db
    .collection<{ _id: unknown; email: string }>(COLLECTIONS.user)
    .findOne({ email: lower })
  if (!user) return null
  return db.collection<Profile>(COLLECTIONS.profiles).findOne({ _id: String(user._id) })
}

/** One row of the panel's search list. */
export interface AdminUserMatch {
  userId: string
  handle: string
  displayName: string
  avatarUrl: string | null
}

export const ADMIN_USER_MATCH_LIMIT = 20

/**
 * Everybody whose handle starts with what was typed, or who has a word in
 * their name that does — so the operator does not need the whole handle.
 *
 * The same two anchored, indexed halves as `searchHandles`, without its
 * visibility rules: a suspended, undiscoverable or deleted account is exactly
 * the one an operator is most likely to be looking for.
 */
export async function searchAdminUsers(db: Db, q: string): Promise<AdminUserMatch[]> {
  const term = q.trim().replace(/^@/, '').toLowerCase()
  if (!term) return []
  const wordPrefixes = nameTokens(term).map((token) => new RegExp(`^${escapeRegex(token)}`))
  const rows = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .find(
      {
        $or: [
          { handle: { $regex: `^${escapeRegex(term)}` } },
          ...(wordPrefixes.length > 0 ? [{ nameTokens: { $all: wordPrefixes } }] : []),
        ],
      },
      {
        projection: { handle: 1, displayName: 1, avatarUrl: 1 },
        sort: { handle: 1 },
        limit: ADMIN_USER_MATCH_LIMIT,
      },
    )
    .toArray()
  return rows.map((row) => ({
    userId: row._id,
    handle: row.handle,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl ?? null,
  }))
}

export async function getAdminUser(db: Db, profile: Profile): Promise<AdminUserDetail> {
  const [user, discovery, push, legacy] = await Promise.all([
    toAdminUserView(db, profile),
    diagnoseDiscovery(db, profile),
    diagnosePush(db, profile),
    diagnoseLegacy(db, profile),
  ])
  return { user, discovery, push, legacy }
}

async function toAdminUserView(db: Db, profile: Profile): Promise<AdminUserView> {
  const [address, reportsAgainst, reportsFiled, blockedBy, actions, gifts] = await Promise.all([
    emailFor(db, profile._id),
    db.collection(COLLECTIONS.reports).countDocuments({ reportedId: profile._id }),
    db.collection(COLLECTIONS.reports).countDocuments({ reporterId: profile._id }),
    db.collection(COLLECTIONS.blocks).countDocuments({ blockedId: profile._id }),
    readAdminActions(db, profile._id),
    listProGifts(db, profile._id),
  ])

  return {
    userId: profile._id,
    handle: profile.handle,
    previousHandle: profile.previousHandle ?? null,
    displayName: profile.displayName,
    avatarUrl: profile.avatarUrl ?? null,
    photos: (profile.photos ?? []).map((photo) => photo.url),
    bio: profile.bio ?? null,
    country: profile.country ?? null,
    cityName: profile.cityName ?? null,
    birthDate: profile.birthDate ?? null,
    gender: profile.gender,
    createdAt: profile.createdAt.toISOString(),
    lastActiveAt: profile.stats?.lastActiveAt
      ? new Date(profile.stats.lastActiveAt).toISOString()
      : null,
    build: profile.stats?.appVersion
      ? { version: profile.stats.appVersion, platform: profile.stats.appPlatform ?? 'unknown' }
      : null,
    tier: effectiveTier(profile),
    plan: {
      store: profile.entitlement.store ?? null,
      expiresAt: profile.entitlement.expiresAt
        ? new Date(profile.entitlement.expiresAt).toISOString()
        : null,
      willRenew: profile.entitlement.willRenew === true,
      lifetime: holdsLifetime(profile.entitlement),
      subscribed: holdsStoreSubscription(profile.entitlement),
    },
    gifts: gifts.map((gift) => ({
      _id: gift._id,
      months: gift.months,
      ...(gift.weeks ? { weeks: gift.weeks } : {}),
      source: gift.source,
      status: gift.status,
      endsAt: gift.endsAt,
      createdAt: gift.createdAt,
      ...(gift.note ? { note: gift.note } : {}),
      ...(gift.grantedBy ? { grantedBy: gift.grantedBy } : {}),
    })),
    official: profile.official === true,
    admin: profile.admin === true,
    moderatorSince: profile.moderator ? profile.moderator.since.toISOString() : null,
    guest: profile.guest === true,
    email: address?.email ?? null,
    emailVerified: address?.verified === true,
    deletedAt: profile.deletedAt ? profile.deletedAt.toISOString() : null,
    tokenFrozenAt: profile.tokenFrozenAt ? new Date(profile.tokenFrozenAt).toISOString() : null,
    suspension: profile.suspension ?? null,
    counts: { reportsAgainst, reportsFiled, blockedBy },
    actions,
  }
}

/**
 * Why Discover is empty for this person.
 *
 * The last number is the real one: it comes from `resolveDiscoveryScope`, the
 * same function the feature itself calls, so a diagnosis cannot quietly
 * disagree with the screen it is explaining. The steps before it are that same
 * filter built up a clause at a time — the first big drop is the cause, and in
 * practice it is either the language pair or the size of the app.
 */
export async function diagnoseDiscovery(db: Db, profile: Profile): Promise<DiscoveryDiagnosis> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  /*
   * The default search, which is what somebody means when they say Discover is
   * empty: no filters, the sort the app opens on. Naming a language scope
   * would change the answer — see the cross-match note in `resolveDiscoveryScope`.
   */
  const scope = await resolveDiscoveryScope(db, profile._id, {
    sort: 'recommended',
    limit: 1,
  })
  const excluded = [profile._id, ...(await blockedUserIds(db, profile._id))]

  const steps: DiscoveryDiagnosis['steps'] = []
  let filter: Document = {}
  const add = async (name: string, clause: Document) => {
    filter = { ...filter, ...clause }
    steps.push({ filter: name, remaining: await profiles.countDocuments(filter) })
  }

  await add('everybody', { guest: { $exists: false }, deletedAt: { $exists: false } })
  await add('discoverable', { 'settings.discoverable': true })
  await add('not suspended', { 'suspension.until': { $not: { $gt: new Date() } } })
  await add('not blocked either way', { _id: { $nin: excluded } })

  const matches = await profiles.countDocuments(scope.match)
  steps.push({ filter: 'language fit', remaining: matches })

  return {
    matches,
    steps,
    discoverable: profile.settings?.discoverable === true,
    nativeLanguages: profile.nativeLanguages.map((language) => language.code),
    learning: profile.learning.map((language) => language.code),
  }
}

/** Why no notification arrives: the phones, the switches, or the mail itself. */
async function diagnosePush(db: Db, profile: Profile): Promise<PushDiagnosis> {
  const [devices, address] = await Promise.all([
    db.collection<Device>(COLLECTIONS.devices).find({ userId: profile._id }).toArray(),
    emailFor(db, profile._id),
  ])

  const suppression = address
    ? await db
        .collection<EmailSuppression>(COLLECTIONS.emailSuppressions)
        .findOne({ _id: address.email.trim().toLowerCase() })
    : null

  return {
    devices: devices.map((device) => ({
      platform: device.platform,
      pushEnabled: device.pushEnabled !== false,
      hasDeviceId: device.deviceId !== undefined,
      locale: device.locale ?? null,
      updatedAt: device.updatedAt ? new Date(device.updatedAt).toISOString() : null,
    })),
    /*
     * Read through `notificationsAllowed` rather than printed raw. The field
     * holds three historical shapes — one boolean for everything, a bare
     * boolean per kind, and the current per-channel object — and only that
     * function knows what each means. A panel that showed the stored value
     * would be showing something nobody can act on.
     */
    prefs: NOTIFICATION_TYPES.map((type) => ({
      type,
      push: notificationsAllowed(profile.settings?.notifications, type, 'push'),
      email: notificationsAllowed(profile.settings?.notifications, type, 'email'),
    })),
    suppression: suppression
      ? { reason: suppression.reason, at: suppression.at.toISOString() }
      : null,
  }
}

/** Whether a returning v1 account actually came back, and how far it got. */
async function diagnoseLegacy(db: Db, profile: Profile): Promise<LegacyDiagnosis> {
  const handles = [profile.handle, profile.previousHandle].filter(
    (handle): handle is string => typeof handle === 'string',
  )
  const [staged, reserved] = await Promise.all([
    db.collection(COLLECTIONS.legacyProfiles).countDocuments({ handle: { $in: handles } }),
    db.collection(COLLECTIONS.handleReservations).countDocuments({ handle: { $in: handles } }),
  ])
  return {
    staged: staged > 0,
    reserved: reserved > 0,
    restored: profile.restoredFromV1 !== undefined,
    previousHandle: profile.previousHandle ?? null,
  }
}
