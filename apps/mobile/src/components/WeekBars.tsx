import type { Locale } from '@langx/shared'

/**
 * Monday-first initials. The API returns seven days ending today, so the
 * labels are derived from each row's own date rather than assumed — a week that
 * ends on Wednesday starts on Thursday, and a fixed `M T W T F S S` would lie.
 */
export function dayInitial(day: string, locale: Locale): string {
  const at = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(at.getTime())) return ''
  // `narrow` is CLDR's own one-or-two-character weekday — "M" in English, "P"
  // in Turkish, "Д" in Russian. Hard-coding seven Latin initials put an English
  // week under a Russian chart.
  return new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(at)
}
