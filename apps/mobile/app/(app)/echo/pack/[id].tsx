import { useLocalSearchParams } from 'expo-router'
import { EchoPackScreenV3 } from '../../../../src/screens/echo/EchoPackScreenV3'

/**
 * One pack: how far in, one button, and what the button would give you.
 *
 * The button says Start or Continue and does the same thing either way —
 * takes the next session's worth of items you have no card for. There is no
 * "restart", because there is nothing to restart: the cards you already have
 * are on their own schedule and a pack is only ever a source of new ones.
 *
 * Under it, those items and only those. The screen used to page the whole
 * pack, twenty rows at a time with a "21–40 of 271" — a table of contents for
 * a book nobody reads front to back. The question here is what the press
 * does, and the answer is ten rows.
 */
export default function EchoPackRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <EchoPackScreenV3 id={id} />
}
