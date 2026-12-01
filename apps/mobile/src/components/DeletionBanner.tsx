import { ACCOUNT_DELETION_GRACE_DAYS } from '@langx/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '../api/client'
import { keys, useMe } from '../api/queries'
import { makeStyles, spacing } from '../lib/theme'
import { useT } from '../i18n'
import { Button } from './ui/Button'

function daysLeft(deletedAt: string): number {
  const purgeAt = new Date(deletedAt).getTime() + ACCOUNT_DELETION_GRACE_DAYS * 86_400_000
  return Math.max(0, Math.ceil((purgeAt - Date.now()) / 86_400_000))
}

/**
 * The one thing that made the 30-day grace period real.
 *
 * `decisions.md` says the delay exists so "a single angry tap can be taken
 * back" — but the server's `POST /me/delete/cancel` had no caller, and nothing
 * anywhere told the user a deletion was pending. Someone who tapped delete and
 * came back the next day found a working app in which they were invisible to
 * everybody, with no warning, no countdown and no way out.
 *
 * A banner rather than a blocking screen: the account genuinely still works
 * during the grace period, and locking them out of it would be a second
 * punishment for a decision they may be about to reverse. It sits above the
 * tabs, so it is on every screen and cannot be walked past.
 */
export function DeletionBanner() {
  const styles = useStylesV3()
  const t = useT()

  const me = useMe()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const insets = useSafeAreaInsets()

  const deletedAt = me.data?.deletedAt
  if (!deletedAt) return null

  const left = daysLeft(deletedAt)

  async function keepAccount(): Promise<void> {
    setBusy(true)
    try {
      await api.post('/me/delete/cancel', {})
      await queryClient.invalidateQueries({ queryKey: keys.me })
    } catch {
      // Left visible on failure. A banner that vanishes without the deletion
      // actually being cancelled is the worst possible outcome here.
    } finally {
      setBusy(false)
    }
  }

  return (
    // Its own top inset: it sits above the navigator, outside every `Screen`,
    // and the layout no longer insets for it — doing so insetted every screen
    // twice.
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.text}>
        <Text style={styles.title}>
          {left === 0
            ? t('deletion.today')
            : left === 1
              ? t('deletion.tomorrow')
              : t('deletion.inDays', { count: left })}
        </Text>
        <Text style={styles.body}>{t('deletion.untilThen')}</Text>
      </View>
      <Button
        variant="ink"
        size="small"
        label={busy ? t('deletion.keeping') : t('deletion.keepIt')}
        disabled={busy}
        onPress={() => void keepAccount()}
        style={styles.keep}
      />
    </View>
  )
}

/*
 * v3 draws red as a line and a label, never as a fill (`danger` in
 * `tokens.ts`): the strip is the grey block, and the deadline is what is
 * red. No board draws this banner; it follows Delete account's own page,
 * where the countdown sits in a block and the red is reserved for the words.
 */
const useStylesV3 = makeStyles(({ v3 }) => ({
  root: {
    alignItems: 'center',
    backgroundColor: v3.colors.surface,
    flexDirection: 'row',
    gap: v3.space[12],
    paddingHorizontal: v3.space[16],
    paddingVertical: v3.space[8],
  },
  text: { flex: 1 },
  title: { ...v3.type.caption, color: v3.colors.danger, fontWeight: '700' },
  body: { ...v3.type.caption, color: v3.colors.muted },
  keep: { width: 'auto' },
}))
