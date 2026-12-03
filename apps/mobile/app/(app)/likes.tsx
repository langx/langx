import { LikesScreenV3 } from '../../src/screens/people/LikesScreenV3'

/**
 * Who liked one post or one correction.
 *
 * No count in the header, and deliberately not the number on the card that
 * led here. The card's count is not block-filtered — filtering a page-wide
 * aggregate would make it viewer-dependent to hide a number nobody can
 * attribute — while this list is, because a name in a list is exactly what a
 * block must hide. Echoing the card's number here would put a visible
 * contradiction on screen; the rows speak for themselves.
 */
export default function LikesRoute() {
  return <LikesScreenV3 />
}
