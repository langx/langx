import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { authClient } from '../../src/lib/auth-client'
import { authErrorKey } from '../../src/lib/errors'
import { useCaptcha } from '../../src/hooks/useCaptcha'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { CheckEmailV3 } from '../../src/components/auth/CheckEmailV3'

export default function CheckEmail() {
  useScreenInteractive()
  const t = useT()
  const { email } = useLocalSearchParams<{ email: string }>()
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  // A resend mails a typed address, so the API checks it as it does sign-up.
  const captcha = useCaptcha()

  async function onResend() {
    if (!email) return
    setLoading(true)
    setError(undefined)
    // No `callbackURL`: the API builds the mailed link itself, the same one
    // sign-up's mail carries.
    const { error: resendError } = await authClient.sendVerificationEmail({
      email,
      fetchOptions: captcha.fetchOptions,
    })
    setLoading(false)
    // Single-use, and the resend can be pressed again.
    captcha.reset()
    // A failed bot check means no mail went, so "Sent" would be untrue. Any
    // other answer reads as before.
    const key = authErrorKey(resendError)
    if (key === 'errors.captchaFailed') {
      setError(t(key))
      return
    }
    setSent(true)
  }

  return (
    <CheckEmailV3
      email={email}
      sent={sent}
      loading={loading}
      disabled={captcha.checking}
      error={error}
      onResend={onResend}
      captchaWidget={captcha.widget}
    />
  )
}
