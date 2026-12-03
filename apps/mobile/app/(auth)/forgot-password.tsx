import * as Linking from 'expo-linking'
import { useState } from 'react'
import { authClient } from '../../src/lib/auth-client'
import { authErrorKey } from '../../src/lib/errors'
import { useCaptcha } from '../../src/hooks/useCaptcha'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { ForgotPasswordV3 } from '../../src/components/auth/ForgotPasswordV3'

export default function ForgotPassword() {
  useScreenInteractive()
  const t = useT()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string>()
  const captcha = useCaptcha()

  async function onSubmit() {
    setError(undefined)
    setLoading(true)
    // Better Auth returns { status: true } whether or not the email exists,
    // by design (see api/routes/password.mjs) — that ambiguity is
    // intentional, so the UI can't tell an attacker which emails are real.
    const { error: resetError } = await authClient.requestPasswordReset({
      email,
      redirectTo: Linking.createURL('reset-password'),
      fetchOptions: captcha.fetchOptions,
    })
    setLoading(false)
    /*
     * The one refusal worth saying out loud: a failed bot check means no mail
     * went, and "a reset link is on its way" would be untrue. It says nothing
     * about the address, so the ambiguity above survives. Anything else keeps
     * the old answer.
     */
    const key = authErrorKey(resetError)
    if (key === 'errors.captchaFailed') {
      captcha.reset()
      setError(t(key))
      return
    }
    setSent(true)
  }

  return (
    <ForgotPasswordV3
      email={email}
      onChangeEmail={setEmail}
      error={error}
      loading={loading}
      disabled={!email || captcha.checking}
      canSubmit={!loading && !!email && !captcha.checking}
      sent={sent}
      onSubmit={onSubmit}
      captchaWidget={captcha.widget}
      captchaChecking={!!email && captcha.checking}
    />
  )
}
