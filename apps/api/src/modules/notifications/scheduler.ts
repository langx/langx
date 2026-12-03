import type { Db } from 'mongodb'
import type { NotificationEmailContext } from '../../email/notify'
import type { PushSender } from '../push/devices'
import { runBroadcastQueuePass } from '../admin/broadcastQueue'
import { runPaymentFailedPass } from '../billing/paymentFailed'
import { runPlanEndedPass } from '../billing/planEnded'
import { runProGiftPass, type ProGiftDeps } from '../billing/proGifts'
import { runProMonthlyTokensPass } from '../billing/proMonthlyTokens'
import { runTrialEndingPass } from '../billing/trialEnding'
import { withJobHealth } from '../admin/jobHealth'
import { runSuspensionEndedPass } from '../moderation/suspensionEnded'
import type { OfficialDelivery } from '../official/deliver'
import type { SchedulerLogger } from '../tokens/poolScheduler'
import { runBadgeRoundUpPass } from './badges'
import { runCampaignQueuePass } from './campaignQueue'
import { runDailyDigestPass } from './digest'
import { runProfileVisitsPushPass } from './profileVisits'
import { runEchoReminderPass } from './echoReminder'
import { runStreakRepairPushPass } from './streakRepair'
import { runNewsletterPass } from './newsletter'
import { runLikesRoundUpPass } from './social'
import { runPromotionsPass } from './promotions'
import { runGiftReadyPass, runPoolPayoutPass } from './wallet'
import { runOnboardingReminderPass } from './onboardingReminder'
import { runVerifyReminderPass } from './verifyReminder'

/**
 * Every thirty minutes, like the streak reminder — and for the same reason.
 * These passes fire on a whole local hour, and every IANA offset is a whole or
 * half hour, so a half-hourly tick catches all of them.
 */
export const NOTIFICATION_INTERVAL_MS = 30 * 60 * 1000

/** What a pass that writes to an @langx thread needs to make it arrive like any other message. */
export type OfficialFanOut = (
  delivery: OfficialDelivery,
  options: { push: boolean },
) => Promise<void>

/**
 * One timer for the scheduled notification passes rather than one each —
 * and for the campaign drip, which is a pass like the others with a queue
 * for its condition.
 *
 * They share an interval, a `running` guard and a shutdown, and three separate
 * schedulers would be three chances for one of them to be left out of
 * `index.ts`. Each pass is caught on its own, though: a pass that throws must
 * not starve the ones after it, which is exactly what a single try/catch
 * around the sequence would do.
 */
