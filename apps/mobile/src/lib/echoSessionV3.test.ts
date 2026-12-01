import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The review's state stays in `app/(app)/echo/session.tsx` and is handed to
 * `EchoSessionScreenV3`, which only draws. This holds that split, and the
 * About sheet and Play again the v3 Echo pages draw.
 */
const MOBILE = path.resolve(__dirname, '../..')
const at = (file: string) => path.join(MOBILE, file)

const SESSION = 'app/(app)/echo/session.tsx'
const SESSION_V3 = 'src/screens/echo/EchoSessionScreenV3.tsx'

describe('the Echo session', () => {
  it('takes every piece of state from the route rather than keeping its own', () => {
    const source = readFileSync(at(SESSION_V3), 'utf8')
    // The calls that would make it a second session: requests, the device
    // store, analytics, the reveal and the grade.
    for (const call of [
      'useEchoQueue',
      'useSubmitEchoReviews',
      'rememberEchoCards',
      'rememberPendingReviews',
      'readEchoSnapshot',
      'track(',
      'newClientId',
      'setBoolFlag',
    ]) {
      expect(source).not.toContain(call)
    }
    const route = readFileSync(at(SESSION), 'utf8')
    expect(route).toContain('<EchoSessionScreenV3')
    expect(route).toContain('<EchoSessionLoadingV3')
    expect(route).toContain('<EchoSessionEmptyV3')
  })
})

describe('the About sheet', () => {
  it('reads the ladder and the reasons from `EchoAboutSheet`', () => {
    const source = readFileSync(at('src/components/echo/EchoAboutSheetV3.tsx'), 'utf8')
    expect(source).toMatch(/import \{[^}]*REASONS[^}]*STEPS[^}]*\} from '\.\.\/EchoAboutSheet'/)
  })

  it('is the sheet the v3 Echo tab opens', () => {
    const tab = readFileSync(at('src/screens/EchoV3Screen.tsx'), 'utf8')
    expect(tab).toContain('<EchoAboutSheetV3')
  })
})

describe('Play again', () => {
  it('says Play again, as a button', () => {
    const source = readFileSync(at('src/components/echo/PlayAgain.tsx'), 'utf8')
    const v3 = source.slice(source.indexOf('export function PlayAgainButtonV3'))
    expect(v3).toContain("t('echo.playAgain')")
    expect(v3).toContain('accessibilityRole="button"')
  })
})
