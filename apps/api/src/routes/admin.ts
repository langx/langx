import {
  ERROR_CODES,
  adminLatestVersionSchema,
  adminListQuerySchema,
  adminModActionListQuerySchema,
  adminMeasureQuerySchema,
  adminMinVersionSchema,
  adminCaptchaRequiredSchema,
  adminFlagSchema,
  adminMemberListQuerySchema,
  adminMessageSchema,
  adminReportListQuerySchema,
  adminFeedbackListQuerySchema,
  adminGiftCodeCreateSchema,
  adminGiftCodeUpdateSchema,
  adminGiftProSchema,
  adminTokenGiftSchema,
  adminSocialPostActionSchema,
  adminSocialPostsQuerySchema,
  type AdminSocialPostsDto,
  adminBulkSuspendSchema,
  adminSuspendSchema,
  adminUserSearchSchema,
  photoRemoveSchema,
  bountyAwardSchema,
  broadcastCreateSchema,
  broadcastImageSchema,
  broadcastUpdateSchema,
  compareVersions,
  HEARD_ABOUT_OPTIONS,
  HEARD_ABOUT_POLL_ID,
  type HeardAboutView,
  reviewDecisionSchema,
  versionForPlatform,
  withPlatformVersion,
} from '@langx/shared'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { COLLECTIONS } from '../db/collections'
import { ApiError } from '../lib/ApiError'
import { assertOwnObject } from '../lib/assertOwnBucket'
import { authId } from '../lib/authId'
import { requireAdmin } from '../middleware/requireAuth'
import { recordAdminAction } from '../modules/admin/auditLog'
import {
  grantProGiftNow,
  holdsLifetime,
  proGiftKey,
  queueProGift,
} from '../modules/billing/proGifts'
import {
  createGiftCode,
  getGiftCode,
  listGiftCodeRedemptions,
  listGiftCodes,
  setGiftCodeActive,
} from '../modules/billing/giftCodes'
import {
  countBroadcastAudience,
  createBroadcast,
  deleteBroadcast,
  getBroadcast,
  isUntestedDraft,
  listBroadcasts,
  markBroadcastTested,
  setBroadcastImage,
  setBroadcastStatus,
  updateBroadcastBodies,
} from '../modules/admin/broadcast'
import { sendBroadcastTest } from '../modules/admin/broadcastQueue'
import { pollResults, recentPollAnswers } from '../modules/chat/polls'
import { getReport, listAppeals, listReports, toObjectId } from '../modules/admin/reports'
import { FUNNEL_WINDOWS, readFunnel } from '../modules/admin/funnel'
import { readAdminMeasure } from '../modules/admin/measure'
import { readMoneyTimeline } from '../modules/admin/moneyTimeline'
import { listOnline, readAdminPulse } from '../modules/admin/pulse'
import { forgetAdminStats, readAdminStats } from '../modules/admin/stats'
import { findAdminUser, getAdminUser, listMembers, searchAdminUsers } from '../modules/admin/users'
import { suspendMany } from '../modules/admin/bulkSuspend'
import { findLinkedAccounts } from '../modules/admin/linked'
import { getAppConfig, setAppConfigFlag, updateAppConfig } from '../modules/appConfig/appConfig'
import { payBounty } from '../modules/feedback/awardBounty'
import {
  getFeedback,
  listFeedback,
  markFeedbackReplied,
  updateFeedback,
} from '../modules/feedback/reports'
import { setPostHidden } from '../modules/feed/feed'
import { applyReviewDecision, type ReviewRefusal } from '../modules/moderation/decide'
import { rewardReporter } from '../modules/moderation/reward'
import { giveTokens } from '../modules/tokens/adminGift'
import {
  approveModAction,
  grantModerator,
  listModActions,
  listModeratorSummaries,
  revertModAction,
  revokeModerator,
  rewardModAction,
} from '../modules/moderation/moderatorActions'
import { warnReported } from '../modules/moderation/warn'
import { deliverOfficialMessage } from '../modules/official/deliver'
import { emailOfficialNote } from '../modules/official/noteEmail'
import { getProfile, removeAvatar, removePhoto, type Profile } from '../modules/profiles/profiles'
import { socialConnected } from '../modules/social/adapters'
import { applySocialPostAction, listSocialPosts, toSocialPostDto } from '../modules/social/posts'
import { fanOutMessage } from '../ws/fanOut'
import { userRoom } from '../ws/types'

/**
 * The operator panel's API.
 *
 * Everything here is behind `requireAdmin`, which reads a flag on a profile —
 * see the note on that guard for why `ADMIN_USER_IDS` is not what authorises
 * it.
 *
 * JSON and nothing else. The two server-rendered pages in `moderation.ts` and
 * `feedback.ts` stay exactly where they are: a signed link in a mailbox is the
 * path that still works when nobody can sign in, and the one somebody can be
 * handed without an account. The panel is the surface you reach for; those are
 * the one you fall back to. Both drive `applyReviewDecision`, so neither can
 * drift from the other.
 *
 * Every mutating route records what it did *after* it did it, through
 * `recordAdminAction`, which never throws — see the note there.
 */

/** What a refusal from `applyReviewDecision` becomes over JSON. */
const REFUSALS: Record<ReviewRefusal, [code: string, status: number, message: string]> = {
  action_not_allowed: [ERROR_CODES.VALIDATION_FAILED, 400, 'That decision does not belong here'],
  account_gone: [ERROR_CODES.NOT_FOUND, 404, 'That account no longer exists'],
  not_a_post: [ERROR_CODES.VALIDATION_FAILED, 400, 'That report is not about a post'],
  post_gone: [ERROR_CODES.NOT_FOUND, 404, 'That post no longer exists'],
  not_a_comment: [ERROR_CODES.VALIDATION_FAILED, 400, 'That report is not about a comment'],
  comment_gone: [ERROR_CODES.NOT_FOUND, 404, 'That comment no longer exists'],
  not_a_testimonial: [ERROR_CODES.VALIDATION_FAILED, 400, 'That report is not about a review'],
  testimonial_gone: [ERROR_CODES.NOT_FOUND, 404, 'That review no longer exists'],
}

