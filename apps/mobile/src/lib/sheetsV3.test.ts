import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { uses } from './v3ScreenParity'

/**
 * The shared sheets keep their logic — what is sent, tracked, confirmed and
 * refetched — in their own file and hand a v3 drawing what to show. What is
 * held here is the drawing's side: it says every word the sheet puts on
 * screen, and reads nothing but `theme.v3`.
 *
 * `drawn` lists the keys the sheet puts on screen. The rest of the file's
 * keys are its logic's — a refusal's sentence, a toast — and reach the
 * drawing as text the logic has already looked up.
 */
const SRC = path.resolve(__dirname, '..')

const VIEWS: readonly { logic: string; v3: string; component: string; drawn: string[] }[] = [
  {
    logic: 'components/ShareCardSheet.tsx',
    v3: 'components/ShareCardSheetV3.tsx',
    component: 'ShareCardChoicesV3',
    drawn: ['share.cardTitle', 'share.cardBody', 'share.justTheLink', 'common.cancel'],
  },
  {
    logic: 'components/testimonials/TestimonialSheet.tsx',
    v3: 'components/testimonials/TestimonialSheetV3.tsx',
    component: 'TestimonialFormV3',
    drawn: [
      'testimonials.sheetTitle',
      'testimonials.sheetBody',
      'testimonials.placeholder',
      'testimonials.minHint',
      'testimonials.guidelines',
      'testimonials.publish',
      'testimonials.delete',
      'common.cancel',
      'common.save',
    ],
  },
  {
    logic: 'components/GiftCodeEntry.tsx',
    v3: 'components/GiftCodeEntryV3.tsx',
    component: 'GiftCodeSheetV3',
    drawn: [
      'giftCode.link',
      'giftCode.title',
      'giftCode.body',
      'giftCode.pending',
      'giftCode.label',
      'giftCode.redeem',
      'giftCode.close',
    ],
  },
]

/** The two whose v3 style sheet sits in the same file. */
const INLINE = ['components/AlertHost.tsx', 'components/testimonials/ThreadTestimonialCard.tsx']

function read(file: string): string {
  return readFileSync(path.join(SRC, file), 'utf8')
}

/** The body of `const <name> = makeStyles(…)`, up to the closing `}))`. */
function styleBlock(source: string, name: string): string {
  const start = source.indexOf(`const ${name} = makeStyles(`)
  expect(start, `no ${name}`).toBeGreaterThanOrEqual(0)
  return source.slice(start, source.indexOf('\n}))', start))
}

describe('shared sheets: the v3 drawing', () => {
  for (const view of VIEWS) {
    describe(path.basename(view.logic), () => {
      it('draws the v3 drawing', () => {
        expect(read(view.logic)).toContain(`<${view.component}`)
      })

      it('says every word the sheet draws', () => {
        const v3 = uses(path.join(SRC, view.v3)).keys
        for (const key of view.drawn) {
          expect(v3.has(key), `${key} is missing from the v3 drawing`).toBe(true)
        }
      })

      it('reads only the v3 tokens', () => {
        const source = read(view.v3)
        expect(source).toContain('makeStyles(({ v3 })')
        expect(source).not.toMatch(/\bcolors\.(text|accent|textMuted|textFaint|border)\b/)
        expect(source).not.toMatch(/\bfont\.(heading|body|caption)\b/)
      })
    })
  }

  for (const file of INLINE) {
    it(`${path.basename(file)}: a v3 style sheet on the ramp`, () => {
      const block = styleBlock(read(file), 'useStylesV3')
      expect(block).toContain('makeStyles(({ v3 })')
      expect(block).not.toMatch(/fontSize:\s*\d/)
      expect(block).not.toMatch(/(?<!v3\.)\bcolors\./)
    })
  }
})
