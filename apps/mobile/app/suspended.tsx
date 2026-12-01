import { APPEAL_MIN_LENGTH } from '@langx/shared'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { ApiRequestError } from '../src/api/client'
import { useSubmitAppeal, useSuspension } from '../src/api/queries'
import { useSignalAppReady } from '../src/hooks/useAppReady'
import { useScreenInteractive } from '../src/hooks/useScreenInteractive'
import { SuspendedV3 } from '../src/components/auth/SuspendedV3'
import { useT } from '../src/i18n'
import { authClient } from '../src/lib/auth-client'
import { authLandingHref } from '../src/lib/authLanding'
import { showToast } from '../src/lib/toast'

const SUPPORT_ADDRESS = 'hi@langx.io'

/**
 * What a suspended account sees instead of the app.
 *
 * At the root and outside both `Stack.Protected` groups, like `magic-link`:
 * the session is still perfectly good — that is the whole point of a
 * suspension rather than a ban — so the guard that decides which group mounts
 * has nothing to say about this screen, and the transport `replace`s here
 * from wherever the 403 was met.
 *
 * It says three things and offers three: when it ends, why, and how many
 * appeals are left — with the answer to the last one, once there is one. It never says who reported them, because nothing anywhere does
 * — see `docs/community-guidelines.md`.
 */
export default function SuspendedScreen() {
  useScreenInteractive()
  const t = useT()
  const status = useSuspension()
  const appeal = useSubmitAppeal()
  const [draft, setDraft] = useState('')

  // The same reason `AppGate` signals: nothing downstream of a screen that
  // replaces the app will ever say the opening animation is over.
  useSignalAppReady(!status.isPending)

  const data = status.data
  const ready = draft.trim().length >= APPEAL_MIN_LENGTH
  // Sent and not yet answered: nothing to do but wait for the reply.
  const sent = Boolean(data?.appealedAt) && !data?.appealAnswered
  const canAppeal = !sent && (data?.appealsLeft ?? 0) > 0
  const reply = data?.appealAnswered ? (data.appealReply ?? null) : null

  async function signOut(): Promise<void> {
    /*
     * No push unregister here, unlike Settings: that call goes through the
     * API, which refuses this account. Leaving the token registered costs
     * nothing — a suspended account is sent no notifications.
     */
    await authClient.signOut()
    router.replace(authLandingHref())
  }

  function send(): void {
    if (!ready || appeal.isPending) return
    appeal.mutate(draft.trim(), {
      onSuccess: () => setDraft(''),
      onError: (caught: unknown) => {
        // An appeal sent too early, or past the last, is refused rather than
        // failing — and "cannot send now" is a different sentence from "failed".
        const code = caught instanceof ApiRequestError ? caught.code : undefined
        showToast(
          code === 'VALIDATION_FAILED' ? t('suspended.alreadyAppealed') : t('suspended.failed'),
        )
      },
    })
  }

  /*
   * Only a suspended account belongs here. The transport sends people on a
   * 403, but the route is a URL too — typed, restored by the web build, or
   * left open past the end of a suspension — and an account in good standing
   * that lands on it was shown the appeal form for a suspension it does not
   * have. Home is where "Check again" sends them once it ends; this is the
   * same way out, taken without being asked.
   *
   * Only on an answer fetched since this screen opened. A cached "not
   * suspended" from before the 403 that sent them here is stale by
   * definition, and redirecting on it would bounce a suspended account to
   * Home and straight back.
   */
  if (status.isFetchedAfterMount && data && !data.suspended) return <Redirect href="/" />

  return (
    <SuspendedV3
      data={data}
      draft={draft}
      onChangeDraft={setDraft}
      ready={ready}
      sent={sent}
      canAppeal={canAppeal}
      reply={reply}
      sending={appeal.isPending}
      supportAddress={SUPPORT_ADDRESS}
      onSend={send}
      onCheckAgain={() => {
        void status.refetch().then((result) => {
          // The one way out that is not a sign-out, as below.
          if (result.data && !result.data.suspended) router.replace('/')
        })
      }}
      onSignOut={() => void signOut()}
    />
  )
}
