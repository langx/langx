import {
  periodTypeOf,
  ENTITLEMENT_CANCEL_EVENTS,
  ENTITLEMENT_GRANT_EVENTS,
  ENTITLEMENT_REVOKE_EVENTS,
  normalizePlanTier,
  tierFromEntitlementIds,
  type BillingPeriodType,
  type RevenueCatEvent,
} from '@langx/shared'
import { MongoServerError, type Db } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { creditReferrerForSubscription } from '../referrals/settle'
import type { Profile } from '../profiles/profiles'
import { refreshEntitlement, refreshEntitlementIfHeld } from './refresh'
import { reconcilePausedLanguages } from '../profiles/languagePause'
import { welcomeIfBecamePro } from './proWelcome'
import type { RevenueCatClient } from './revenueCatClient'
import type { BillingNotifier } from './notify'

export interface SubscriptionRecord {
  eventId: string
  userId: string
  type: string
  store: string
  productId: string
  expiresAt: Date | null
  environment: string
  /**
   * `trial`, `intro` or `normal` when RevenueCat said. The log is the only
   * record of an event once it is applied, and an `INITIAL_PURCHASE` is both
   * a charge and the start of a free week — this is what tells them apart.
   */
  periodType?: BillingPeriodType
  createdAt: Date
}

function isDuplicateKeyError(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000
}

const GRANT_SET = new Set<string>(ENTITLEMENT_GRANT_EVENTS)
const REVOKE_SET = new Set<string>(ENTITLEMENT_REVOKE_EVENTS)
const CANCEL_SET = new Set<string>(ENTITLEMENT_CANCEL_EVENTS)

export interface WebhookResult {
  /** `false` when this `event.id` was already recorded — RevenueCat retries on anything but a 2xx, so a duplicate must still ack cleanly, not reprocess. */
  processed: boolean
}

/**
 * `subscriptions.eventId`'s unique index (db/indexes.ts) is the idempotency
 * guard: insert first, and a duplicate-key error means this exact event was
 * already handled — return early without touching `profiles.entitlement` a
 * second time. Only after a clean insert does entitlement change.
 *
 * `client` is optional so every test that only exercises the recording and
 * idempotency halves can keep calling this with two arguments. Passing it
 * lets the handler ask RevenueCat what a subscriber holds now instead of
 * reading it off the event: see the grant branch and `revoke`.
 */
