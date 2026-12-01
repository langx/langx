import { useLocalSearchParams } from 'expo-router'
import { QuizScreenV3 } from '../../src/screens/phrases/QuizScreenV3'

/**
 * Writing a question with one right answer.
 *
 * A quiz, not a poll: two people are in a conversation, so a tally says
 * nothing, and marking the answer is what makes it worth sending. The mark is
 * a radio on each option rather than a separate control — "which of these is
 * right" is the same question as "which one am I marking", and asking it twice
 * is how the two end up disagreeing.
 */
export default function QuizRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <QuizScreenV3 conversationId={id} />
}
