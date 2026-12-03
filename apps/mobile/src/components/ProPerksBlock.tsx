import Feather from '@expo/vector-icons/Feather'
import { PRO_PARTNER_GIFT_RULES, TOKEN_RULES, type ProPartnerGiftOptions } from '@langx/shared'
import { useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { ApiRequestError } from '../api/client'
import { useGiveProGift, useProGiftOptions } from '../api/queries'
import { useAppConfig } from '../hooks/useAppConfig'
import { useReduceMotion } from '../hooks/useReduceMotion'
import { useLocale, useT, type MessageKey } from '../i18n'
import { showAlert } from '../lib/alert'
import { makeStyles, useTheme } from '../lib/theme'
import { showToast } from '../lib/toast'
import { Avatar } from './ui/Avatar'
import { Button } from './ui/Button'

type Partner = ProPartnerGiftOptions['partners'][number]

const STATE_KEY: Record<Exclude<Partner['state'], 'ready'>, MessageKey> = {
  keepTalking: 'proPerks.stateKeepTalking',
  alreadyPro: 'proPerks.stateAlreadyPro',
  unavailable: 'proPerks.stateUnavailable',
}

/** The sentence for a refusal the server gave after the confirmation. */
function refusalKey(reason: string | undefined): MessageKey {
  switch (reason) {
    case 'keepTalking':
      return 'proPerks.refusalKeepTalking'
    case 'alreadyPro':
      return 'proPerks.refusalAlreadyPro'
    case 'monthlyLimit':
      return 'proPerks.refusalMonthly'
    case 'notPaying':
      return 'proPerks.refusalNotPaying'
    case 'unavailable':
      return 'proPerks.refusalUnavailable'
    default:
      return 'proPerks.refusalGeneric'
  }
}

/**
 * What paying for Pro brings beyond the plan, on the plan page, behind
 * `flags.proPerks`: the monthly tokens, and once a month a week of Pro to give
 * somebody you talk to.
 *
 * Whether to draw it at all is the server's answer, not the app's: the options
 * say `notPaying` for a free week, a gift of Pro or the free plan, and the
 * block is then not drawn. A store's own idea of "paying" lives in one place
 * (`isPaidPurchase`) and the app does not keep a second copy of it.
 */
export function ProPerksBlock() {
  const t = useT()
  const { locale } = useLocale()
  const { v3 } = useTheme()
  const styles = useStyles()
  const on = useAppConfig().data?.flags.proPerks === true
  const options = useProGiftOptions(on)
  const [open, setOpen] = useState(false)

  const data = options.data
  if (!on || !data || data.refusal === 'disabled' || data.refusal === 'notPaying') return null

  const amount = TOKEN_RULES.proMonthly
  const used = data.refusal === 'monthlyLimit'
  const nextDate = new Date(data.nextAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
  })

  return (
    <View style={styles.block}>
      <View style={styles.card}>
        <Feather name="star" size={v3.icon.md} color={v3.colors.fg} />
        <View style={styles.cardText}>
          <Text style={styles.title}>
            {t('proPerks.monthlyTitle', { count: amount, amount: amount.toLocaleString(locale) })}
          </Text>
          <Text style={styles.muted}>{t('proPerks.monthlyBody')}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Feather name="gift" size={v3.icon.md} color={v3.colors.fg} />
        <View style={styles.cardText}>
          <Text style={styles.title}>{t('proPerks.giftTitle')}</Text>
          <Text style={styles.muted}>
            {used ? t('proPerks.giftUsed', { date: nextDate }) : t('proPerks.giftBody')}
          </Text>
          {used ? null : <Button label={t('proPerks.giftButton')} onPress={() => setOpen(true)} />}
        </View>
      </View>
      <ProPartnerGiftSheet visible={open} options={data} onClose={() => setOpen(false)} />
    </View>
  )
}

/**
 * Pick one of the people you talk to, then confirm — two steps in one sheet,
 * the sticker gift's shape. Rows that cannot be given to stay in the list,
 * greyed, with the reason in words.
 */
