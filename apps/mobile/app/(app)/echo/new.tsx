import { EchoNewScreenV3 } from '../../../src/screens/echo/EchoNewScreenV3'

/**
 * A card written by hand.
 *
 * Every other card in Echo is kept from something — a message, a post, a pack
 * — and this is the one you write. A word heard out loud or read on a sign has
 * nothing to be captured from, and until this screen there was no way to keep
 * it at all.
 *
 * Three fields, because a card is three things. The language is here and not
 * on the capture paths for the reason those do not need it: they read it off
 * the message. Here it is a choice, which is also why the edit screen now lets
 * it be corrected.
 */
export default function NewEchoCardRoute() {
  return <EchoNewScreenV3 />
}
