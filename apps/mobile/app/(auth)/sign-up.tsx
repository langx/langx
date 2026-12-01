import { passwordTooShort } from '@langx/shared'
import { router } from 'expo-router'
import { useState } from 'react'
import { LEGAL_LINKS } from '../../src/lib/externalLinks'
import { recordSignupSubmitted } from '../../src/lib/signupOrigin'
import { signUpReferrerFields } from '../../src/lib/inviteLink'
import { FLAG_KEYS, readFlag } from '../../src/lib/localFlags'
import { useGuestBrowse } from '../../src/hooks/useGuestBrowse'
import { shouldGateGuest } from '../../src/lib/guestGate'
import { authClient } from '../../src/lib/auth-client'
import { useIsOnline } from '../../src/hooks/useIsOnline'
import { useCaptcha } from '../../src/hooks/useCaptcha'
import { authErrorKey } from '../../src/lib/errors'
import { PASSWORD_MIN_LENGTH, passwordIssueKey } from '../../src/lib/passwordForm'
import { nameFromEmail } from '../../src/lib/seedDisplayName'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { SignUpV3 } from '../../src/components/auth/SignUpV3'

/**
 * Pulled from the same table Settings renders, so a URL that moves moves here
 * too. Named lookups rather than indexes: the list is ordered for a settings
 * screen, and reordering it must not silently relabel a consent link.
 */
const TERMS_LINK = LEGAL_LINKS.find((link) => link.labelKey === 'legal.terms')!
const PRIVACY_LINK = LEGAL_LINKS.find((link) => link.labelKey === 'legal.privacy')!

export default function SignUp() {
  useScreenInteractive()
  const t = useT()
  const { start: browse } = useGuestBrowse()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  // Better Auth has no code for "nobody answered", so the form would have
  // said "Sign in failed" to somebody whose request never left the phone.
  const online = useIsOnline()
  const [accepted, setAccepted] = useState(false)
  const { data: session } = authClient.useSession()
  const fromGuest = shouldGateGuest(session?.user)
  const captcha = useCaptcha()

  async function onSubmit() {
    setError(undefined)
    setLoading(true)
    // Before the guest is signed out below, which is what makes this readable
    // at the end of the wizard.
    recordSignupSubmitted('email', fromGuest)
    /*
     * A guest signs out before registering rather than being linked.
     *
     * Better Auth's anonymous plugin can link, but not here: this project has
     * `requireEmailVerification: true` and `autoSignIn: false`, so `signUp.email`
     * returns no session at all and `onLinkAccount` would fire around a user
     * that has none. There is nothing to carry over anyway — a guest cannot
     * write — and the languages travel in the device draft, which is why the
     * next screen is `about-you` rather than `languages`.
     */
    if (fromGuest) await authClient.signOut()
    const { error: signUpError } = await authClient.signUp.email({
      // v3 asks for no name at sign-up; Better Auth still wants one, so it is
      // guessed from the address and offered back on the about-you step.
      name: nameFromEmail(email),
      email,
      password,
      // The invite rides along to the account as well as staying on the
      // device, because the verification link is often opened in a mail app's
      // own browser, where onboarding cannot see this device's flag.
      ...signUpReferrerFields(await readFlag(FLAG_KEYS.pendingReferrer)),
      // No `callbackURL`: the API builds the mailed link itself, as
      // `app/verify-email.tsx` explains, so anything passed here is ignored.
      fetchOptions: captcha.fetchOptions,
    })
    if (signUpError) {
      // The token was spent on this attempt whatever the answer was.
      captcha.reset()
      setLoading(false)
      setError(t(authErrorKey(signUpError) ?? (online ? 'errors.signUpFailed' : 'common.offline')))
      return
    }
    // Still loading on the way out, on purpose: resetting it in the same tick
    // as the `replace` is a white page on Android (`leavingScreenState.test.ts`).
    router.replace({ pathname: '/(auth)/check-email', params: { email } })
  }

  /**
   * Typed once. The field's own Show toggle is how a typo gets caught now, so
   * the only live check left is the length — still made here rather than at
   * submit, because "too short" arriving after a round trip has nothing left
   * to point at.
   */
  const issue = passwordIssueKey(password, '')

  // The same condition the button uses, so Enter can never submit a
  // form the button refuses — nor fire twice while one is in flight.
  const filled = !!email && !passwordTooShort(password) && accepted
  const canSubmit = !loading && filled && !captcha.checking

  return (
    <SignUpV3
      email={email}
      onChangeEmail={setEmail}
      password={password}
      onChangePassword={setPassword}
      passwordError={issue ? t(issue, { count: PASSWORD_MIN_LENGTH }) : error}
      accepted={accepted}
      onChangeAccepted={setAccepted}
      termsUrl={TERMS_LINK.url}
      privacyUrl={PRIVACY_LINK.url}
      loading={loading}
      canSubmit={canSubmit}
      onSubmit={onSubmit}
      captchaWidget={captcha.widget}
      captchaChecking={filled && captcha.checking}
      onSocialStart={(method) => recordSignupSubmitted(method, fromGuest)}
      onBrowse={() => void browse()}
    />
  )
}
