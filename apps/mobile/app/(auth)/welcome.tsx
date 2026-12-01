import { router } from 'expo-router'
import { useMemo } from 'react'
import { WelcomeV3 } from '../../src/components/onboarding/WelcomeV3'
import { useGuestBrowse } from '../../src/hooks/useGuestBrowse'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { useLocale } from '../../src/i18n'
import { track } from '../../src/lib/analytics'
import { welcomePairs } from '../../src/lib/welcomePairs'

/**
 * The first thing somebody sees, once the intro has played.
 *
 * It exists because the app used to demand an email before showing anything at
 * all — a stranger had to trust a language-exchange app enough to hand over an
 * address before they could see whether anyone here spoke their language.
 *
 * Three choices, and "look around" leads because it is the one that asks for
 * nothing. That hierarchy is unchanged; what is new is that the screen now
 * *shows* the thing it is offering. It was a title, a paragraph and three
 * buttons — which described an exchange without ever depicting one — and the
 * rows below open with the reader's own language, so the first line on the
 * screen is in a script they read.
 *
 * The rounded icon and the wordmark open the screen — the same mark the splash
 * showed a moment earlier, so arriving here is a screen growing out of the
 * splash rather than replacing it.
 */
export default function WelcomeScreen() {
  useScreenInteractive()
  const { locale } = useLocale()
  const { start: browse, starting } = useGuestBrowse()

  const pairs = useMemo(() => welcomePairs(locale), [locale])
  return (
    <WelcomeV3
      pairs={pairs}
      starting={starting}
      onChoose={(choice) => {
        track({ name: 'welcome_chosen', properties: { choice } })
        if (choice === 'browse') void browse()
        else router.push(choice === 'create' ? '/(auth)/sign-up' : '/(auth)/sign-in')
      }}
    />
  )
}
