import { FeedbackScreenV3 } from '../../../src/screens/settings/FeedbackScreenV3'

/**
 * Reporting a bug, or asking for something that is not there — one screen with
 * two sets of words, the way `compose` is, because everything but the words is
 * the same: a paragraph, whatever proves it, and send.
 *
 * The message is emailed and opened as an issue on the repository — see
 * `routes/feedback.ts` — so there is nothing to come back to and no list of
 * what you have sent. The answer arrives in the mail, which is also where a
 * confirmed report is paid for.
 *
 * **No amount appears on this screen, and none is promised.** What a report is
 * worth depends on what it turned out to be worth, and that is decided per
 * report once someone has read it. A number here would be a price list for
 * something nobody can price in advance, and the first report worth less than
 * the number would read as us going back on it.
 */
export default function FeedbackScreenRoute() {
  return <FeedbackScreenV3 />
}
