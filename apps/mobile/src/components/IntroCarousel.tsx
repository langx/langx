import { TOKEN_RULES } from '@langx/shared'
import { type MessageKey } from '../i18n'

interface Slide {
  title: MessageKey
  body: MessageKey
}

/**
 * The v2 answer to v1's three `how-it-works-*.png` screens, written as what the
 * product actually does rather than as a feature list. Each slide is one half
 * of the exchange: what you get, what you give, and what keeps you coming back.
 *
 * Each slide's picture is built from the app's own UI — two exchange pills, a
 * correction card, a streak numeral — rather than drawn as an illustration. It
 * is what the reader is about to see, in the same tokens, so it stays legible
 * in both themes and draws the same on every platform.
 */
/**
 * The pair of keys that word each slide. The text is not inlined because a
 * module-scope constant is fixed at import time — it would still be English
 * after a language change, on the one screen that is somebody's first
 * impression of the app.
 */
export const SLIDES = [
  { title: 'intro.slide1Title', body: 'intro.slide1Body' },
  { title: 'intro.slide2Title', body: 'intro.slide2Body' },
  { title: 'intro.slide3Title', body: 'intro.slide3Body' },
] as const satisfies readonly Slide[]

/**
 * The number on the streak slide: the first milestone that pays out. Read from
 * the rules rather than typed here, so the slide keeps showing a streak the
 * app actually rewards.
 */
export const FIRST_MILESTONE = Math.min(...Object.keys(TOKEN_RULES.streakMilestones).map(Number))

export interface IntroCarouselProps {
  /** Called when the last slide is passed, or Skip is pressed. */
  onDone: () => void
  /** What the final button says. The two callers leave for different places. */
  doneLabel?: string
}
