import { COUNTRIES, countryFlag, getCountry, searchCountries } from '@langx/shared'
import { useMemo, useState } from 'react'
import { useDisplayNames, useT } from '../i18n'
import { CountryPickerV3 } from './CountryPickerV3'

interface CountryPickerProps {
  /** ISO 3166-1 alpha-2, or empty for "not set". */
  value: string
  onChange: (code: string) => void
  label?: string
  /** Called instead of `onChange` when the picker is locked behind Pro. */
  onLocked?: () => void
}

/**
 * Search, then pick. Nothing is offered before a term is typed: the
 * alphabetically-first countries are not suggestions, they are noise shaped
 * like suggestions.
 *
 * One component for three screens — onboarding, edit-profile and the discovery
 * filter — because `profiles.country` and the discovery filter key on the same
 * two letters, and a typed field on one screen and a picker on another is how
 * they end up disagreeing. Before this, edit-profile asked people to type a
 * raw code and nothing stopped them typing it in lower case.
 */
export function CountryPicker({ value, onChange, label, onLocked }: CountryPickerProps) {
  const t = useT()
  const names = useDisplayNames()

  const [term, setTerm] = useState('')
  /**
   * English names *and* the reader's own, merged.
   *
   * `searchCountries` folds accents and ranks prefix matches, which is worth
   * keeping — but it only knows the English list, so on its own it answers
   * "Almanya" with nothing at all. The localized pass runs after it and only
   * adds codes the first one missed, so the better ranking still wins.
   */
  const matches = useMemo(() => {
    const ranked = searchCountries(term)
    const needle = term.trim().toLowerCase()
    if (!needle) return ranked

    const seen = new Set(ranked.map((country) => country.code))
    const localized = COUNTRIES.filter(
      (country) =>
        !seen.has(country.code) && names.country(country.code).toLowerCase().includes(needle),
    )
    return [...ranked, ...localized].slice(0, 24)
  }, [term, names])
  const selected = value ? getCountry(value) : undefined

  function choose(code: string): void {
    if (onLocked) {
      onLocked()
      return
    }
    onChange(code)
    setTerm('')
  }

  const option = (code: string) => ({
    code,
    label: `${countryFlag(code)} ${names.country(code)}`,
  })
  return (
    <CountryPickerV3
      label={label}
      selected={selected ? option(selected.code) : undefined}
      term={term}
      onChangeTerm={setTerm}
      matches={matches.map((country) => option(country.code))}
      noMatch={
        matches.length === 0 && term.trim()
          ? t('pickers.noCountryMatch', { query: term.trim() })
          : undefined
      }
      onChoose={choose}
    />
  )
}
