import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import {
  ADMIN_TOKEN_GIFT_MAX,
  PRO_GIFT_MONTHS,
  PRO_GIFT_WEEKS,
  REPORT_REASONS,
  SUSPENSION_MAX_DAYS,
  addMonthsUtc,
} from '@langx/shared'
import {
  useAdminDecision,
  useAdminUser,
  useAdminUserAction,
  useAdminUserSearch,
  useAdminSetModerator,
  type AdminUserDto,
} from '../../../src/api/queries'
import { AdminGate } from '../../../src/components/AdminGate'
import {
  AdminBlockV3,
  AdminCaptionV3,
  AdminFactsV3,
  AdminFieldV3,
  AdminHeadingV3,
  AdminNoteV3,
  AdminRowsV3,
  AdminScreenV3,
  useAdminWide,
} from '../../../src/components/admin/AdminKitV3'
import { LinkedAccounts } from '../../../src/components/admin/LinkedAccounts'
import { MoneyTimeline } from '../../../src/components/admin/MoneyTimeline'
import { Avatar } from '../../../src/components/ui/Avatar'
import { Button } from '../../../src/components/ui/Button'
import { SegmentedControl } from '../../../src/components/ui/SegmentedControl'
import { Toggle } from '../../../src/components/ui/Toggle'
import { useScreenInteractive } from '../../../src/hooks/useScreenInteractive'
import { ADMIN, WARNINGS } from '../../../src/lib/adminStrings'
import { chooseAlert, confirmAlert } from '../../../src/lib/alert'
import { makeStyles } from '../../../src/lib/theme'
import { showToast } from '../../../src/lib/toast'

/**
 * One account, and the four questions the support mailbox actually asks.
 *
 * The diagnosis blocks are the reason this screen exists at all: "my Discover
 * is empty", "I get no notifications", "my mail never arrives" and "my old
 * data did not come back" are all answerable from the database with an indexed
 * read, and until now answering one meant opening a shell.
 *
 * A permanent suspension is deliberately **not** offered here. One should be
 * reached from the report that justifies it, where the evidence is on the same
 * screen; a search box is the wrong place to end somebody's account forever.
 *
 * Drawn from `V-Admin`: on a desk what is true about the account sits on the
 * start side and what can be done on the end side; on a phone it is one
 * column in the order it always had.
 */
