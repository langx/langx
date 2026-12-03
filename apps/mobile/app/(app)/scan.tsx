import { ScanScreenV3 } from '../../src/screens/people/ScanScreenV3'

/**
 * The camera, pointed at one of the two codes this app draws.
 *
 * A sign-in QR on a computer screen lands on the approve screen with the code
 * filled in — approve or deny stays that screen's question, because a scan is
 * not consent. A profile or invite QR lands on that profile. Anything else
 * is a toast and the camera keeps looking.
 *
 * Native only. The web build has no scanner and does not want one: the
 * sign-in QR is *shown* there, and a browser scanning a profile QR is not a
 * thing anybody does.
 */
export default function ScanRoute() {
  return <ScanScreenV3 />
}
