import Feather from '@expo/vector-icons/Feather'
import { useState, type ReactNode } from 'react'
import { Pressable, Text, type TextInputProps, View } from 'react-native'
import { makeStyles, useTheme } from '../../lib/theme'
import { useT } from '../../i18n'
import { FieldV3 } from '../onboarding/WizardV3'
import { ICON_BUTTON_TARGET } from './IconButton'

interface FormFieldProps extends TextInputProps {
  /**
   * A node, not just a string: the feed composer draws part of its label as a
   * control — the language you are posting in, which opens a menu. Every other
   * caller still passes a plain string and gets the same `Text` as before.
   * The auth screens pass none at all and let the placeholder do the work.
   */
  label?: ReactNode
  error?: string | undefined
  /**
   * Shows a live `used / max` counter beside the label. The limits live in
   * `packages/shared/src/profile.ts` and were enforced only by the server, so
   * a long bio was rejected after being written rather than while.
   */
  maxLength?: number
}

export function FormField({
  label,
  error,
  maxLength,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: FormFieldProps) {
  const { v3 } = useTheme()
  const styles = useStyles()
  const t = useT()
  const used = typeof inputProps.value === 'string' ? inputProps.value.length : 0
  // Quiet until it matters. A counter on an empty field is noise; one at 90%
  // is a warning.
  const showCount = maxLength !== undefined && used > maxLength * 0.6

  /**
   * The reveal lives here rather than at the three call sites: every password
   * field in the app is this component with `secureTextEntry`, so putting the
   * toggle in the field means none of them can be the one that forgot it.
   * Local state because it is not a preference — a revealed password hides
   * itself again the next time the screen is opened.
   */
  const [revealed, setRevealed] = useState(false)
  const secure = inputProps.secureTextEntry === true

  /*
   * The field is `FieldV3` — the grey pill with an ink edge while typed in —
   * for the screens still built on this one (Edit profile, Propose a time, a
   * post's reply). The label row stays this component's own: `FieldV3` takes a string label
   * and has no counter, and a caller's node label (the composer's language
   * menu) and the `used / max` count both have to survive the move. The
   * reveal is `PasswordFieldV3`'s eye, so the two v3 password fields agree.
   */
  return (
    <View style={styles.v3Container}>
      {label || showCount ? (
        <View style={styles.v3LabelRow}>
          {typeof label === 'string' ? <Text style={styles.v3Label}>{label}</Text> : label}
          {showCount ? (
            <Text style={[styles.v3Count, used > maxLength ? styles.v3CountOver : null]}>
              {used} / {maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
      <FieldV3
        autoCapitalize="none"
        {...(typeof label === 'string' && !inputProps.accessibilityLabel
          ? { accessibilityLabel: label }
          : {})}
        {...(maxLength !== undefined ? { maxLength } : {})}
        {...inputProps}
        error={error}
        style={style}
        {...(onFocus ? { onFocus } : {})}
        {...(onBlur ? { onBlur } : {})}
        secureTextEntry={secure && !revealed}
        suffix={
          secure ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(revealed ? 'common.hidePassword' : 'common.showPassword')}
              accessibilityState={{ selected: revealed }}
              onPress={() => setRevealed((shown) => !shown)}
              style={({ pressed }) => [styles.v3Reveal, pressed && styles.v3Pressed]}
            >
              <Feather
                name={revealed ? 'eye-off' : 'eye'}
                size={v3.icon.md}
                color={v3.colors.muted}
              />
            </Pressable>
          ) : undefined
        }
      />
    </View>
  )
}

const useStyles = makeStyles(({ v3 }) => ({
  // `FieldV3`'s own label and spacing, with the count beside it.
  v3Container: { gap: v3.space[6], width: '100%' },
  v3LabelRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: v3.space[4],
  },
  v3Label: { ...v3.type.buttonSmall, color: v3.colors.fg },
  v3Count: { ...v3.type.caption, color: v3.colors.muted },
  v3CountOver: { color: v3.colors.danger },
  v3Reveal: {
    alignItems: 'center',
    height: ICON_BUTTON_TARGET,
    justifyContent: 'center',
    width: ICON_BUTTON_TARGET,
  },
  v3Pressed: { opacity: 0.6 },
}))
