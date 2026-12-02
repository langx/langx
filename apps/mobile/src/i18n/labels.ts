import {
  accountAge,
  lastSeen,
  MINIMUM_AGE,
  type AccountDeletionReason,
  INTEREST_SUGGESTIONS,
  type BadgeKind,
  type EchoPack,
  type Gender,
  type LanguageLevel,
  type Locale,
  type PeriodType,
  type ReportReason,
} from '@langx/shared'
import type { MessageKey, TranslateFn } from './runtime'

/**
 * Enum values to their wording.
 *
 * These used to be `Record<Gender, string>` constants copied into four screens
 * and two `LABELS` exports in `@langx/shared`. Both shapes are wrong once
 * there is more than one language: a module-scope constant is fixed at import
 * time, and `@langx/shared` is also imported by the API, which has no business
 * knowing how a phone screen words anything.
 */

export function genderLabel(t: TranslateFn, gender: Gender): string {
  return t(`gender.${gender}` as MessageKey)
}

/**
 * The same values, worded to fit a four-way `SegmentedControl`.
 *
 * Only `other` has a short form: it is the one whose full wording names two
 * things ("Non-binary / other") because one word cannot cover everybody it is
 * for. `undisclosed` has the same problem and solves it in
 * `onboarding.genderNotSaying`, which predates this and is left where it is.
 */
export function genderShortLabel(t: TranslateFn, gender: Gender): string {
  if (gender === 'other') return t('gender.shortOther')
  return genderLabel(t, gender)
}

export function levelLabel(t: TranslateFn, level: LanguageLevel): string {
  return t(`level.${level}` as MessageKey)
}

/**
 * A pack's name: its level, or the HSK level a Chinese pack is named by, or
 * the JLPT level a Japanese one is.
 */
export function packLabel(t: TranslateFn, pack: Pick<EchoPack, 'level' | 'hsk' | 'jlpt'>): string {
  if (pack.hsk) return t('echo.packHsk', { level: pack.hsk })
  if (pack.jlpt) return t('echo.packJlpt', { level: pack.jlpt })
  return levelLabel(t, pack.level)
}

/**
 * What to call a synthesised reading.
 *
 * Deliberately not a name. A pack's other recordings are people, credited by
 * `speakerName` because their licence asks for it; giving a voice model a name
 * in the same list would make the two indistinguishable. The register is the
 * only thing worth telling apart, so that is what the label says.
 */
export function voiceLabel(t: TranslateFn, voice: string): string {
  // Kokoro names a voice by language letter, then register: `af_heart`,
  // `em_alex`, `pf_dora`. The second letter is the only one that matters here.
  const register = voice.charAt(1)
  if (register === 'f' && voice.charAt(2) === '_') return t('echo.voiceFemale')
  if (register === 'm' && voice.charAt(2) === '_') return t('echo.voiceMale')
  return t('echo.voiceSynthesised')
}

export function levelShortLabel(t: TranslateFn, level: LanguageLevel): string {
  const key = `level.short${level.charAt(0).toUpperCase()}${level.slice(1)}`
  return t(key as MessageKey)
}

/**
 * A report reason's wording. The keys are camel-cased because the message
 * catalogue is, while `REPORT_REASONS` is snake_case — it is an API value, and
 * the wire format is not something the catalogue should have to spell.
 */
export function reportReasonLabel(t: TranslateFn, reason: ReportReason): string {
  const key = reason.replace(/_(.)/g, (_, c: string) => c.toUpperCase())
  // `underage` quotes the age floor and is worded per number; every other
  // reason has no placeholder and ignores the count.
  return t(`report.${key}` as MessageKey, { count: MINIMUM_AGE })
}

/** A reason for leaving, the same camel-casing `reportReasonLabel` does. */
export function deletionReasonLabel(t: TranslateFn, reason: AccountDeletionReason): string {
  const key = reason.replace(/(^|_)(.)/g, (_, _sep: string, c: string) => c.toUpperCase())
  return t(`deletion.reason${key}` as MessageKey)
}

export function periodLabel(t: TranslateFn, period: PeriodType): string {
  return t(`period.${period}` as MessageKey)
}

/**
 * A badge's wording, rebuilt on the client from `kind` and `threshold`.
 *
 * The API sends a `label` too, and it is deliberately ignored: it is built in
 * `@langx/shared`, which is imported by the server and therefore cannot know
 * who is reading. Both numbers the label needs are already in the DTO, so
 * nothing is lost by wording it here — and the grouping separators come out
 * right as a side effect (1,000 in English, 1.000 in German).
 */
