import { LinkDeviceScreenV3 } from '../../src/screens/settings/LinkDeviceScreenV3'

/**
 * Approve a sign-in somewhere else.
 *
 * **Scanning a code does not sign anything in.** The scan — or the typed
 * code — only brings somebody here; this screen is where a person who is
 * already signed in says yes, on purpose, on a device they are holding. A
 * code read off a screen over somebody's shoulder gets an attacker exactly as
 * far as this page and no further, because they are not the one holding the
 * phone with the session.
 *
 * That is the whole security argument for the flow, so it is a screen with a
 * button rather than a silent redirect after a scan.
 */
export default function LinkDeviceScreenRoute() {
  return <LinkDeviceScreenV3 />
}
