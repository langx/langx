import type Feather from '@expo/vector-icons/Feather'
import { EmptyNoteV3 } from './EmptyStateV3'

interface EmptyStateProps {
  /** A Feather glyph, matching the tab bar. See the note in `(app)/_layout`. */
  icon: keyof typeof Feather.glyphMap
  title: string
  body: string
  actionLabel?: string
  onAction?: () => void
  /** The yellow is the default; pass `secondary` where the action is an offer. */
  actionVariant?: 'primary' | 'secondary'
}

export function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  actionVariant = 'primary',
}: EmptyStateProps) {
  /*
   * Drawn as `EmptyNoteV3`: the glyph, title, body and action in v3's
   * faces. That is the note written for exactly this case —
   * a page whose copy is a title and a body, not `EmptyStateV3`'s one line
   * under a drawing — so nothing a caller says is lost in the move.
   */
  return (
    <EmptyNoteV3
      icon={icon}
      title={title}
      body={body}
      actionLabel={actionLabel}
      onAction={onAction}
      actionVariant={actionVariant}
    />
  )
}