export function startNotificationScheduler(
  db: Db,
  senders: { push: PushSender; email: NotificationEmailContext },
  logger: SchedulerLogger,
  options: {
    intervalMs?: number
    /**
     * How long to wait before the first tick. `index.ts` passes a random
     * minute so that the two production machines, which boot together on
     * every deploy, do not tick in the same second for the rest of their
     * lives. Left out — as a test would — the first tick is immediate.
     */
    startDelayMs?: number
    storagePublicBaseUrl?: string
    /**
     * Asks Better Auth to mail a fresh verification link. Left out — as the
     * tests do — the reminder simply does not run; every other pass is
     * unaffected.
     */
    resendVerification?: (email: string) => Promise<void>
    /**
     * Grants the pending gifts of Pro and says when they end. Left out when
     * billing is not configured — every step asks RevenueCat something, and a
     * pass that could only fail would fill the log and burn each row's
     * retries. The rows wait; nothing is lost.
     */
    proGifts?: Pick<ProGiftDeps, 'revenueCat' | 'fanOut'>
    /**
     * Paints a delivered @langx message live and knocks on the phone —
     * `fanOutMessage` in production. Left out, as the tests do, the
     * suspension-ended notice does not run: the knock is its whole point.
     */
    fanOut?: OfficialFanOut
  } = {},
): { stop: () => void } {
  const intervalMs = options.intervalMs ?? NOTIFICATION_INTERVAL_MS
  const fanOut = options.fanOut
  let running = false

  async function tick(): Promise<void> {
    if (running) return
    running = true
    const now = new Date()
    /*
     * One pass after another, not all at once. Each pass is a scan of the
     * profiles plus a query per candidate, and fourteen of them started in
     * the same millisecond were the largest burst the database saw all hour
     * — on a shared Atlas tier, which throttles by operations per second,
     * that burst stalled the app requests that happened to land beside it.
     * Nothing here needs the parallelism: the tick is thirty minutes long and
     * the passes take seconds between them.
     */
    try {
      for (const pass of [
        () => run('profile visit push', () => runProfileVisitsPushPass(db, senders.push, now)),
        () => run('echo reminder', () => runEchoReminderPass(db, senders.push, now)),
        () => run('streak repair push', () => runStreakRepairPushPass(db, senders.push, now)),
        () => run('badge round-up', () => runBadgeRoundUpPass(db, senders.push, now, logger)),
        ...(options.resendVerification
          ? [
              () =>
                run('verify reminder', () =>
                  runVerifyReminderPass(
                    db,
                    options.resendVerification as (email: string) => Promise<void>,
                    now,
                  ),
                ),
            ]
          : []),
        /*
         * The verify reminder's sibling: the same "you started something"
         * letter, one step further in. It is on this timer rather than fired
         * by an event because the event it waits for is one that never came —
         * an absence has no trigger, so the clock is the only thing that can
         * notice it.
         */
        () => run('onboarding reminder', () => runOnboardingReminderPass(db, senders.email, now)),
        /*
         * The one transactional letter on this timer that is *late* rather
         * than clock-triggered: it is deliberately delayed, so that a renewal
         * arriving behind its own expiry has time to make it unnecessary.
         */
        () =>
          run('billing plan ended', () =>
            runPlanEndedPass(db, { email: senders.email.sender, push: senders.push, logger }, now),
          ),
        /*
         * Late for the same reason: a failed web charge ends the plan in the
         * same second, and "it will retry" is only worth saying if it did not.
         */
        () =>
          run('billing payment failed', () =>
            runPaymentFailedPass(
              db,
              { email: senders.email.sender, push: senders.push, logger },
              now,
            ),
          ),
        /*
         * Its sibling ahead of the money rather than behind it: two days
         * before a free trial becomes a charge. Off until its flag is on.
         */
        () =>
          run('billing trial ending', () =>
            runTrialEndingPass(
              db,
              { email: senders.email.sender, push: senders.push, logger },
              now,
            ),
          ),
        /*
         * The other clock-triggered transactional note. A suspension is one
         * date and one comparison, so nothing fires when the date passes —
         * an end, like an absence, is something only the clock can notice.
         */
        ...(fanOut
          ? [
              () =>
                run('suspension ended', () =>
                  runSuspensionEndedPass(
                    db,
                    { fanOut, warn: (error, message) => logger.warn({ err: error }, message) },
                    now,
                  ),
                ),
            ]
          : []),
        ...(options.proGifts
          ? [
              () =>
                run('pro gifts', () =>
                  runProGiftPass(
                    db,
                    {
                      ...(options.proGifts as Pick<ProGiftDeps, 'revenueCat' | 'fanOut'>),
                      email: senders.email.sender,
                      warn: (error, message) => logger.warn({ err: error }, message),
                    },
                    now,
                  ),
                ),
            ]
          : []),
        /*
         * Not a notification: it writes tokens and sends nothing. It rides
         * this timer because a month's payment is a question the clock asks,
         * like a gift's end, and the timer is already here. Off until
         * `flags.proPerks` is on.
         */
        () => run('pro monthly tokens', () => runProMonthlyTokensPass(db, now)),
        () => run('pool payout', () => runPoolPayoutPass(db, senders.push, now)),
        () => run('gift ready', () => runGiftReadyPass(db, senders.push, now)),
        () => run('likes round-up', () => runLikesRoundUpPass(db, senders.push, now)),
        /*
         * The one notification email, and everything after it in this list is
         * marketing that must not take its slot. The digest runs at 19:00 and
         * both of those at 20:00, so the ordering is settled by the clock
         * rather than by the position here. The list does run in order now,
         * but a guarantee that rested on that would last until the day
         * somebody reordered it.
         */
        () =>
          run('daily digest', () =>
            runDailyDigestPass(db, senders.email, now, options.storagePublicBaseUrl, logger),
          ),
        () => run('newsletter', () => runNewsletterPass(db, senders.email, now)),
        () => run('promotions', () => runPromotionsPass(db, senders, now, logger)),
        () =>
          run('campaign queue', () =>
            runCampaignQueuePass(db, senders.email, now, {
              tickMinutes: intervalMs / 60_000,
              logger,
            }),
          ),
        /*
         * The in-app half of the same idea, and a pass like the others. It
         * needs no `tickMinutes`: an announcement has no day budget to spread,
         * only a ceiling per tick — see `BROADCAST_PER_TICK` for why this is
         * not a warm-up ramp.
         */
        () =>
          run('broadcast queue', () => runBroadcastQueuePass(db, senders.push, now, { logger })),
      ]) {
        await pass()
      }
    } finally {
      running = false
    }
  }

  /**
   * Each pass on its own, so one throwing does not starve the two after it —
   * and each one's outcome recorded, which is the only reason the operator
   * panel can say a pass stopped firing. `withJobHealth` rethrows, so the
   * catch below is unchanged.
   */
  async function run(
    name: string,
    pass: () => Promise<{ sent: number; failed?: number; skipped?: number }>,
  ): Promise<void> {
    try {
      const { sent, failed, skipped } = await withJobHealth(db, name, pass)
      if (sent > 0) logger.info({ sent, pass: name }, 'notifications sent')
      if (failed) logger.warn({ failed, pass: name }, 'notifications failed')
      /*
       * Not a failure and not a warning: somebody the pass deliberately did
       * not write to — suppressed, or already claimed in the ledger. Worth a
       * line, because "sent 0" and "sent 0, skipped 40" are very different
       * mornings, and without this the second reads as the first.
       */
      if (skipped) logger.info({ skipped, pass: name }, 'notifications skipped')
    } catch (error) {
      logger.error({ err: error, pass: name }, 'notification pass failed')
    }
  }

  let timer: ReturnType<typeof setInterval> | undefined
  const begin = (): void => {
    void tick()
    timer = setInterval(() => void tick(), intervalMs)
    timer.unref?.()
  }
  const delay = options.startDelayMs ?? 0
  const pending = delay > 0 ? setTimeout(begin, delay) : undefined
  pending?.unref?.()
  if (!pending) begin()
  return {
    stop: () => {
      if (pending) clearTimeout(pending)
      if (timer) clearInterval(timer)
    },
  }
}
