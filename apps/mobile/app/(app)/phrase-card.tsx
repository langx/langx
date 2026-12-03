import { useLocalSearchParams } from 'expo-router'
import { PhraseCardScreenV3 } from '../../src/screens/phrases/PhraseCardScreenV3'

/**
 * Saving a word the conversation turned up.
 *
 * Its own screen rather than a sheet over the thread: three fields is a form,
 * and the one thing being written here — what a phrase *means* — is not
 * something anybody types while glancing at something else.
 *
 * The card is a message, so it lands in the thread as well as in the deck.
 * That is the point of it being a message at all: a vocabulary list nobody
 * sees being written is a list nobody writes.
 */
export default function PhraseCardRoute() {
  const { id, lang, example } = useLocalSearchParams<{
    id: string
    lang?: string
    example?: string
  }>()
  return <PhraseCardScreenV3 conversationId={id} lang={lang} quoted={example} />
}
