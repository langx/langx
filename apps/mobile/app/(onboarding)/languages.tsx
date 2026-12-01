import { PLAN_LIMITS } from '@langx/shared'
import { router } from 'expo-router'
import { useState } from 'react'
import { LanguagesV3 } from '../../src/components/onboarding/LanguagesV3'
import { authClient } from '../../src/lib/auth-client'
import { shouldGateGuest } from '../../src/lib/guestGate'
import { GUEST_ONBOARDING_STEPS } from '../../src/lib/onboardingStep'
import { updateDraft, useOnboardingDraft, useStepResumed } from '../../src/hooks/useOnboardingDraft'
import { track } from '../../src/lib/analytics'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'

type LanguageTab = 'native' | 'learning'

/**
 * Step 1 of 5: both language questions, behind two tabs — v3's shape.
 *
 * The tabs are sequence, not choice: Continue on the native tab flips to the
 * learning tab rather than leaving the screen, so the second question is
 * always asked and always after the first (a language cannot be both, and the
 * disable-list each tab hands the picker depends on the other's answer).
 * Levels stay on their own step — they only exist because of this one.
 */
export default function LanguagesStep() {
  useScreenInteractive()

  const draft = useOnboardingDraft()
  const learningCodes = draft.learning.map((entry) => entry.code)

  // A resumed draft with native languages already picked reopens on the tab
  // that still has work in it.
  const [tab, setTab] = useState<LanguageTab>(() =>
    draft.nativeLanguages.length > 0 && draft.learning.length === 0 ? 'learning' : 'native',
  )

  function toggleNative(code: string): void {
    const next = draft.nativeLanguages.includes(code)
      ? draft.nativeLanguages.filter((existing) => existing !== code)
      : [...draft.nativeLanguages, code]
    updateDraft({ nativeLanguages: next })
  }

  function toggleLearning(code: string): void {
    // The level is asked for on the next screen, so a language arrives here
    // without one. `null` rather than a default: see `OnboardingDraft`.
    const next = learningCodes.includes(code)
      ? draft.learning.filter((entry) => entry.code !== code)
      : [...draft.learning, { code, level: null }]
    updateDraft({ learning: next })
  }

  const onNative = tab === 'native'

  const { data: session } = authClient.useSession()

  const isGuest = shouldGateGuest(session?.user)

  // The hint reports the cap of the tab you are on, and both come from the

  // free row because onboarding is always the free tier.

  const max = onNative ? PLAN_LIMITS.free.maxNativeLanguages : PLAN_LIMITS.free.maxLearningLanguages

  const resumed = useStepResumed('languages')

  function onContinue(): void {
    // The native tab's Continue is the tab change, not the step: both
    // questions live on this screen and the step is done when the second one
    // is answered.
    if (onNative) {
      setTab('learning')
      return
    }
    track({
      name: 'onboarding_step_completed',
      properties: { step: 'languages', guest: isGuest, resumed },
    })
    router.push('/(onboarding)/levels')
  }
  return (
    <LanguagesV3
      steps={isGuest ? GUEST_ONBOARDING_STEPS : undefined}
      tab={tab}
      onTab={setTab}
      nativeLanguages={draft.nativeLanguages}
      learning={learningCodes}
      onToggleNative={toggleNative}
      onToggleLearning={toggleLearning}
      max={max}
      canContinue={onNative ? draft.nativeLanguages.length > 0 : draft.learning.length > 0}
      onContinue={onContinue}
    />
  )
}
