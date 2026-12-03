import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Linking, Platform } from 'react-native'
import { useScreenInteractive } from '../src/hooks/useScreenInteractive'
import { VerifyEmailV3 } from '../src/components/auth/VerifyEmailV3'
import { useT } from '../src/i18n'
import { track } from '../src/lib/analytics'
import { authClient } from '../src/lib/auth-client'
import { authErrorKey } from '../src/lib/errors'
import { shouldGateGuest } from '../src/lib/guestGate'
import { appLinkForVerifyToken } from '../src/lib/magicLink'
import { withSignInProgress } from '../src/lib/signInProgress'

/**
 * Where the emailed address-verification link lands.
 *
 * Modelled on `magic-link.tsx`, for the same three reasons: it is at the root
 * so that a signed-in member tapping a stale link still mounts a screen rather
 * than falling through to `[username]`; **the app spends the token**, so the
 * session `autoSignInAfterVerification` creates lands in this app's store and
 * not in whatever browser the mail client opened; and the web build waits for
 * a tap, because link previewers run JavaScript and a button is what keeps the
 * link alive until the person reaches it.
 *
 * What this replaces: the mail used to carry Better Auth's own verify
 * endpoint, so the new account was verified and signed in *somewhere else* and
 * had to type its password a second time to get into the app.
 *
 * On success the gate at `app/index.tsx` does the routing — a verified account
 * with no profile is sent to the first onboarding step by the same rule that
 * handles every other way of arriving signed in.
 */
export default function VerifyEmailScreen() {
  useScreenInteractive()
  const t = useT()
  const { token } = useLocalSearchParams<{ token?: string }>()
  const { data: session, isPending } = authClient.useSession()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fired = useRef(false)

  const signedIn = Boolean(session) && !shouldGateGuest(session?.user)

  async function verify(): Promise<void> {
    if (!token || busy) return
    setBusy(true)
    setError(null)
    let leaving = false
    try {
      // No `callbackURL`: with one, Better Auth answers a bad token with a
      // redirect instead of an error, and the app would read a failure as a
      // success. Without one it returns a real 401 carrying the code.
      const { error: verifyError } = await withSignInProgress(() =>
        authClient.verifyEmail({ query: { token } }),
      )
      if (verifyError) {
        setError(t(authErrorKey(verifyError) ?? 'errors.invalidToken'))
        return
      }
      // The only place the email path can be counted: it is the first moment
      // the app knows a mailed link was actually opened by the person.
      track({ name: 'signup_verified', properties: { method: 'email' } })
      leaving = true
      router.replace('/')
    } finally {
      // Only on the path that stays: resetting state in the same tick as the
      // `replace` that removes this screen is a white page on Android
      // (`src/lib/leavingScreenState.test.ts`).
      if (!leaving) setBusy(false)
    }
  }

  useEffect(() => {
    if (isPending) return
    if (signedIn) {
      router.replace('/')
      return
    }
    if (Platform.OS !== 'web' && token && !fired.current) {
      fired.current = true
      void verify()
    }
    // `verify` is deliberately not a dependency: it reads only refs and state
    // it sets itself, and the `fired` guard is what keeps this to one call.
  }, [isPending, signedIn, token])

  return (
    <VerifyEmailV3
      view={!token || error ? 'failed' : Platform.OS === 'web' ? 'web' : 'native'}
      error={error}
      busy={busy}
      onVerify={verify}
      onOpenInApp={() => {
        if (token) void Linking.openURL(appLinkForVerifyToken(token))
      }}
    />
  )
}
