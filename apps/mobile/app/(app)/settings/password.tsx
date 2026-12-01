import { PasswordScreenV3 } from '../../../src/screens/settings/PasswordScreenV3'

/**
 * One screen, two jobs, and the server decides which: an account without a
 * password gets to add one, an account with one gets to replace it.
 *
 * It used to be an inline form under the "Password" row on the sign-in
 * methods screen, and only when there was no password yet. That left the row
 * looking like every other settings row — title, value, hairline — and doing
 * nothing when tapped, on both sides: with no password the form was further
 * down than a thumb expected, and with one there was nothing at all. A row
 * that reads "Password · Set" and answers a tap with silence is the bug this
 * screen replaces.
 *
 * The two branches take different routes on purpose. Adding goes through
 * `/me/password`, which refuses to overwrite; replacing goes through Better
 * Auth's own endpoint and asks for the current one. A live session is enough
 * to gain a fallback, not enough to take one over.
 */
export default function PasswordScreenRoute() {
  return <PasswordScreenV3 />
}