function ProPartnerGiftSheet({
  visible,
  options,
  onClose,
}: {
  visible: boolean
  options: ProPartnerGiftOptions
  onClose: () => void
}) {
  const reduce = useReduceMotion()
  const t = useT()
  const { v3 } = useTheme()
  const styles = useStyles()
  const give = useGiveProGift()
  const [picked, setPicked] = useState<Partner | null>(null)

  function close(): void {
    setPicked(null)
    onClose()
  }

  function confirm(partner: Partner): void {
    give.mutate(
      { conversationId: partner.conversationId },
      {
        onSuccess: (result) => {
          showToast(
            t(result.status === 'granted' ? 'proPerks.sent' : 'proPerks.sentPending', {
              name: result.displayName,
            }),
          )
          close()
        },
        onError: (error) => {
          const reason = error instanceof ApiRequestError ? error.reason : undefined
          void showAlert(t('proPerks.failedTitle'), t(refusalKey(reason)))
        },
      },
    )
  }

  const body = picked ? (
    <>
      <Text style={styles.sheetTitle} accessibilityRole="header">
        {t('proPerks.confirmTitle', {
          count: PRO_PARTNER_GIFT_RULES.weeks,
          name: picked.displayName,
        })}
      </Text>
      <View style={styles.person}>
        <Avatar
          url={picked.avatarUrl ?? undefined}
          name={picked.displayName}
          seed={picked.userId}
          size={48}
        />
        <View style={styles.cardText}>
          <Text style={styles.title}>{picked.displayName}</Text>
          <Text style={styles.muted}>@{picked.handle}</Text>
        </View>
      </View>
      <Text style={styles.muted}>{t('proPerks.confirmBody')}</Text>
      <Button
        label={t('proPerks.confirm')}
        loading={give.isPending}
        disabled={give.isPending}
        onPress={() => confirm(picked)}
      />
      <Button
        variant="secondary"
        label={t('common.backPlain')}
        disabled={give.isPending}
        onPress={() => setPicked(null)}
      />
    </>
  ) : (
    <>
      <Text style={styles.sheetTitle} accessibilityRole="header">
        {t('proPerks.pickTitle')}
      </Text>
      <Text style={styles.muted}>{t('proPerks.pickNote')}</Text>
      {options.partners.length === 0 ? (
        <Text style={styles.notice}>{t('proPerks.empty')}</Text>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {options.partners.map((partner) => {
            const ready = partner.state === 'ready'
            const stateWords = partner.state === 'ready' ? null : t(STATE_KEY[partner.state])
            return (
              <Pressable
                key={partner.conversationId}
                accessibilityRole="button"
                accessibilityState={{ disabled: !ready }}
                accessibilityLabel={
                  stateWords
                    ? t('proPerks.rowAccessibility', {
                        name: partner.displayName,
                        state: stateWords,
                      })
                    : partner.displayName
                }
                disabled={!ready}
                onPress={() => setPicked(partner)}
                style={({ pressed }) => [
                  styles.row,
                  !ready && styles.rowOff,
                  pressed && styles.pressed,
                ]}
              >
                <Avatar
                  url={partner.avatarUrl ?? undefined}
                  name={partner.displayName}
                  seed={partner.userId}
                  size={40}
                />
                <View style={styles.cardText}>
                  <Text style={styles.title}>{partner.displayName}</Text>
                  <Text style={styles.muted}>{stateWords ?? `@${partner.handle}`}</Text>
                </View>
              </Pressable>
            )
          })}
        </ScrollView>
      )}
      <Button variant="secondary" label={t('common.close')} onPress={close} />
    </>
  )

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduce ? 'none' : 'slide'}
      onRequestClose={close}
    >
      <Pressable
        style={styles.scrim}
        onPress={close}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View style={styles.wrap} pointerEvents="box-none">
        <View style={[styles.sheet, { gap: v3.space[12] }]} accessibilityViewIsModal>
          {body}
        </View>
      </View>
    </Modal>
  )
}

const useStyles = makeStyles(({ v3 }) => ({
  block: { gap: v3.space[12], paddingVertical: v3.space[12] },
  card: {
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.block,
    flexDirection: 'row',
    gap: v3.space[12],
    padding: v3.space[16],
  },
  cardText: { flex: 1, flexShrink: 1, gap: v3.space[4] },
  title: { ...v3.type.callout, color: v3.colors.fg, fontWeight: '700' },
  muted: { ...v3.type.caption, color: v3.colors.muted },
  scrim: { ...v3.elevation.overlay, bottom: 0, end: 0, position: 'absolute', start: 0, top: 0 },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: v3.colors.bg,
    borderTopEndRadius: v3.radius.block,
    borderTopStartRadius: v3.radius.block,
    maxHeight: '85%',
    paddingBottom: v3.space[24],
    paddingHorizontal: v3.space[16],
    paddingTop: v3.space[20],
  },
  sheetTitle: { ...v3.type.headline, color: v3.colors.fg },
  notice: { ...v3.type.callout, color: v3.colors.fg, paddingVertical: v3.space[12] },
  list: { flexGrow: 0 },
  listContent: { gap: v3.space[4] },
  row: {
    alignItems: 'center',
    borderRadius: v3.radius.row,
    flexDirection: 'row',
    gap: v3.space[12],
    minHeight: 56,
    paddingHorizontal: v3.space[8],
    paddingVertical: v3.space[8],
  },
  rowOff: { opacity: 0.5 },
  pressed: { backgroundColor: v3.colors.surface },
  person: { alignItems: 'center', flexDirection: 'row', gap: v3.space[12] },
}))
