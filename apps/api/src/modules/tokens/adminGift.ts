import type { FastifyInstance } from 'fastify'
import { ObjectId } from 'mongodb'
import { translator } from '../../i18n'
import { deliverOfficialMessage } from '../official/deliver'
import { localeFor } from '../profiles/localeFor'
import { sendPush, tokensByLocale } from '../push/devices'
import { awardTokens } from './ledger'

/**
 * Tokens an operator gives somebody from the panel's user screen.
 *
 * `rewardReporter`'s shape without the report: nothing outside the gift
 * names it, so `refId` is an id minted here and every press is its own gift.
 * That is what the button is for — thanking the same person twice is a
 * decision, not a double click — and the confirmation that names the amount
 * is the guard against the click.
 */
export async function giveTokens(
  app: FastifyInstance,
  input: { userId: string; amount: number },
): Promise<{ awarded: boolean; amount: number; giftId: string }> {
  const giftId = new ObjectId().toHexString()
  const result = await awardTokens(app.mongo.db, {
    userId: input.userId,
    kind: 'adminGift',
    amount: input.amount,
    refId: giftId,
  })
  if (result.awarded) await notifyTokensGiven(app, { ...input, amount: result.amount, giftId })
  return { awarded: result.awarded, amount: result.amount, giftId }
}

/**
 * A push and a message from @langx, as a report reward has — and no email, for
 * the same reason: a thank-you nobody was waiting for, with the thread as the
 * record. The operator's note is not in it; it is for the log.
 *
 * Never throws: the tokens are in the ledger by now, and a push relay's bad
 * minute must not turn the press into an error the operator would retry.
 */
async function notifyTokensGiven(
  app: FastifyInstance,
  input: { userId: string; amount: number; giftId: string },
): Promise<void> {
  const db = app.mongo.db
  const warn = (err: unknown, message: string) =>
    app.log.warn({ err, userId: input.userId }, message)

  try {
    const byLocale = await tokensByLocale(db, input.userId)
    for (const [locale, tokens] of byLocale) {
      if (tokens.length === 0) continue
      const t = translator(locale)
      await sendPush(db, app.push, {
        to: tokens,
        title: t('push.adminGiftTitle', { count: input.amount }),
        body: t('push.adminGiftBody'),
        // `bountyPaid` for the reason `notifyReportRewarded` gives: every
        // installed app already opens it on the wallet.
        data: { kind: 'bountyPaid' },
      })
    }
  } catch (error) {
    warn(error, 'admin token gift push failed')
  }

  try {
    const locale = await localeFor(db, input.userId)
    await deliverOfficialMessage(db, {
      fromHandle: 'langx',
      toUserId: input.userId,
      body: translator(locale)('official.adminGift', { count: input.amount }),
      clientId: `adminGift:${input.giftId}`,
    })
  } catch (error) {
    warn(error, 'admin token gift message failed')
  }
}
