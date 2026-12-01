import { CorrectionsScreenV3 } from '../../src/screens/chat/CorrectionsScreenV3'

/**
 * What you have written: your corrections, and your own posts.
 *
 * Two lists behind one door rather than two rows on the profile. They answer
 * the same question — "the thing I wrote, where is it" — and neither was worth
 * a tile of its own from a screen that already has too many.
 *
 * Still two lists, not one merged feed. A correction is something you did for
 * somebody else and opens a chat at that message; a post is something you
 * asked and opens the post. Interleaving them by date would make a list where
 * the next row is a different kind of thing every time.
 *
 * The corrections half is two requests drawn as one list. Chat corrections and
 * post corrections live in different collections with different shapes (a
 * post correction has no `original` of its own — the original is the post's
 * body), so no single query returns both; the screen merges the pages it has
 * by date instead. It used to show the chat half alone, and the number on the
 * tile that opens it counts both, so somebody whose only correction was on a
 * post arrived at "No corrections yet" under a tile that said 1.
 */
export default function WritingScreenRoute() {
  return <CorrectionsScreenV3 />
}