// eslint-disable-next-line @typescript-eslint/require-await -- Fastify plugin signature
export const adminRoutes: FastifyPluginAsyncZod = async (app) => {
  /**
   * Ceilings rather than anti-abuse limits: one person holds this flag, and
   * what these guard against is a stuck client or a slipped keypress. Disabled
   * under test, the way `moderation.ts` and `feedback.ts` both do it.
   */
  const limit = (max: number, timeWindow: string) =>
    app.env.NODE_ENV === 'test' ? false : { max, timeWindow }

  /**
   * The dashboard, in UTC days whoever reads it — see the note at the top of
   * `modules/admin/stats.ts`.
   */
  app.get('/admin/stats', { preHandler: requireAdmin }, async (_request, reply) => {
    return reply.send(await readAdminStats(app.mongo.db))
  })

  /**
   * How many people are in the app right now, and the day behind it.
   *
   * Its own route rather than a field on `/admin/stats` because the two are
   * read at different rates: the dashboard polls this every few seconds, and
   * the stats behind that route are a minute-cached `Promise.all` of nine
   * queries that must not run at that rate. One indexed count and one bounded
   * read of `presenceSamples` — see `modules/admin/pulse.ts`.
   */
  app.get('/admin/pulse', { preHandler: requireAdmin }, async (_request, reply) => {
    return reply.send(await readAdminPulse(app.mongo.db))
  })

  /**
   * The people behind that count.
   *
   * No paging, unlike every other list in this file: the population is
   * whoever was seen in the last five minutes, so a cursor would page through
   * a set that has changed underneath it. One capped, indexed read instead —
   * see `ONLINE_LIST_LIMIT`.
   */
  app.get('/admin/online', { preHandler: requireAdmin }, async (_request, reply) => {
    return reply.send({ items: await listOnline(app.mongo.db) })
  })

  /**
   * Where people stop between installing the app and paying for it.
   *
   * Its own route and not a field on `/admin/stats`, because it is the one
   * thing the panel asks that leaves this machine: a funnel over all time is a
   * scan of every event the project has, and hanging the dashboard on a
   * third party's query queue would mean PostHog being slow made the reports
   * queue slow. Half-hour memory on the module behind it, per window.
   *
   * An instance with no `POSTHOG_QUERY_API_KEY` answers 200 with a reason
   * rather than an error: no analytics is a supported way to run LangX, and
   * the panel prints the reason where the funnel would have been.
   */
  app.get(
    '/admin/funnel',
    {
      preHandler: requireAdmin,
      schema: { querystring: z.object({ window: z.enum(FUNNEL_WINDOWS).default('30d') }) },
    },
    async (request, reply) => {
      return reply.send(await readFunnel(app.env, request.query.window))
    },
  )

  /**
   * The baseline: weekly cohorts with Day 1 / 7 / 30 return and activation,
   * how first messages fare, and which limits people hit.
   *
   * One route for the three because they share the one expensive read — the
   * conversations of the window and their first replies — and a screen that
   * showed them side by side would otherwise pay for it twice. Five minutes of
   * memory behind it, per window of weeks. Read only, and private: see the note
   * at the top of `modules/admin/measure.ts` for where each figure comes from
   * and why none of it may reach the public stats page.
   */
  app.get(
    '/admin/measure',
    { preHandler: requireAdmin, schema: { querystring: adminMeasureQuerySchema } },
    async (request, reply) => {
      return reply.send(await readAdminMeasure(app.mongo.db, request.query.weeks))
    },
  )

  /**
   * Where new accounts say they heard of us — the poll under the welcome.
   * Every option is in the counts, at 0 if nobody picked it, beside the latest
   * answers with who gave them. Private, like `/admin/measure`.
   */
  app.get('/admin/heard-about', { preHandler: requireAdmin }, async (_request, reply) => {
    const [results, recent] = await Promise.all([
      pollResults(app.mongo.db, HEARD_ABOUT_POLL_ID, HEARD_ABOUT_OPTIONS),
      recentPollAnswers(app.mongo.db, HEARD_ABOUT_POLL_ID, 50),
    ])
    const view: HeardAboutView = { results, recent }
    return reply.send(view)
  })

  /**
   * Telling everyone on an older build that a new one is in the stores.
   *
   * One of the two pieces of `AppConfig` the panel writes, with `minVersion`
   * below, and the exception is about *when* it is needed rather than about
   * convenience. This is set the moment a store release goes live — a moment
   * decided by Apple's review queue, not by whether anybody is sitting at a
   * machine that can reach Mongo. Maintenance and the flags stay in
   * `scripts/maintenance.ts`; see `adminLatestVersionSchema` for where the line
   * is and why it is there.
   *
   * Read-modify-write rather than a `$set` on the nested key, which is what the
   * script does too: one operator holds this flag, so the race the atomic
   * version would win does not exist, and two mechanisms that look different
   * would be the thing that eventually disagrees. `updateAppConfig` drops the
   * ten-second memory cache, so setting iOS and then Android reads the first
   * write back rather than the value it replaced.
   *
   * The merge goes through `withPlatformVersion` rather than a computed key:
   * see the note there for why a validated platform is still not written as
   * `[platform]:` when it came off a request.
   */
  app.post(
    '/admin/app-config/latest-version',
    {
      preHandler: requireAdmin,
      schema: { body: adminLatestVersionSchema },
      config: { rateLimit: limit(20, '1 minute') },
    },
    async (request, reply) => {
      const { platform, version } = request.body
      const current = await getAppConfig(app.mongo.db)
      const config = await updateAppConfig(app.mongo.db, {
        latestVersion: withPlatformVersion(current.latestVersion, platform, version),
      })
      /*
       * The dashboard prints this config and memoises for a minute, which is
       * right for counts and wrong for a value the operator has this second
       * typed: without this the screen answers the press by showing what it
       * showed before, and the natural second press sets it twice.
       */
      forgetAdminStats()

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'appConfig.latestVersion',
        payload: { platform, version },
      })
      return reply.send(config)
    },
  )

  /**
   * Forcing everyone below a version to update before they can go on.
   *
   * The day a breaking store release goes live, not in an incident — which is
   * why it sits beside the banner rather than with the kill switch in
   * `scripts/maintenance.ts`. Every client already reads it: `AppGate` blocks on
   * `updateRequired` at launch and on every return to the foreground, signed in
   * or not.
   *
   * Refused above the platform's `latestVersion`. A minimum nobody can install
   * sends every user to a store listing that cannot satisfy it — the whole
   * platform locked out by one typo, and on the web, where the served bundle
   * *is* the latest, with nowhere at all to go. Publishing the build and
   * raising the banner first is the order anyway; this makes it the only one.
   * Lowering is always allowed, so a mistake is undone from the same field.
   */
  app.post(
    '/admin/app-config/min-version',
    {
      preHandler: requireAdmin,
      schema: { body: adminMinVersionSchema },
      config: { rateLimit: limit(20, '1 minute') },
    },
    async (request, reply) => {
      const { platform, version } = request.body
      const current = await getAppConfig(app.mongo.db)
      const latest = versionForPlatform(current.latestVersion, platform)
      if (compareVersions(version, latest) > 0) {
        throw new ApiError(
          ERROR_CODES.VALIDATION_FAILED,
          `Minimum ${version} is above the latest ${platform} version (${latest}); raise that first`,
        )
      }
      const config = await updateAppConfig(app.mongo.db, {
        minVersion: withPlatformVersion(current.minVersion, platform, version),
      })
      forgetAdminStats()

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'appConfig.minVersion',
        payload: { platform, version },
      })
      return reply.send(config)
    },
  )

  /**
   * Requiring a Turnstile token on email sign-up, sign-in and reset.
   *
   * Thrown the day `minVersion` moves everybody to a build that sends one —
   * before that, refusing a missing token locks every older build out of the
   * password forms. Off is the undo and is never refused. Writes its own
   * flag and nothing else, like the Flags route below: writing the flags whole
   * from this machine's cached read could put back a switch another machine
   * made seconds ago. See `auth/captcha.ts`.
   */
  app.post(
    '/admin/app-config/captcha-required',
    {
      preHandler: requireAdmin,
      schema: { body: adminCaptchaRequiredSchema },
      config: { rateLimit: limit(20, '1 minute') },
    },
    async (request, reply) => {
      const { required } = request.body
      const config = await setAppConfigFlag(app.mongo.db, 'captchaRequired', required)
      forgetAdminStats()

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'appConfig.captchaRequired',
        payload: { required },
      })
      return reply.send(config)
    },
  )

  /**
   * Switching one of the other flags, from the panel's Flags page.
   *
   * The captcha route's shape: the name is checked against the flags
   * schema's keys by `adminFlagSchema` before this runs, and every switch
   * lands in the audit log with the name and the value. The write differs on
   * purpose. It sets one dotted path rather than writing the flags whole from
   * a cached read, so two switches made close together on two machines cannot
   * undo each other (`setAppConfigFlag`). Maintenance is
   * not here and never will be — the panel is 503 while it is on, so it
   * cannot be the switch; that stays `scripts/maintenance.ts`. See
   * `docs/decisions.md` → _The flags are switched from the panel, and every
   * switch is audited_.
   */
  app.post(
    '/admin/app-config/flags',
    {
      preHandler: requireAdmin,
      schema: { body: adminFlagSchema },
      config: { rateLimit: limit(20, '1 minute') },
    },
    async (request, reply) => {
      const { flag, value } = request.body
      const config = await setAppConfigFlag(app.mongo.db, flag, value)
      forgetAdminStats()

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'appConfig.flag',
        payload: { flag, value },
      })
      return reply.send(config)
    },
  )

  // ── reports ──────────────────────────────────────────────────────────────

  app.get(
    '/admin/reports',
    { preHandler: requireAdmin, schema: { querystring: adminReportListQuerySchema } },
    async (request, reply) => {
      return reply.send(await listReports(app.mongo.db, request.query))
    },
  )

  app.get(
    '/admin/reports/:id',
    { preHandler: requireAdmin, schema: { params: z.object({ id: z.string() }) } },
    async (request, reply) => {
      const report = await getReport(app.mongo.db, request.params.id)
      if (!report) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')
      return reply.send(report)
    },
  )

  app.post(
    '/admin/reports/:id/decision',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: reviewDecisionSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const reportId = toObjectId(request.params.id)
      const report = reportId
        ? await app.mongo.db
            .collection<{ reportedId: string }>(COLLECTIONS.reports)
            .findOne({ _id: reportId })
        : null
      if (!report || !reportId) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')

      const result = await applyReviewDecision(app, {
        kind: 'report',
        userId: report.reportedId,
        reportId,
        action: request.body.action,
        ...(request.body.days === undefined ? {} : { days: request.body.days }),
        byAdminId: request.userId,
      })
      if (!result.ok) return refuse(reply, result.refusal)

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'report.decide',
        subjectUserId: report.reportedId,
        refId: request.params.id,
        payload: { ...request.body },
      })
      return reply.send(result.outcome)
    },
  )

  /**
   * Thanking whoever filed a report, in tokens.
   *
   * Beside the decision rather than part of it: any report can be thanked,
   * whatever was decided, and deciding again must not pay again. The bounty's
   * bounds and the bounty's once-only rule — see `rewardReporter`.
   */
  app.post(
    '/admin/reports/:id/reward',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: bountyAwardSchema },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      const result = await rewardReporter(app, {
        reportId: request.params.id,
        amount: request.body.amount,
        byAdminId: request.userId,
      })
      if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')

      if (result.awarded) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'report.reward',
          subjectUserId: result.reporterId,
          refId: request.params.id,
          payload: { amount: result.amount },
        })
      }
      return reply.send({ awarded: result.awarded, amount: result.amount })
    },
  )

  /**
   * Warning the reported account from @langx, before any suspension.
   *
   * The words are the operator's — the panel fills them in from the report's
   * reason and they can be edited — so the body is the same shape as a message
   * from the search box. What differs is that the report remembers it: see
   * `warnReported`.
   */
  app.post(
    '/admin/reports/:id/warn',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: adminMessageSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const result = await warnReported(app, {
        reportId: request.params.id,
        body: request.body.body,
        byAdminId: request.userId,
      })
      if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')

      /*
       * Always mailed too, as every note to one person is: a warning is usually
       * followed by a suspension, and a suspended account cannot open the
       * thread it was written to. Only for the press that warned — a second
       * press sends nothing, so it mails nothing — and a failed mail is logged
       * rather than thrown, the warning being delivered.
       */
      let emailed = false
      if (result.warned && result.messageId) {
        try {
          emailed =
            (await emailOfficialNote(app.mongo.db, app.email, {
              userId: result.reportedId,
              messageId: result.messageId,
              body: request.body.body,
            })) === 'sent'
        } catch (error) {
          request.log.warn({ err: error, userId: result.reportedId }, 'warning email failed')
        }
      }

      if (result.warned) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'report.warn',
          subjectUserId: result.reportedId,
          refId: request.params.id,
        })
      }
      return reply.send({ warned: result.warned, emailed })
    },
  )

  // ── moderators ───────────────────────────────────────────────────────────

  /**
   * Making somebody a moderator, and unmaking them. The role is a member's,
   * so it is handed out here rather than by a script: it changes as often as
   * people do. See `grantModerator` for who cannot hold it.
   */
  app.post(
    '/admin/users/:userId/moderator',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }) },
      config: { rateLimit: limit(30, '1 minute') },
    },
    async (request, reply) => {
      const result = await grantModerator(app.mongo.db, request.params.userId, request.userId)
      if (!result.ok) {
        if (result.refusal === 'not_found') {
          throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
        }
        throw new ApiError(
          ERROR_CODES.VALIDATION_FAILED,
          `This account cannot be a moderator (${result.refusal})`,
        )
      }
      if (result.changed) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'moderator.grant',
          subjectUserId: request.params.userId,
        })
      }
      return reply.send({ moderator: true, changed: result.changed })
    },
  )

  app.delete(
    '/admin/users/:userId/moderator',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }) },
      config: { rateLimit: limit(30, '1 minute') },
    },
    async (request, reply) => {
      const changed = await revokeModerator(app.mongo.db, request.params.userId)
      if (changed) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'moderator.revoke',
          subjectUserId: request.params.userId,
        })
      }
      return reply.send({ moderator: false, changed })
    },
  )

  /** Every moderator, with how many of their decisions wait, stood and were undone. */
  app.get('/admin/moderators', { preHandler: requireAdmin }, async (_request, reply) => {
    return reply.send({ items: await listModeratorSummaries(app.mongo.db) })
  })

  /** Every report a moderator acted on, a tab per review state. */
  app.get(
    '/admin/mod-actions',
    { preHandler: requireAdmin, schema: { querystring: adminModActionListQuerySchema } },
    async (request, reply) => {
      return reply.send(await listModActions(app.mongo.db, request.query))
    },
  )

  app.post(
    '/admin/mod-actions/:id/approve',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }) },
      config: { rateLimit: limit(120, '1 minute') },
    },
    async (request, reply) => {
      const result = await approveModAction(app.mongo.db, request.params.id, request.userId)
      if (result === 'not_found') throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such decision')
      if (result === 'approved') {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'modAction.approve',
          refId: request.params.id,
        })
      }
      return reply.send({ approved: result === 'approved' })
    },
  )

  /**
   * Undoing what a moderator decided. The report goes back to the open queue,
   * so the decision that should have been made is made from the same screen
   * as any other — see `revertModAction`.
   */
  app.post(
    '/admin/mod-actions/:id/revert',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }) },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const result = await revertModAction(app, request.params.id, request.userId)
      if (!result.ok) {
        if (result.refusal === 'not_found') {
          throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such decision')
        }
        return reply.send({ reverted: false })
      }
      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'modAction.revert',
        subjectUserId: result.action.subjectUserId,
        refId: request.params.id,
        payload: { action: result.action.action, moderatorId: result.action.moderatorId },
      })
      return reply.send({ reverted: true })
    },
  )

  /** Thanking a moderator for one decision. Once per decision — see `rewardModAction`. */
  app.post(
    '/admin/mod-actions/:id/reward',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: bountyAwardSchema },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      const result = await rewardModAction(app, {
        id: request.params.id,
        amount: request.body.amount,
        byAdminId: request.userId,
      })
      if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such decision')
      if (result.awarded) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'modAction.reward',
          subjectUserId: result.moderatorId,
          refId: request.params.id,
          payload: { amount: result.amount },
        })
      }
      return reply.send({ awarded: result.awarded, amount: result.amount })
    },
  )

  // ── appeals ──────────────────────────────────────────────────────────────

  app.get(
    '/admin/appeals',
    { preHandler: requireAdmin, schema: { querystring: adminListQuerySchema } },
    async (request, reply) => {
      return reply.send(await listAppeals(app.mongo.db, { ...request.query, status: 'open' }))
    },
  )

  app.post(
    '/admin/appeals/:userId/decision',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }), body: reviewDecisionSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const profile = await getProfile(app.mongo.db, request.params.userId)
      if (!profile) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')

      const result = await applyReviewDecision(app, {
        kind: 'appeal',
        userId: request.params.userId,
        reportId: profile.suspension?.reportId ?? null,
        action: request.body.action,
        ...(request.body.days === undefined ? {} : { days: request.body.days }),
        ...(request.body.reply ? { reply: request.body.reply } : {}),
        byAdminId: request.userId,
      })
      if (!result.ok) return refuse(reply, result.refusal)

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'appeal.decide',
        subjectUserId: request.params.userId,
        payload: { ...request.body },
      })
      return reply.send(result.outcome)
    },
  )

  // ── one account ──────────────────────────────────────────────────────────

  app.get(
    '/admin/users',
    { preHandler: requireAdmin, schema: { querystring: adminUserSearchSchema } },
    async (request, reply) => {
      const profile = await findAdminUser(app.mongo.db, request.query.q)
      if (!profile) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Nobody by that name or address')
      return reply.send(await getAdminUser(app.mongo.db, profile))
    },
  )

  /**
   * The list under the search box: every handle starting with what was typed,
   * so a partial handle is enough. The exact lookup above still decides which
   * account is opened.
   */
  app.get(
    '/admin/users/search',
    { preHandler: requireAdmin, schema: { querystring: adminUserSearchSchema } },
    async (request, reply) => {
      return reply.send({ items: await searchAdminUsers(app.mongo.db, request.query.q) })
    },
  )

  /** The list behind each tile of the dashboard's money row. */
  app.get(
    '/admin/members',
    { preHandler: requireAdmin, schema: { querystring: adminMemberListQuerySchema } },
    async (request, reply) => {
      return reply.send(await listMembers(app.mongo.db, request.query))
    },
  )

  app.get(
    '/admin/users/:userId',
    { preHandler: requireAdmin, schema: { params: z.object({ userId: z.string() }) } },
    async (request, reply) => {
      const profile = await getProfile(app.mongo.db, request.params.userId)
      if (!profile) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      return reply.send(await getAdminUser(app.mongo.db, profile))
    },
  )

  /**
   * Who else this person might be: accounts sharing a recent network or an
   * installation. A read, so nothing is recorded — the same as the detail
   * above. Its own route rather than part of the detail because the network
   * half scans `session`, and the detail is opened far more often than this.
   */
  app.get(
    '/admin/users/:userId/linked',
    { preHandler: requireAdmin, schema: { params: z.object({ userId: z.string() }) } },
    async (request, reply) => {
      const profile = await getProfile(app.mongo.db, request.params.userId)
      if (!profile) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      return reply.send(await findLinkedAccounts(app.mongo.db, profile._id))
    },
  )

  /**
   * One person's money, in order: gifts of Pro, what the store told us, and
   * the fall to free. A read, so nothing is recorded. Its own route rather
   * than part of the detail because the detail is opened far more often than
   * anybody wants this.
   */
  app.get(
    '/admin/users/:userId/money',
    { preHandler: requireAdmin, schema: { params: z.object({ userId: z.string() }) } },
    async (request, reply) => {
      const profile = await getProfile(app.mongo.db, request.params.userId)
      if (!profile) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      return reply.send(await readMoneyTimeline(app.mongo.db, profile))
    },
  )

  /**
   * Suspending a list of linked accounts in one go. Every account is decided
   * the way the single route below decides it, and logged the way it logs it
   * — one row each — so a bulk decision reads, per account, exactly like any
   * other. See `suspendMany` for what it refuses.
   */
  app.post(
    '/admin/users/suspend-bulk',
    {
      preHandler: requireAdmin,
      schema: { body: adminBulkSuspendSchema },
      config: { rateLimit: limit(10, '1 minute') },
    },
    async (request, reply) => {
      const results = await suspendMany(app, request.log, request.userId, request.body)
      return reply.send({ results })
    },
  )

  /**
   * Suspending somebody the panel found rather than somebody a report named.
   *
   * Through `applyReviewDecision` with no report, so the notice, the stamp and
   * the shape of the sub-document are identical to a decision taken from a
   * report. `adminSuspendSchema` offers no `permanent`: a suspension that
   * never ends should be reached from the evidence that justifies it.
   */
  app.post(
    '/admin/users/:userId/suspend',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }), body: adminSuspendSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const result = await applyReviewDecision(app, {
        kind: 'report',
        userId: request.params.userId,
        reportId: null,
        action: 'suspend',
        days: request.body.days,
        // There is no report to read a reason from, so the one typed here is it.
        reason: request.body.reason,
        byAdminId: request.userId,
      })
      if (!result.ok) return refuse(reply, result.refusal)

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'user.suspend',
        subjectUserId: request.params.userId,
        payload: { ...request.body },
      })
      return reply.send(result.outcome)
    },
  )

  app.post(
    '/admin/users/:userId/lift',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }) },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const result = await applyReviewDecision(app, {
        kind: 'appeal',
        userId: request.params.userId,
        reportId: null,
        action: 'lift',
        byAdminId: request.userId,
      })
      if (!result.ok) return refuse(reply, result.refusal)

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'user.lift',
        subjectUserId: request.params.userId,
      })
      return reply.send(result.outcome)
    },
  )

  /**
   * Thaws an account's earning.
   *
   * `reportUser` freezes it once three distinct people have reported somebody
   * (`REPORTS_TO_FREEZE_XP`), and until this route existed **nothing in the
   * codebase ever cleared it** — a report that turned out to be wrong left
   * that person unable to earn a token, permanently and silently. This is the
   * other half of dismissing a report.
   */
  app.post(
    '/admin/users/:userId/unfreeze-tokens',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }) },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const result = await app.mongo.db
        .collection<Profile>(COLLECTIONS.profiles)
        .updateOne({ _id: request.params.userId }, { $unset: { tokenFrozenAt: '' } })
      if (result.matchedCount === 0) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'user.unfreeze',
        subjectUserId: request.params.userId,
      })
      return reply.send({ thawed: result.modifiedCount > 0 })
    },
  )

  /**
   * Signs one account out everywhere — for the compromised account, where the
   * answer is not a suspension.
   *
   * Two halves, because a session and a socket are revoked by different
   * things. Deleting the rows shuts REST immediately; a socket that is already
   * open authenticated at its handshake and would not notice, so it is
   * disconnected here rather than left until its next reconnect.
   *
   * `authId` because Better Auth's collections store ids as ObjectId and ours
   * store the string — a string against `session` matches nothing and reports
   * success.
   */
  app.post(
    '/admin/users/:userId/sign-out',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }) },
      config: { rateLimit: limit(30, '1 minute') },
    },
    async (request, reply) => {
      const { deletedCount } = await app.mongo.db
        .collection(COLLECTIONS.session)
        .deleteMany({ userId: authId(request.params.userId) })
      app.io.in(userRoom(request.params.userId)).disconnectSockets(true)

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'user.signOut',
        subjectUserId: request.params.userId,
        payload: { sessions: deletedCount },
      })
      return reply.send({ sessions: deletedCount })
    },
  )

  /**
   * Takes down an avatar that breaks the community guidelines.
   *
   * Only the field: the file stays in the bucket, as everything does (see
   * "Nothing a person deletes leaves the bucket" in docs/decisions.md). It is
   * evidence for the report that led here, and nothing links to it any more.
   *
   * An official account is refused: its avatar is written from code at every
   * boot, so removing it here would be undone by the next deploy.
   */
  app.post(
    '/admin/users/:userId/remove-avatar',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }) },
      config: { rateLimit: limit(30, '1 minute') },
    },
    async (request, reply) => {
      const profile = await getProfile(app.mongo.db, request.params.userId)
      if (!profile || profile.deletedAt)
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      if (profile.official) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'An official account keeps its avatar')
      }

      const removed = await removeAvatar(app.mongo.db, profile._id)
      if (removed) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'user.removeAvatar',
          subjectUserId: profile._id,
        })
      }
      return reply.send({ removed: removed !== null })
    },
  )

  /**
   * Takes one gallery photo down, the way `remove-avatar` takes the avatar:
   * only the entry, the file stays in the bucket as evidence.
   */
  app.post(
    '/admin/users/:userId/remove-photo',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }), body: photoRemoveSchema },
      config: { rateLimit: limit(30, '1 minute') },
    },
    async (request, reply) => {
      const profile = await getProfile(app.mongo.db, request.params.userId)
      if (!profile || profile.deletedAt)
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      const had = (profile.photos ?? []).some((photo) => photo.url === request.body.url)
      if (had) {
        await removePhoto(app.mongo.db, profile._id, request.body.url)
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'user.removePhoto',
          subjectUserId: profile._id,
          payload: { url: request.body.url },
        })
      }
      return reply.send({ removed: had })
    },
  )

  /**
   * Gives somebody months or weeks of Pro, as a RevenueCat promotional grant with an
   * end date.
   *
   * The row is written first and keyed by person, day and length, so a
   * double click is the same gift rather than two; then it is granted at once
   * rather than on the next scheduler tick, so the panel can say it landed.
   * A grant that fails here stays pending and the pass retries it — the
   * answer says which happened.
   *
   * Refused for a lifetime holder: months on top of forever change nothing,
   * and the letter would read as a mistake. Allowed for a subscriber — the
   * panel warns, and the letter says so too — because a gift does not stop
   * their billing, it carries Pro on if the subscription ends.
   */
  app.post(
    '/admin/users/:userId/gift',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }), body: adminGiftProSchema },
      config: { rateLimit: limit(30, '1 minute') },
    },
    async (request, reply) => {
      const db = app.mongo.db
      if (!app.env.REVENUECAT_SECRET_API_KEY && !app.env.REVENUECAT_FAKE_STORE) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'Billing is not configured here')
      }
      const profile = await getProfile(db, request.params.userId)
      if (!profile || profile.deletedAt)
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      if (profile.official) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'An official account is not given Pro')
      }
      if (holdsLifetime(profile.entitlement)) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'They already hold Pro for life')
      }

      const now = new Date()
      const { note } = request.body
      const months = 'months' in request.body ? request.body.months : 0
      const weeks = 'weeks' in request.body ? request.body.weeks : 0
      const { gift, created } = await queueProGift(
        db,
        {
          _id: proGiftKey.admin(profile._id, now, weeks ? { weeks } : { months }),
          userId: profile._id,
          months,
          ...(weeks ? { weeks } : {}),
          source: 'admin',
          grantedBy: request.userId,
          ...(note ? { note } : {}),
        },
        now,
      )
      if (!created) return reply.send({ created: false, gift })

      const granted =
        (await grantProGiftNow(
          db,
          {
            revenueCat: app.revenueCat,
            email: app.email,
            fanOut: (delivery, { push }) =>
              fanOutMessage(app, app.io, delivery.conversation, delivery.message, {
                pushWhenAway: push,
              }),
            warn: (error, message) => request.log.warn({ err: error }, message),
          },
          gift._id,
          now,
        )) ?? gift

      await recordAdminAction(db, request.log, {
        adminId: request.userId,
        action: 'user.giftPro',
        subjectUserId: profile._id,
        refId: gift._id,
        payload: {
          months,
          ...(weeks ? { weeks } : {}),
          ...(note ? { note } : {}),
          status: granted.status,
          ...(granted.endsAt ? { endsAt: granted.endsAt.toISOString() } : {}),
        },
      })
      return reply.send({ created: true, gift: granted })
    },
  )

  /**
   * Gives somebody tokens, as many as the operator types — the report
   * reward's button without the report. Every press is a new gift (see
   * `giveTokens`), so the panel's confirmation is what carries the amount.
   */
  app.post(
    '/admin/users/:userId/tokens',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }), body: adminTokenGiftSchema },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      const db = app.mongo.db
      const profile = await getProfile(db, request.params.userId)
      if (!profile || profile.deletedAt)
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')
      if (profile.official) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'An official account is not given tokens')
      }

      const { amount, note } = request.body
      const result = await giveTokens(app, { userId: profile._id, amount })
      if (result.awarded) {
        await recordAdminAction(db, request.log, {
          adminId: request.userId,
          action: 'user.giftTokens',
          subjectUserId: profile._id,
          refId: result.giftId,
          payload: { amount: result.amount, ...(note ? { note } : {}) },
        })
      }
      return reply.send({ awarded: result.awarded, amount: result.amount })
    },
  )

  // ── social posts ─────────────────────────────────────────────────────────

  /**
   * Venus's day videos on our own accounts — see `modules/social`. The list
   * says whether the switch is on and which platforms have credentials,
   * because "approved and due but nothing went out" has exactly those two
   * answers, and the operator should not have to go looking for either.
   */
  app.get(
    '/admin/social-posts',
    { preHandler: requireAdmin, schema: { querystring: adminSocialPostsQuerySchema } },
    async (request, reply) => {
      const db = app.mongo.db
      const [config, lists] = await Promise.all([
        getAppConfig(db),
        listSocialPosts(db, request.query.platform),
      ])
      const body: AdminSocialPostsDto = {
        enabled: config.flags.socialAutopost,
        connected: socialConnected(app.env),
        upcoming: lists.upcoming.map(toSocialPostDto),
        recent: lists.recent.map(toSocialPostDto),
      }
      return reply.send(body)
    },
  )

  /**
   * Approve, skip or retry one row. A row that has moved on since the list
   * was drawn — claimed, posted — answers 404 like one that does not exist,
   * rather than a silent success, so the button that lost the race says so.
   */
  app.post(
    '/admin/social-posts/:id',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: adminSocialPostActionSchema },
      config: { rateLimit: limit(120, '1 minute') },
    },
    async (request, reply) => {
      const { action } = request.body
      const row = await applySocialPostAction(
        app.mongo.db,
        request.params.id,
        action,
        request.userId,
      )
      if (!row) {
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such post in a state that allows that')
      }

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: `socialPost.${action}`,
        refId: row._id.toHexString(),
        payload: { platform: row.platform, dayOffset: row.dayOffset, status: row.status },
      })
      return reply.send(toSocialPostDto(row))
    },
  )

  // ── gift codes ───────────────────────────────────────────────────────────

  /**
   * Codes worth months of Pro to anybody who types one into the paywall —
   * see `modules/billing/giftCodes.ts`. Made, listed, switched off and on
   * here; never deleted, because a redemption names the code it came from
   * and the count on it is a record of what was given.
   */
  app.get('/admin/gift-codes', { preHandler: requireAdmin }, async (_request, reply) => {
    return reply.send({ items: await listGiftCodes(app.mongo.db) })
  })

  app.post(
    '/admin/gift-codes',
    {
      preHandler: requireAdmin,
      schema: { body: adminGiftCodeCreateSchema },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      const code = await createGiftCode(app.mongo.db, request.body, request.userId)
      if (!code) throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'That code already exists')

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'giftCode.create',
        refId: code._id,
        payload: {
          code: code.code,
          months: code.months,
          maxRedemptions: code.maxRedemptions,
          expiresAt: code.expiresAt ? code.expiresAt.toISOString() : null,
          ...(code.note ? { note: code.note } : {}),
        },
      })
      return reply.code(201).send(code)
    },
  )

  app.get(
    '/admin/gift-codes/:id',
    { preHandler: requireAdmin, schema: { params: z.object({ id: z.string() }) } },
    async (request, reply) => {
      const code = await getGiftCode(app.mongo.db, request.params.id)
      if (!code) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such code')
      return reply.send({
        code,
        redemptions: await listGiftCodeRedemptions(app.mongo.db, code._id),
      })
    },
  )

  app.patch(
    '/admin/gift-codes/:id',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: adminGiftCodeUpdateSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const code = await setGiftCodeActive(app.mongo.db, request.params.id, request.body.active)
      if (!code) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such code')

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: code.active ? 'giftCode.activate' : 'giftCode.deactivate',
        refId: code._id,
        payload: { code: code.code },
      })
      return reply.send(code)
    },
  )

  // ── bug reports and ideas ────────────────────────────────────────────────

  app.get(
    '/admin/feedback',
    { preHandler: requireAdmin, schema: { querystring: adminFeedbackListQuerySchema } },
    async (request, reply) => {
      return reply.send(await listFeedback(app.mongo.db, request.query))
    },
  )

  app.get(
    '/admin/feedback/:id',
    { preHandler: requireAdmin, schema: { params: z.object({ id: z.string() }) } },
    async (request, reply) => {
      const row = await getFeedback(app.mongo.db, request.params.id)
      if (!row) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')
      return reply.send(row)
    },
  )

  app.patch(
    '/admin/feedback/:id',
    {
      preHandler: requireAdmin,
      schema: {
        params: z.object({ id: z.string() }),
        body: z.object({
          status: z.enum(['open', 'triaged', 'closed']).optional(),
          issueUrl: z.url().optional(),
          closeReason: z.enum(['fixed', 'shipped', 'wontfix', 'duplicate', 'invalid']).optional(),
          note: z.string().trim().max(1000).optional(),
        }),
      },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const row = await updateFeedback(
        app.mongo.db,
        request.params.id,
        {
          ...(request.body.status ? { status: request.body.status } : {}),
          ...(request.body.issueUrl ? { issueUrl: request.body.issueUrl } : {}),
          ...(request.body.closeReason ? { closeReason: request.body.closeReason } : {}),
          ...(request.body.note === undefined ? {} : { note: request.body.note }),
        },
        request.userId,
      )
      if (!row) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'feedback.update',
        subjectUserId: row.userId,
        refId: request.params.id,
        payload: { ...request.body },
      })
      return reply.send(row)
    },
  )

  /**
   * Paying for a confirmed report.
   *
   * Through `payBounty`, which the emailed link also calls — so the ledger's
   * unique `{userId, kind, refId}` index makes it paid once *across both
   * doors*, not once per door. A second press of either says so and changes
   * nothing.
   */
  app.post(
    '/admin/feedback/:id/award',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: bountyAwardSchema },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      const row = await getFeedback(app.mongo.db, request.params.id)
      if (!row) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')
      // A reported Copilot answer is never paid: a bounty on every answer
      // somebody disliked would be a reason to dislike them. The panel hides
      // Pay on these rows; this is what holds for any other caller.
      if (row.kind === 'copilot') {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'A Copilot report is not paid for')
      }
      // Nor is asking to moderate: a bounty would be a reason to ask.
      if (row.kind === 'modApplication') {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'An application is not paid for')
      }

      const result = await payBounty(app, {
        userId: row.userId,
        refId: row._id,
        amount: request.body.amount,
      })

      if (result.awarded) {
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: 'feedback.award',
          subjectUserId: row.userId,
          refId: row._id,
          payload: { amount: result.amount },
        })
      }
      return reply.send(result)
    },
  )

  /**
   * Writing back to whoever sent a report: from @langx, and by mail.
   *
   * The panel opens this with `replyDraft` in the box — a thank-you in their
   * language with the issue's link — and the operator edits it. Always mailed,
   * like every note to one person: a push is gone once it is swiped. The
   * sender's address is verified already, since `POST /feedback` requires it.
   */
  app.post(
    '/admin/feedback/:id/reply',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: adminMessageSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      const row = await getFeedback(app.mongo.db, request.params.id)
      if (!row) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such report')
      const recipient = await getProfile(app.mongo.db, row.userId)
      if (!recipient || recipient.deletedAt) {
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'That account is gone')
      }

      const delivered = await deliverOfficialMessage(app.mongo.db, {
        fromHandle: 'langx',
        toUserId: recipient._id,
        body: request.body.body,
        // Per send, not per report: a second reply — "it's fixed now" — is a
        // second message, not a duplicate of the first.
        clientId: `feedbackReply:${row._id}:${Date.now()}`,
      })
      if (!delivered) {
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'There is no @langx account to send from')
      }
      await fanOutMessage(app, app.io, delivered.conversation, delivered.message, {
        pushWhenAway: true,
      })

      // Logged, not thrown: the message is delivered, and a 500 here would
      // invite sending it twice.
      let emailed = false
      try {
        emailed =
          (await emailOfficialNote(app.mongo.db, app.email, {
            userId: recipient._id,
            messageId: delivered.message._id.toHexString(),
            body: request.body.body,
          })) === 'sent'
      } catch (error) {
        request.log.warn({ err: error, userId: recipient._id }, 'feedback reply email failed')
      }

      await markFeedbackReplied(app.mongo.db, row._id)
      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'feedback.reply',
        subjectUserId: recipient._id,
        refId: row._id,
      })
      return reply.code(201).send({ emailed })
    },
  )

  // ── one message, and a message to everybody ──────────────────────────────

  /**
   * A message from `@langx` to one person.
   *
   * **One way.** `OFFICIAL_WRITABLE.langx` is false, so `recordMessage`
   * refuses anything addressed back and the chat screen draws no composer —
   * which is a deliberate product decision (a broadcast account that sometimes
   * replies is a promise about attention nobody can keep) and is not being
   * undone here. So this is right for "your report was received", "the bounty
   * is paid", "your suspension was lifted", and wrong for a conversation: what
   * is written should say where a reply goes.
   */
  app.post(
    '/admin/users/:userId/message',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ userId: z.string() }), body: adminMessageSchema },
      config: { rateLimit: limit(60, '1 minute') },
    },
    async (request, reply) => {
      /*
       * The profile is looked up rather than trusted, and the id that goes
       * into the write is the one that came back. Without it a typo in the URL
       * opens a conversation with a participant who does not exist — and
       * `deliverOfficialMessage` builds `unread` and `messageCountBy` as
       * objects keyed by that id, which is a route parameter reaching a
       * property name. CodeQL says so too (`js/remote-property-injection`).
       */
      const recipient = await getProfile(app.mongo.db, request.params.userId)
      if (!recipient) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such account')

      const delivered = await deliverOfficialMessage(app.mongo.db, {
        fromHandle: 'langx',
        toUserId: recipient._id,
        body: request.body.body,
        // Unique per send rather than per subject: the same words twice are
        // two messages here, unlike a broadcast, which must never repeat.
        clientId: `admin:${request.userId}:${Date.now()}`,
      })
      if (!delivered) {
        throw new ApiError(ERROR_CODES.NOT_FOUND, 'There is no @langx account to send from')
      }
      await fanOutMessage(app, app.io, delivered.conversation, delivered.message, {
        pushWhenAway: true,
      })

      /*
       * And in their inbox, always. The thread is the record, but a suspended
       * account cannot open it and a push is gone once dismissed — which is
       * exactly when a note matters most. It was a second button once, and the
       * note that needed the mail was the one sent without it. A mail that
       * fails is logged, not thrown: the message is already delivered, and a
       * 500 here would invite sending it twice.
       */
      let emailed = false
      try {
        emailed =
          (await emailOfficialNote(app.mongo.db, app.email, {
            userId: recipient._id,
            messageId: delivered.message._id.toHexString(),
            body: request.body.body,
          })) === 'sent'
      } catch (error) {
        request.log.warn({ err: error, userId: recipient._id }, 'note email failed')
      }

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'user.message',
        subjectUserId: recipient._id,
        // The body is deliberately not stored here: it is already a message
        // row, and the audit log is a record of decisions rather than a second
        // copy of everything anybody was told.
        refId: delivered.message._id.toHexString(),
      })
      return reply
        .code(201)
        .send({ conversationId: delivered.conversation._id.toHexString(), emailed })
    },
  )

  app.get('/admin/broadcasts', { preHandler: requireAdmin }, async (_request, reply) => {
    return reply.send({
      items: await listBroadcasts(app.mongo.db),
      audience: await countBroadcastAudience(app.mongo.db),
    })
  })

  app.post(
    '/admin/broadcasts',
    {
      preHandler: requireAdmin,
      schema: { body: broadcastCreateSchema },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      if (await getBroadcast(app.mongo.db, request.body.id)) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'That slug has already been used')
      }
      const job = await createBroadcast(app.mongo.db, {
        id: request.body.id,
        bodies: request.body.bodies,
        pushTitle: request.body.pushTitle,
        createdBy: request.userId,
        audience: request.body.audience,
      })

      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'broadcast.create',
        refId: job._id,
        payload: {
          total: job.total,
          locales: Object.keys(job.bodies),
          audience: job.audience ?? 'everyone',
        },
      })
      return reply.code(201).send(job)
    },
  )

  app.get(
    '/admin/broadcasts/:id',
    { preHandler: requireAdmin, schema: { params: z.object({ id: z.string() }) } },
    async (request, reply) => {
      const job = await getBroadcast(app.mongo.db, request.params.id)
      if (!job) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such broadcast')
      // A poll's answers, per option, beside the job that asked it.
      const poll = job.interactive?.kind === 'poll' ? job.interactive : null
      const pollResultsView = poll
        ? await pollResults(
            app.mongo.db,
            poll.pollId,
            poll.options.map((option) => option.id),
          )
        : undefined
      return reply.send({ ...job, ...(pollResultsView ? { pollResults: pollResultsView } : {}) })
    },
  )

  /**
   * Rewriting a draft, which un-tests it — see `updateBroadcastBodies`. The
   * slug is not editable: it is the primary key and the thing that stops the
   * same broadcast going out twice.
   */
  app.patch(
    '/admin/broadcasts/:id',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: broadcastUpdateSchema },
      config: { rateLimit: limit(60, '1 hour') },
    },
    async (request, reply) => {
      const job = await updateBroadcastBodies(app.mongo.db, request.params.id, request.body.bodies)
      if (!job) {
        throw new ApiError(
          ERROR_CODES.VALIDATION_FAILED,
          'Only a draft can be edited — past that there are messages out',
        )
      }
      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'broadcast.edit',
        refId: job._id,
        payload: { locales: Object.keys(job.bodies) },
      })
      return reply.send(job)
    },
  )

  /**
   * The picture on a draft, or `null` to take it off.
   *
   * Separate from the `PATCH` above rather than a field on it, because the two
   * are edited from different controls and a picture uploaded is a picture
   * already in the bucket — folding it into the body edit would mean a save
   * that silently drops the file when the panel has nothing to say about it.
   *
   * `assertOwnBucket` is the whole security story here, as it is on the avatar
   * confirm: without it an operator account could point an announcement at any
   * host on the internet, and 68 people would load it.
   */
  app.put(
    '/admin/broadcasts/:id/image',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }), body: broadcastImageSchema },
      config: { rateLimit: limit(60, '1 hour') },
    },
    async (request, reply) => {
      const { media } = request.body
      // `broadcasts/` has no user segment — a broadcast belongs to the panel
      // rather than to a person — so the prefix is the whole of the check here.
      if (media) assertOwnObject(app.env.STORAGE_PUBLIC_BASE_URL, media.url, 'broadcasts/', 'Image')

      const job = await setBroadcastImage(app.mongo.db, request.params.id, media)
      if (!job) {
        throw new ApiError(
          ERROR_CODES.VALIDATION_FAILED,
          'Only a draft can be edited — past that there are messages out',
        )
      }
      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'broadcast.image',
        refId: job._id,
        payload: { attached: media !== null },
      })
      return reply.send(job)
    },
  )

  /**
   * To the operator and nobody else — see `sendBroadcastTest`. It is also what
   * unlocks arming: `isUntestedDraft` refuses a draft nobody has read.
   */
  app.post(
    '/admin/broadcasts/:id/test',
    {
      preHandler: requireAdmin,
      schema: { params: z.object({ id: z.string() }) },
      config: { rateLimit: limit(30, '1 hour') },
    },
    async (request, reply) => {
      const job = await getBroadcast(app.mongo.db, request.params.id)
      if (!job) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such broadcast')

      const delivered = await sendBroadcastTest(app.mongo.db, app.push, job, request.userId)
      // Only a message that actually landed counts. With no `@langx` account
      // there is nothing to read, and arming would be unlocked by a no-op.
      if (delivered) await markBroadcastTested(app.mongo.db, job._id)
      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'broadcast.test',
        refId: job._id,
      })
      return reply.send({ delivered })
    },
  )

  /*
   * Arming, stopping and letting go again. The transitions live in
   * `setBroadcastStatus` as a table; a refused one is a 409 rather than a
   * silent no-op, because "I pressed Start and nothing happened" is the one
   * thing this screen must never do.
   */
  for (const [path, next, action] of [
    ['start', 'queued', 'broadcast.start'],
    ['pause', 'paused', 'broadcast.pause'],
    ['resume', 'queued', 'broadcast.resume'],
  ] as const) {
    app.post(
      `/admin/broadcasts/:id/${path}`,
      {
        preHandler: requireAdmin,
        schema: { params: z.object({ id: z.string() }) },
        // Five an hour on the irreversible one. Not anti-abuse — one person
        // holds this flag — but a bound on the blast radius of a stuck client.
        config: { rateLimit: limit(path === 'start' ? 5 : 30, '1 hour') },
      },
      async (request, reply) => {
        const job = await setBroadcastStatus(app.mongo.db, request.params.id, next)
        if (!job) {
          // Two refusals wear the same 400, and which one it is decides what
          // the operator does next: reload the screen, or read the message.
          const current = await getBroadcast(app.mongo.db, request.params.id)
          throw new ApiError(
            ERROR_CODES.VALIDATION_FAILED,
            current && isUntestedDraft(current)
              ? 'Send it to yourself first — a broadcast nobody has read cannot be armed'
              : 'That broadcast is not in a state this can change',
          )
        }
        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action,
          refId: job._id,
          payload: { status: job.status, sent: job.sent, total: job.total },
        })
        return reply.send(job)
      },
    )
  }

  /** Only a draft: once it has been armed there may be messages out. */
  app.delete(
    '/admin/broadcasts/:id',
    { preHandler: requireAdmin, schema: { params: z.object({ id: z.string() }) } },
    async (request, reply) => {
      if (!(await deleteBroadcast(app.mongo.db, request.params.id))) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'Only a draft can be deleted')
      }
      await recordAdminAction(app.mongo.db, request.log, {
        adminId: request.userId,
        action: 'broadcast.delete',
        refId: request.params.id,
      })
      return reply.code(204).send()
    },
  )

  // ── one post ─────────────────────────────────────────────────────────────

  /**
   * Hiding a post nobody reported.
   *
   * `setPostHidden` has existed since the feed did, and the only way to reach
   * it was a report — so a post you found yourself could not be hidden until
   * somebody else complained about it. Reversible, and deliberately still no
   * delete: see `REPORT_REVIEW_ACTIONS` for why that stays a script.
   */
  for (const hidden of [true, false]) {
    app.post(
      `/admin/posts/:postId/${hidden ? 'hide' : 'unhide'}`,
      {
        preHandler: requireAdmin,
        schema: { params: z.object({ postId: z.string() }) },
        config: { rateLimit: limit(60, '1 minute') },
      },
      async (request, reply) => {
        const before = await setPostHidden(app.mongo.db, request.params.postId, hidden)
        if (!before) throw new ApiError(ERROR_CODES.NOT_FOUND, 'No such post')

        await recordAdminAction(app.mongo.db, request.log, {
          adminId: request.userId,
          action: hidden ? 'post.hide' : 'post.unhide',
          subjectUserId: before.authorId,
          refId: request.params.postId,
        })
        return reply.send({ hidden, changed: Boolean(before.hiddenAt) !== hidden })
      },
    )
  }
}

export function refuse(
  reply: { code: (status: number) => { send: (body: unknown) => unknown } },
  refusal: ReviewRefusal,
) {
  const [code, status, message] = REFUSALS[refusal]
  return reply.code(status).send({ code, message })
}
