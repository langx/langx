import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { authClient } from '../../src/lib/auth-client'
import { authErrorKey } from '../../src/lib/errors'
import {
  PASSWORD_MIN_LENGTH,
  passwordIssueKey,
  passwordPairReady,
} from '../../src/lib/passwordForm'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { ResetPasswordV3 } from '../../src/components/auth/ResetPasswordV3'

/**
 * Reached via the email link's redirect: the server validates the token
 * first and only lands here — appending `?token=...` — if it's still good.
 * See api/routes/password.mjs's `requestPasswordReset`.
 */
export default function ResetPassword() {
  useScreenInteractive()
  const t = useT()
  const { token, error: linkError } = useLocalSearchParams<{ token?: string; error?: string }>()
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()

  async function onSubmit() {
    if (!token) return
    setError(undefined)
    setLoading(true)
    const { error: resetError } = await authClient.resetPassword({ newPassword, token })

    if (resetError) {
      setLoading(false)
      setError(t(authErrorKey(resetError) ?? 'errors.resetFailed'))
      return
    }
    // No `setLoading(false)` on the way out — see `leavingScreenState.test.ts`.
    router.replace('/(auth)/sign-in')
  }

  const issue = passwordIssueKey(newPassword, confirmation)
  return (
    <ResetPasswordV3
      expired={!token || !!linkError}
      newPassword={newPassword}
      onChangeNewPassword={setNewPassword}
      confirmation={confirmation}
      onChangeConfirmation={setConfirmation}
      confirmationError={issue ? t(issue, { count: PASSWORD_MIN_LENGTH }) : error}
      loading={loading}
      canSubmit={!loading && passwordPairReady(newPassword, confirmation)}
      onSubmit={onSubmit}
    />
  )
}
