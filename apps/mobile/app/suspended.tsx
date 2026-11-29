import { APPEAL_MAX_LENGTH, APPEAL_MIN_LENGTH } from '@langx/shared'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { ApiRequestError } from '../src/api/client'
import { useSubmitAppeal, useSuspension } from '../src/api/queries'
import { Button } from '../src/components/ui/Button'
import { Callout } from '../src/components/ui/Callout'
import { FormField } from '../src/components/ui/FormField'
import { Screen } from '../src/components/ui/Screen'
import { useSignalAppReady } from '../src/hooks/useAppReady'
import { useScreenInteractive } from '../src/hooks/useScreenInteractive'
import { useV3LaunchLook } from '../src/hooks/useV3LaunchLook'
import { SuspendedV3 } from '../src/components/auth/SuspendedV3'
import { reportReasonLabel, useLocale, useT } from '../src/i18n'
import { authClient } from '../src/lib/auth-client'
import { authLandingHref } from '../src/lib/authLanding'
import { makeStyles } from '../src/lib/theme'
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
  const styles = useStyles()
  const t = useT()
  const { locale } = useLocale()
  const status = useSuspension()
  const appeal = useSubmitAppeal()
  const [draft, setDraft] = useState('')
  // The redesign's look behind `flags.v3Home`. A suspension can be met on a
  // cold start, and the latch settles it without a wait, as on the welcome
  // screen; see `latchV3LaunchLook`.
  const v3 = useV3LaunchLook()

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

  if (v3) {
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

  return (
    <Screen fluid>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.title}>{t('suspended.title')}</Text>
        <Text style={styles.lead}>
          {data?.permanent || !data?.until
            ? t('suspended.permanentBody')
            : t('suspended.untilBody', { until: new Date(data.until).toLocaleString(locale) })}
        </Text>

        {data?.reason ? (
          <Callout tone="warning" icon="alert-triangle" title={t('suspended.reasonLabel')}>
            <Text style={styles.reason}>{reportReasonLabel(t, data.reason)}</Text>
          </Callout>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.heading}>
            {sent ? t('suspended.sent') : t('suspended.appealTitle')}
          </Text>
          {reply ? (
            <Callout tone="info" icon="message-circle" title={t('suspended.replyTitle')}>
              <Text style={styles.reply}>{reply}</Text>
            </Callout>
          ) : null}
          {sent ? (
            <Text style={styles.muted}>{t('suspended.sentBody')}</Text>
          ) : !canAppeal ? (
            <Text style={styles.muted}>{t('suspended.noAppealsLeft')}</Text>
          ) : (
            <>
              <Text style={styles.muted}>
                {t('suspended.appealBody', { count: data?.appealsLeft ?? 0 })}
              </Text>
              <FormField
                value={draft}
                onChangeText={setDraft}
                placeholder={t('suspended.appealPlaceholder')}
                multiline
                autoCapitalize="sentences"
                maxLength={APPEAL_MAX_LENGTH}
                // Only once they have started: an empty field with a warning
                // under it is a form that scolds first.
                error={
                  draft.trim().length > 0 && !ready
                    ? t('suspended.appealTooShort', { count: APPEAL_MIN_LENGTH })
                    : undefined
                }
                style={styles.field}
              />
              <Button
                label={appeal.isPending ? t('suspended.sending') : t('suspended.send')}
                disabled={!ready || appeal.isPending}
                onPress={send}
              />
            </>
          )}
        </View>

        <Button
          variant="secondary"
          label={t('suspended.checkAgain')}
          onPress={() => {
            void status.refetch().then((result) => {
              // The one way out that is not a sign-out: the date passed, or
              // an appeal was answered while this screen sat open.
              if (result.data && !result.data.suspended) router.replace('/')
            })
          }}
        />
        <Text style={styles.contact}>{t('suspended.contact', { email: SUPPORT_ADDRESS })}</Text>
        <Button variant="neutral" label={t('suspended.signOut')} onPress={() => void signOut()} />
      </ScrollView>
    </Screen>
  )
}

const useStyles = makeStyles(({ colors, font, spacing }) => ({
  body: { gap: spacing.lg, paddingBottom: spacing.xxl, paddingTop: spacing.xl },
  title: { ...font.title, color: colors.text },
  lead: { ...font.body, color: colors.text, fontSize: 16, lineHeight: 25 },
  reason: { color: colors.text, fontSize: 15, fontWeight: '600' },
  reply: { ...font.body, color: colors.text, lineHeight: 22 },
  section: { gap: spacing.md },
  heading: { ...font.heading, color: colors.text },
  muted: { ...font.body, color: colors.textMuted, lineHeight: 22 },
  field: { minHeight: 120 },
  contact: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
}))
