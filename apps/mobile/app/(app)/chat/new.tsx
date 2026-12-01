import { NewChatScreenV3 } from '../../../src/screens/chat/NewChatScreenV3'

/**
 * A conversation that does not exist yet, drawn as the one it is about to be.
 *
 * "Send a message" on a profile used to unfold a form on the profile itself.
 * v3 opens this instead: the thread's own header and composer over an empty
 * thread, so the first sentence is written where the reply will arrive. The
 * first send is what creates the conversation (`POST /conversations`), and the
 * screen is then replaced by the real thread — there is nothing to come back
 * to here.
 *
 * Everything that needs a conversation id — attachments, voice, the ⋯ menu —
 * is absent rather than disabled: the thread has them the moment it exists.
 */
export default function NewChatRoute() {
  return <NewChatScreenV3 />
}
