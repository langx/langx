import Feather from '@expo/vector-icons/Feather'
import { Text, View } from 'react-native'
import { useT } from '../i18n'
import { makeStyles, useTheme } from '../lib/theme'
import { Button } from './ui/Button'

/**
 * What a screen shows when the thing it is built on did not arrive.
 *
 * Deliberately plain, and deliberately not an error message from the server:
 * the person reading it can do exactly one thing about it, so the screen
 * offers that one thing and nothing else. `AppGate`'s `Blocked` is the same
 * shape for the two cases where the app must stop entirely.
 */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  const styles = useStyles()
  const { v3 } = useTheme()

  /*
   * No board draws this page. It takes the shape of `EmptyNoteV3` — its nearest v3 sibling, the other "nothing here" page —
   * a glyph on a grey disc, the sentence, one quiet button; the same words
   * and the same one thing to do.
   */
  return (
    <View style={styles.v3Root}>
      <View
        style={styles.v3Glyph}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Feather name="cloud-off" size={v3.icon.xxl} color={v3.colors.fg} />
      </View>
      <Text style={styles.v3Body}>{t('errors.loadFailed')}</Text>
      <Button
        variant="secondary"
        label={t('common.tryAgain')}
        onPress={onRetry}
        style={styles.v3Action}
      />
    </View>
  )
}

const useStyles = makeStyles(({ v3 }) => ({
  // `EmptyNoteV3`'s measures.
  v3Root: {
    alignItems: 'center',
    gap: v3.space[16],
    paddingHorizontal: v3.space[24],
    paddingTop: 80,
  },
  v3Glyph: {
    alignItems: 'center',
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.pill,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  v3Body: { ...v3.type.callout, color: v3.colors.muted, textAlign: 'center' },
  v3Action: { minWidth: 200, width: 'auto' },
}))
