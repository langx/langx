import { ChatMediaScreenV3 } from '../../src/screens/chat/ChatMediaScreenV3'

/**
 * Everything this conversation has attached, away from the words.
 *
 * The third answer to "where did the thing from this thread go", beside the
 * starred list and the phrase deck — and the one that needs no keeping first,
 * because a photo is already saved by having been sent.
 *
 * Two tabs because photos and videos are looked at and a voice note is
 * listened to; one grid and one list is the whole difference, and it is enough
 * of one that they are separate `FlatList`s rather than one with a swapped
 * `renderItem`.
 *
 * Both carry a `key`, which is the part that is easy to get wrong: two
 * `FlatList` elements in the two arms of one ternary sit in the same slot of
 * the tree, so React reuses the instance and only changes the props — and
 * `numColumns` going from 3 to 1 on a live list is a hard render error, not a
 * warning. The `key` is what makes them two components instead of one.
 */
export default function ChatMediaRoute() {
  return <ChatMediaScreenV3 />
}
