import { FollowsScreenV3 } from '../../src/screens/people/FollowsScreenV3'

/**
 * One screen with two tabs rather than two routes.
 *
 * Not `profile/[handle]/followers.tsx`: nesting would force renaming the
 * existing profile screen to `index.tsx` and editing its `Tabs.Screen` entry,
 * for a URL nobody types.
 */
export default function FollowsRoute() {
  return <FollowsScreenV3 />
}
