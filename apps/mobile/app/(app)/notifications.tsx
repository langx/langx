import { NotificationsScreenV3 } from '../../src/screens/people/NotificationsScreenV3'

/**
 * What has happened to this account lately.
 *
 * The place the feed's pushes have always claimed things were waiting. A reply
 * push is throttled to one per post per hour and likes are batched to a day,
 * because a phone buzzing interrupts — this list does not, so none of them is
 * dropped.
 *
 * They are *collapsed*, which is a different thing: ten people commenting on
 * one sentence is ten pieces of one piece of news, and ten rows saying so is a
 * list nobody can read. The server groups them and the row says how many, so
 * nothing is lost and the screen stays scannable. See `listNotifications`.
 */
export default function NotificationsRoute() {
  return <NotificationsScreenV3 />
}
