import { GENDERS, MINIMUM_AGE, birthDateSchema } from '@langx/shared'
import { router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AboutYouV3 } from '../../src/components/onboarding/AboutYouV3'
import {
  isDraftHydrated,
  updateDraft,
  useOnboardingDraft,
  useStepResumed,
} from '../../src/hooks/useOnboardingDraft'
import { track } from '../../src/lib/analytics'
import { authClient } from '../../src/lib/auth-client'
import { goBackTo } from '../../src/lib/navigation'
import { displayNameToSeed } from '../../src/lib/seedDisplayName'
import { genderShortLabel, useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'

export default function AboutYouStep() {
  useScreenInteractive()
  const t = useT()

  const draft = useOnboardingDraft()
  const resumed = useStepResumed('about-you')
  const accountName = authClient.useSession().data?.user.name?.trim() ?? ''
  const seeded = useRef(false)

  /**
   * The name the account already has, filled in rather than asked for twice.
   *
   * Sign-up takes a name, and Google and Apple hand one over without being
   * asked — so by the time anyone reaches this screen the answer is on file.
   * It is seeded rather than removed because an Apple account often carries a
   * full legal name and this is the field other people see: worth offering,
   * not worth forcing.
   *
   * **After hydration, never before.** `hydrateDraft` merges stored values
   * under anything this session has touched, so a name written here first
   * would count as touched and beat the one the person typed on an earlier
   * launch. The ref then stops it running again, which is what lets someone
   * clear the field and have it stay clear.
   */
  useEffect(() => {
    const seed = displayNameToSeed({
      current: draft.displayName,
      accountName,
      hydrated: isDraftHydrated(),
      alreadySeeded: seeded.current,
    })
    if (seed === null) return
    seeded.current = true
    updateDraft({ displayName: seed })
  }, [accountName, draft])

  /**
   * The same schema the server will run, so the two cannot drift: a date that
   * passes here is one `POST /profiles` accepts. This only saves the user a
   * round trip and an error they cannot act on — the gate is still the server.
   */
  const valid = birthDateSchema().safeParse(draft.birthDate).success
  const canContinue = draft.displayName.trim().length > 0 && valid

  // Quiet until the date is complete: an age warning under a half-typed year
  // is an accusation nobody has earned yet.
  const ageError =
    draft.birthDate.length === 10 && !valid
      ? t('onboarding.tooYoung', { count: MINIMUM_AGE })
      : undefined

  /*
   * The segment has room for four short words, and "Prefer not to say" is not
   * one — so the undisclosed option gets its own short label here, and the
   * note under the control names it the same way.
   */
  const notSaying = t('onboarding.genderNotSaying')
  const genderOptions = GENDERS.map((gender) => ({
    value: gender,
    label: gender === 'undisclosed' ? notSaying : genderShortLabel(t, gender),
  }))
  return (
    <AboutYouV3
      onBack={() => goBackTo('/(onboarding)/levels')}
      displayName={draft.displayName}
      onDisplayName={(displayName) => updateDraft({ displayName })}
      nameFromAccount={accountName.length > 0 && draft.displayName.trim() === accountName}
      birthDate={draft.birthDate}
      onBirthDate={(birthDate) => updateDraft({ birthDate })}
      ageHint={t('onboarding.tooYoung', { count: MINIMUM_AGE })}
      ageError={ageError}
      gender={draft.gender}
      genderOptions={genderOptions}
      onGender={(gender) => updateDraft({ gender })}
      genderNote={t('onboarding.genderNote', { option: notSaying })}
      canContinue={canContinue}
      onContinue={() => {
        track({
          name: 'onboarding_step_completed',
          properties: { step: 'about-you', guest: false, resumed },
        })
        router.push('/(onboarding)/handle')
      }}
    />
  )
}
