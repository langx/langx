import { PostCorrectionsScreenV3 } from '../../src/screens/posts/PostCorrectionsScreenV3'

/**
 * What opens from the Corrections and Feed tiles on somebody's profile: the
 * corrections they have written on other people's posts, and their own posts.
 * One screen with a tab for each, opened on the tab of the tile that was
 * pressed, as on your own "Your writing" screen — and for the same reason not
 * one merged list: a post and a correction of somebody else's post are
 * different things, and interleaving them makes every next row a surprise.
 *
 * The corrections tab is post corrections only, which is less than the
 * Corrections tile: that counts chat corrections and pronunciation recordings too, and
 * both of those happen somewhere a stranger has no business reading. The note
 * over that tab is the whole reason it is honest — `/me/corrections` made the
 * same choice for the same reason, and said so in the same place.
 *
 * Its own route rather than a mode of `corrections.tsx`. That screen is lists
 * of your own things, one of them opening chats only you can go to. Nothing
 * here is yours and every row goes to a post, so the two share rows and
 * nothing else.
 */
export default function PostCorrectionsRoute() {
  return <PostCorrectionsScreenV3 />
}
