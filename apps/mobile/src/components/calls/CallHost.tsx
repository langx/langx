import { Modal } from 'react-native'
import { useCallState } from '../../hooks/useCalls'
import { dismissCall, setCallMinimized } from '../../lib/calls/session'
import { CallScreenV3 } from './CallScreenV3'

/**
 * The call, whenever there is one and it is not put away.
 *
 * At the root, beside the dialogs, because a call belongs to no screen: it
 * arrives while somebody is reading their settings, and it has to stay up
 * through every navigation underneath it. A `Modal` for `AlertHost`'s reason —
 * its own native window paints over the navigator without an `OVERLAY_LAYER`
 * — and because this one *should* take every touch: a ringing call is not
 * something to work around.
 *
 * Put away, it draws nothing and `CallBar` is the call instead.
 */
export function CallHost() {
  const call = useCallState()
  if (!call || call.minimized) return null

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      // The back button, and Escape in a browser. Neither may end a call or
      // turn one down by accident: a call that is up is put away, a closing
      // line is closed, and a ringing one stays where it is.
      onRequestClose={() => {
        if (call.phase === 'ended') dismissCall()
        else if (call.phase === 'connecting' || call.phase === 'active') setCallMinimized(true)
      }}
    >
      <CallScreenV3 call={call} />
    </Modal>
  )
}
