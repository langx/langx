import { type LanguageLevel } from '@langx/shared'
import { router } from 'expo-router'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../src/api/client'
import { keys } from '../../src/api/queries'
import { LevelsV3 } from '../../src/components/onboarding/LevelsV3'
import { showAlert } from '../../src/lib/alert'
import { authClient } from '../../src/lib/auth-client'
import { shouldGateGuest } from '../../src/lib/guestGate'
import { goBackTo } from '../../src/lib/navigation'
import { GUEST_ONBOARDING_STEPS } from '../../src/lib/onboardingStep'
import { updateDraft, useOnboardingDraft, useStepResumed } from '../../src/hooks/useOnboardingDraft'
import { track } from '../../src/lib/analytics'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'

/**
 * Step 2 of 5: how far along you are in each learning language.
 *
 * The choices draw v3's ascending bars rather than the raw enum
 * (`absoluteBeginner`) the chips used to show — a scale is what people
 * actually compare against, and the name sits beside it in the reader's
 * language. Nothing is preselected: a level nobody chose is the one field
 * that quietly decides who finds them.
 */
export default function LevelsStep() {
  useScreenInteractive()
  const t = useT()

  const draft = useOnboardingDraft()
  const complete = draft.learning.every((entry) => entry.level !== null)
  const { data: session } = authClient.useSession()
  const isGuest = shouldGateGuest(session?.user)
  const resumed = useStepResumed('levels')
  const queryClient = useQueryClient()
  const [submitting, setSubmitting] = useState(false)

  /**
   * For a guest this is the last step, so it submits; for everybody else it is
   * the middle of the wizard and it just advances.
   *
   * It deliberately does **not** call `resetDraft()`. The draft surviving this
   * submit is the entire mechanism behind "you are not asked for your languages
   * again" — after they register, `furthestOnboardingStep` reads it and returns
   * `about-you`. `resetDraft` is called from exactly one place, `handle.tsx` on
   * a real submit, and that has to stay true.
   */
  async function onContinue(): Promise<void> {
    track({
      name: 'onboarding_step_completed',
      properties: { step: 'levels', guest: isGuest, resumed },
    })
    if (!isGuest) {
      router.push('/(onboarding)/about-you')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/profiles/guest', {
        nativeLanguages: draft.nativeLanguages.map((code) => ({ code })),
        learning: draft.learning.map((entry, index) => ({
          code: entry.code,
          level: entry.level,
          priority: index + 1,
        })),
      })
      await queryClient.invalidateQueries({ queryKey: keys.me })
      router.replace('/(app)/(tabs)/discover')
    } catch {
      setSubmitting(false)
      await showAlert(t('welcome.guestFailed'), t('common.retry'))
    }
  }

  function setLevel(code: string, level: LanguageLevel): void {
    updateDraft({
      learning: draft.learning.map((entry) => (entry.code === code ? { ...entry, level } : entry)),
    })
  }
  return (
    <LevelsV3
      steps={isGuest ? GUEST_ONBOARDING_STEPS : undefined}
      onBack={() => goBackTo('/(onboarding)/languages')}
      learning={draft.learning}
      onSetLevel={setLevel}
      canContinue={complete}
      submitting={submitting}
      continueLabel={isGuest ? t('welcome.browse') : t('common.continue')}
      onContinue={() => void onContinue()}
    />
  )
}
