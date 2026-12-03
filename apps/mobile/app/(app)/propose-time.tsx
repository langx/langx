import { ProposeTimeScreenV3 } from '../../src/screens/chat/ProposeTimeScreenV3'

/**
 * Proposing a time to talk.
 *
 * **It arranges; it does not dial.** The call itself starts from the thread —
 * its header, or the agreed card's "Call now" once the time is close, on a
 * build that can carry one. Nothing here says "call", because a proposal is a
 * question about when, and a build without calling still has to be able to
 * ask it.
 *
 * The picker writes a `Date`, which carries the device's zone, and the server
 * stores the instant. Each reader's card is then drawn in *their* profile's
 * zone, which is the arithmetic this exists to save two people in different
 * countries from doing in their heads.
 */
export default function ProposeTimeRoute() {
  return <ProposeTimeScreenV3 />
}
