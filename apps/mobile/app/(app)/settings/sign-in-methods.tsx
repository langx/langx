import { SignInMethodsScreenV3 } from '../../../src/screens/settings/SignInMethodsScreenV3'

/**
 * What this account can be signed in with, and the one thing that can be
 * added from here.
 *
 * The screen exists for a specific person: somebody who tapped "Continue with
 * Apple" once and has no password. Nothing else in the app tells them that,
 * and they find out at the worst possible moment — on a device where the Apple
 * sheet is not available, or after losing access to the Apple ID. So the
 * password row is the first thing, and when it is the *only* way in the screen
 * says so in words rather than leaving them to infer it from a list.
 *
 * The password row opens its own screen rather than unfolding a form here.
 * It looks like every other settings row, so it gets tapped like one — and for
 * a while it answered that tap with nothing, which read as broken on both
 * sides of `hasPassword`.
 *
 * Connect and Disconnect sit on each provider's row, as the design draws
 * them. Disconnect is withheld — not merely refused — when the link is the only
 * way in: the server would say no (`allowUnlinkingAll` is off), but a button
 * that can only fail is worse than a line that says why it is not there.
 */
export default function SignInMethodsScreenRoute() {
  return <SignInMethodsScreenV3 />
}
