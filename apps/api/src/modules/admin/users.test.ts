import { describe, expect, it } from 'vitest'
import { summarizeCharges } from './users'

/**
 * A subscription's story, read off the webhook log. The three shapes here are
 * the three paying accounts production had on 17 December 2026 — each one is
 * a way the profile's own entitlement would have told it wrong.
 */
const at = (iso: string) => new Date(iso)

describe('summarizeCharges', () => {
  it('starts the money at the renewal after a free week, not at the free week', () => {
    const summary = summarizeCharges([
      {
        type: 'RENEWAL',
        productId: 'langx_fluent_monthly:monthly',
        periodType: 'normal',
        createdAt: at('2026-11-27T22:23:00Z'),
      },
      {
        type: 'INITIAL_PURCHASE',
        productId: 'langx_fluent_monthly:monthly',
        periodType: 'trial',
        createdAt: at('2026-11-20T22:17:07Z'),
      },
    ])

    expect(summary).toEqual({
      plan: 'monthly',
      productId: 'langx_fluent_monthly:monthly',
      firstChargeAt: '2026-11-27T22:23:00.000Z',
      lastChargeAt: '2026-11-27T22:23:00.000Z',
      charges: 1,
      transferred: false,
    })
  })

  it('counts an intro price as paid, and a cancellation as no charge', () => {
    const summary = summarizeCharges([
      {
        type: 'INITIAL_PURCHASE',
        productId: 'langx_fluent_yearly',
        periodType: 'intro',
        createdAt: at('2026-12-15T09:51:25Z'),
      },
      {
        type: 'CANCELLATION',
        productId: 'langx_fluent_yearly',
        periodType: 'intro',
        createdAt: at('2026-12-16T15:39:40Z'),
      },
    ])

    expect(summary.plan).toBe('yearly')
    expect(summary.charges).toBe(1)
    expect(summary.firstChargeAt).toBe('2026-12-15T09:51:25.000Z')
  })

  it('says a subscription moved here when its charges live on another account', () => {
    const summary = summarizeCharges([
      {
        type: 'PRODUCT_CHANGE',
        productId: 'langx_polyglot_monthly',
        periodType: 'normal',
        createdAt: at('2026-11-26T20:50:02.111Z'),
      },
      // RevenueCat's TRANSFER names no product; it must not erase the one before.
      { type: 'TRANSFER', productId: 'unknown', createdAt: at('2026-11-26T20:50:02.164Z') },
      {
        type: 'UNCANCELLATION',
        productId: 'langx_polyglot_monthly',
        periodType: 'normal',
        createdAt: at('2026-11-26T20:50:02.686Z'),
      },
    ])

    expect(summary).toEqual({
      plan: 'monthly',
      productId: 'langx_polyglot_monthly',
      firstChargeAt: null,
      lastChargeAt: null,
      charges: 0,
      transferred: true,
    })
  })

  it('reads a row from before periodType was recorded as a charge', () => {
    const summary = summarizeCharges([
      { type: 'INITIAL_PURCHASE', productId: 'pro_monthly', createdAt: at('2026-09-01T00:00:00Z') },
      { type: 'RENEWAL', productId: 'pro_monthly', createdAt: at('2026-10-01T00:00:00Z') },
    ])

    expect(summary.charges).toBe(2)
    expect(summary.lastChargeAt).toBe('2026-10-01T00:00:00.000Z')
  })
})
