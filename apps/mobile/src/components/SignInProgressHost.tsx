import { useEffect, useState } from 'react'
import { ActivityIndicator, Modal, Text, View } from 'react-native'
import { subscribeToSignInProgress, type SignInStage } from '../lib/signInProgress'
import { makeStyles, useTheme } from '../lib/theme'
import { useT } from '../i18n'

/**
 * The overlay `src/lib/signInProgress.ts` decides the timing of.
 *
 * A `Modal` rather than an absolutely positioned layer, for the reason
 * `AlertHost` is one: it has to take the touches of the whole screen. Somebody
 * whose sign-in is slow will otherwise press the button again, and a second
 * sign-in racing the first is exactly what nobody needs while their profile is
 * being written.
 *
 * Mounted inside the auth group rather than at the root: it has nothing to say
 * on any other screen, and the root is already crowded enough that a fourth
 * host there would be a fourth thing to reason about on every launch.
 */
export function SignInProgressHost() {
  const styles = useStylesV3()
  const { v3 } = useTheme()
  const t = useT()
  const [stage, setStage] = useState<SignInStage>('idle')

  useEffect(() => subscribeToSignInProgress(setStage), [])

  return (
    <Modal visible={stage !== 'idle'} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ActivityIndicator color={v3.colors.blue} size="large" />
          <Text style={styles.title}>
            {t(stage === 'restoring' ? 'welcomeBack.restoringTitle' : 'auth.signingIn')}
          </Text>
          {/*
            Only past the second threshold. Before it the wait is not yet
            evidence of anything, and guessing would mean telling people with
            no v1 account that their v1 account is coming back.
          */}
          {stage === 'restoring' ? (
            <Text style={styles.body}>{t('welcomeBack.restoringBody')}</Text>
          ) : null}
        </View>
      </View>
    </Modal>
  )
}

/*
 * No board draws this card. It is the v3 dialog: the one scrim, the ground
 * colour on a block-rounded card, the title in Headline. The spinner is the
 * blue: v3's colour for the main thing that is not a commitment.
 */
const useStylesV3 = makeStyles(({ v3 }) => ({
  backdrop: {
    ...v3.elevation.overlay,
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: v3.space[24],
  },
  card: {
    alignItems: 'center',
    backgroundColor: v3.colors.bg,
    borderRadius: v3.radius.block,
    gap: v3.space[12],
    maxWidth: 320,
    paddingHorizontal: v3.space[24],
    paddingVertical: v3.space[32],
    width: '100%',
  },
  title: { ...v3.type.headline, color: v3.colors.fg, textAlign: 'center' },
  body: { ...v3.type.callout, color: v3.colors.muted, textAlign: 'center' },
}))
