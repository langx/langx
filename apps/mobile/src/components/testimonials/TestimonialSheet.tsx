import { ERROR_CODES, TESTIMONIAL_MAX_LENGTH, TESTIMONIAL_MIN_LENGTH } from '@langx/shared'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform } from 'react-native'
import { ApiRequestError } from '../../api/client'
import { useDeleteTestimonial, useUpsertTestimonial } from '../../api/queries'
import { useReduceMotion } from '../../hooks/useReduceMotion'
import { useT, type MessageKey } from '../../i18n'
import { confirmAlert } from '../../lib/alert'
import { isOfflineFailure } from '../../lib/reportActionError'
import { makeStyles } from '../../lib/theme'
import { showToast } from '../../lib/toast'
import { KeyboardResizeHost } from '../KeyboardResizeHost'
import { TestimonialFormV3 } from './TestimonialSheetV3'

/** From here the counter turns the warning colour: twenty characters left. */
const COUNTER_WARN_AT = TESTIMONIAL_MAX_LENGTH - 20

export interface TestimonialSubject {
  _id: string
  displayName: string
  avatarUrl?: string | null | undefined
}

export interface TestimonialSheetProps {
  visible: boolean
  subject: TestimonialSubject
  /** The viewer's review as it stands; present means this is an edit. */
  existing?: string | null | undefined
  /** When opened from a thread, so the thread's own `written` flag follows. */
  conversationId?: string | undefined
  onClose: () => void
  /** `created` is false for an edit. */
  onSaved?: (created: boolean) => void
  onDeleted?: () => void
}

function failureKey(caught: unknown): MessageKey {
  if (isOfflineFailure(caught)) return 'errors.offlineAction'
  if (caught instanceof ApiRequestError && caught.code === ERROR_CODES.TESTIMONIAL_REMOVED) {
    return 'testimonials.removedError'
  }
  return 'testimonials.failed'
}

/**
 * Writing, editing and deleting one review — the same sheet from the thread's
 * card, the thread's menu, the profile and the owner's own list, so the rules
 * it states cannot read differently depending on the door.
 *
 * Publish is never disabled below the minimum. A greyed button says "no"
 * without saying why; pressing it and being told "at least 30 characters" is
 * the explanation arriving exactly when it is wanted.
 */
export function TestimonialSheet(props: TestimonialSheetProps) {
  const reduce = useReduceMotion()
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType={reduce ? 'none' : 'slide'}
      onRequestClose={props.onClose}
      accessibilityViewIsModal
    >
      {/* Mounted only while open, so every opening starts from what is saved. */}
      {props.visible ? <SheetBody {...props} /> : null}
    </Modal>
  )
}

function SheetBody({
  subject,
  existing,
  conversationId,
  onClose,
  onSaved,
  onDeleted,
}: TestimonialSheetProps) {
  const styles = useStyles()
  const t = useT()
  const upsert = useUpsertTestimonial()
  const remove = useDeleteTestimonial()
  const editing = !!existing
  const [body, setBody] = useState(existing ?? '')
  const [error, setError] = useState<string | null>(null)
  const busy = upsert.isPending || remove.isPending

  function publish(): void {
    if (busy) return
    const trimmed = body.trim()
    if (trimmed.length < TESTIMONIAL_MIN_LENGTH) {
      setError(t('testimonials.tooShort', { count: TESTIMONIAL_MIN_LENGTH }))
      return
    }
    setError(null)
    upsert.mutate(
      { userId: subject._id, body: trimmed, ...(conversationId ? { conversationId } : {}) },
      {
        onSuccess: (result) => {
          onClose()
          showToast(t(result.created ? 'testimonials.published' : 'testimonials.saved'))
          onSaved?.(result.created)
        },
        onError: (caught) => setError(t(failureKey(caught))),
      },
    )
  }

  async function confirmDelete(): Promise<void> {
    const yes = await confirmAlert({
      title: t('testimonials.deleteConfirmTitle'),
      message: t('testimonials.deleteConfirmBody'),
      confirmLabel: t('testimonials.delete'),
      destructive: true,
    })
    if (!yes) return
    remove.mutate(
      { userId: subject._id, ...(conversationId ? { conversationId } : {}) },
      {
        onSuccess: () => {
          onClose()
          showToast(t('testimonials.deleted'))
          onDeleted?.()
        },
        onError: (caught) => setError(t(failureKey(caught))),
      },
    )
  }

  const used = body.length
  function change(next: string): void {
    setBody(next)
    if (error) setError(null)
  }
  /*
   * The same lift as below: the avoiding view for iOS, the measured pad for
   * Android. Only what sits inside them is drawn differently.
   */
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.fill}
    >
      <KeyboardResizeHost>
        <TestimonialFormV3
          subject={subject}
          body={body}
          error={error}
          editing={editing}
          busy={busy}
          publishing={upsert.isPending}
          counterWarn={used >= COUNTER_WARN_AT}
          onChangeText={change}
          onPublish={publish}
          onDelete={() => void confirmDelete()}
          onClose={onClose}
        />
      </KeyboardResizeHost>
    </KeyboardAvoidingView>
  )
}

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
}))
