import { BlockedScreenV3 } from '../../src/screens/settings/BlockedScreenV3'

/**
 * Blocking is one tap from a profile; unblocking has to live somewhere, and it
 * cannot be that profile — the whole point is that you can no longer reach it.
 * Without this screen a block is irreversible in practice.
 */
export default function BlockedScreenRoute() {
  return <BlockedScreenV3 />
}