export async function processRevenueCatWebhook(
  db: Db,
  event: RevenueCatEvent,
  client?: RevenueCatClient,
  notify?: BillingNotifier,
): Promise<WebhookResult> {
  // TRANSFER events have no `app_user_id` at all — the recipient arrives in
  // `transferred_to`. Only the first id matters: RevenueCat lists the target
  // user's aliases, which are all the same person to us.
  const userId = event.app_user_id ?? event.transferred_to?.[0] ?? null

  const record: SubscriptionRecord = {
    eventId: event.id,
    userId: userId ?? 'unknown',
    type: event.type,
    store: event.store ?? 'unknown',
    productId: event.product_id ?? 'unknown',
    expiresAt: event.expiration_at_ms ? new Date(event.expiration_at_ms) : null,
    environment: event.environment ?? 'PRODUCTION',
    createdAt: new Date(),
  }
  const recordedPeriod = periodTypeOf(event.period_type)
  if (recordedPeriod) record.periodType = recordedPeriod

  try {
    await db.collection<SubscriptionRecord>(COLLECTIONS.subscriptions).insertOne(record)
  } catch (error) {
    if (isDuplicateKeyError(error)) return { processed: false }
    throw error
  }

  // Recorded for audit, but there is nobody to grant to or revoke from.
  // Still a 2xx: a payload we cannot act on will not act differently on the
  // fifth redelivery either.
  if (!userId) return { processed: true }

  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const now = new Date()

  /*
   * A sandbox or TestFlight purchase moves the entitlement — a tester has to
   * be able to see the paid app — and nothing else. No mail, no push, no
   * `churnedFrom`, because none of those are about a subscription anybody
   * paid for, and every one of them is customer-facing.
   *
   * Learned on 12 September 2026: a sandbox renewal arrived seven minutes
   * late, and "your payment did not go through" and "your plan has ended"
   * both landed on a real phone, about a card that has never been charged.
   *
   * Defaults to PRODUCTION when RevenueCat did not label the event, which is
   * the safe direction — an unlabelled event is still announced.
   */
  const announce = record.environment === 'PRODUCTION' ? notify : undefined

  /*
   * A TRANSFER moves a subscription off one account and onto another, and
   * RevenueCat sends the webhook to the receiving account only — the one it
   * left gets no EXPIRATION of its own. So each losing account is handled
   * here as if it had received one. Without this it kept Pro until its own
   * `expiresAt`, and on 17 December 2026 the dashboard counted one free week
   * twice: a trial moved between two accounts on one Apple ID on 26 November,
   * and both still held it.
   */
  if (event.type === 'TRANSFER') {
    await revokeTransferredFrom(db, event, record.store, client, announce !== undefined, now)
  }

  if (GRANT_SET.has(event.type)) {
    /*
     * A grant event says what just *arrived*, never what the subscriber now
     * holds, and the two differ: a subscriber can hold a gift, a lifetime and
     * a subscription at once, and an event names only one of them. So the
     * subscriber record is asked instead, which resolves the overlap by
     * `pickEntitlement` — the same thing `EXPIRATION` and `TRANSFER` do. The event-derived
     * write below stays as the fallback for when RevenueCat cannot be asked.
     *
     * The referral credit is not lost on this path: `refreshEntitlement`
     * pays it on the not-paying → paying transition itself.
     *
     * A record that holds *nothing* is not believed on a grant: the event
     * says something was just bought or given, so an empty answer is a record
     * that has not caught up with its own webhook, and the event decides.
     */
    /*
     * Whether they are paying yet, and the only place a webhook can say so.
     * Written on both branches below — the reconciled one has already put the
     * entitlement in place and only this cell is missing from it.
     *
     * Only when RevenueCat said. Absence means "not known", and a nudge about
     * a trial ending has to fire on a positive answer or it goes to
     * subscribers.
     */
    const periodType = record.periodType

    if (client && (await reconciledIfHeld(db, client, userId))) {
      if (periodType) {
        await profiles.updateOne(
          { _id: userId },
          { $set: { 'entitlement.periodType': periodType } },
        )
      }
      return { processed: true }
    }

    const tier = tierFromEntitlementIds(event.entitlement_ids)

    // Falls back to the *lowest paid* tier rather than to free. A grant event
    // whose `entitlement_ids` we cannot read still means the user bought
    // something; defaulting to free would revoke access on a malformed
    // payload, which is the one direction that is never safe to guess in.
    const entitlement: Profile['entitlement'] = {
      tier: tier ?? 'pro',
      willRenew: true,
      store: record.store,
      updatedAt: now,
      ...(periodType ? { periodType } : {}),
    }
    if (record.expiresAt) entitlement.expiresAt = record.expiresAt
    await writeGrant(db, userId, entitlement, now)
  } else if (REVOKE_SET.has(event.type)) {
    await revoke(db, userId, record.store, client, announce !== undefined, now)
  } else if (CANCEL_SET.has(event.type)) {
    // Access continues until expiresAt — only the renewal intent changes.
    await profiles.updateOne(
      { _id: userId },
      { $set: { 'entitlement.willRenew': false, updatedAt: now } },
    )
  }
  /*
   * BILLING_ISSUE changes no entitlement and is not said here either: the
   * "your payment did not go through" letter waits for `runPaymentFailedPass`
   * to look again, because a failed web charge arrives with its own
   * EXPIRATION in the same second and the letter would say the plan stays
   * active as it ends.
   */
  // Anything else unrecognized: recorded above for audit, no entitlement change.

  return { processed: true }
}

