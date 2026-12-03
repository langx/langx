import { describe, expect, it } from 'vitest'
import {
  discountPercent,
  iosDiscount,
  parseCampaign,
  playDiscount,
  webDiscount,
  type IosDiscountProduct,
  type PlayDiscountOption,
} from './campaign'

describe('parseCampaign', () => {
  it('reads the campaign offering metadata', () => {
    expect(
      parseCampaign({
        campaign: 'bf2026',
        endsOn: '2026-12-31',
        iosPromoOffers: { $rc_monthly: 'bf2026_monthly', $rc_annual: 'bf2026_yearly' },
        playOfferId: 'bf-2026',
      }),
    ).toEqual({
      id: 'bf2026',
      endsOn: '2026-12-31',
      iosPromoOffers: { $rc_monthly: 'bf2026_monthly', $rc_annual: 'bf2026_yearly' },
      playOfferId: 'bf-2026',
    })
  })

  it('is null for an ordinary offering, so the paywall is unchanged', () => {
    expect(parseCampaign({})).toBeNull()
    expect(parseCampaign(undefined)).toBeNull()
    expect(parseCampaign({ campaign: '' })).toBeNull()
    expect(parseCampaign(['bf2026'])).toBeNull()
  })

  it('drops a malformed field rather than the whole campaign', () => {
    expect(
      parseCampaign({ campaign: 'bf2026', endsOn: '31/12/2026', iosPromoOffers: { a: 3 } }),
    ).toEqual({ id: 'bf2026', endsOn: null, iosPromoOffers: {}, playOfferId: null })
  })
})

const ios = (over: Partial<IosDiscountProduct> = {}): IosDiscountProduct => ({
  introPrice: { price: 5.99, priceString: '$5.99', cycles: 1 },
  discounts: [{ identifier: 'bf2026_monthly', price: 5.99, priceString: '$5.99', cycles: 1 }],
  ...over,
})

describe('iosDiscount', () => {
  it('gives a never-subscribed person the paid introductory offer', () => {
    expect(iosDiscount(ios(), false, 'bf2026_monthly')).toEqual({
      priceString: '$5.99',
      price: 5.99,
      promoOfferId: null,
    })
  })

  it('does not call the free week a discount', () => {
    expect(
      iosDiscount(
        ios({ introPrice: { price: 0, priceString: '$0.00', cycles: 1 } }),
        false,
        undefined,
      ),
    ).toBeNull()
  })

  it('gives somebody whose introductory offer is spent the campaign promotional offer', () => {
    expect(iosDiscount(ios(), true, 'bf2026_monthly')).toEqual({
      priceString: '$5.99',
      price: 5.99,
      promoOfferId: 'bf2026_monthly',
    })
  })

  it('claims nothing for a spent introductory offer with no campaign', () => {
    expect(iosDiscount(ios(), true, undefined)).toBeNull()
    expect(iosDiscount(ios(), true, 'some_other_offer')).toBeNull()
  })

  it('claims nothing over more than one period', () => {
    expect(
      iosDiscount(
        ios({ introPrice: { price: 5.99, priceString: '$5.99', cycles: 3 } }),
        false,
        undefined,
      ),
    ).toBeNull()
  })
})

const option = (id: string, over: Partial<PlayDiscountOption> = {}): PlayDiscountOption => ({
  id,
  freePhase: null,
  introPhase: { billingCycleCount: 1, price: { formatted: '$5.99', amountMicros: 5_990_000 } },
  ...over,
})

describe('playDiscount', () => {
  it('finds the campaign offer on whichever base plan it sits', () => {
    expect(
      playDiscount(
        [option('monthly'), option('monthly:free-trial'), option('monthly:bf-2026')],
        'bf-2026',
      ),
    ).toEqual({ priceString: '$5.99', price: 5.99, optionId: 'monthly:bf-2026' })
  })

  it('is null outside a campaign or without the offer', () => {
    expect(playDiscount([option('monthly:bf-2026')], null)).toBeNull()
    expect(playDiscount([option('monthly:free-trial')], 'bf-2026')).toBeNull()
    expect(playDiscount(null, 'bf-2026')).toBeNull()
  })

  it('refuses an option that also carries a free phase', () => {
    expect(playDiscount([option('monthly:bf-2026', { freePhase: {} })], 'bf-2026')).toBeNull()
  })
})

describe('webDiscount', () => {
  it('reads a one-period introductory price', () => {
    expect(
      webDiscount({ cycleCount: 1, price: { formattedPrice: '$47.99', amountMicros: 47_990_000 } }),
    ).toEqual({ priceString: '$47.99', price: 47.99 })
  })

  it('is null with no phase, no price or several periods', () => {
    expect(webDiscount(null)).toBeNull()
    expect(webDiscount({ cycleCount: 1, price: null })).toBeNull()
    expect(
      webDiscount({ cycleCount: 2, price: { formattedPrice: '$5.99', amountMicros: 5_990_000 } }),
    ).toBeNull()
  })
})

describe('discountPercent', () => {
  it('computes the sale from the two prices the store reported', () => {
    expect(discountPercent(9.99, { priceString: '$5.99', price: 5.99 })).toBe(40)
    expect(discountPercent(79.99, { priceString: '$47.99', price: 47.99 })).toBe(40)
  })

  it('does not advertise a saving that rounds to nothing or is not one', () => {
    expect(discountPercent(9.99, { priceString: '$9.79', price: 9.79 })).toBeNull()
    expect(discountPercent(9.99, { priceString: '$12.99', price: 12.99 })).toBeNull()
    expect(discountPercent(0, { priceString: '$5.99', price: 5.99 })).toBeNull()
  })
})
