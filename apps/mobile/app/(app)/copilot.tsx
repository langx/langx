import { CopilotScreenV3 } from '../../src/screens/CopilotScreenV3'

/**
 * The Copilot page. Its own action already knows when Copilot is off for the
 * person reading it (`copilotPageAction`).
 */
export default function CopilotRoute() {
  return <CopilotScreenV3 />
}
