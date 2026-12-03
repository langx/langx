import {
  ERROR_CODES,
  giftCodeRedeemSchema,
  giveProPartnerGiftSchema,
  revenueCatWebhookBodySchema,
  shortDisplayName,
  type GiftCodeRedeemResult,
  type ProPartnerGiftResult,
  type ProWeekRecapResponse,
} from '@langx/shared'
import { timingSafeEqual } from 'node:crypto'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { ApiError } from '../lib/ApiError'
import { requireMember } from '../middleware/requireAuth'
import { asFakeRevenueCat } from '../modules/billing/fakeRevenueCat'
import { redeemGiftCode } from '../modules/billing/giftCodes'
import { grantProGiftNow, type ProGiftDeps } from '../modules/billing/proGifts'
import { getProPartnerGiftOptions, giveProPartnerGift } from '../modules/billing/proPartnerGifts'
import { acknowledgeProWeekRecap, readProWeekRecap } from '../modules/billing/proWeek'
import { refreshEntitlement } from '../modules/billing/refresh'
import { processRevenueCatWebhook } from '../modules/billing/webhook'
import { getProfile } from '../modules/profiles/profiles'
import { toOwnProfileWire } from '../modules/profiles/ownProfileWire'
import { fanOutMessage } from '../ws/fanOut'

/**
 * What the local harness can make the fake store do. Not "every RevenueCat
 * event type": each of these is one a user can actually cause from the app or
 * their store account, and the point of the harness is to reproduce the flow a
 * person goes through. Replaying arbitrary event types is what
 * `scripts/revenuecat-webhook.ts` is for.
 */
const testEventBodySchema = z
  .object({
    action: z.enum(['purchase', 'cancel', 'expire']),
    /** A `PACKAGES` identifier. Required by `purchase`, meaningless to the rest. */
    packageId: z.string().min(1).optional(),
  })
  .refine((body) => body.action !== 'purchase' || body.packageId !== undefined, {
    message: 'packageId is required for a purchase',
    path: ['packageId'],
  })

// eslint-disable-next-line @typescript-eslint/require-await -- Fastify plugin signature
export const billingRoutes: FastifyPluginAsyncZod = async (app) => {
  // Not `requireAuth` — this is RevenueCat calling us, not a user session.
  // RevenueCat doesn't sign webhooks cryptographically; the shared secret in
  // the `Authorization` header, set the same way in the RevenueCat dashboard
  // and here, is the actual defense (see env.ts's doc comment).
  app.post(
    '/webhooks/revenuecat',
    { schema: { body: revenueCatWebhookBodySchema } },
    async (request, reply) => {
      if (!app.env.REVENUECAT_WEBHOOK_AUTH_HEADER) {
        throw new ApiError(ERROR_CODES.INTERNAL, 'Billing is not configured')
      }
      if (!sameSecret(request.headers.authorization, app.env.REVENUECAT_WEBHOOK_AUTH_HEADER)) {
        throw new ApiError(ERROR_CODES.UNAUTHENTICATED, 'Invalid webhook credentials')
      }

      const result = await processRevenueCatWebhook(
        app.mongo.db,
        request.body.event,
        app.revenueCat,
        { email: app.email, push: app.push, logger: request.log },
      )
      return reply.send(result)
    },
  )

  app.post('/billing/refresh', { preHandler: requireMember }, async (request, reply) => {
    const entitlement = await refreshEntitlement(app.mongo.db, app.revenueCat, request.userId)
    return reply.send(entitlement)
  })

  /**
   * Redeems a gift code for months of Pro — see `modules/billing/giftCodes.ts`.
   *
   * Refused before anything is counted when billing is not configured: the
   * gift would be a row nothing ever grants. Otherwise every attempt counts
   * against the hour, right or wrong, and a redemption is granted at once,
   * as the operator's button does, so the paywall can celebrate straight
   * away. A grant RevenueCat did not answer stays pending for the scheduler,
   * and the answer says so.
   *
   * REST only: there is no socket event for this, so there is no second door
   * to guard.
   */
  app.post(
    '/me/gift-code',
    { preHandler: requireMember, schema: { body: giftCodeRedeemSchema } },
    async (request, reply) => {
      const db = app.mongo.db
      if (!app.env.REVENUECAT_SECRET_API_KEY && !app.env.REVENUECAT_FAKE_STORE) {
        throw new ApiError(ERROR_CODES.GIFT_CODE_REJECTED, 'Gift codes are not available here', {
          reason: 'unavailable',
        })
      }

      const outcome = await redeemGiftCode(db, { userId: request.userId, code: request.body.code })
      if (outcome.kind === 'throttled') {
        throw new ApiError(ERROR_CODES.RATE_LIMITED, 'Too many attempts — try again later', {
          retryAt: outcome.retryAt.toISOString(),
        })
      }
      if (outcome.kind === 'rejected') {
        throw new ApiError(ERROR_CODES.GIFT_CODE_REJECTED, 'That code cannot be redeemed', {
          reason: outcome.reason,
        })
      }

      const granted =
        (await grantProGiftNow(db, grantDeps(request.log), outcome.gift._id)) ?? outcome.gift

      const result: GiftCodeRedeemResult = {
        months: granted.months,
        endsAt: granted.endsAt ? granted.endsAt.toISOString() : null,
        status: granted.status === 'granted' ? 'granted' : 'pending',
      }
      return reply.send(result)
    },
  )

  /**
   * What the plan screen's "Give a week of Pro" card draws — see
   * `getProPartnerGiftOptions`. Always 200: a refusal is the card's state,
   * not an error.
   */
  app.get('/me/pro-gift/options', { preHandler: requireMember }, async (request, reply) => {
    return reply.send(await getProPartnerGiftOptions(app.mongo.db, request.userId))
  })

  /**
   * A paying subscriber gives the other person in a thread a week of Pro,
   * granted at once like a gift code so the sheet can say it landed. Refused
   * as `disabled` where nothing could grant it. REST only: no socket event
   * reaches this, so there is no second door to guard.
   */
  app.post(
    '/me/pro-gift',
    { preHandler: requireMember, schema: { body: giveProPartnerGiftSchema } },
    async (request, reply) => {
      const db = app.mongo.db
      if (!app.env.REVENUECAT_SECRET_API_KEY && !app.env.REVENUECAT_FAKE_STORE) {
        throw new ApiError(ERROR_CODES.PRO_PARTNER_GIFT_REFUSED, 'Gifting Pro is not available', {
          reason: 'disabled',
        })
      }
      const { gift, recipient } = await giveProPartnerGift(
        db,
        request.userId,
        request.body.conversationId,
      )
      const granted = (await grantProGiftNow(db, grantDeps(request.log), gift._id)) ?? gift
      const result: ProPartnerGiftResult = {
        displayName: shortDisplayName(recipient.displayName ?? recipient.handle),
        endsAt: granted.endsAt ? granted.endsAt.toISOString() : null,
        status: granted.status === 'granted' ? 'granted' : 'pending',
      }
      return reply.send(result)
    },
  )

  /**
   * The Pro Week's recap, when it is due — see `readProWeekRecap` for when it
   * is and is not. `{ recap: null }` rather than a 404: "nothing to show" is
   * the answer nearly every account gets, and an error would read as a fault.
   */
  app.get('/me/pro-week', { preHandler: requireMember }, async (request, reply) => {
    const profile = await getProfile(app.mongo.db, request.userId)
    const result: ProWeekRecapResponse = {
      recap: profile ? await readProWeekRecap(app.mongo.db, profile) : null,
    }
    return reply.send(result)
  })

  /** The recap was seen. Idempotent; the first device to get there settles it for all. */
  app.post('/me/pro-week/recap/ack', { preHandler: requireMember }, async (request, reply) => {
    await acknowledgeProWeekRecap(app.mongo.db, request.userId)
    return reply.code(204).send()
  })

  if (app.env.REVENUECAT_FAKE_STORE) registerTestStoreRoute(app)

  /** What a gift granted from a request needs: the store, the mail, the @langx fan-out. */
  function grantDeps(log: { warn: (obj: object, msg: string) => void }): ProGiftDeps {
    return {
      revenueCat: app.revenueCat,
      email: app.email,
      fanOut: (delivery, { push }) =>
        fanOutMessage(app, app.io, delivery.conversation, delivery.message, {
          pushWhenAway: push,
        }),
      warn: (error, message) => log.warn({ err: error }, message),
    }
  }
}

