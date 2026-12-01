import { handleChangeFreeAt } from '@langx/shared'
import { useQueryClient } from '@tanstack/react-query'
import { Redirect, router, type Href } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator } from 'react-native'
import { LoadFailed } from '../../src/components/LoadFailed'
import { errorStatusOf } from '../../src/lib/errors'
import { queryFailed } from '../../src/lib/listState'
import { meState } from '../../src/lib/meState'
import { api } from '../../src/api/client'
import { keys, useMe } from '../../src/api/queries'
import { WelcomeBackV3 } from '../../src/components/onboarding/WelcomeBackV3'
import { Screen } from '../../src/components/ui/Screen'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'

/**
 * The one screen a returning v1 user sees, and the only "onboarding" they get:
 * a full restore skips the wizard entirely, so without this they would land on
 * a discovery feed with a handle, a live streak and a token balance they were
 * never told about.
 *
 * It counts back what actually returned rather than saying "welcome back" and
 * leaving them to find it, because the things that came back — a handle someone
 * chose years ago, a conversation with a person they had stopped talking to —
 * are the whole argument for having migrated anything at all.
 */
export default function WelcomeBackScreen() {
  useScreenInteractive()

  const me = useMe()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)

  const restored = me.data?.restoredFromV1

  async function acknowledge(next: Href = '/(app)/(tabs)/discover'): Promise<void> {
    setBusy(true)
    try {
      await api.post('/me/welcome-back/ack', {})
      // Refetch before leaving: the gate in `app/index.tsx` reads the same
      // profile, and a stale cache would bounce the user straight back here.
      await queryClient.invalidateQueries({ queryKey: keys.me })
    } catch {
      // Not worth blocking on. The worst case is seeing this screen once more,
      // and refusing to move them on would be a far worse answer than that.
    }
    // `busy` stays set: this screen is leaving, and on Android a state change
    // inside a screen in the same commit as the `replace` that removes it
    // kills the React instance — a white page until the app is reopened. See
    // `src/lib/leavingScreenState.test.ts`.
    router.replace(next)
  }

  /*
   * Split from `!restored`, which used to be the same condition. `useMe` does
   * not retry, so a refused request left this on a spinner with no end; and a
   * profile that arrived with nothing to restore did too, forever, on a screen
   * whose whole content is the restore.
   */
  if (!me.data) {
    /*
     * No profile at all: an account still in onboarding, which only a typed or
     * restored URL brings here. "Could not load" would be wrong — nothing
     * failed — so the gate at `/` sends it to the step it has reached.
     */
    if (meState({ hasProfile: false, errorStatus: errorStatusOf(me.error) }) === 'onboarding') {
      return <Redirect href="/" />
    }
    return (
      <Screen>
        {queryFailed(me) ? <LoadFailed onRetry={() => void me.refetch()} /> : <ActivityIndicator />}
      </Screen>
    )
  }

  // Only the gate sends people here, and only with a restore record. Reaching
  // it any other way — a deep link, or a refetch landing after the
  // acknowledgement — belongs in the app rather than on a blank version of it.
  if (!restored) return <Redirect href="/(app)/(tabs)/discover" />

  const handle = me.data?.handle ?? ''
  // Unless the name was changed within the week — which, on the screen a
  // restore lands on, means it was changed from another device.
  const canClaim = me.data ? !handleChangeFreeAt(me.data) : false

  return (
    <WelcomeBackV3
      handle={handle}
      canClaim={canClaim}
      onClaim={() =>
        void acknowledge({
          pathname: '/(app)/settings/username',
          params: { from: '/(app)/(tabs)/discover' },
        })
      }
      restored={restored}
      busy={busy}
      onStart={() => void acknowledge()}
    />
  )
}
