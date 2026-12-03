import { StarredScreenV3 } from '../../src/screens/chat/StarredScreenV3'

/**
 * Every starred message, newest first, across every conversation.
 *
 * A star is private and one-sided, so this is the only place one is visible at
 * all — without the screen, starring is a write with no read. Each row goes
 * back to the message in its thread through the same `?at=` window a reply
 * quote uses; the star does not copy the message, it points at it.
 *
 * Each row is drawn as the *kind* of thing it is. Every row used to read
 * `body || 'Attachment'`, which meant a starred photo, voice note, phrase
 * card, sticker, meeting and quiz all collapsed into one word — and a phrase
 * card, whose `body` is empty by construction, was the most wrong of them.
 * Starring worked; it just did not look like it had.
 */
export default function StarredScreenRoute() {
  return <StarredScreenV3 />
}
