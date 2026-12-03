import { useState } from 'react'
import { authClient } from '../../src/lib/auth-client'
import { useIsOnline } from '../../src/hooks/useIsOnline'
import { useCaptcha } from '../../src/hooks/useCaptcha'
import { signInFailureKey } from '../../src/lib/errors'
import { withSignInProgress } from '../../src/lib/signInProgress'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { SignInV3 } from '../../src/components/auth/SignInV3'

export default function SignIn() {
  useScreenInteractive()
  const t = useT()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  // Better Auth has no code for "nobody answered", so the form would have
  // said "Sign in failed" to somebody whose request never left the phone.
  const online = useIsOnline()
  const captcha = useCaptcha()
  /**
   * Only Better Auth's own sign-in. A v1 password cannot be checked here — the
   * hash is one-way and from another system — and the bridge that once asked
   * v1 to check it is gone: every v1 account now has a v2 `user` row, so a
   * returning person resets the password or continues with Google or Apple
   * (`docs/decisions.md` → _Every v1 account has a v2 `user` row_). The error
   * copy says exactly that.
   */
  async function onSubmit() {
    setError(undefined)
    setLoading(true)
    try {
      // Narrated if it drags: a returning v1 account is restored inside this
      // request, so for those people it is genuinely slow (see
      // `lib/signInProgress.ts`).
      const { error: signInError } = await withSignInProgress(() =>
        authClient.signIn.email({ email, password, fetchOptions: captcha.fetchOptions }),
      )
      if (signInError) {
        // A token is single-use: the next attempt needs a new one.
        captcha.reset()
        setError(t(signInFailureKey(signInError, online)))
        return
      }
      /*
       * And then nothing. `Stack.Protected` re-evaluates on the session this
       * just created: `(auth)` unmounts, taking this screen with it, and the
       * navigator falls back to `index`, which redirects.
       *
       * There used to be a `router.replace('/')` here to cover the frame
       * before that caught up. It was not covering a flash — it was racing
       * one. The replace and the guard change land in the *same* commit, so
       * react-native-screens is asked to move a screen out of the stack and
       * rebuild the stack's contents at once, and on Android's Fabric that
       * ends in `addViewAt: cannot insert view … View already has a parent`
       * and a red screen on every single sign-in. iOS survived it, which is
       * why it went unnoticed. Measured frame by frame with the call gone:
       * form, one splash frame, Discovery — the flash it was written for is
       * not there.
       *
       * The two screens that still replace after a session appears —
       * `magic-link` and `verify-email` — are registered at the root rather
       * than inside `(auth)`, so nothing unmounts them and the guard alone
       * would leave the reader sitting on them. They keep their call.
       */
    } catch {
      captcha.reset()
      // Thrown before the server could answer — see `signInFailureKey`.
      setError(t(signInFailureKey(undefined, online)))
    } finally {
      setLoading(false)
    }
  }

  // The same condition the button uses, so Enter can never submit a
  // form the button refuses — nor fire twice while one is in flight.
  const canSubmit = !loading && !!email && !!password && !captcha.checking

  return (
    <SignInV3
      email={email}
      onChangeEmail={setEmail}
      password={password}
      onChangePassword={setPassword}
      error={error}
      loading={loading}
      disabled={!email || !password || captcha.checking}
      canSubmit={canSubmit}
      onSubmit={onSubmit}
      captchaWidget={captcha.widget}
      captchaChecking={!!email && !!password && captcha.checking}
    />
  )
}
