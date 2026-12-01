import { effectivePlanTier } from '@langx/shared'
import { router } from 'expo-router'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAckProWelcome, useMe, type MeProfile } from '../api/queries'
import { useTourOpen } from '../hooks/useTour'
import { track } from '../lib/analytics'
import { isLaunchOver, subscribeToLaunchOver } from '../lib/launchOver'
import { setProWelcomeOpen } from '../lib/proWelcome'
import { partnerHueFor } from '../lib/theme/partnerHue'
import { ProWelcomeSheetV3 } from './ProWelcomeSheetV3'

type Welcome = NonNullable<MeProfile['proWelcome']>

/** When this JS context started — see `fresh` below. */
const SESSION_STARTED_AT = Date.now()

/**
 * "You're Pro now", shown once for each welcome the server leaves on the
 * profile (`proWelcome`, written on the edge into Pro).
 *
 * Opened only off a `me` fetched in this run of the app, never off the
 * persisted copy restored at launch: that copy can hold a welcome another
 * device has already dismissed, and a celebration shown twice is worse than
 * one shown a launch late. Not while the launch film is up or the Discover
 * tour is open either — all three are windows of their own, and the one that
 * opens second would paint over, or under, the first. When the tour and this
 * are due in the same frame, this goes first and the tour waits for it
 * (`setProWelcomeOpen`).
 *
 * A welcome for Pro that has already ended — a free week cancelled and run
 * out before the app was opened — is cleared without being shown.
 *
 * A `Modal`, so it needs no `OVERLAY_LAYER`: it is its own native window.
 */
export function ProWelcomeHost({ enabled }: { enabled: boolean }) {
  const me = useMe(enabled)
  const { mutate: acknowledge } = useAckProWelcome()
  const launchOver = useSyncExternalStore(subscribeToLaunchOver, isLaunchOver, isLaunchOver)
  const tourOpen = useTourOpen()
  const [shown, setShown] = useState<Welcome | null>(null)
  // The `at` already dealt with in this session, so a failed dismissal does
  // not reopen the screen until the next launch.
  const handled = useRef<string | null>(null)

  const welcome = me.data?.proWelcome
  const entitlement = me.data?.entitlement
  const isPro =
    entitlement !== undefined &&
    effectivePlanTier(entitlement.tier, entitlement.expiresAt) !== 'free'

  /*
   * Fetched in this run of the app, not restored from disk. A restored query
   * keeps the `dataUpdatedAt` it was saved with, which is older than this
   * module. `isFetchedAfterMount` alone is not enough: on a sign-in or a
   * launch with nothing persisted, `index.tsx` has already fetched `me` before
   * this host mounts, the answer is fresh for thirty seconds, and this
   * observer would not see a fetch of its own until the app next came to the
   * foreground.
   */
  const fresh = me.isFetchedAfterMount || me.dataUpdatedAt >= SESSION_STARTED_AT

  useEffect(() => {
    if (!enabled || !fresh || !welcome || shown) return
    if (handled.current === welcome.at) return
    if (!isPro) {
      handled.current = welcome.at
      acknowledge(welcome.at)
      return
    }
    if (!launchOver || tourOpen) return
    handled.current = welcome.at
    // Synchronously, before the render that opens it: the Discover tour may
    // be half-way through its own start and reads this to stand aside.
    setProWelcomeOpen(true)
    setShown(welcome)
    track({
      name: 'pro_welcome_shown',
      properties: { source: welcome.source, months: welcome.months ?? null },
    })
  }, [enabled, fresh, welcome, shown, isPro, launchOver, tourOpen, acknowledge])

  useEffect(() => () => setProWelcomeOpen(false), [])

  if (!shown) return null

  function close(explore: boolean): void {
    if (!shown) return
    track({
      name: 'pro_welcome_closed',
      properties: { source: shown.source, action: explore ? 'start' : 'close' },
    })
    acknowledge(shown.at)
    setShown(null)
    setProWelcomeOpen(false)
    if (explore) router.navigate('/(app)/(tabs)/discover')
  }

  return (
    <ProWelcomeSheetV3
      welcome={shown}
      // The person's own hue, as Me draws their block. The sheet is only
      // ever open off a fetched `me`, so the id is there.
      hue={partnerHueFor(me.data?._id ?? '')}
      onStart={() => close(true)}
      onClose={() => close(false)}
    />
  )
}
