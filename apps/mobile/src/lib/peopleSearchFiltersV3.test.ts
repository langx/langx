import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { uses } from './v3ScreenParity'

/**
 * People search and the Filters page's country picker keep their logic in
 * their own file and hand a drawing-only twin what to show. This holds that
 * split: the request, the navigation and the matching stay out of the twin.
 */
const COMPONENTS = path.resolve(__dirname, '../components')
const APP = path.resolve(__dirname, '../../app')

const file = (name: string): string => path.join(COMPONENTS, name)
const text = (name: string): string => readFileSync(name, 'utf8')

describe('PeopleSearch in v3', () => {
  const logic = uses(file('PeopleSearch.tsx'))
  const twin = uses(file('PeopleSearchV3.tsx'))

  it('draws both halves from the twin', () => {
    const source = text(file('PeopleSearch.tsx'))
    expect(source).toContain('<PeopleSearchFieldV3')
    expect(source).toContain('<PeopleSearchResultsV3')
  })

  it('leaves the request and the navigation to its own file', () => {
    expect(twin.calls.has('useHandleSearch')).toBe(false)
    expect(twin.calls.has('openProfile')).toBe(false)
    expect(logic.calls.has('useHandleSearch')).toBe(true)
    expect(logic.calls.has('openProfile')).toBe(true)
  })
})

describe('CountryPicker in v3', () => {
  const logic = uses(file('CountryPicker.tsx'))
  const twin = uses(file('CountryPickerV3.tsx'))

  it('draws the twin', () => {
    expect(text(file('CountryPicker.tsx'))).toContain('<CountryPickerV3')
  })

  it('leaves the matching to its own file', () => {
    expect(twin.calls.has('searchCountries')).toBe(false)
    expect(logic.calls.has('searchCountries')).toBe(true)
  })
})

describe('RangeSlider in v3', () => {
  const source = text(file('ui/RangeSlider.tsx'))

  // Each handle is its own adjustable control, named and stepped (V-Filters'
  // "Youngest age" / "Oldest age"), because one control for two ends could
  // not be adjusted at all.
  it('gives each handle its own adjustable control', () => {
    expect(source.match(/accessibilityRole="adjustable"/g)).toHaveLength(1)
    expect(source).toContain('accessibilityLabel={thumbLabels?.[thumb] ?? accessibilityLabel}')
  })

  // react-native-web turns `start` into `left` whatever the page's `dir`, so
  // a track placed by `start` drew left to right under Arabic's mirrored
  // scale. The v3 look places its fill and thumbs by flex rows instead.
  it('places the v3 fill and thumbs by flex, not by an edge offset', () => {
    expect(source).not.toMatch(/\{ start: /)
    expect(source).toMatch(/flexGrow: highPct - lowPct/)
  })

  it('is handed its end labels by Filters', () => {
    const filters = text(path.join(APP, '(app)/filters.tsx'))
    expect(filters).toContain("t('filters.ageScaleOpen'")
    expect(uses(path.join(APP, '(app)/filters.tsx')).keys.has('filters.ageScaleOpen')).toBe(true)
  })
})
