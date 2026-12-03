/**
 * A sale, as the store describes it: a discounted first period on a plan, read
 * off the same product data the price is read from.
 *
 * **Nothing here knows a percentage or a date of its own.** A sale is switched
 * on and off in RevenueCat — a Targeting rule makes a campaign offering
 * `current` for a window — and the discounted price is whatever the store
 * hands back for that offering. The app only learns *that* a campaign is
 * running, and which store offer carries it, from the offering's metadata.
 * The reason is the one `planSaving.ts` gives for never writing the yearly
 * saving down: prices are set storefront by storefront, so a figure in the
 * bundle stops being true the first time someone edits one country, in a
 * build nobody rebuilt. A percentage on the paywall is computed here, from two
 * prices the same store just reported.
 *
 * Pure, and free of either SDK, so vitest reaches it; `purchases.ts` and
 * `webBilling.web.ts` hand it plain shapes.
 */

/** What the offering's metadata says about a running campaign. */
export interface Campaign {
  /** A short name for analytics — "bf2026". Never shown. */
  id: string
  /** The campaign's last day as `YYYY-MM-DD`, for the line that says until when. */
  endsOn: string | null
  /** App Store promotional offer identifier, per package id, for people whose introductory offer is spent. */
  iosPromoOffers: Readonly<Record<string, string>>
  /** The Play offer id carried on each base plan (the part after `basePlan:`). */
  playOfferId: string | null
}

/** A first period at a lower price. Rendered as the store wrote it. */
export interface OfferDiscount {
  /** The store's own text for the discounted charge. */
  priceString: string
  /** The same amount as a number, only ever compared with the full price. */
  price: number
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * The campaign an offering's metadata describes, or `null` for every offering
 * that is not one — including one whose metadata is malformed. A typo in the
 * dashboard must leave the paywall exactly as it is on any other day, not
 * half a sale.
 */
export function parseCampaign(metadata: unknown): Campaign | null {
  if (!isRecord(metadata)) return null
  const id = metadata.campaign
  if (typeof id !== 'string' || id === '') return null
  const endsOn =
    typeof metadata.endsOn === 'string' && DATE.test(metadata.endsOn) ? metadata.endsOn : null
  const promos: Record<string, string> = {}
  if (isRecord(metadata.iosPromoOffers)) {
    for (const [pkg, offer] of Object.entries(metadata.iosPromoOffers)) {
      if (typeof offer === 'string' && offer !== '') promos[pkg] = offer
    }
  }
  const playOfferId =
    typeof metadata.playOfferId === 'string' && metadata.playOfferId !== ''
      ? metadata.playOfferId
      : null
  return { id, endsOn, iosPromoOffers: promos, playOfferId }
}

/** The parts of an App Store product a discounted first period is read from. */
export interface IosDiscountProduct {
  introPrice: { price: number; priceString: string; cycles: number } | null
  discounts:
    readonly { identifier: string; price: number; priceString: string; cycles: number }[] | null
}

/**
 * The discounted first period the App Store would give this person.
 *
 * Somebody who never subscribed gets the product's introductory offer, which
 * the store applies by itself — during a campaign it is a paid first period
 * rather than the free week. Somebody whose one introductory offer per group
 * is spent (`introSpent`, from StoreKit's eligibility answer) can only be
 * given a promotional offer, which the app has to ask for and sign; it is
 * looked up by the identifier the campaign names for this package.
 *
 * One period only. A discount over several periods is something these stores
 * can sell and this paywall has no words for, so it is not claimed at all.
 */
export function iosDiscount(
  product: IosDiscountProduct,
  introSpent: boolean,
  promoOfferId: string | undefined,
): (OfferDiscount & { promoOfferId: string | null }) | null {
  if (!introSpent) {
    const intro = product.introPrice
    if (intro === null || intro.price <= 0 || intro.cycles !== 1) return null
    return { priceString: intro.priceString, price: intro.price, promoOfferId: null }
  }
  if (promoOfferId === undefined) return null
  const promo = product.discounts?.find((discount) => discount.identifier === promoOfferId)
  if (!promo || promo.price <= 0 || promo.cycles !== 1) return null
  return { priceString: promo.priceString, price: promo.price, promoOfferId }
}

/** The parts of a Play subscription option a discounted first period is read from. */
export interface PlayDiscountOption {
  id: string
  freePhase: unknown
  introPhase: {
    billingCycleCount: number | null
    price: { formatted: string; amountMicros: number }
  } | null
}

/**
 * The campaign's Play offer on this product, and its discounted first period.
 *
 * Play names an option `basePlan:offer`, so the campaign's offer is found by
 * its suffix whichever base plan it sits on. It is a "developer determined"
 * offer: Play returns it to everybody and the app decides who is sold it,
 * which is how somebody whose subscription lapsed can have it too. An option
 * with a free phase is not this one — the campaign replaces the free week, it
 * does not stack on it.
 */
export function playDiscount(
  options: readonly PlayDiscountOption[] | null,
  playOfferId: string | null,
): (OfferDiscount & { optionId: string }) | null {
  if (playOfferId === null || !options) return null
  const option = options.find((candidate) => candidate.id.endsWith(`:${playOfferId}`))
  const phase = option?.introPhase
  if (!option || !phase || option.freePhase) return null
  if ((phase.billingCycleCount ?? 1) !== 1 || phase.price.amountMicros <= 0) return null
  return {
    priceString: phase.price.formatted,
    price: phase.price.amountMicros / MICROS_PER_UNIT,
    optionId: option.id,
  }
}

/** The parts of a RevenueCat Billing introductory phase. */
export interface WebIntroPhase {
  cycleCount: number
  price: { formattedPrice: string; amountMicros: number } | null
}

/**
 * A RevenueCat Billing product's introductory price, which the checkout
 * applies by itself to somebody eligible — the SDK returns the phase only
 * then, so no second question is asked.
 */
export function webDiscount(phase: WebIntroPhase | null): OfferDiscount | null {
  if (!phase?.price || phase.cycleCount !== 1 || phase.price.amountMicros <= 0) return null
  return {
    priceString: phase.price.formattedPrice,
    price: phase.price.amountMicros / MICROS_PER_UNIT,
  }
}

/**
 * How much the first period saves against the full price, in whole percent.
 *
 * `null` under 5%, or when the two prices cannot be compared: the same floor
 * `planSaving.ts` applies, for the same reason — a figure that rounds to
 * nothing is not a reason to buy, and an odd one is usually a misconfigured
 * storefront rather than a sale.
 */
export function discountPercent(fullPrice: number, discount: OfferDiscount): number | null {
  if (!(fullPrice > 0) || !(discount.price > 0) || discount.price >= fullPrice) return null
  const percent = Math.round((1 - discount.price / fullPrice) * 100)
  return percent >= MIN_PERCENT ? percent : null
}

const MIN_PERCENT = 5

/** RevenueCat reports prices in millionths on both SDKs. */
const MICROS_PER_UNIT = 1_000_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
