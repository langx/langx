import { type MessageKey } from '../i18n'

/** One column per drawn point, across the week the chart covers. */
const COLUMNS = 40
const DAYS = 7
export const CHART_HEIGHT = 46

/**
 * What is still remembered at `day`, given the days it was reviewed on and how
 * slowly it faded after each one.
 *
 * Exponential decay with a stability that grows per review — the shape SM-2
 * produces and the shape Ebbinghaus measured, drawn rather than measured. The
 * numbers are chosen so one week is legible at 46 pixels; they are not a
 * prediction about anybody's memory, which is why nothing reads them but this
 * chart.
 */
function curve(reviews: number[], stability: number[]): number[] {
  return Array.from({ length: COLUMNS }, (_, index) => {
    const day = (index / (COLUMNS - 1)) * DAYS
    let last = 0
    reviews.forEach((at, i) => {
      if (day >= at) last = i
    })
    return Math.exp(-(day - (reviews[last] ?? 0)) / (stability[last] ?? 1))
  })
}

/** Met once and never again: gone before the week is out. */
export const WITHOUT = curve([0], [0.55])
/** The same word, reviewed on the first, second and fourth day. */
export const WITH = curve([0, 1, 3], [0.55, 2, 12])

/** The real ladder a card climbs on Good, from `SRS_RULES`. */
export const STEPS: MessageKey[] = [
  'echo.aboutStep10m',
  'echo.aboutStep1d',
  'echo.aboutStep3d',
  'echo.aboutStep8d',
  'echo.aboutStep20d',
]

/** The three sentences that say why this works, each with its own tick. */
export const REASONS: MessageKey[] = ['echo.aboutRecall', 'echo.aboutLittle', 'echo.aboutYours']
