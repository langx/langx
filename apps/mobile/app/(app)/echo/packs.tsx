import { EchoPacksScreenV3 } from '../../../src/screens/echo/EchoPacksScreenV3'

/**
 * Every pack for the languages you are learning, a heading per language.
 *
 * It was three rows in the tab's list footer until the tab became a stage.
 * Grouped rather than a flat list because a pack is a language *and* a level:
 * flat, every row of the same language read the same and was told apart only
 * by a count — which is the bug the level label fixed once already.
 */
export default function EchoPacksRoute() {
  return <EchoPacksScreenV3 />
}
