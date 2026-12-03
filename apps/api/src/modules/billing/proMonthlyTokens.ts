import { TOKEN_RULES, monthKey } from '@langx/shared'
import type { Db } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { getAppConfig } from '../appConfig/appConfig'
import type { Profile } from '../profiles/profiles'
import { isPaidPurchase } from '../referrals/settle'
import { awardTokens } from '../tokens/ledger'

/** How many accounts one pass pays. The pass runs every half hour; a month has plenty of them. */
const PAID_PER_PASS = 500

/**
 * Pays this month's `TOKEN_RULES.proMonthly` to everybody paying for Pro who
 * has not had it yet, behind `flags.proPerks`.
 *
 * On the notification timer rather than at renewal: a yearly subscriber
 * renews once a year, and the month is what is paid for here. Somebody who
 * starts paying mid-month is paid on the next pass, and somebody whose free
 * week turns into a charge is paid once `periodType` says `normal`.
 *
 * The query is the coarse half — a paid tier in a store, past its free week,
 * and not yet stamped for this month — and `isPaidPurchase` the exact one,
 * so the definition of "paying" is the one the referral top-up and the
 * partner gift read. The ledger row keyed on the month is what pays a month
 * once; the stamp only keeps the next pass from asking again. A frozen
 * account (under review for farming) is skipped and asked again next pass.
 */
export async function runProMonthlyTokensPass(
  db: Db,
  now: Date = new Date(),
): Promise<{ sent: number; skipped: number }> {
  if (!(await getAppConfig(db)).flags.proPerks) return { sent: 0, skipped: 0 }

  const month = monthKey(now)
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const candidates = await profiles
    .find(
      {
        'entitlement.tier': { $in: ['pro', 'pro_plus'] },
        'entitlement.periodType': 'normal',
        // Lapsed plans keep their stored tier; `effectivePlanTier` reads the
        // date, and so does this, or they would be asked about every pass.
        $or: [
          { 'entitlement.expiresAt': { $gt: now } },
          { 'entitlement.expiresAt': { $exists: false } },
        ],
        proMonthlyTokensMonth: { $ne: month },
        deletedAt: { $exists: false },
        tokenFrozenAt: { $exists: false },
      },
      { projection: { entitlement: 1 } },
    )
    .limit(PAID_PER_PASS)
    .toArray()

  let sent = 0
  let skipped = 0
  for (const profile of candidates) {
    // Not stamped when it is not a purchase — a store row nobody pays in —
    // so a real purchase later this month is still paid for this month.
    if (!isPaidPurchase(profile.entitlement)) {
      skipped++
      continue
    }
    const result = await awardTokens(db, {
      userId: profile._id,
      kind: 'proMonthly',
      amount: TOKEN_RULES.proMonthly,
      refId: month,
      at: now,
    })
    if (result.awarded) sent++
    else skipped++
    await profiles.updateOne({ _id: profile._id }, { $set: { proMonthlyTokensMonth: month } })
  }
  return { sent, skipped }
}
