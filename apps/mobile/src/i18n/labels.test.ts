import { MINIMUM_AGE, REPORT_REASONS, SUPPORTED_LOCALES } from '@langx/shared'
import { describe, expect, it } from 'vitest'
import { createTranslate } from './runtime'
import { lastSeenLabel, packLabel, reportReasonLabel } from './labels'

const NOW = new Date('2026-08-31T12:00:00Z')
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const ago = (ms: number, locale: 'en' | 'ru' | 'tr' = 'en') =>
  lastSeenLabel(createTranslate(locale), new Date(NOW.getTime() - ms), NOW)

describe('lastSeenLabel', () => {
  it('says the whole sentence, one rung per unit', () => {
    expect(ago(10_000)).toBe('Last seen just now')
    expect(ago(MINUTE)).toBe('Last seen 1 minute ago')
    expect(ago(12 * MINUTE)).toBe('Last seen 12 minutes ago')
    expect(ago(3 * HOUR)).toBe('Last seen 3 hours ago')
    expect(ago(2 * DAY)).toBe('Last seen 2 days ago')
    expect(ago(6 * DAY)).toBe('Last seen 6 days ago')
  })

  it('rounds anything past a week off rather than counting it', () => {
    expect(ago(7 * DAY)).toBe('Last seen a while ago')
    expect(ago(800 * DAY)).toBe('Last seen a while ago')
  })

  /**
   * Russian is why these are whole sentences rather than a phrase dropped into
   * a wrapper: the noun after a numeral inflects three ways, and 2, 5 and 21
   * take three different forms of the same word.
   */
  it('picks the right Russian plural category', () => {
    // The count is inside the sentence, so compare the inflected noun rather
    // than the whole string — "1 час" and "21 час" differ only by the number.
    // Hours, because days stop at six and 21 is the case worth checking.
    const noun = (n: number) =>
      ago(n * HOUR, 'ru')
        .replace(String(n), '')
        .trim()
    expect(noun(1)).toContain('час ')
    expect(noun(2)).toContain('часа')
    expect(noun(5)).toContain('часов')
    // 21 takes the singular form in Russian, which is the case an `!== 1`
    // ternary gets wrong and a CLDR category gets right.
    expect(noun(21)).toBe(noun(1))
    expect(new Set([noun(1), noun(2), noun(5)]).size).toBe(3)
  })

  it('reads a clock a few minutes fast as "just now", not a negative count', () => {
    expect(lastSeenLabel(createTranslate('en'), new Date(NOW.getTime() + 5 * MINUTE), NOW)).toBe(
      'Last seen just now',
    )
  })

  it('translates', () => {
    expect(ago(3 * HOUR, 'tr')).toBe('3 saat önce görüldü')
  })
})

describe('packLabel', () => {
  const t = createTranslate('en')

  it('names a pack by its exam where it has one, and by its level otherwise', () => {
    expect(packLabel(t, { level: 'intermediate', hsk: 3 })).toBe('HSK 3')
    expect(packLabel(t, { level: 'absoluteBeginner', jlpt: 5 })).toBe('JLPT N5')
    expect(packLabel(t, { level: 'beginner' })).toBe(t('level.beginner'))
  })
})

describe('reportReasonLabel', () => {
  // "Under 16" was written into eight catalogues beside MINIMUM_AGE.
  it.each(SUPPORTED_LOCALES)('quotes the age floor from config in %s', (locale) => {
    const t = createTranslate(locale)
    const label = reportReasonLabel(t, 'underage')
    expect(label).toBe(t('report.underage', { count: MINIMUM_AGE }))
    expect(label).toContain(String(MINIMUM_AGE))
  })

  it('words every reason in full', () => {
    const t = createTranslate('ru')
    for (const reason of REPORT_REASONS) expect(reportReasonLabel(t, reason)).not.toMatch(/[{}]/)
  })
})
