import { useLocalSearchParams } from 'expo-router'
import { PhrasesScreenV3 } from '../../src/screens/phrases/PhrasesScreenV3'

/**
 * What a conversation has decided is worth keeping.
 *
 * Unpaged, because `conversation_term_unique` caps the deck at one row per
 * phrase and a pair with more than a screenful has a list worth scrolling
 * rather than paging.
 */
export default function PhrasesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <PhrasesScreenV3 conversationId={id} />
}