/**
 * An account losing what it held: an `EXPIRATION`, or the account a
 * `TRANSFER` moved a subscription away from. One function for both, so a
 * transfer drops an account to free, and records the fall, exactly as an
 * expiry would.
 *
 * `announced` is false for a sandbox or TestFlight event, which moves the
 * entitlement and records no churn — see `announce` in
 * `processRevenueCatWebhook`.
 */
async function revoke(
  db: Db,
  userId: string,
  store: string,
  client: RevenueCatClient | undefined,
  announced: boolean,
  now: Date,
): Promise<void> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)

  // Read before anything is written: the mail says which plan this was about,
  // and by the time an EXPIRATION has been applied the answer is "free".
  const previousTier = announced
    ? ((await profiles.findOne({ _id: userId }, { projection: { entitlement: 1 } }))?.entitlement
        ?.tier ?? 'free')
    : 'free'

  // An EXPIRATION says something ended — never what is left. A subscriber
  // whose subscription lapses while a gift or a second one runs on must
  // land on `pro`, and no field on this event can tell us that. So ask RevenueCat
  // what they hold *now*; only if that is impossible (no secret key, or the
  // API is down) do we fall back to the event's own pessimistic reading.
  if (!client || !(await reconciled(db, client, userId))) {
    const entitlement: Profile['entitlement'] = {
      tier: 'free',
      willRenew: false,
      store,
      updatedAt: now,
    }
    await profiles.updateOne({ _id: userId }, { $set: { entitlement, updatedAt: now } })
    // The fallback skips `refreshEntitlement`, which is where the pause is
    // otherwise worked out; the fall to free is exactly when it changes.
    try {
      await reconcilePausedLanguages(db, userId)
    } catch (error) {
      console.error('[billing] language pause failed', { userId, error })
    }
  }
  /*
   * What was lost, and when — written only on the fall, and never cleared
   * by the upgrade it is meant to cause. `entitlement.updatedAt` cannot
   * answer "how long ago did they churn": an ordinary `/billing/refresh`
   * moves it.
   *
   * It is also the whole trigger for the letter. **Nothing is said here**:
   * an expiry and the renewal that repairs it can arrive minutes apart —
   * the store retries a card, and RevenueCat reports both truthfully — so
   * the mail waits for `runPlanEndedPass` to look again half an hour later
   * and find the account still free. Saying it now is how somebody who
   * never lost anything gets told their plan ended.
   */
  /*
   * Not for a promotional grant running out. A gift of months ending is
   * not somebody leaving a plan they paid for: "your subscription has
   * ended" and the win-back offer a week later would both be about a
   * subscription that never existed. `runProGiftPass` says the one thing
   * worth saying about it, once.
   */
  const promotional = store.toUpperCase() === 'PROMOTIONAL'
  if (previousTier !== 'free' && !promotional) {
    await profiles.updateOne(
      { _id: userId },
      // Normalized: a Polyglot row not yet merged fell from Pro.
      { $set: { churnedFrom: { tier: normalizePlanTier(previousTier), at: now } } },
    )
  }
}

/**
 * The accounts a `TRANSFER` took a subscription from, each revoked as an
 * `EXPIRATION` of its own would be: asked about rather than read off the
 * event, because an account that still holds a gift or a second
 * subscription keeps it.
 *
 * Only ids with a profile here. RevenueCat lists every alias of the losing
 * user, anonymous ids among them, and none of those has an entitlement of
 * ours to take away. An id that is also on the receiving side is left alone:
 * it is the recipient, and this same event grants to it.
 */
async function revokeTransferredFrom(
  db: Db,
  event: RevenueCatEvent,
  store: string,
  client: RevenueCatClient | undefined,
  announced: boolean,
  now: Date,
): Promise<void> {
  const receiving = new Set(event.transferred_to ?? [])
  const ids = (event.transferred_from ?? []).filter((id) => !receiving.has(id))
  if (ids.length === 0) return

  const losing = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .find({ _id: { $in: ids } }, { projection: { _id: 1 } })
    .toArray()
  for (const { _id } of losing) {
    await revoke(db, _id, store, client, announced, now)
  }
}

/**
 * The event-derived write of a grant, for when RevenueCat cannot be asked or
 * has not caught up: the entitlement, then the two edges a purchase owes —
 * the Pro welcome and the referrer's top-up.
 */
