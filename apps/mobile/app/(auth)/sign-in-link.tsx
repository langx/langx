import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { useCaptcha } from '../../src/hooks/useCaptcha'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { SignInLinkV3 } from '../../src/components/auth/SignInLinkV3'
import { useT } from '../../src/i18n'
import { authClient } from '../../src/lib/auth-client'
import { authErrorKey } from '../../src/lib/errors'

/**
 * Ask for a sign-in link by email — the door with no password behind it.
 *
 * Built on `forgot-password.tsx`, and it keeps that screen's one deliberate
 * ambiguity: the server answers `{ status: true }` whether or not the
 * address has an account, and mails only when it does, so this screen says
 * "check your email" either way. A handle works here too; the server
 * rewrites it to the address on file.
 */
/** Long enough for a slow mail provider behind the API; short enough that a stuck request is an answer. */
const REQUEST_TIMEOUT_MS = 20_000

export default function SignInLink() {
  useScreenInteractive()
  const t = useT()
  const params = useLocalSearchParams<{ email?: string }>()
  const [email, setEmail] = useState(params.email ?? '')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string>()
  // The link mails a typed address, so the API checks it as it does sign-up.
  const captcha = useCaptcha()

  async function onSubmit() {
    setLoading(true)
    setError(undefined)
    // The failure branch is only for a request that did not go out at all —
    // a malformed address, a rate limit, or a request that never came back.
    // A known-or-unknown address answers the same 200, by design. The
    // timeout is the part that was missing: a request held open by a proxy
    // or an extension left this button spinning for good, with no way to
    // tell it from a slow send and nothing to press.
    const { error: sendError } = await authClient.signIn.magicLink({
      email: email.trim(),
      fetchOptions: { ...captcha.fetchOptions, timeout: REQUEST_TIMEOUT_MS },
    })
    setLoading(false)
    if (sendError) {
      // The token was spent on this attempt whatever the answer was.
      captcha.reset()
      const key = authErrorKey(sendError)
      setError(t(key === 'errors.captchaFailed' ? key : 'errors.signInFailed'))
      return
    }
    setSent(true)
  }

  return (
    <SignInLinkV3
      email={email}
      onChangeEmail={setEmail}
      error={error}
      loading={loading}
      canSubmit={!loading && !!email.trim() && !captcha.checking}
      sent={sent}
      onSubmit={onSubmit}
      captchaWidget={captcha.widget}
      captchaChecking={!!email.trim() && captcha.checking}
    />
  )
}