export function badgeLabel(
  { t, locale }: { t: TranslateFn; locale: Locale },
  kind: BadgeKind,
  threshold: number,
): string {
  const formatted = threshold.toLocaleString(locale)
  /*
   * A `Record` rather than a chain of `if`s. The chain ended in "otherwise it
   * is corrections", so a kind added to `BADGE_KINDS` was labelled "5,000
   * corrections" whatever it actually counted, and nothing failed. Written
   * this way, a new kind does not compile until it has wording.
   */
  const wording: Record<BadgeKind, () => string> = {
    streak: () => t('badges.streakDays', { count: threshold, formatted }),
    correction: () =>
      threshold === 1
        ? t('badges.firstCorrection')
        : t('badges.corrections', { count: threshold, formatted }),
    messages: () => t('badges.messagesSent', { count: threshold, formatted }),
    tokens: () => t('badges.tokensEarned', { count: threshold, formatted }),
    veteran: () => t('badges.memberDays', { count: threshold, formatted }),
    // The one kind with no number in it: a cohort is a fact, not a count, so
    // `threshold` and `formatted` go unused here on purpose.
    origin: () => t('badges.earlyAdopter'),
    // The v3 kinds reach only the v3 shelf, which names them itself; this is
    // the fallback a name falls back to, in the family's own unit.
    languages: () => t('badgesV3.unit.languages', { count: threshold, formatted }),
    calls: () => t('badgesV3.unit.calls', { count: threshold, formatted }),
    echo: () => t('badgesV3.unit.echo', { count: threshold, formatted }),
    testimonials: () => t('badgesV3.unit.testimonials', { count: threshold, formatted }),
    guide: () => t('badgesV3.unit.guide', { count: threshold, formatted }),
    openers: () => t('badgesV3.unit.openers', { count: threshold, formatted }),
  }
  return wording[kind]()
}

/**
 * "today", "5 days ago", "3 months ago" — the phrase only, without a verb, so
 * each surface supplies its own ("Registered …", "Joined …").
 */
export function accountAgeLabel(t: TranslateFn, createdAt: Date, now?: Date): string {
  const { unit, count } = accountAge(createdAt, now)
  if (unit === 'today') return t('format.accountAgeToday')
  const key = `format.accountAge${unit.charAt(0).toUpperCase()}${unit.slice(1)}s` as MessageKey
  return t(key, { count })
}

/**
 * "Last seen 3 hours ago" — a whole sentence per unit, not a phrase dropped
 * into a wrapper.
 *
 * Composing `t('presence.lastSeen', { time: t('format.hours', …) })` would be
 * shorter and wrong: word order and case marking differ per language, and
 * Russian inflects the noun after a numeral in three ways. A complete sentence
 * per rung is the only shape a translator can actually work with.
 */
export function lastSeenLabel(t: TranslateFn, at: Date, now?: Date): string {
  const { unit, count } = lastSeen(at, now)
  if (unit === 'now') return t('presence.lastSeenNow')
  if (unit === 'longAgo') return t('presence.lastSeenLongAgo')
  const key = `presence.lastSeen${unit.charAt(0).toUpperCase()}${unit.slice(1)}s` as MessageKey
  return t(key, { count })
}

const KNOWN_INTERESTS = new Set<string>(INTEREST_SUGGESTIONS)

/**
 * Falls back to the stored slug rather than a placeholder: a profile carrying
 * an interest that has since left the suggestion list should still show
 * something the reader can act on.
 */
export function interestLabel(t: TranslateFn, interest: string): string {
  return KNOWN_INTERESTS.has(interest) ? t(`interests.${interest}` as MessageKey) : interest
}

/**
 * `frame.gold` → `cosmetics.frameGold`.
 *
 * The catalogue's own `label` is deliberately ignored, the same way a badge's
 * is: it is built in `@langx/shared`, which the server imports and which
 * therefore cannot know who is reading. A dot cannot be in a key either —
 * `translate` walks into a group on one.
 */
export function cosmeticLabel(t: TranslateFn, id: string): string {
  const [kind, variant] = id.split('.')
  if (!kind || !variant) return id
  const key = `cosmetics.${kind}${variant.charAt(0).toUpperCase()}${variant.slice(1)}` as MessageKey
  return t(key)
}
