import { UsernameScreenV3 } from '../../../src/screens/settings/UsernameScreenV3'

/**
 * Changing the username — once every `HANDLE_CHANGE_COOLDOWN_DAYS`, the rule
 * `handleChangeFreeAt` in `packages/shared` holds for both this screen and
 * the server.
 *
 * Its own screen rather than a field on Edit profile, because it is not an
 * edit: it is confirmed, it is rate-limited, and the sentence about what
 * survives it (every link already shared) is the part people need before
 * they type, not after.
 */
export default function UsernameScreenRoute() {
  return <UsernameScreenV3 />
}
