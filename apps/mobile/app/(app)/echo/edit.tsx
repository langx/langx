import { useLocalSearchParams } from 'expo-router'
import { EchoEditScreenV3 } from '../../../src/screens/echo/EchoEditScreenV3'

/**
 * Fixing what a card says.
 *
 * The card is fetched rather than handed over in the route's params, which is
 * the reverse of how this screen started. The params worked while a card had
 * one recording and one picture; it holds a list of recordings now, and a list
 * does not fit in a query string. The endpoint that made the params necessary
 * exists too — a post links back to the card it was asked from with nothing
 * but an id, and that screen had to be able to read one.
 *
 * Everything but the source, which is the link back to where the sentence
 * came from and the one thing editing would make untrue. The back is the half
 * most worth fixing — it is the only part of a card a machine wrote.
 *
 * The language used to be held back, on the argument that it is a fact about
 * the message rather than a choice. Hand-written cards made that untrue for
 * them, and the field is offered on every card rather than only those — see
 * `updateEchoCardSchema` for what that costs on a card from a message.
 *
 * The picture and the recording used to be held back for a different reason:
 * they were only ever *copies* of a message's, a post's or a pack's file. Now
 * a person can put their own on a card — say the word themselves, or
 * photograph the sign they read it on — and replacing a copy with one of
 * those takes nothing away from whatever the copy came from. The server
 * decides which objects are safe to delete; see `updateCard`.
 */
export default function EchoCardEditRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <EchoEditScreenV3 id={id} />
}
