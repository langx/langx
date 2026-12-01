import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { uses as shared } from './v3ScreenParity'

/**
 * Somebody's profile is drawn by `ProfileScreenV3`, with v3 blocks under it.
 * This holds the ways onto it, and the blocks it draws.
 */
const SCREENS = path.resolve(__dirname, '../screens')

const COMPONENTS = path.resolve(__dirname, '../components')
const APP = path.resolve(__dirname, '../../app')
const read = (file: string) => readFileSync(file, 'utf8')

describe('the v3 profile’s blocks', () => {
  it('ActivityMapV3 reads the public map', () => {
    const after = shared(path.join(COMPONENTS, 'ActivityMapV3.tsx'))
    for (const call of ['usePublicActivity', 'activityGrid', 'activityCellSize'])
      expect(after.calls, `call ${call}`).toContain(call)
    for (const key of ['activity.weeksAgo', 'day.today'])
      expect(after.keys, `key ${key}`).toContain(key)
  })
})

describe('both ways onto a profile reach the v3 drawing', () => {
  it('the profile route renders ProfileScreen, which draws ProfileScreenV3', () => {
    expect(read(path.join(APP, '(app)/profile/[handle].tsx'))).toMatch(/<ProfileScreen\b/)
    expect(read(path.join(SCREENS, 'ProfileScreen.tsx'))).toMatch(
      /<ProfileScreenV3 \{\.\.\.props\} \/>/,
    )
  })

  it('"Preview my profile" opens that route from Me', () => {
    const source = read(path.join(SCREENS, 'MeScreenV3.tsx'))
    expect(source).toContain("t('me.previewProfile')")
    expect(source).toMatch(/openProfile\(profile\.handle,/)
  })

  it('the v3 drawing draws the v3 blocks', () => {
    const v3 = read(path.join(SCREENS, 'ProfileScreenV3.tsx'))
    for (const block of ['<ProfileTestimonialsV3', '<ActivityMapV3', '<WeeklyChartV3'])
      expect(v3).toContain(block)
    // The preview's note and title, on your own page only.
    expect(v3).toContain("t('profile.previewNote')")
    expect(v3).toContain("t('profile.previewTitle')")
  })
})
