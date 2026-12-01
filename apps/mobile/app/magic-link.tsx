import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Linking, Platform } from 'react-native'
import { useScreenInteractive } from '../src/hooks/useScreenInteractive'
import { MagicLinkV3 } from '../src/components/auth/MagicLinkV3'
import { useT } from '../src/i18n'
import { authClient } from '../src/lib/auth-client'
import { authErrorKey } from '../src/lib/errors'
import { shouldGateGuest } from '../src/lib/guestGate'
import { appLinkForToken, MAGIC_LINK_FAILED_PATH } from '../src/lib/magicLink'
import { withSignInProgress } from '../src/lib/signInProgress'

/**
 * Where the emailed sign-in link lands, on every platform and in every
 * session state.
 *
 * At the root rather than inside `(auth)`, because a signed-in member can
 * tap the link too — and with `(auth)` unmounted for them, an https link
 * into it would fall through to `[username]` as "@magic-link". Here it always
 * mounts, and a real session simply goes home with the token unspent.
 *
 * **The app spends the token, not the link.** The mail carries a page (this
 * one), never the API's verify endpoint, because whatever makes that GET is
 * what ends up signed in — and from an inbox that is the mail client's
 * browser, not this app (`verify-email-success.tsx` records that failure for
 * the verification link). Calling `magicLink.verify` from here puts the
 * session cookie in the app's own store, the way `reset-password` already
 * does for its token.
 *
 * Native verifies on mount: a universal-link tap is a person, and no mail
 * scanner opens an installed app. The web waits for a tap, because link
 * previewers do run JavaScript, and a button between them and the token is
 * what keeps the link alive until the person gets to it.
 */
export default function MagicLinkScreen() {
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
      const { error: verifyError } = await withSignInProgress(() =>
        authClient.magicLink.verify({
          query: { token, errorCallbackURL: MAGIC_LINK_FAILED_PATH },
        }),
      )
      if (verifyError) {
        setError(t(authErrorKey(verifyError) ?? 'errors.invalidToken'))
        return
      }
      // The browser has the cookie but nothing told the session store: the
      // client's own listener list does not include this endpoint. Harmless
      // on native, where the Expo client already notified.
      authClient.$store.notify('$sessionSignal')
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
    <MagicLinkV3
      view={!token || error ? 'failed' : Platform.OS === 'web' ? 'web' : 'native'}
      error={error}
      busy={busy}
      onVerify={verify}
      onOpenInApp={() => {
        if (token) void Linking.openURL(appLinkForToken(token))
      }}
    />
  )
}