async function writeGrant(
  db: Db,
  userId: string,
  entitlement: Profile['entitlement'],
  now: Date,
): Promise<void> {
  /*
   * With the pre-image, for the welcome: this is the path a purchase takes
   * when RevenueCat cannot be asked, and the reconciled path has its own
   * edge inside `refreshEntitlement`. Swallowed like the credit below, and
   * for the same reason.
   */
  const before = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOneAndUpdate(
      { _id: userId },
      { $set: { entitlement, updatedAt: now } },
      { returnDocument: 'before', projection: { entitlement: 1 } },
    )
  try {
    await welcomeIfBecamePro(db, userId, before?.entitlement, entitlement, now)
  } catch (error) {
    console.error('[billing] pro welcome failed', { userId, error })
  }

  /*
   * Any grant event, once the entitlement it wrote is one somebody pays
   * for — a first purchase, or the `RENEWAL` that turns a free week into a
   * charged month. It used to be `INITIAL_PURCHASE` alone, which is also
   * the event for starting a trial, so a free week somebody cancelled on
   * day six paid their referrer in full. `creditReferrerForSubscription`
   * checks `isPaidPurchase` and is idempotent, so a redelivery or the
   * client's refresh racing this pays once.
   *
   * Failure is swallowed for the reason `grantWelcomePack`'s is: the
   * subscription is what the user paid for and it is already recorded above,
   * and losing a referral top-up to a transient write is not worth failing
   * the webhook RevenueCat is waiting on.
   */
  try {
    await creditReferrerForSubscription(db, userId, entitlement, now)
  } catch (error) {
    console.error('[referral] subscription credit failed', { userId, error })
  }
}

/**
 * A grant that arrived before its profile did, replayed from the log.
 *
 * The paywall can come before onboarding, and every write the webhook made
 * then matched nothing. Onboarding asks RevenueCat first; this is for when it
 * cannot — no key, an outage, or a subscriber record that has not caught up
 * with its own webhook — and is the same fallback the webhook takes itself.
 *
 * Only the latest event decides: a later `EXPIRATION` means nothing is held,
 * a later `CANCELLATION` means it is held but will not renew. Returns whether
 * anything was written.
 */
export async function applyLoggedGrant(db: Db, userId: string, now: Date): Promise<boolean> {
  const events = await db
    .collection<SubscriptionRecord>(COLLECTIONS.subscriptions)
    .find({ userId, type: { $in: [...GRANT_SET, ...REVOKE_SET, ...CANCEL_SET] } })
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray()

  let cancelled = false
  for (const event of events) {
    if (CANCEL_SET.has(event.type)) {
      cancelled = true
      continue
    }
    if (REVOKE_SET.has(event.type)) return false
    if (event.expiresAt && event.expiresAt <= now) return false

    const entitlement: Profile['entitlement'] = {
      tier: 'pro',
      willRenew: !cancelled,
      store: event.store,
      updatedAt: now,
      ...(event.periodType ? { periodType: event.periodType } : {}),
    }
    if (event.expiresAt) entitlement.expiresAt = event.expiresAt
    await writeGrant(db, userId, entitlement, now)
    return true
  }
  return false
}

/**
 * Writes the entitlement RevenueCat reports right now, returning `false` when
 * it could not be asked. Swallowing the error is deliberate: billing being
 * unreachable must not turn into a non-2xx, because RevenueCat would then
 * retry this event forever while the caller has a perfectly good fallback.
 */
async function reconciled(db: Db, client: RevenueCatClient, userId: string): Promise<boolean> {
  try {
    await refreshEntitlement(db, client, userId)
    return true
  } catch {
    return false
  }
}

/** `reconciled`, for a grant: also `false` when the record holds nothing yet. */
async function reconciledIfHeld(
  db: Db,
  client: RevenueCatClient,
  userId: string,
): Promise<boolean> {
  try {
    return await refreshEntitlementIfHeld(db, client, userId)
  } catch {
    return false
  }
}