/**
 * `POST /billing/test-event` — buy, cancel or expire against the fake store.
 *
 * Registered only when `REVENUECAT_FAKE_STORE` is on, which `loadEnv` refuses
 * under `NODE_ENV=production`. See `docs/billing-testing.md`.
 *
 * It deliberately does **not** shortcut to writing `profiles.entitlement`. The
 * fake store produces the event RevenueCat would have sent and this handler
 * puts it through `processRevenueCatWebhook`, the same function the real
 * webhook route calls with the same arguments — so what the harness exercises
 * is the production path, and a bug in it fails here too. What is skipped is
 * only the HTTP hop and its shared-secret check, which have their own tests
 * and their own script.
 */
function registerTestStoreRoute(app: Parameters<FastifyPluginAsyncZod>[0]): void {
  const store = asFakeRevenueCat(app.revenueCat)
  if (!store) {
    // Refusing to boot rather than skipping the route: the flag is set, so
    // somebody is expecting to be able to buy, and a 404 at the paywall is a
    // much harder thing to explain than a message at startup.
    throw new Error(
      'REVENUECAT_FAKE_STORE is set but the RevenueCat client is not the fake one — check createRevenueCatClientFromEnv',
    )
  }

  app.post(
    '/billing/test-event',
    { schema: { body: testEventBodySchema }, preHandler: requireMember },
    async (request, reply) => {
      const { action, packageId } = request.body
      const userId = request.userId

      // Always the caller's own id, never one from the body. The harness is a
      // development tool, but "grant Pro to any user id you can name" is not a
      // shape worth having anywhere.
      const event =
        action === 'purchase'
          ? store.purchase(userId, packageId ?? '')
          : action === 'cancel'
            ? store.cancel(userId)
            : store.expire(userId)

      if (!event) {
        throw new ApiError(
          ERROR_CODES.VALIDATION_FAILED,
          action === 'purchase'
            ? `No such package: ${packageId ?? ''}`
            : 'Nothing to change — this account has no purchase in the fake store',
        )
      }

      await processRevenueCatWebhook(app.mongo.db, event, store)
      const profile = await getProfile(app.mongo.db, userId)
      return reply.send({
        event: { id: event.id, type: event.type },
        entitlement: profile ? toOwnProfileWire(profile).entitlement : undefined,
      })
    },
  )
}

/**
 * The webhook's shared secret, compared in constant time.
 *
 * `!==` stops at the first differing character, so how long a refusal takes
 * says how much of a guess was right. Lengths are checked first because
 * `timingSafeEqual` throws on a mismatch rather than answering; that only
 * gives away the length.
 */
function sameSecret(given: string | undefined, expected: string): boolean {
  if (given === undefined) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
