import { ComposeScreenV3 } from '../../src/screens/posts/ComposeScreenV3'

/**
 * Posting to the feed: a photo, a video or a sentence, and — optionally — a
 * request for help with it.
 *
 * It used to be two screens with one layout ("+ Ask" and "+ How is it
 * said?"), each asking one question. The feed is one timeline now, and a post
 * is anything somebody wants to share; asking is two optional chips on it,
 * *Correction needed* and *Pronunciation needed*, either, both or neither.
 *
 * Laid out media-first, because a moment is as often a picture as a sentence:
 * language, then the photo or video, then the caption, then the asks.
 *
 * This used to be an inline composer in the feed header, on the argument that
 * what you are writing is *about* something on screen and a sheet covering it
 * would make you work from memory. That held for corrections — which is why
 * the correction box is still inline, inside the post it corrects — and not
 * here: nothing is being referred to, and the header gave a sentence about
 * four lines to happen in above a list that kept scrolling underneath.
 *
 * A pushed route rather than a modal because that is what this app does —
 * `Screen` + `goBackTo`, with no `presentation: 'modal'` anywhere in it.
 */
export default function ComposeRoute() {
  return <ComposeScreenV3 />
}