export default function AdminUsersScreen() {
  useScreenInteractive()
  // A row in the subscribers list lands here with the handle already typed.
  const params = useLocalSearchParams<{ q?: string }>()
  const [query, setQuery] = useState(params.q ?? '')
  const [debounced, setDebounced] = useState(params.q?.trim() ?? '')
  const found = useAdminUser(debounced)
  const matches = useAdminUserSearch(debounced)
  const styles = useStyles()

  /*
   * Searches as it is typed rather than on submit. `onSubmitEditing` was the
   * first shape and it does not fire on the web build — the field keeps the
   * text and nothing happens, which is the worst of the three possible
   * behaviours. A delay is enough to keep this to one request per search, and
   * react-query dedupes what gets through.
   */
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 400)
    return () => clearTimeout(timer)
  }, [query])

  return (
    <AdminGate>
      <AdminScreenV3 title={ADMIN.users.title} back="/(app)/admin">
        <AdminFieldV3
          label={ADMIN.users.search}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />

        {/*
         * Every handle starting with what was typed, so the whole handle is
         * not needed. Hidden when the one match is the account already open.
         */}
        {(() => {
          const items = (matches.data?.items ?? []).filter(
            (item) => item.userId !== found.data?.user.userId,
          )
          if (items.length === 0) return null
          return (
            <AdminRowsV3>
              {items.map((item) => (
                <Pressable
                  key={item.userId}
                  accessibilityRole="button"
                  onPress={() => {
                    setQuery(item.handle)
                    setDebounced(item.handle)
                  }}
                  style={({ pressed }) => [styles.match, pressed && styles.pressed]}
                >
                  <Avatar
                    url={item.avatarUrl ?? undefined}
                    name={item.displayName}
                    seed={item.userId}
                    size={36}
                  />
                  <View style={styles.whoText}>
                    <Text style={styles.matchName} numberOfLines={1}>
                      {item.displayName}
                    </Text>
                    <Text style={styles.muted} numberOfLines={1}>
                      @{item.handle}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </AdminRowsV3>
          )
        })()}

        {found.isError && !matches.data?.items.length ? (
          <AdminNoteV3 tone="info">{ADMIN.users.notFound}</AdminNoteV3>
        ) : null}
        {found.isFetching && !found.data ? (
          <AdminCaptionV3>{ADMIN.common.loading}</AdminCaptionV3>
        ) : null}
        {found.data ? <Found data={found.data} /> : null}
      </AdminScreenV3>
    </AdminGate>
  )
}

function Found({ data }: { data: AdminUserDto }) {
  const styles = useStyles()
  const wide = useAdminWide()
  const action = useAdminUserAction()
  const decide = useAdminDecision()
  const moderator = useAdminSetModerator()
  const [message, setMessage] = useState('')
  const [days, setDays] = useState('7')
  /*
   * The length as the segmented control holds it: `2w` is two weeks, a bare
   * number is months. One value rather than two, so the control has one
   * selection across both units.
   */
  const [giftLength, setGiftLength] = useState('1')
  const [giftNote, setGiftNote] = useState('')
  const [tokenAmount, setTokenAmount] = useState('')
  const [tokenNote, setTokenNote] = useState('')
  const tokens = Math.min(ADMIN_TOKEN_GIFT_MAX, Math.max(0, Number.parseInt(tokenAmount, 10) || 0))

  const user = data.user
  const who = `@${user.handle}`

  /*
   * The end the server will decide, shown before the button: stacked on the
   * latest end of any gift still running, as `proGifts.ts` stacks it. A
   * preview, not a promise — the server's own arithmetic is what lands.
   */
  const now = new Date()
  const stackedOn = user.gifts
    .filter((gift) => gift.endsAt && gift.status !== 'failed' && gift.status !== 'skipped')
    .map((gift) => new Date(gift.endsAt as string))
    .filter((end) => end > now)
    .reduce((latest, end) => (end > latest ? end : latest), now)
  const giftWeeks = giftLength.endsWith('w') ? Number.parseInt(giftLength, 10) : 0
  const giftMonths = giftWeeks ? 0 : Number(giftLength)
  const giftEnds = (
    giftWeeks
      ? new Date(stackedOn.getTime() + giftWeeks * 7 * 24 * 60 * 60 * 1000)
      : addMonthsUtc(stackedOn, giftMonths)
  )
    .toISOString()
    .slice(0, 10)
  const giftSpan = giftWeeks
    ? ADMIN.users.gift.weeks(giftWeeks)
    : ADMIN.users.gift.months(giftMonths)

  async function givePro() {
    const ok = await confirmAlert({
      title: ADMIN.users.gift.confirm(who, giftSpan),
      message: user.plan.subscribed
        ? `${ADMIN.users.gift.preview(giftEnds)}\n\n${ADMIN.users.gift.subscribed}`
        : ADMIN.users.gift.preview(giftEnds),
      confirmLabel: ADMIN.users.gift.give,
    })
    if (!ok) return
    try {
      const result = (await action.mutateAsync({
        userId: user.userId,
        action: 'gift',
        body: {
          ...(giftWeeks ? { weeks: giftWeeks } : { months: giftMonths }),
          ...(giftNote.trim() ? { note: giftNote.trim() } : {}),
        },
      })) as { created: boolean; gift: { status: string } }
      showToast(
        !result.created
          ? ADMIN.users.gift.already
          : result.gift.status === 'granted'
            ? ADMIN.users.gift.given
            : ADMIN.users.gift.pending,
      )
      setGiftNote('')
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  async function giveTokens() {
    if (tokens < 1) return
    // The amount is in the dialog as well as on the button, as the report
    // reward's is: a confirmation that only says "give?" hides the number.
    const ok = await confirmAlert({
      title: ADMIN.users.tokens.confirm(tokens, who),
      confirmLabel: ADMIN.users.tokens.give(tokens),
      destructive: true,
    })
    if (!ok) return
    try {
      const result = (await action.mutateAsync({
        userId: user.userId,
        action: 'tokens',
        body: { amount: tokens, ...(tokenNote.trim() ? { note: tokenNote.trim() } : {}) },
      })) as { awarded: boolean; amount: number }
      showToast(result.awarded ? ADMIN.users.tokens.given(result.amount) : ADMIN.common.failed)
      if (result.awarded) {
        setTokenAmount('')
        setTokenNote('')
      }
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  async function suspend() {
    const reason = await chooseAlert(
      ADMIN.users.reason,
      undefined,
      REPORT_REASONS.map((value) => ({ value, label: value.replace(/_/g, ' ') })),
    )
    if (!reason) return
    const numberOfDays = Math.min(SUSPENSION_MAX_DAYS, Math.max(1, Number.parseInt(days, 10) || 1))
    const ok = await confirmAlert({
      title: ADMIN.reports.confirmSuspend(who, numberOfDays),
      confirmLabel: ADMIN.users.suspend,
      destructive: true,
    })
    if (!ok) return
    try {
      await action.mutateAsync({
        userId: user.userId,
        action: 'suspend',
        body: { reason, days: numberOfDays },
      })
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  async function lift() {
    const ok = await confirmAlert({
      title: ADMIN.appeals.confirmLift(who),
      confirmLabel: ADMIN.users.lift,
    })
    if (!ok) return
    await decide.mutateAsync({ kind: 'appeal', id: user.userId, action: 'lift' }).catch(() => {
      showToast(ADMIN.common.failed)
    })
  }

  async function removeAvatar() {
    const ok = await confirmAlert({
      title: ADMIN.users.confirmRemoveAvatar(who),
      confirmLabel: ADMIN.users.removeAvatar,
      destructive: true,
    })
    if (!ok) return
    try {
      await action.mutateAsync({ userId: user.userId, action: 'remove-avatar' })
      showToast(ADMIN.users.avatarRemoved)
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  async function removePhoto(url: string) {
    const ok = await confirmAlert({
      title: ADMIN.users.confirmRemovePhoto(who),
      confirmLabel: ADMIN.users.removePhoto,
      destructive: true,
    })
    if (!ok) return
    try {
      await action.mutateAsync({ userId: user.userId, action: 'remove-photo', body: { url } })
      showToast(ADMIN.users.photoRemoved)
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  async function run(name: string, confirm?: string) {
    if (confirm) {
      const ok = await confirmAlert({
        title: confirm,
        confirmLabel: ADMIN.common.confirm,
        destructive: true,
      })
      if (!ok) return
    }
    try {
      const result = (await action.mutateAsync({ userId: user.userId, action: name })) as {
        sessions?: number
      }
      showToast(
        name === 'sign-out' ? ADMIN.users.signedOut(result.sessions ?? 0) : ADMIN.users.unfrozen,
      )
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  async function setModerator(next: boolean) {
    try {
      await moderator.mutateAsync({ userId: user.userId, moderator: next })
      showToast(next ? ADMIN.users.moderator.granted : ADMIN.users.moderator.revoked)
    } catch {
      showToast(next ? ADMIN.users.moderator.refused : ADMIN.common.failed)
    }
  }

  async function sendMessage() {
    try {
      const result = (await action.mutateAsync({
        userId: user.userId,
        action: 'message',
        body: { body: message.trim() },
      })) as { emailed?: boolean }
      showToast(result.emailed ? ADMIN.users.sentAndEmailed : ADMIN.users.sentNotEmailed)
      setMessage('')
    } catch {
      showToast(ADMIN.common.failed)
    }
  }

  const identity = (
    <>
      <View style={styles.who}>
        <Avatar
          url={user.avatarUrl ?? undefined}
          name={user.displayName}
          seed={user.userId}
          size={56}
        />
        <View style={styles.whoText}>
          <Text style={styles.name} selectable>
            {user.displayName} {who}
          </Text>
          <Text style={styles.muted}>
            {ADMIN.users.plan}: {user.tier} · {ADMIN.users.joined} {user.createdAt.slice(0, 10)} ·{' '}
            {ADMIN.users.lastSeen} {user.lastActiveAt?.slice(0, 10) ?? ADMIN.users.never}
          </Text>
        </View>
      </View>

      {user.suspension ? (
        <AdminNoteV3 tone="danger" icon="slash">
          {ADMIN.users.suspended}
        </AdminNoteV3>
      ) : null}
      {user.tokenFrozenAt ? (
        <AdminNoteV3 tone="warning">{ADMIN.users.tokensFrozen}</AdminNoteV3>
      ) : null}

      <AdminFactsV3
        rows={[
          {
            key: 'email',
            label: ADMIN.users.email,
            value: `${user.email ?? '—'}${user.emailVerified ? '' : ` (${ADMIN.users.unverified})`}`,
          },
          ...(user.build
            ? [
                {
                  key: 'build',
                  label: ADMIN.users.build,
                  value: `${user.build.platform} ${user.build.version}`,
                },
              ]
            : []),
          {
            key: 'counts',
            label: ADMIN.users.counts,
            value: `${user.counts.reportsAgainst} ${ADMIN.users.reportsAgainst} · ${user.counts.reportsFiled} ${ADMIN.users.reportsFiled} · ${user.counts.blockedBy} ${ADMIN.users.blockedBy}`,
          },
        ]}
      />

      {/* ── what they show of themselves, so a bad one can be taken down ── */}
      <AdminHeadingV3 title={ADMIN.users.photos} />
      {!user.avatarUrl && user.photos.length === 0 ? (
        <AdminCaptionV3>{ADMIN.users.noPhotos}</AdminCaptionV3>
      ) : (
        <View style={styles.photos}>
          {user.avatarUrl ? (
            <View style={styles.photo}>
              <Image
                source={{ uri: user.avatarUrl }}
                style={styles.photoImage}
                contentFit="cover"
                accessibilityLabel={ADMIN.users.profilePhoto}
              />
              <Text style={styles.muted}>{ADMIN.users.profilePhoto}</Text>
              <Button
                label={ADMIN.users.removePhoto}
                size="small"
                variant="danger"
                onPress={removeAvatar}
              />
            </View>
          ) : null}
          {user.photos.map((url, index) => (
            <View key={url} style={styles.photo}>
              <Image
                source={{ uri: url }}
                style={styles.photoImage}
                contentFit="cover"
                accessibilityLabel={ADMIN.users.galleryPhoto(index + 1)}
              />
              <Text style={styles.muted}>{ADMIN.users.galleryPhoto(index + 1)}</Text>
              <Button
                label={ADMIN.users.removePhoto}
                size="small"
                variant="danger"
                onPress={() => void removePhoto(url)}
              />
            </View>
          ))}
        </View>
      )}
    </>
  )

  const diagnosis = (
    <>
      {/* ── why Discover looks the way it does ── */}
      <AdminHeadingV3 title={ADMIN.diagnose.discovery} hint={ADMIN.diagnose.discoveryHint} />
      <AdminFactsV3
        rows={data.discovery.steps.map((step) => ({
          key: step.filter,
          label: step.filter,
          value: String(step.remaining),
        }))}
      />
      {data.discovery.discoverable ? null : (
        <AdminNoteV3 tone="warning">{ADMIN.diagnose.notDiscoverable}</AdminNoteV3>
      )}
      <AdminCaptionV3>
        {ADMIN.diagnose.languages}: {data.discovery.nativeLanguages.join(', ')} →{' '}
        {data.discovery.learning.join(', ')}
      </AdminCaptionV3>

      {/* ── why no notification arrives ── */}
      <AdminHeadingV3 title={ADMIN.diagnose.push} />
      {data.push.devices.length === 0 ? (
        <AdminNoteV3 tone="warning">{ADMIN.diagnose.noDevices}</AdminNoteV3>
      ) : (
        <AdminFactsV3
          rows={data.push.devices.map((device, index) => ({
            key: `${device.platform}-${index}`,
            label: device.platform,
            value: `${device.pushEnabled ? 'on' : ADMIN.diagnose.deviceOff} · ${device.locale ?? '—'}`,
          }))}
        />
      )}
      {data.push.suppression ? (
        <AdminNoteV3 tone="danger" icon="mail">
          {`${ADMIN.diagnose.suppressed} (${data.push.suppression.reason})`}
        </AdminNoteV3>
      ) : null}
      <AdminFactsV3
        rows={data.push.prefs.map((pref) => ({
          key: pref.type,
          label: pref.type,
          value: `push ${pref.push ? 'on' : 'off'} · email ${pref.email ? 'on' : 'off'}`,
        }))}
      />

      {/* ── did their old account come back ── */}
      <AdminHeadingV3 title={ADMIN.diagnose.legacy} />
      <Text style={styles.row}>
        {data.legacy.staged
          ? `${ADMIN.diagnose.staged} · ${
              data.legacy.reserved ? ADMIN.diagnose.reserved : '—'
            } · ${data.legacy.restored ? ADMIN.diagnose.restored : '—'}`
          : ADMIN.diagnose.nothingStaged}
      </Text>
    </>
  )

  /* ── what can be done ── */
  const messageBlock = (
    <>
      <AdminHeadingV3 title={ADMIN.users.message} hint={ADMIN.users.messageHint} />
      <AdminCaptionV3>{ADMIN.users.presetsHint}</AdminCaptionV3>
      {/* The chosen preset is the ink pill: the screen's one yellow is Give Pro. */}
      <View style={styles.presets}>
        {REPORT_REASONS.map((reason) => (
          <Button
            key={reason}
            label={reason.replace(/_/g, ' ')}
            size="small"
            variant={message === WARNINGS[reason] ? 'ink' : 'secondary'}
            onPress={() => setMessage(WARNINGS[reason])}
            style={styles.preset}
          />
        ))}
      </View>
      <AdminFieldV3
        value={message}
        onChangeText={setMessage}
        multiline
        numberOfLines={4}
        accessibilityLabel={ADMIN.users.message}
      />
      <Button
        label={ADMIN.users.send}
        variant="secondary"
        icon="send"
        disabled={message.trim().length === 0}
        onPress={() => sendMessage()}
      />
    </>
  )

  const moderation = (
    <>
      <AdminHeadingV3 title={ADMIN.users.moderation} />
      <AdminFieldV3
        label={ADMIN.reports.days}
        value={days}
        onChangeText={setDays}
        keyboardType="number-pad"
      />
      <Button label={ADMIN.users.suspend} variant="danger" onPress={suspend} />
      {user.suspension ? (
        <Button label={ADMIN.users.lift} variant="secondary" onPress={lift} />
      ) : null}
      {user.tokenFrozenAt ? (
        <Button
          label={ADMIN.users.unfreeze}
          variant="secondary"
          onPress={() => run('unfreeze-tokens')}
        />
      ) : null}
      <Button
        label={ADMIN.users.signOut}
        variant="neutral"
        onPress={() => run('sign-out', ADMIN.users.confirmSignOut(who))}
      />

      {/* ── the moderator role; an operator may hold it for the chip ── */}
      {user.official ? null : (
        <>
          <AdminHeadingV3 title={ADMIN.users.moderator.title} />
          <AdminBlockV3 style={styles.toggleRow}>
            <Text style={styles.toggleText}>{ADMIN.users.moderator.hint}</Text>
            <Toggle
              value={user.moderatorSince != null}
              onValueChange={(next) => void setModerator(next)}
              busy={moderator.isPending}
              accessibilityLabel={ADMIN.users.moderator.title}
            />
          </AdminBlockV3>
        </>
      )}
    </>
  )

  /* ── Pro as a gift ── */
  const gift = (
    <>
      <AdminHeadingV3 title={ADMIN.users.gift.title} />
      {user.plan.lifetime ? (
        <AdminCaptionV3>{ADMIN.users.gift.lifetime}</AdminCaptionV3>
      ) : (
        <>
          <AdminCaptionV3>{ADMIN.users.gift.hint}</AdminCaptionV3>
          <SegmentedControl
            options={[
              ...PRO_GIFT_WEEKS.map((weeks) => ({
                value: `${weeks}w`,
                label: ADMIN.users.gift.weeks(weeks),
              })),
              ...PRO_GIFT_MONTHS.map((months) => ({
                value: String(months),
                label: ADMIN.users.gift.months(months),
              })),
            ]}
            selected={[giftLength]}
            onToggle={setGiftLength}
            accessibilityLabel={ADMIN.users.gift.title}
          />
          <AdminFieldV3 label={ADMIN.users.gift.note} value={giftNote} onChangeText={setGiftNote} />
          <AdminCaptionV3>{ADMIN.users.gift.preview(giftEnds)}</AdminCaptionV3>
          {user.plan.subscribed ? (
            <AdminNoteV3 tone="warning">{ADMIN.users.gift.subscribed}</AdminNoteV3>
          ) : null}
          {/* The screen's one yellow: the only thing here that gives. */}
          <Button label={ADMIN.users.gift.give} icon="gift" onPress={givePro} />
        </>
      )}
    </>
  )

  /* ── tokens as a gift ── */
  const tokenGift = user.official ? null : (
    <>
      <AdminHeadingV3 title={ADMIN.users.tokens.title} />
      <AdminCaptionV3>{ADMIN.users.tokens.hint}</AdminCaptionV3>
      <AdminFieldV3
        label={ADMIN.users.tokens.amount}
        value={tokenAmount}
        onChangeText={setTokenAmount}
        keyboardType="number-pad"
      />
      <AdminFieldV3 label={ADMIN.users.tokens.note} value={tokenNote} onChangeText={setTokenNote} />
      <Button
        label={ADMIN.users.tokens.give(tokens)}
        icon="gift"
        variant="secondary"
        disabled={tokens < 1}
        loading={action.isPending}
        onPress={() => void giveTokens()}
      />
    </>
  )

  const giftsAndHistory = (
    <>
      {user.gifts.length > 0 ? (
        <>
          <AdminHeadingV3 title={ADMIN.users.gift.list} />
          <AdminFactsV3
            rows={user.gifts.map((entry) => ({
              key: entry._id,
              label: entry.weeks
                ? ADMIN.users.gift.weeksShort(entry.weeks)
                : ADMIN.users.gift.monthsShort(entry.months),
              value: [
                entry.source,
                entry.status,
                ...(entry.endsAt ? [ADMIN.users.gift.until(entry.endsAt.slice(0, 10))] : []),
              ].join(' · '),
            }))}
          />
        </>
      ) : null}

      <AdminHeadingV3 title={ADMIN.users.history} />
      {user.actions.length === 0 ? (
        <AdminCaptionV3>{ADMIN.users.noHistory}</AdminCaptionV3>
      ) : (
        <AdminFactsV3
          rows={user.actions.map((entry) => ({
            key: `${entry.at}-${entry.action}`,
            label: entry.at.slice(0, 16).replace('T', ' '),
            value: entry.action,
          }))}
        />
      )}
    </>
  )

  /* ── who else this might be, and what they have been given and paid ── */
  const linked = <LinkedAccounts key={`linked-${user.userId}`} userId={user.userId} />
  const money = <MoneyTimeline key={`money-${user.userId}`} userId={user.userId} />

  if (wide) {
    return (
      <View style={styles.split}>
        <View style={styles.start}>
          {identity}
          {diagnosis}
          {linked}
          {money}
          {giftsAndHistory}
        </View>
        <View style={styles.end}>
          {messageBlock}
          {moderation}
          {gift}
          {tokenGift}
        </View>
      </View>
    )
  }
  return (
    <View style={styles.column}>
      {identity}
      {diagnosis}
      {messageBlock}
      {moderation}
      {linked}
      {money}
      {gift}
      {tokenGift}
      {giftsAndHistory}
    </View>
  )
}

const useStyles = makeStyles(({ v3 }) => ({
  column: { gap: v3.space[10], paddingBottom: v3.space[32] },
  split: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: v3.space[24],
    paddingBottom: v3.space[32],
  },
  start: { flex: 1, gap: v3.space[10], minWidth: 0 },
  end: { gap: v3.space[10], width: 460 },
  who: { alignItems: 'center', flexDirection: 'row', gap: v3.space[14], paddingTop: v3.space[8] },
  whoText: { flex: 1, gap: v3.space[2], minWidth: 0 },
  name: { ...v3.type.headline, color: v3.colors.fg },
  muted: { ...v3.type.caption, color: v3.colors.muted },
  row: { ...v3.type.callout, color: v3.colors.fg, paddingHorizontal: v3.space[4] },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space[8] },
  preset: { width: 'auto' },
  toggleRow: { alignItems: 'center', flexDirection: 'row', gap: v3.space[12] },
  toggleText: { ...v3.type.callout, color: v3.colors.fg, flex: 1 },
  match: {
    alignItems: 'center',
    borderTopColor: v3.colors.line,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: v3.space[12],
    paddingHorizontal: v3.space[14],
    paddingVertical: v3.space[10],
  },
  matchName: { ...v3.type.button, color: v3.colors.fg },
  pressed: { opacity: 0.6 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space[12] },
  photo: { gap: v3.space[6], width: 140 },
  photoImage: {
    aspectRatio: 1,
    backgroundColor: v3.colors.line,
    borderRadius: v3.radius.tile,
    width: '100%',
  },
}))
