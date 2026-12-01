import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isMessageKey, uses } from './v3ScreenParity'

/**
 * The language pickers' v3 drawing (`V-LanguagePick`, `V-Languages`): the
 * level radios replace chips that had no role, so they are held to being a
 * named radio group.
 */
const SRC = path.resolve(__dirname, '..')
const file = (...parts: string[]) => path.join(...parts)

describe('the v3 language pickers', () => {
  it('a level is a radio in a named group', () => {
    const levels = uses(file(SRC, 'components/languages/LevelChoiceV3.tsx'))
    expect(levels.roles).toContain('radiogroup')
    expect(levels.roles).toContain('radio')
    const page = uses(file(SRC, 'screens/settings/LanguagesScreenV3.tsx'))
    expect(page.keys).toContain('languages.levelGroup')
  })

  it('the new words exist in English (and so, by type, in every locale)', () => {
    expect(isMessageKey('languages.allLanguages')).toBe(true)
    expect(isMessageKey('languages.levelGroup')).toBe(true)
  })
})
