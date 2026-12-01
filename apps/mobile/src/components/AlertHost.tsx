import Feather from '@expo/vector-icons/Feather'
import { useEffect, useState } from 'react'
import { Modal, Platform, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useReduceMotion } from '../hooks/useReduceMotion'
import { dismissValue, resolveAlert, subscribeToAlerts } from '../lib/alert'
import {
  NO_ALERT,
  alertDismissed,
  alertWanted,
  isAlertVisible,
  type AlertPresentation,
} from '../lib/alertPresentation'
import { makeStyles, useTheme } from '../lib/theme'
import { Button } from './ui/Button'

/**
 * Draws whatever `src/lib/alert.ts` has queued.
 *
 * Mounted once at the root, above the navigator, so a dialog raised from any
 * screen survives that screen navigating away — the delete-account flow signs
 * out underneath its own confirmation.
 *
 * `Modal` rather than a positioned `View` because react-native-web renders it
 * into its own layer: an absolutely positioned overlay inside the tab navigator
 * sits under the tab bar on web, which is exactly where the buttons are.
 *
 * On a phone it is v3's bottom sheet: a handle, the question in the display
 * face, the choices as hairline rows, and Cancel as the one outlined button
 * under them — the same sheet the message menu falls back to, so a dialog and
 * a menu are one shape. On the web it stays a centred card, for the reason
 * `MessageMenuHost` gives: a sheet rising from the bottom of a desktop window
 * is a long way from the pointer.
 */
export function AlertHost() {
  const reduce = useReduceMotion()
  const styles = useStylesV3()
  const { v3 } = useTheme()
  const insets = useSafeAreaInsets()

  const [presentation, setPresentation] = useState<AlertPresentation>(NO_ALERT)

  // See `alertPresentation.ts`: on iOS the next dialog waits for the last one
  // to finish sliding away, or iOS drops it and the queue stalls behind it.
  useEffect(
    () =>
      subscribeToAlerts((next) =>
        setPresentation((state) => alertWanted(state, next, Platform.OS === 'ios')),
      ),
    [],
  )

  // A net under `onDismiss`, well past the slide's length. If it ever failed
  // to arrive, every dialog after this one would wait for ever — the very
  // stall the wait exists to prevent.
  useEffect(() => {
    if (!presentation.closing) return
    const timer = setTimeout(() => setPresentation(alertDismissed), 1000)
    return () => clearTimeout(timer)
  }, [presentation.closing])

  const request = presentation.drawn
  if (!request) return null
  const dismiss = (): void => resolveAlert(request.id, dismissValue(request.buttons))
  const wide = Platform.OS === 'web'

  /*
   * The cancel button — or the only button, when there is nothing to choose
   * between — is drawn as the outlined button at the foot of the sheet; every
   * other button is a row. So "OK" on a plain message is the foot, and a
   * three-way report picker is three rows over Cancel.
   */
  const foot =
    request.buttons.find((button) => button.style === 'cancel') ??
    (request.buttons.length === 1 ? request.buttons[0] : undefined)
  const rows = request.buttons.filter((button) => button !== foot)
  const choices = rows.map((button, index) => (
    <Pressable
      key={button.label}
      accessibilityRole="button"
      onPress={() => resolveAlert(request.id, button.value)}
      style={({ pressed }) => [
        styles.row,
        // The last row's rule would double the button's border under it. In
        // v3's block the rule goes between rows instead, over all but the first.
        index > 0 && styles.rowDivided,
        pressed && styles.rowPressed,
      ]}
    >
      {/*
        A glyph turns the same row into a menu item — see `AlertButton`.
        Muted whatever the label says, the way the message menu's sheet
        draws its icons.
      */}
      {button.icon ? (
        <Feather name={button.icon as never} size={v3.icon.md} color={v3.colors.muted} />
      ) : null}
      <Text style={[styles.rowLabel, button.style === 'destructive' && styles.destructive]}>
        {button.label}
      </Text>
      {button.locked ? <Feather name="lock" size={v3.icon.xs} color={v3.colors.muted} /> : null}
    </Pressable>
  ))

  return (
    <Modal
      transparent
      animationType={reduce ? 'none' : wide ? 'fade' : 'slide'}
      visible={isAlertVisible(presentation)}
      onRequestClose={dismiss}
      onDismiss={() => setPresentation(alertDismissed)}
    >
      {/* Tapping outside is the same as cancelling, and the same as the back button. */}
      <Pressable
        style={[styles.backdrop, wide ? styles.backdropCentred : styles.backdropBottom]}
        onPress={dismiss}
      >
        {/* Swallows the press so tapping the dialog itself does not close it. */}
        <Pressable
          style={[
            wide ? styles.card : styles.sheet,
            wide ? null : { paddingBottom: insets.bottom + v3.space[16] },
          ]}
          onPress={() => {}}
        >
          {wide ? null : <View style={styles.handle} />}
          <Text style={styles.title}>{request.title}</Text>
          {request.message ? <Text style={styles.message}>{request.message}</Text> : null}
          {/*
            The choices sit in one grey block, the way the report reasons and
            the blocked list group their rows.
          */}
          {rows.length > 0 ? <View style={styles.group}>{choices}</View> : null}
          {foot ? (
            <Button
              variant="secondary"
              label={foot.label}
              onPress={() => resolveAlert(request.id, foot.value)}
              style={styles.foot}
            />
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/**
 * v3's look for the same dialog. Flat: the scrim is
 * the one depth, so neither the sheet nor the web card keeps a shadow. The
 * question in the headline face, the choices as rows of one grey block — the
 * report screen's reasons and the blocked list are drawn the same way — and
 * Cancel as the outlined pill under them. What is queued, what each choice
 * resolves to and what closes the dialog are the host's own.
 */
const useStylesV3 = makeStyles(({ v3 }) => ({
  backdrop: { ...v3.elevation.overlay, flex: 1 },
  backdropBottom: { justifyContent: 'flex-end' },
  backdropCentred: { alignItems: 'center', justifyContent: 'center', padding: v3.space[16] },
  // A phone-width column even on a wide window, like the kit's other sheets.
  sheet: {
    alignSelf: 'center',
    backgroundColor: v3.colors.bg,
    borderTopEndRadius: v3.radius.block,
    borderTopStartRadius: v3.radius.block,
    maxWidth: 560,
    paddingHorizontal: v3.space[16],
    paddingTop: v3.space[8],
    width: '100%',
  },
  card: {
    backgroundColor: v3.colors.bg,
    borderRadius: v3.radius.block,
    maxWidth: 420,
    padding: v3.space[20],
    width: '100%',
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: v3.colors.line,
    borderRadius: v3.radius.pill,
    height: 5,
    marginBottom: v3.space[16],
    width: 40,
  },
  title: { ...v3.type.headline, color: v3.colors.fg, marginBottom: v3.space[4] },
  message: { ...v3.type.callout, color: v3.colors.muted, marginBottom: v3.space[8] },
  group: {
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.tile,
    marginTop: v3.space[12],
    overflow: 'hidden',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: v3.space[12],
    minHeight: 56,
    paddingEnd: v3.space[14],
    paddingStart: v3.space[16],
    paddingVertical: v3.space[6],
  },
  rowDivided: { borderTopColor: v3.colors.line, borderTopWidth: 1 },
  rowPressed: { backgroundColor: v3.colors.tabOn },
  rowLabel: { ...v3.type.button, color: v3.colors.fg, flex: 1 },
  destructive: { color: v3.colors.danger },
  foot: { marginTop: v3.space[16] },
}))
