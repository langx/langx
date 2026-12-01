import { type LayoutChangeEvent } from 'react-native'
import type { PostComment, PostCommentReply } from '../api/types'
import { CommentThreadV3 } from './CommentThreadV3'

/**
 * One root comment and the replies under it — one level, never deeper.
 *
 * Deeper trees do not read on a phone and cannot be paged cheaply, so a reply
 * to a reply joins the same root and says who it answers with an `@handle`.
 * The root shows its first replies from the thread's own page; the rest load
 * only when somebody asks for them, from the root's own replies endpoint.
 *
 * A row's buttons sit side by side and never inside one another — the author
 * opens a profile, Reply opens the composer, the "more" glyph opens Report or
 * Delete — so the web build renders no button inside a button. The long press
 * on the words opens the same sheet, as it does on a feed card.
 */
export interface CommentThreadProps {
  root: PostComment
  postId: string
  /** The route a profile opened from here goes back to. */
  here: string
  expanded: boolean
  onExpand: () => void
  onReply: (target: PostCommentReply) => void
  /** `rootId` is set when the comment is a reply. */
  onMore: (comment: PostCommentReply, rootId?: string) => void
  /** The comment a notification pointed at, drawn tinted. */
  highlightId?: string | undefined
  onLayout?: (event: LayoutChangeEvent) => void
}

/** Today's thread, drawn by `CommentThreadV3`. */
export function CommentThread(props: CommentThreadProps) {
  return <CommentThreadV3 {...props} />
}
