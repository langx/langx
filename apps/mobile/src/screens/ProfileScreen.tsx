import { ProfileScreenV3 } from './ProfileScreenV3'

export interface ProfileScreenProps {
  handle: string
  /**
   * Where the back arrow goes. Set by whoever opened this — the screen is
   * reachable from Discover, Chats, the viewer list, the leaderboard and a
   * chat header, so a single named parent would be wrong for four of the five.
   */
  from?: string
  /** Drawn beside a list rather than pushed over it. See `ChatScreen`. */
  embedded?: boolean
  /** How the panel empties itself; only the embedded screen has one. */
  onClose?: () => void
}

/**
 * The redesign's drawing, read once per launch, so the
 * hooks below never change order mid-life; today's otherwise.
 */
export function ProfileScreen(props: ProfileScreenProps) {
  return <ProfileScreenV3 {...props} />
}
