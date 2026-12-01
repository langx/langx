import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The shell's hosts — the tour, the message banner, the Pro welcome, the
 * offline and deletion strips and the sign-in overlay — are drawn from
 * `theme.v3`. Five keep their styles inside the component; the Pro welcome
 * hands a twin sheet its words and its two ways out.
 */
const COMPONENTS = path.resolve(__dirname, '../components')
const read = (file: string): string => readFileSync(path.join(COMPONENTS, file), 'utf8')

const INLINE = [
  'TourHost.tsx',
  'MessageBannerHost.tsx',
  'OfflineBanner.tsx',
  'DeletionBanner.tsx',
  'SignInProgressHost.tsx',
] as const

/** The `makeStyles` block that starts at `marker`, up to the end of the file's next top-level `}))`. */
function block(source: string, marker: string): string {
  const start = source.indexOf(marker)
  expect(start, `no ${marker}`).toBeGreaterThanOrEqual(0)
  const end = source.indexOf('\n}))', start)
  return source.slice(start, end)
}

describe('shell hosts: drawn from theme.v3', () => {
  for (const file of INLINE) {
    it(`${file}: the v3 styles read only theme.v3`, () => {
      const v3 = block(read(file), 'const useStylesV3 = makeStyles(({ v3 }) =>')
      // No token from outside theme.v3 leaks into the drawing.
      expect(v3).not.toMatch(/(?<!v3\.)\b(colors|font|spacing|radius)\./)
    })
  }

  it('the message banner keeps its overlay layer', () => {
    // Without it the banner paints behind the navigator's screens on native
    // (`overlayLayers.ts`).
    const v3 = block(read('MessageBannerHost.tsx'), 'const useStylesV3')
    expect(v3).toContain('zIndex: OVERLAY_LAYER.messageBanner')
    expect(v3).toContain('elevation: OVERLAY_LAYER.messageBanner')
  })
})

describe('the v3 Pro welcome', () => {
  it('is opened with its two ways out', () => {
    const host = read('ProWelcomeHost.tsx')
    const tag = /<ProWelcomeSheetV3\b[\s\S]*?\/>/.exec(host)?.[0]
    expect(tag).toBeDefined()
    expect(tag).toContain('onStart={() => close(true)}')
    expect(tag).toContain('onClose={() => close(false)}')
  })
})
