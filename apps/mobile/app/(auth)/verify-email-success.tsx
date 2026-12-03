import { useLocalSearchParams } from 'expo-router'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { VerifyEmailSuccessV3 } from '../../src/components/auth/VerifyEmailSuccessV3'

/**
 * Where the *old* verification link lands — kept for the mails that were
 * already in inboxes when `app/verify-email.tsx` took over.
 *
 * Those links point at the API's own `/verify-email`, which verifies the
 * address and then redirects here. With `autoSignInAfterVerification: true`
 * that request also set a session cookie — in the *system browser* that
 * opened the link, not in this app's SecureStore — so the person still has to
 * sign in, which is what this screen says. New mails never reach it: the app
 * spends the token itself and lands signed in.
 *
 * Deletable once no mailed token can still be alive: they expire an hour
 * after they are sent.
 */
export default function VerifyEmailSuccess() {
  useScreenInteractive()
  const { error } = useLocalSearchParams<{ error?: string }>()
  const failed = Boolean(error)

  return <VerifyEmailSuccessV3 failed={failed} />
}
