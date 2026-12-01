import { AllPhrasesScreenV3 } from '../../src/screens/phrases/AllPhrasesScreenV3'

/**
 * Every saved phrase, from every conversation, in one place.
 *
 * The deck screen answers "what did the two of us keep"; this one answers
 * "what have I kept", which is the question somebody asks when they want the
 * file rather than the list.
 *
 * Pro end to end, unlike the per-conversation deck: there the gate is on
 * the *file*, because the rows themselves are already on screen for free. Here
 * the read exists only to be exported, so `/me/phrases` refuses a free account
 * outright and this screen never asks. A reader who arrives anyway — a deep
 * link, a subscription that lapsed while the screen was open — gets the
 * paywall rather than an error.
 */
export default function AllPhrasesRoute() {
  return <AllPhrasesScreenV3 />
}
