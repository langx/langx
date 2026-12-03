import { useCallClock, useCallState } from '../../hooks/useCalls'
import { useT } from '../../i18n'
import { callStatusKey } from '../../lib/calls/callLabels'
import { CallBarV3 } from './CallBarV3'

/**
 * The call, put away.
 *
 * Somebody on a call wants to look something up — the message they were
 * talking about, a word, the other person's profile — and the call has to
 * carry on while they do. This is what it carries on behind: a green strip
 * across the top of the app, saying who and for how long, that brings the
 * call back when it is pressed.
 *
 * **In the layout, not over it.** It sits above the navigator in the root and
 * pushes every screen down by its own height, the way a phone's in-call bar
 * does. Floated over the screens instead, it covered whatever every header
 * puts in its middle — in a thread, the name of the person on the call.
 *
 * Drawn only where a call can happen, which in this build is the browser.
 * The native cut has to hand the screens below a safe-area inset with this
 * strip's height taken out of it, or each of them pads for the status bar a
 * second time.
 */
export function CallBar() {
  const call = useCallState()
  const clock = useCallClock(call)
  const t = useT()

  if (!call || !call.minimized) return null

  const statusKey = callStatusKey(call)
  const status = statusKey ? t(statusKey, { name: call.peer.displayName }) : (clock ?? '')
  return <CallBarV3 call={call} status={status} />
}
