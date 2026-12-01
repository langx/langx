import { useLocalSearchParams } from 'expo-router'
import { EchoCardScreenV3 } from '../../../../src/screens/echo/EchoCardScreenV3'

/**
 * One card, as it is — the sentence, what it means, whose voices are on it and
 * when it comes back.
 *
 * Read-only, and the first screen in the module that can be reached by id
 * alone. That is what it is for: a post in the feed links back to the card it
 * was asked from, and until now there was nowhere for that link to go — the
 * editor was fed its card in route params by the list that opened it, so
 * nothing else could open it. Editing is a button away rather than the only
 * way to look at a card.
 */
export default function EchoCardRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <EchoCardScreenV3 id={id} />
}
