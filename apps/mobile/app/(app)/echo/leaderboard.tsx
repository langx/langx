import { EchoLeaderboardScreenV3 } from '../../../src/screens/echo/EchoLeaderboardScreenV3'

/**
 * Who has answered the most cards this week, month and year.
 *
 * Its own board rather than a fourth tab on the token one: what it ranks is
 * study, which the token board deliberately does not pay for — Echo is outside
 * the daily pool — so the two tables would be measuring different things under
 * one picker. The periods are the token board's, down to the UTC week, so the
 * two are at least asking about the same seven days.
 */
export default function EchoLeaderboardRoute() {
  return <EchoLeaderboardScreenV3 />
}
