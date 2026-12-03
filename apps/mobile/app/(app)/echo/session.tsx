import Feather from '@expo/vector-icons/Feather'
import {
  asksProduction,
  productionVerdict,
  scheduledDelayMinutes,
  type EchoCard,
  type EchoGrade,
  type EchoSrs,
} from '@langx/shared'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Keyboard, type ScrollView, Text, View } from 'react-native'
import { useEchoCard, useEchoQueue, useMe, useSubmitEchoReviews } from '../../../src/api/queries'
import { Button } from '../../../src/components/ui/Button'
import { Screen } from '../../../src/components/ui/Screen'
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader'
import { Skeleton } from '../../../src/components/ui/Skeleton'
import { EchoDoneV3 } from '../../../src/components/echo/EchoDoneV3'
import { EmptyState } from '../../../src/components/ui/EmptyState'
import { useKeyboardClearance } from '../../../src/hooks/useKeyboardClearance'
import { useT } from '../../../src/i18n'
import { track } from '../../../src/lib/analytics'
import { echoAskParams, type EchoAskParams } from '../../../src/lib/echoAsk'
import { canEditInSession, withSessionEdit } from '../../../src/lib/echoSessionEdit'
import { compactDuration } from '../../../src/lib/format'
import { selection } from '../../../src/lib/haptics'
import { FLAG_KEYS, readBoolFlag, setBoolFlag } from '../../../src/lib/localFlags'
import { goBackTo } from '../../../src/lib/navigation'
import { postLanguages } from '../../../src/lib/postLanguage'
import { makeStyles, useTheme } from '../../../src/lib/theme'
import { offlineQueue } from '../../../src/lib/echoSnapshot'
import {
  forgetPendingReviews,
  readEchoSnapshot,
  rememberEchoCards,
  rememberPendingReviews,
} from '../../../src/lib/echoStore'
import { newClientId } from '../../../src/lib/unsentMessages'
import {
  EchoSessionEmptyV3,
  EchoSessionLoadingV3,
  EchoSessionScreenV3,
} from '../../../src/screens/echo/EchoSessionScreenV3'

/**
 * How long after the answer appears a grade is ignored. Long enough to absorb
 * the keyboard's dismissal, short enough that nobody deliberate is refused.
 */
const REVEAL_GUARD_MS = 400

interface Graded {
  reviewId: string
  cardId: string
  grade: EchoGrade
  durationMs: number
}

/** The card's schedule, as `srs.ts` wants it: the wire carries ISO strings. */
function parseSrs(card: EchoCard): EchoSrs {
  return {
    ...card.srs,
    due: new Date(card.srs.due),
    lastReviewedAt: card.srs.lastReviewedAt ? new Date(card.srs.lastReviewedAt) : null,
  }
}

/**
 * The review.
 *
 * The deck is frozen the moment it arrives. A background refetch that
 * reordered what is in front of somebody mid-answer would be the worst kind
 * of bug — invisible, and it loses their place.
 *
 * Grades are held in memory and sent as one batch at the end. The `reviewId`
 * is minted when the grade is given, not when the batch is sent: the unique
 * `{ userId, reviewId }` index is what makes a retry harmless, and an id
 * generated inside the retry would be fresh every time and defeat it.
 */
