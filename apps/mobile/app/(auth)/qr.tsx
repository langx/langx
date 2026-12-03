import { deviceLinkQrUrl } from '@langx/shared'
import { router } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { API_URL } from '../../src/lib/apiUrl'
import { authClient } from '../../src/lib/auth-client'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'
import { QrSignInV3 } from '../../src/components/auth/QrSignInV3'

/**
 * How long, after the phone has approved, to wait for the session store to
 * catch up before calling the sign-in failed. Generous: the cookie is already
 * set by then and one session fetch is all that is left.
 */
const SESSION_SETTLE_MS = 15_000

/** The seconds a code has left, as the prototype shows them: `m:ss`. */
function countdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/**
 * Sign in here by approving it on a phone that is already signed in.
 *
 * RFC 8628's device flow: this asks the server for a pair of codes, shows the
 * short one (and a QR of the link that carries it), and polls until a phone
 * approves. The plugin owns the protocol; this owns the waiting.
 *
 * **The code is the feature and the QR is the shortcut.** Five characters
 * can be typed on any device; the QR is read by the phone's own camera or by
 * the scan icon on the Me tab (`(app)/scan.tsx`).
 */
export default function QrSignInScreen() {
  useScreenInteractive()
  const [state, setState] = useState<'starting' | 'waiting' | 'approved' | 'expired' | 'error'>(
    'starting',
  )
  const [userCode, setUserCode] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(0)
  // Kept in refs so the poll loop reads the current values without restarting
  // itself every render, which would reset the interval and never fire.
  const deviceCode = useRef<string | null>(null)
  const pollMs = useRef(2000)
  const { data: session } = authClient.useSession()

  const start = useCallback(async () => {
    setState('starting')
    /*
     * A refused code comes back as `error`; a network that never answers
     * *throws* from the fetch underneath, and that used to escape this callback
     * as an unhandled rejection — the red overlay in development, a spinner
     * that never ends in production. To the person both are "try again".
     */
    const response = await authClient.device
      .code({ client_id: 'langx-web', scope: 'openid' })
      .catch(() => null)
    if (!response || response.error || !response.data) {
      setState('error')
      return
    }
    const { data } = response
    deviceCode.current = data.device_code
    // The server says how often it will answer; polling faster earns a
    // `slow_down`, so the number is read here rather than assumed.
    pollMs.current = Math.max(Number(data.interval) || 2, 1) * 1000
    setUserCode(data.user_code)
    setSecondsLeft(data.expires_in)
    setState('waiting')
  }, [])

  useEffect(() => {
    void start()
  }, [start])

  useEffect(() => {
    if (state !== 'waiting') return
    const timer = setInterval(() => {
      const code = deviceCode.current
      if (!code) return
      void authClient.device
        .token({
          // The grant type is part of the protocol, not a detail: the same
          // endpoint serves other grants and rejects a request without it.
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: code,
          client_id: 'langx-web',
        })
        .then((result) => {
          /*
           * `authorization_pending` and `slow_down` are the protocol saying
           * "keep going", not failures — treating any error as terminal is the
           * classic way to implement this flow wrong, since the *expected*
           * answer for most of its life is an error.
           */
          const code_ = (result.error as { error?: string } | null)?.error
          if (code_ === 'authorization_pending' || code_ === 'slow_down') return
          if (result.error) {
            setState('expired')
            return
          }
          /*
           * The browser has the cookie, but nothing has told the session store.
           * Better Auth's client refetches `useSession` only after a fixed list
           * of its own endpoints, and `/device/token` is not on it — so the
           * store still says signed out, and navigating now lands on the
           * welcome page (which is exactly what happened). Nudge the store,
           * show that something is happening, and leave the navigation to the
           * effect below, which moves only once the session is actually there.
           */
          clearInterval(timer)
          setState('approved')
          authClient.$store.notify('$sessionSignal')
        })
        // A network blip mid-poll is not an answer; the next tick asks again.
        .catch(() => undefined)
    }, pollMs.current)
    return () => clearInterval(timer)
  }, [state])

  /*
   * The server says how long the code lives (`expires_in`) and the screen
   * counts it down. Reaching zero is taken as the expiry rather than waiting
   * for the poll to come back with `expired_token`: a code that reads
   * "Expires in 0:00" for another interval is one nobody trusts.
   */
  useEffect(() => {
    if (state !== 'waiting') return
    const tick = setInterval(() => setSecondsLeft((left) => Math.max(0, left - 1)), 1000)
    return () => clearInterval(tick)
  }, [state])

  useEffect(() => {
    if (state === 'waiting' && secondsLeft === 0) setState('expired')
  }, [state, secondsLeft])

  useEffect(() => {
    if (state !== 'approved') return
    if (session) {
      router.replace('/')
      return
    }
    const timer = setTimeout(() => setState('error'), SESSION_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [state, session])

  return (
    <QrSignInV3
      state={state}
      userCode={userCode}
      qrUri={userCode ? deviceLinkQrUrl(API_URL, userCode) : undefined}
      time={countdown(secondsLeft)}
      onNewCode={() => void start()}
    />
  )
}