export default function EchoSessionScreen() {
  const styles = useStyles()
  /*
   * The answer box sits under the card's picture and the Check button under
   * the whole card, and the keyboard covered both — see the hook.
   */
  const keyboard = useKeyboardClearance((offset, animated) =>
    cardRef.current?.scrollTo({ y: offset, animated }),
  )
  const cardRef = useRef<ScrollView>(null)
  const { colors } = useTheme()
  const t = useT()
  // `partner` is the redesign's "From Anna" group, opened; see `useEchoQueue`.
  const { lang, partner } = useLocalSearchParams<{ lang?: string; partner?: string }>()
  const queue = useEchoQueue(lang, partner)
  const submit = useSubmitEchoReviews()
  const me = useMe()
  // The languages a post may be written in, which is what decides whether a
  // card can be asked about at all. Same pair the composer itself uses.
  const languages = useMemo(() => postLanguages(me.data?.learning), [me.data])

  const [deck, setDeck] = useState<EchoCard[] | null>(null)
  /** When the deck was frozen, so an edit made after it can be told from an older copy. */
  const deckAt = useRef(0)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  /** What was typed for this card, when it is a production review. */
  const [typed, setTyped] = useState('')
  const [graded, setGraded] = useState<Graded[]>([])
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const shownAt = useRef(Date.now())
  /**
   * When the answer was shown, so the gesture that showed it cannot also
   * grade the card.
   *
   * On a production card the keyboard is open, and dismissing it moves the
   * whole layout up — so the grade row lands exactly where the Check button
   * was, and the browser dispatches the click to whatever is under the finger
   * at touch-up. One tap revealed the answer and marked the card Again,
   * silently. Caught on an iPhone; a mouse never reproduces it, and neither
   * does a recognition card, which has no keyboard to dismiss.
   */
  const revealedAt = useRef(0)
  /*
   * The deck position last graded. Two taps landing before the re-render that
   * moves the deck on would otherwise both grade the card on screen: two
   * entries for one answer, and the second card skipped.
   */
  const gradedIndex = useRef(-1)

  /** True when the deck came off the device rather than off the server. */
  const [offline, setOffline] = useState(false)
  /**
   * Whether a card is read out as it appears. On unless this phone said
   * otherwise: the point of a voice on the card is to hear the sentence
   * before deciding, and a tap to hear it every time is a tap most people
   * stop making. The stored value is the exception — see `echoAutoplayOff`.
   */
  const [autoplay, setAutoplay] = useState(true)
  useEffect(() => {
    void readBoolFlag(FLAG_KEYS.echoAutoplayOff).then((off) => {
      if (off) setAutoplay(false)
    })
  }, [])

  function toggleAutoplay(): void {
    const next = !autoplay
    setAutoplay(next)
    void setBoolFlag(FLAG_KEYS.echoAutoplayOff, !next)
  }

  useEffect(() => {
    if (deck !== null) return
    if (queue.data) {
      deckAt.current = Date.now()
      setDeck(queue.data.cards)
      started(queue.data.cards.length, false)
      // The cheapest moment to know the truth is the moment it arrives.
      void rememberEchoCards(queue.data.cards)
      return
    }
    /*
     * No network. `isPaused` is the honest signal — `queryNetwork.ts` wires
     * the radio to TanStack, so a request made offline is held rather than
     * failed — and `isError` covers the web, where it is sent and refused.
     */
    if (!queue.isPaused && !queue.isError) return
    void readEchoSnapshot().then((snapshot) => {
      if (!snapshot) return
      const cards = offlineQueue(snapshot, new Date(), { lang, partner })
      deckAt.current = Date.now()
      setDeck(cards)
      setOffline(true)
      started(cards.length, true)
    })
  }, [deck, queue.data, queue.isPaused, queue.isError, lang, partner])

  /**
   * Counts the session, and only a session there was something to do in.
   *
   * This screen is reached with nothing due — the tab's tile opens it either
   * way — so `$screen` counts an empty deck and a full one identically, and
   * the two are opposite answers to "did anybody review today".
   */
  function started(cards: number, fromDevice: boolean): void {
    if (cards === 0) return
    track({ name: 'echo_session_started', properties: { cards, offline: fromDevice } })
  }

  const deckCard = deck?.[index]
  /*
   * The single-card cache, read and never fetched: the edit screen writes the
   * saved card there, and this is how the frozen deck hears about it. See
   * `withSessionEdit`.
   */
  const edited = useEchoCard(deckCard?._id ?? '', false)
  const card = deckCard
    ? withSessionEdit(deckCard, deckAt.current, edited.data, edited.dataUpdatedAt)
    : undefined
  /**
   * Writing it, rather than recognising it. The card and its schedule are
   * unchanged — this is a presentation of the same row, decided by a pure
   * rule so that leaving and coming back asks the same thing.
   */
  // From the deck's copy, not an edited one: an edit made mid-card must not
  // turn the card in front of somebody into the other kind of question.
  const producing = deckCard
    ? asksProduction(parseSrs(deckCard), deckCard.front, deckCard.back, deckCard.backLang)
    : false

  /**
   * Sends whatever has been graded, and keeps it if the send fails.
   *
   * Nothing clears `graded` on failure, so the retry sends the identical
   * array with the identical ids — which the server then reports as
   * `duplicate` for anything that did land. Surviving the app being killed
   * would need local storage, which Phase 1 deliberately does not have.
   */
  async function flush(batch: Graded[]): Promise<void> {
    if (batch.length === 0 || saved) return
    try {
      await submit.mutateAsync({ reviews: batch })
      setSaved(true)
      setSaveFailed(false)
      void forgetPendingReviews(batch)
    } catch {
      setSaveFailed(true)
      /*
       * Written to the device before the screen says anything. Keeping them
       * in memory was enough for a dropped request; it is not enough for a
       * phone that is closed on the train, and the grades are work somebody
       * did. The ids were minted when each grade was given, so sending them
       * again tomorrow is the same idempotent batch.
       */
      void rememberPendingReviews(
        batch.map((entry) => ({ ...entry, at: new Date().toISOString() })),
      )
    }
  }

  /*
   * Leaving early still counts. A half session is worth keeping, and the
   * ledger cannot double-count it — so the cleanup sends rather than asks.
   */
  const flushRef = useRef(flush)
  const pendingRef = useRef(graded)
  useEffect(() => {
    flushRef.current = flush
    pendingRef.current = graded
  })
  useEffect(() => {
    return () => {
      void flushRef.current(pendingRef.current)
    }
  }, [])

  function reveal(): void {
    // Before the state change, so the layout has one frame to settle rather
    // than shifting under the finger that is still down.
    Keyboard.dismiss()
    revealedAt.current = Date.now()
    setRevealed(true)
  }

  function grade(value: EchoGrade): void {
    if (!card) return
    // See `revealedAt`. A grade this close to the reveal is the same tap.
    if (Date.now() - revealedAt.current < REVEAL_GUARD_MS) return
    if (gradedIndex.current === index) return
    gradedIndex.current = index
    // After the guards, so a tap they swallow is not felt as a grade. v3's
    // tiles only: today's look stays as it is. Not on the last card, whose
    // done screen buzzes for the session: one haptic per action.
    if (!(deck && index + 1 >= deck.length)) void selection()
    const entry: Graded = {
      // Hermes has no `crypto.randomUUID`; this is the same minter the unsent
      // message rows use, for the same reason.
      reviewId: newClientId(Date.now(), Math.random()),
      cardId: card._id,
      grade: value,
      durationMs: Math.max(0, Date.now() - shownAt.current),
    }
    const next = [...graded, entry]
    track({
      name: 'echo_card_graded',
      properties: { grade: value, producing, seconds: Math.round(entry.durationMs / 1000) },
    })
    setGraded(next)
    setRevealed(false)
    setTyped('')
    shownAt.current = Date.now()
    setIndex((current) => current + 1)
    if (deck && index + 1 >= deck.length) {
      // Finished, which is not the same as graded: leaving half way through
      // saves the work and sends no such event. See `echo_session_finished`.
      track({
        name: 'echo_session_finished',
        properties: {
          reviewed: next.length,
          remembered: next.filter((entry) => entry.grade !== 'again').length,
          offline,
        },
      })
      void flush(next)
    }
  }

  // A Japanese card's kana reading is a way to write it too; see productionVerdict.
  const verdict =
    card && producing
      ? productionVerdict(typed, card.front, card.lang === 'ja' ? card.reading : undefined)
      : 'wrong'

  /** The card as a post for the feed, or `null` when it cannot be one. */
  const ask = card ? echoAskParams(card, languages) : null

  /** When each grade brings the card back: the same function the server will run. */
  function delayMinutes(value: EchoGrade): number {
    return card ? scheduledDelayMinutes({ srs: parseSrs(card) }, value, new Date()) : 0
  }

  /** What the grade buttons say. */
  function intervalLabel(value: EchoGrade): string {
    return card ? compactDuration(t, delayMinutes(value)) : ''
  }

  /**
   * Opens the composer as an edit of this card: the sentence in it, and
   * *Pronunciation needed* already ticked. Everything can be changed there —
   * the words, the ask, a correction ask added — before anything is posted.
   *
   * It used to open the conversation the card came from, which made this the
   * one path out of Echo and back into a chat — and limited it to the cards
   * that had a chat behind them. A pack card, the one most likely to have no
   * recording, got nothing, and the ask depended on one person being willing.
   * The feed asks the same question of everybody.
   *
   * The card's id rides along so that `compose` can tell the card which post
   * it asked on; that link is what lets an answer come back here in one tap.
   */
  function postToFeed(params: EchoAskParams): void {
    track({ name: 'echo_ask_opened', properties: { kind: 'pronunciation', entry: 'session' } })
    router.push({ pathname: '/(app)/compose', params })
  }

  /**
   * Fixing the card in front of you, on the same edit screen the cards list
   * opens. Saving comes back here with the card redrawn as saved, and the
   * answer still up if it was.
   */
  const canEdit = card ? canEditInSession(card, { revealed, offline }) : false
  function edit(): void {
    if (!card) return
    router.push({ pathname: '/(app)/echo/edit', params: { id: card._id } })
  }

  const header = (
    <ScreenHeader title={t('echo.title')} onBack={() => goBackTo('/(app)/(tabs)/echo')} />
  )

  if (queue.isPending || deck === null) return <EchoSessionLoadingV3 />
  if (queue.isPending || deck === null) {
    return (
      <Screen fluid>
        {header}
        <View style={styles.loading}>
          <Skeleton height={220} />
        </View>
      </Screen>
    )
  }

  if (deck.length === 0) return <EchoSessionEmptyV3 />
  if (deck.length === 0) {
    return (
      <Screen fluid>
        {header}
        <EmptyState
          icon="repeat"
          title={t('echo.sessionEmptyTitle')}
          body={t('echo.sessionEmptyBody')}
        />
      </Screen>
    )
  }

  // Past the last card: what happened, and whether it was kept.
  if (!card) {
    return (
      <EchoDoneV3
        graded={graded}
        queue={queue}
        submit={submit}
        saved={saved}
        saveFailed={saveFailed}
        onRetry={() => void flush(graded)}
        scope={{ lang, partner }}
      />
    )
  }
  if (!card) {
    const remembered = graded.filter((entry) => entry.grade !== 'again').length
    return (
      <Screen fluid>
        {header}
        <View style={styles.done}>
          {/*
            The tab's tile, closing the loop the tab opened — in the neutral
            grey, not the yellow. Yellow in this app means "tappable, and the
            thing to press"; a yellow square that does nothing, above an
            outlined button that does, teaches the opposite. `gift.tsx` makes
            the same split: its tile is yellow only while it is the button.
          */}
          <View style={styles.doneTile}>
            <Feather name="check" size={72} color={colors.success} />
          </View>
          <Text style={styles.doneTitle}>{t('echo.doneTitle')}</Text>
          <View style={styles.counts}>
            <Count label={t('echo.doneReviewed')} value={graded.length} />
            <Count label={t('echo.doneRemembered')} value={remembered} />
            <Count label={t('echo.doneAgain')} value={graded.length - remembered} />
          </View>
          <Text style={styles.doneBody}>{t('echo.doneBody')}</Text>
          {saveFailed ? (
            <View style={styles.retry}>
              <Text style={styles.failed}>{t('echo.saveFailedBody')}</Text>
              <Button
                label={t('common.tryAgain')}
                variant="secondary"
                loading={submit.isPending}
                onPress={() => void flush(graded)}
              />
            </View>
          ) : (
            <Button
              label={t('common.done')}
              variant="secondary"
              onPress={() => goBackTo('/(app)/(tabs)/echo')}
              style={styles.doneAction}
            />
          )}
        </View>
      </Screen>
    )
  }

  return (
    <EchoSessionScreenV3
      deck={deck}
      index={index}
      card={card}
      producing={producing}
      revealed={revealed}
      typed={typed}
      onType={setTyped}
      verdict={verdict}
      autoplay={autoplay}
      onToggleAutoplay={toggleAutoplay}
      offline={offline}
      ask={ask}
      onPostToFeed={postToFeed}
      onEdit={canEdit ? edit : null}
      onReveal={reveal}
      onGrade={grade}
      intervalLabel={intervalLabel}
      delayMinutes={delayMinutes}
      keyboard={keyboard}
      cardRef={cardRef}
    />
  )
}

function Count({ label, value }: { label: string; value: number }) {
  const styles = useStyles()
  return (
    <View style={styles.count}>
      <Text style={styles.countValue}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  )
}

const useStyles = makeStyles(({ colors, font, spacing }) => ({
  loading: { padding: spacing.lg },
  done: {
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  doneTile: {
    alignItems: 'center',
    backgroundColor: colors.fill,
    // 40, as the tab's tile and the gift's.
    borderRadius: 40,
    height: 160,
    justifyContent: 'center',
    marginBottom: spacing.sm,
    width: 160,
  },
  doneTitle: { ...font.heading, color: colors.text },
  doneAction: { alignSelf: 'stretch' },
  // The tab's hairline strip, so the end of a session is drawn as the tab is.
  counts: {
    alignSelf: 'stretch',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
  count: { alignItems: 'center', flex: 1, gap: 2, paddingVertical: spacing.md },
  countValue: { ...font.heading, color: colors.text },
  countLabel: { color: colors.textFaint, fontSize: 13 },
  doneBody: { color: colors.textMuted, fontSize: 15, textAlign: 'center' },
  retry: { alignSelf: 'stretch', gap: spacing.sm },
  failed: { color: colors.danger, fontSize: 14, textAlign: 'center' },
}))
