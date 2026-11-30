import Feather from '@expo/vector-icons/Feather'
import {
  isServerRecord,
  canDeleteForEveryone,
  canEditMessage,
  translateTargetFor,
  attachmentsOf,
  isAudioContentType,
  MAX_ATTACHMENTS,
  MAX_VIDEO_SECONDS,
  type Media,
  DOUBLE_TAP_REACTION,
  MESSAGE_REACTIONS,
  PHRASE_EXAMPLE_MAX_LENGTH,
  PLAN_LIMITS,
  REPLY_PREVIEW_MAX_LENGTH,
  hasFeature,
  splitSentences,
  stripFormatting,
  webUrl,
  messageTranslationSchema,
  romanizationFor,
  type CallMedia,
  type MessageAsk,
  type MessageTranslation,
  type SendAward,
  TYPING_IDLE_MS,
  TYPING_TTL_MS,
  ERROR_CODES,
  MAX_SCHEDULED_PER_CONVERSATION,
  THEIR_MORNING_HOUR,
  viewOnceState,
} from '@langx/shared'
import { onlineManager, useQueryClient } from '@tanstack/react-query'
import {
  type NativeStackNavigationProp,
  router,
  useFocusEffect,
  useIsFocused,
  useNavigation,
} from 'expo-router'
import { useAudioPlayer } from 'expo-audio'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Linking,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import {
  keys,
  markConversationRead,
  uploadMessageMedia,
  useBlockUser,
  useCaptureEcho,
  useRemoveEcho,
  useConversation,
  useEffectiveTier,
  useConversationFlags,
  useMe,
  useMessages,
  useMessageWindow,
  usePinnedMessage,
  useTranslate,
  useSpeakMessage,
  useRomanizeMessage,
  useTranscribeMessage,
  useTestimonials,
  type ClearedUnread,
  type ConversationDto,
  type MessageDto,
} from '../api/queries'
import * as Clipboard from 'expo-clipboard'
import { track } from '../lib/analytics'
import { setActiveConversation } from '../lib/activeConversation'
import { useKeyboardInset } from '../hooks/useKeyboardInset'
import { PresenceLine } from '../components/PresenceLine'
import { ChatComposer } from '../components/ChatComposer'
import { ComposerHint } from '../components/ComposerHint'
import { useThreadCopilot } from '../components/copilot/useThreadCopilot'
import { LoadFailed } from '../components/LoadFailed'
import { MessageBubble } from '../components/MessageBubble'
import { MessagePartsSheet } from '../components/MessagePartsSheet'
import { ConversationPicker } from '../components/ConversationPicker'
import { WordLookup } from '../components/WordLookup'
import { PhotoViewer } from '../components/PhotoViewer'
import { ChatSearch } from '../components/ChatSearch'
import { AttachmentPreviewRow, type PendingAttachment } from '../components/AttachmentPreview'
import { MessageBubbleSkeleton } from '../components/skeletons/MessageBubbleSkeleton'
import { Avatar } from '../components/ui/Avatar'
import { Skeleton } from '../components/ui/Skeleton'
import { Screen } from '../components/ui/Screen'
import { useProfileCache, useProfileCacheStatus } from '../hooks/useProfileCache'
import { useReviewPrompt } from '../hooks/useReviewPrompt'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import { chooseAlert, confirmAlert, showAlert } from '../lib/alert'
import { emitWithAck, emitWithAward, getSocket, onSocket } from '../lib/socket'
import { streakShareText } from '../lib/shareText'
import { threadRewards, type ThreadReward } from '../lib/threadRewards'
import { typingIndicator } from '../lib/typingIndicator'
import {
  addUnsent,
  failedSend,
  mergeUnsent,
  newClientId,
  removeUnsent,
  retireDelivered,
  type UnsentMessage,
} from '../lib/unsentMessages'
import { loadUnsent, saveUnsent } from '../lib/unsentStore'
import {
  addOutgoing,
  isOutgoingId,
  outgoingId,
  removeOutgoing,
  retireArrived,
  type OutgoingMessage,
} from '../lib/outgoingMessages'
import { useAppConfig } from '../hooks/useAppConfig'
import { ensurePlaybackAudioMode } from '../lib/audioSession'
import { speechLanguageFor } from '../lib/speechLanguage'
import { errorCodeOf } from '../lib/errors'
import { listState } from '../lib/listState'
import { startersDue } from '../lib/conversationStarters'
import { messageActionsFor, unsentActionsFor } from '../lib/messageActions'
import { callAvailability, meetingCallOpen } from '../lib/calls/callGate'
import { CallMenu } from '../components/calls/CallMenu'
import { callRowLabel, closingLine } from '../lib/calls/callLabels'
import { CallRefusal, engineSupported, placeCall } from '../lib/calls/session'
import { meetingClock } from '../lib/meetingClock'
import { messagePreviewKey } from '../lib/messagePreview'
import { openMessageMenu, type AnchorRect, type MessageMenuRequest } from '../lib/messageMenu'
import { goBackTo, openProfile } from '../lib/navigation'
import {
  chatVoiceLimitText,
  isTranslationFairUse,
  offersPlansAtTranslationLimit,
  translationQuotaText,
} from '../lib/limitCopy'
import { openPaywall } from '../lib/paywall'
import { lookupWords, wordCardLang } from '../lib/wordLookup'
import { pickMediaAssets, type PickSource } from '../lib/pickMediaAsset'
import {
  captureLocation,
  geocodePlace,
  reportLocationFailure,
  type LocationResult,
} from '../lib/location'
import { placeLabel, type GeocodedAddress } from '../lib/sharedLocation'
import { validatePickedAssets, type PickRefusal, type PickedMedia } from '../lib/pickedAssets'
import { readDroppedFiles } from '../lib/droppedFiles'
import { PendingMediaBubble } from '../components/PendingMediaBubble'
import { UnsentRowV3 } from '../components/thread/UnsentRowV3'
import {
  ScheduledMessageRows,
  useScheduleMessage,
  useScheduledMessages,
} from '../components/ScheduledMessages'
import { ScheduleTimeSheet } from '../components/ScheduleTimeSheet'
import { TestimonialSheet } from '../components/testimonials/TestimonialSheet'
import { ThreadTestimonialCard } from '../components/testimonials/ThreadTestimonialCard'
import { FirstReplyCard } from '../components/FirstReplyCard'
import { ArrivalEntrance } from '../components/thread/ArrivalEntrance'
import { DiscardUnsentButton } from '../components/DiscardUnsentButton'
import {
  addPending,
  advancePending,
  expirePending,
  newPendingId,
  removePending,
  updatePending,
  type PendingMedia,
} from '../lib/pendingMedia'
import {
  UPLOAD_START,
  advanceUpload,
  uploadFailed,
  uploadSent,
  type UploadProgress,
} from '../lib/uploadProgress'
import { nextTypingSignal, TYPING_IDLE } from '../lib/typingSignal'
import { saveMediaToDevice } from '../lib/saveMedia'
import { shareLink } from '../lib/share'
import { ShareCardSheet, type ShareCardRequest } from '../components/ShareCardSheet'
import { addMeetingToCalendar } from '../lib/addToCalendar'
import { showToast } from '../lib/toast'
import { onSnap } from '../lib/snapOutbox'
import { withoutViewOnceFallback } from '../lib/viewOnce'
import { appendIncomingMessage, messagesNewestFirst, patchThread } from '../lib/messageCache'
import { createArrivals } from '../lib/arrivals'
import { dayLabel, messageRows, rowKeyOf, type MessageRow } from '../lib/messageGroups'
import { useDisplayNames, useLocale, useT } from '../i18n'
import { openStoreReview } from '../lib/storeListing'
import { planJump } from '../lib/messageJump'
import { makeStyles, useTheme } from '../lib/theme'
import { useScreenInteractive } from '../hooks/useScreenInteractive'
import { useReduceMotion } from '../hooks/useReduceMotion'
import { flushPendingRead } from '../hooks/useSocket'
import { EASE_OUT } from '../lib/theme/motionAnimated'
import { DURATION } from '../lib/theme/motionValues'
import { useWebFileDrop } from '../hooks/useWebFileDrop'
import { CountryFlag } from '../components/CountryFlag'
import { OfficialMark } from '../components/OfficialMark'
import { WebTitle } from '../components/WebTitle'
import { ComposerV3, type LatestActions } from '../components/thread/ComposerV3'
import { WithRewardChips } from '../components/thread/RewardChipV3'
import { EmojiBurstV3, type Burst } from '../components/thread/EmojiBurstV3'
import { burstEmoji, drawsAsHero, shouldPlayBurst, type BurstTrigger } from '../lib/emojiBurst'
import { ThreadHeaderV3 } from '../components/thread/ThreadHeaderV3'
import { useV3Home } from '../hooks/useV3Home'
import { useKeyboardUp } from '../hooks/useKeyboardUp'
import { partnerHueFor } from '../lib/theme/partnerHue'
import { latestToActOn } from '../lib/latestToActOn'
import { keepIdentity } from '../lib/stableMessages'
import { PinnedStripV3, type PinnedStripContent } from '../components/thread/PinnedStripV3'
import { pinnedAuthor, pinnedLine } from '../lib/pinnedStrip'

export interface ChatScreenProps {
  conversationId: string
  /**
   * The single entry point for "open this thread at that message": a tapped
   * quote uses it, and so will the pinned banner and the starred list.
   */
  at?: string
  /** The thread is taking `chat/new`'s place; see the effect below. */
  inPlace?: string
  /** Arms the composer for a request. Echo's "ask them to say it" sends this. */
  ask?: string
  /** Seeds the composer. The sentence being asked about, from a card. */
  draft?: string
  /** Places a call once the thread knows whether it may: "Call Maria on LangX". */
  call?: string
  /**
   * Drawn beside the conversation list rather than pushed over it.
   *
   * Two things follow, and nothing else does: there is no back arrow, because
   * the list this would go back to is on screen, and the stack's animation is
   * left alone, because no push happened.
   */
  embedded?: boolean
  /**
   * How the panel closes itself. Only the embedded screen has one: the pushed
   * one goes back, and there is nothing to go back to from a panel.
   */
  onClose?: () => void
}

export function ChatScreen({
  conversationId,
  at,
  inPlace,
  ask: askParam,
  draft: draftParam,
  call: callParam,
  embedded = false,
  onClose,
}: ChatScreenProps) {
  /*
   * Not a screen when it is a panel: `useObserve` attributes its mark to the
   * route it is rendered under, which here would be the chats tab — a screen
   * that already marked itself interactive when the list drew.
   */
  useScreenInteractive(!embedded)
  const { colors, v3 } = useTheme()
  /**
   * The redesign's header band and composer, behind `flags.v3Home` like the
   * rest of v3 and read once per launch with it. Slice 1 of the thread: the
   * messages, the corrections and the list itself keep the current look.
   */
  const v3Thread = useV3Home()
  /**
   * The v3 thread folds its band and its chips while a soft keyboard is up
   * — on a small phone they left a sliver of the thread above it. The field's
   * focus is what tells a phone browser the keyboard is there.
   */
  const [fieldFocused, setFieldFocused] = useState(false)
  const keyboardUp = useKeyboardUp(v3Thread, fieldFocused)
  /**
   * The v3 thread's reward chips, by the id of the message that earned them:
   * what the server's ack said this screen's own sends paid, kept for as long
   * as the screen is open and never anywhere else (see `RewardChipV3`).
   */
  const [rewards, setRewards] = useState<
    Readonly<Record<string, { chips: ThreadReward[]; at: number }>>
  >({})
  /**
   * The message whose streak milestone the thread is celebrating, if any —
   * one at a time: a newer milestone takes over, an older one folds back
   * into its chip, and ✕ folds it too (see `ThreadCelebrationV3`).
   */
  const [celebrating, setCelebrating] = useState<string | null>(null)
  /** The streak card the celebration's Share asked for, on its way to the sheet. */
  const [streakCard, setStreakCard] = useState<ShareCardRequest | null>(null)
  function noteAward(
    messageId: string,
    award: SendAward | undefined,
    kind: 'message' | 'correction',
  ): void {
    if (!v3Thread) return
    const chips = threadRewards(award, kind)
    if (chips.length === 0) return
    setRewards((all) => ({ ...all, [messageId]: { chips, at: Date.now() } }))
    if (chips.some((chip) => chip.kind === 'streak')) setCelebrating(messageId)
  }
  const styles = useStyles()
  const rowsV3 = useRowStylesV3()
  const v3Styles = useThreadV3Styles()
  const t = useT()
  const names = useDisplayNames()
  const { locale, isRtl } = useLocale()

  /*
   * The stack reads a screen's `animation` for its pop as well as its push.
   * The layout enters this screen without one when it is taking `chat/new`'s
   * place (`inPlace`); left like that, the swipe back would cut rather than
   * slide. Put back from here, after the mount the native stack has already
   * pushed without animating, so only the entrance is silent.
   */
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>()
  const reduceMotion = useReduceMotion()
  useEffect(() => {
    // Under reduced motion the pop is a cut too, as every other push is then.
    if (inPlace && !embedded) {
      navigation.setOptions({ animation: reduceMotion ? 'none' : 'slide_from_right' })
    }
  }, [inPlace, embedded, navigation, reduceMotion])
  const me = useMe()
  const queryClient = useQueryClient()
  const messages = useMessages(conversationId)

  const [draft, setDraft] = useState('')
  /** Sends in flight, drawn in the thread before the server has answered. */
  const [outgoing, setOutgoing] = useState<OutgoingMessage[]>([])
  const [unsent, setUnsent] = useState<UnsentMessage[]>([])
  /**
   * Unsent rows whose retry is out. Only the v3 row draws it — "Sending" in
   * place of the red line — so a tap that is being answered does not look
   * like a tap that did nothing.
   */
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(() => new Set())
  /**
   * And back out of the device, because until this the rows lived exactly as
   * long as the screen did. Somebody who types a sentence in a tunnel and goes
   * back to the chat list to see whether anything else arrived was throwing
   * away the only copy of it — the composer is empty by then.
   *
   * Nothing is written back before the read has landed: saving the empty
   * initial state would wipe what this is here to keep.
   */
  const [unsentHydrated, setUnsentHydrated] = useState(false)
  // Whose rows: the stored record is the device's, and both people in a
  // conversation share its id — see `unsentKey`.
  const myId = me.data?._id
  useEffect(() => {
    if (!myId) return
    let cancelled = false
    void loadUnsent(myId, conversationId).then((stored) => {
      if (cancelled) return
      if (stored.length > 0) setUnsent((list) => mergeUnsent(list, stored))
      setUnsentHydrated(true)
    })
    return () => {
      cancelled = true
    }
  }, [myId, conversationId])
  useEffect(() => {
    if (!unsentHydrated || !myId) return
    void saveUnsent(myId, conversationId, unsent)
  }, [myId, conversationId, unsent, unsentHydrated])
  const [correcting, setCorrecting] = useState<MessageDto | null>(null)
  /**
   * What this message asks the other person for, once it is sent.
   *
   * Exclusive with a reply rather than combined: both answer "what is this
   * message", and a banner that names one while the send applies the other
   * is the kind of quiet disagreement this composer already avoids for
   * edit, correct and reply.
   */
  const [asking, setAsking] = useState<MessageAsk | null>(null)
  /*
   * Arrived asking. An Echo card with no recording links here so a forgotten
   * sentence becomes a reason to write to somebody — which, in a cold start,
   * is the direction that matters.
   *
   * Once, on mount: re-applying it would fight whatever the person typed next.
   */
  const armed = useRef(false)
  useEffect(() => {
    if (armed.current || askParam !== 'pronunciation') return
    armed.current = true
    setAsking('pronunciation')
    if (draftParam) setDraft(draftParam)
  }, [askParam, draftParam])
  /**
   * Send this one in their language too.
   *
   * A mode rather than a one-shot, because the person who needs it needs it
   * for the whole conversation, not for one sentence — and it turns itself
   * off the moment there is nothing to translate into.
   */
  const [sendTranslated, setSendTranslated] = useState(false)
  /** "Pick a time" is open, from a long press on send. */
  const [pickingSendTime, setPickingSendTime] = useState(false)
  const scheduleMessage = useScheduleMessage(conversationId)
  const [partnerTyping, setPartnerTyping] = useState(false)
  // Keyed by message id: a translation replaces nothing, it sits under the
  // original so the learner can compare the two.
  const [translations, setTranslations] = useState<Record<string, string>>({})
  const [translating, setTranslating] = useState<string | null>(null)
  /**
   * The same message in Latin letters, by message id, under the bubble the way
   * a translation is. Worked out on this device from rules in `@langx/shared`,
   * so there is nothing to keep: opening the thread again and asking again
   * costs a few microseconds and no request.
   */
  const [romanizations, setRomanizations] = useState<Record<string, string>>({})
  const [romanizing, setRomanizing] = useState<string | null>(null)
  /**
   * Readings, by message id, and only for as long as this screen is open.
   *
   * The same reasoning as `translations` above, and the same as the comment on
   * `Message.translation` server-side: a translation somebody *sent* is theirs
   * and both people see it, while one taken from the menu is a single reader's
   * private view of somebody else's sentence. A machine reading asked for by
   * one reader is unambiguously the second kind. Nothing is lost by not
   * keeping it — the file itself is cached on the server under a hash of the
   * text, so playing it again from another device costs nothing either.
   */
  const [speech, setSpeech] = useState<Record<string, string>>({})
  const [speaking, setSpeaking] = useState<string | null>(null)
  /**
   * Voice notes shown as text, by message id — only the ones this reader asked
   * to see. The words themselves are kept on the note by the server once
   * anybody has asked, so this is what is *shown*, not what is known: a note
   * that arrives already written out still waits for its "Show text" tap,
   * because somebody practising their listening has not asked to read it.
   */
  const [transcripts, setTranscripts] = useState<Record<string, string>>({})
  const [transcribing, setTranscribing] = useState<string | null>(null)
  const listRef = useRef<FlatList<MessageRow>>(null)
  /**
   * The newest message at the moment the reader scrolled away from the bottom,
   * or null while they are still there. It doubles as the jump button's
   * visibility and, via its position in `items`, as the count on it.
   */
  const [awayFrom, setAwayFrom] = useState<string | null>(null)
  /**
   * What was unread when this visit began, for the "New messages" line. Set
   * by the read on focus and dropped on blur, so the line lasts exactly as
   * long as the visit: this screen stays mounted after the reader leaves, and
   * a line kept past that would greet them on their next visit above messages
   * they had already read. Keyed by thread because the same mounted screen is
   * handed a different `conversationId` when another chat is opened.
   */
  const [unreadAtOpen, setUnreadAtOpen] = useState<
    (ClearedUnread & { conversationId: string }) | null
  >(null)
  const [replyingTo, setReplyingTo] = useState<MessageDto | null>(null)
  /**
   * The pronunciation ask the recorder was opened to answer.
   *
   * Trusted only while the quote still points at the same message, which is
   * what `answersAskId` below works out. Clearing the banner or quoting
   * something else takes the claim with it, so none of the six places that
   * reset `replyingTo` has to remember this one exists.
   */
  const [answeringAskId, setAnsweringAskId] = useState<string | null>(null)
  /**
   * The one sentence a reply or a correction is about, when it is not the
   * whole message — picked in `MessagePartsSheet`.
   *
   * Trusted only while the reply or the correction still points at the
   * message it came from, like `answeringAskId` above, and dropped once
   * neither is open, so a later reply to the same message does not inherit
   * it from one that was cancelled.
   */
  const [part, setPart] = useState<{ messageId: string; text: string } | null>(null)
  useEffect(() => {
    if (!replyingTo && !correcting) setPart(null)
  }, [replyingTo, correcting])
  const replyQuote = replyingTo && part?.messageId === replyingTo._id ? part.text : undefined
  const correctingPart = correcting && part?.messageId === correcting._id ? part.text : undefined
  /** The message whose sentences are on offer, and what choosing one does. */
  const [choosingPart, setChoosingPart] = useState<{
    message: MessageDto
    mode: 'reply' | 'correct'
  } | null>(null)
  /** The message whose words are on offer, and the one being looked up. */
  const [lookingUp, setLookingUp] = useState<{
    message: MessageDto
    word: string | null
  } | null>(null)
  const [editing, setEditing] = useState<MessageDto | null>(null)
  /** The message on its way to another thread, while the picker is open. */
  const [forwarding, setForwarding] = useState<MessageDto | null>(null)
  /**
   * The message a jump is centred on, or null while the live thread is showing.
   *
   * The window is a *separate* cache rather than the live query paged in both
   * directions — see `useMessageWindow`. Which one is on screen is the only
   * difference between the two modes.
   */
  const [jumpAnchor, setJumpAnchor] = useState<string | null>(at ?? null)
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const translateApi = useTranslate()
  const captureEcho = useCaptureEcho()
  const removeEchoApi = useRemoveEcho()
  const keyboardInset = useKeyboardInset()
  const block = useBlockUser()
  // For the header menu's pin — the message window does not carry the flags.
  const conversation = useConversation(conversationId)
  const flags = useConversationFlags()
  const recorder = useVoiceRecorder()
  const review = useReviewPrompt()
  /** Only for the pill's dress: white ground and accent ring while it has focus. */
  const [sendingMedia, setSendingMedia] = useState(false)
  /**
   * Between choosing "Share location" and its sheet: the fix and the place
   * name, up to a dozen seconds indoors. The "+" turns into a spinner and
   * stops taking presses, so the wait is visible and a second tap cannot start
   * a second fix whose sheet would queue behind the first.
   */
  const [locating, setLocating] = useState(false)
  /**
   * Picked, and waiting for the send button.
   *
   * Chat used to upload the moment you picked, on the grounds that in a thread
   * picking *is* sending. It is not: it is choosing, and the two questions
   * somebody asks straight afterwards — which photo, and how do I take it back
   * — had no answer at all. These sit above the composer as thumbnails with a
   * cross, and go up when the message does, which also means a caption can be
   * typed for them first. The rows below with a progress bar are the *next*
   * state, after the send.
   */
  const [pendingMedia, setPendingMedia] = useState<PendingAttachment[]>([])
  /*
   * The viewer is opened by a bubble and owned by the thread. Inside the
   * bubble it would be unmounted by the same virtualisation that recycles the
   * row, and a picture would close itself as its bubble scrolled away.
   *
   * One url rather than the thread's whole photo history: only the loaded
   * pages could be collected, so the arrows would page through however much of
   * the conversation happened to be in memory — a different set every time,
   * for no reason the reader can see.
   */
  /**
   * The viewer's contents and where it opened, rather than one URL: a message
   * can carry six attachments now, and arriving in the viewer on the tile that
   * was tapped is the difference between paging and hunting.
   */
  const [viewing, setViewing] = useState<{ items: Media[]; index: number } | null>(null)
  const [searching, setSearching] = useState(false)
  const [pending, setPending] = useState<PendingMedia[]>([])

  /*
   * An ack that never arrives would otherwise leave a bubble uploading for as
   * long as the screen stays open: media messages carry no `clientId`, so the
   * echoed message cannot be matched back to the attempt that made it.
   */
  useEffect(() => {
    if (pending.length === 0) return
    const timer = setInterval(() => setPending((list) => expirePending(list, new Date())), 5000)
    return () => clearInterval(timer)
  }, [pending.length])
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const windowed = useMessageWindow(conversationId, jumpAnchor)
  // One of the two, never a merge of them: a window that has not paged to the
  // tail describes a different slice of the thread than the live query does.
  const thread = jumpAnchor ? windowed : messages

  /*
   * In the v3 thread each message stays the same object until it changes
   * (`keepIdentity`), so a refetch after a message lands renders that one
   * row rather than every bubble on screen.
   */
  const lastById = useRef<ReadonlyMap<string, MessageDto>>(new Map())
  const items = useMemo(() => {
    const fresh = messagesNewestFirst(thread.data)
    if (!v3Thread) return fresh
    const kept = keepIdentity(lastById.current, fresh)
    lastById.current = kept.byId
    return kept.items
  }, [thread.data, v3Thread])
  /*
   * Your own sends, drawn before the server has answered. Newest first like
   * `items`, and ahead of them: the inverted list puts index 0 nearest the
   * composer, which is where a sentence just typed belongs. `senderId` is the
   * viewer, so `isMine` and the tail rule treat the row as one of theirs, and
   * the id carries a prefix so the row's actions know to wait for the echo.
   */
  const viewerId = me.data?._id
  const threadItems = useMemo<MessageDto[]>(() => {
    if (!viewerId || outgoing.length === 0) return items
    /*
     * A stand-in whose echo is already in `items` is dropped here, in the same
     * render the echo arrives in. The effect below retires it from state too,
     * but only after a commit — and for that one frame the thread painted the
     * sentence twice.
     */
    const waiting = retireArrived(
      outgoing,
      items.map((message) => message.clientId),
    )
    if (waiting.length === 0) return items
    const standIns: MessageDto[] = waiting.map((message) => ({
      _id: outgoingId(message.clientId),
      conversationId,
      senderId: viewerId,
      type: 'text',
      body: message.body,
      clientId: message.clientId,
      createdAt: message.sentAt,
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      ...(message.ask ? { ask: message.ask } : {}),
    }))
    return [...standIns, ...items]
  }, [items, outgoing, viewerId, conversationId])
  const unreadMark = useMemo(
    () =>
      unreadAtOpen?.conversationId === conversationId && viewerId
        ? { count: unreadAtOpen.count, until: unreadAtOpen.until, viewerId }
        : undefined,
    [unreadAtOpen, conversationId, viewerId],
  )
  const rows = useMemo(() => messageRows(threadItems, unreadMark), [threadItems, unreadMark])
  /*
   * The newest message row as of the last commit. Only a row drawn ahead of
   * it — newer than anything already on screen — may play its entrance:
   * history loading behind it never does, and on mount nothing is ahead of
   * anything, so a thread opened or reopened is simply there.
   */
  const newestSeen = useRef<string | null>(null)
  const newestKey = rows.find((row) => row.kind === 'message')?.key ?? null
  useEffect(() => {
    newestSeen.current = newestKey
  }, [newestKey])
  const seenAt =
    newestSeen.current === null ? 0 : rows.findIndex((row) => row.key === newestSeen.current)
  // Through a ref so the list's renderItem does not change with every
  // message for it; the row reads it as it renders, which is the moment that
  // matters.
  const aheadOfSeen = useRef(0)
  aheadOfSeen.current = Math.max(0, seenAt)
  /*
   * The newest call's row, which alone offers to call again. Every row
   * offering it turned a thread of six calls into six identical links, and
   * the newest is the only one anybody means.
   */
  const newestCallId = useMemo(() => {
    for (const row of rows) {
      if (row.kind === 'message' && row.message.type === 'call') return row.message._id
    }
    return null
  }, [rows])

  /**
   * A send whose ack was lost still left an unsent row, and the message may
   * have arrived anyway — the thread would then show the same sentence twice.
   * The server echoes `clientId` back to its author so the duplicate can go.
   */
  useEffect(() => {
    setUnsent((list) =>
      retireDelivered(
        list,
        items.map((message) => message.clientId),
      ),
    )
  }, [items])
  // The same retirement for the stand-ins: the echo carries the `clientId`,
  // and whichever of ack and echo arrives first removes the row.
  useEffect(() => {
    setOutgoing((list) =>
      retireArrived(
        list,
        items.map((message) => message.clientId),
      ),
    )
  }, [items])
  // Newest first, so the anchor's index *is* how many arrived while away.
  const missed = awayFrom
    ? Math.max(
        0,
        items.findIndex((m) => String(m._id) === awayFrom),
      )
    : 0
  const pinned = thread.data?.pages[0]?.pinned ?? null
  const state = listState({
    isPending: thread.isPending,
    isError: thread.isError,
    itemCount: items.length,
    isPaused: thread.fetchStatus === 'paused',
  })
  // From the participant list, not from the messages: a thread nobody has
  // replied to yet contains only my own sends, and reading the partner off
  // those leaves the header with no name and no avatar.
  // Optional on `participants` too: the response is a bare cast, so an API
  // older than this field would throw here rather than fall back.
  //
  // Two sources, because the messages arrive last. `useConversation` seeds
  // itself from the chat list's cache, so somebody arriving from that list
  // knows the partner on the first render and never sees a placeholder;
  // the two answers are the same participant list, so whichever is in first
  // wins.
  const partnerId =
    messages.data?.pages[0]?.participants?.find((p) => p !== me.data?._id) ??
    conversation.data?.participants.find((p) => p !== me.data?._id) ??
    ''
  /*
   * How many more messages before an attachment is allowed here. Read off the
   * live page, which `appendIncomingMessage` counts down, so the camera comes
   * back on the message that unlocked it rather than on the next refetch.
   *
   * Disabled rather than hidden. A control that vanishes teaches nothing, and
   * the whole value of this rule is that people know it is there.
   */
  /**
   * One player for the whole thread, reused for every reading.
   *
   * Not one per bubble: `useAudioPlayer` is a hook, so a player per message
   * would mean a hook per row in a virtualised list. `MediaBubble` already
   * owns one per voice note, and those are the person's own recordings.
   */
  const player = useAudioPlayer(null)
  const speakMessageApi = useSpeakMessage()
  const romanizeApi = useRomanizeMessage()
  const transcribeApi = useTranscribeMessage()
  /** Some deployments have no voice service at all; then there is no row. */
  const voiceService = useAppConfig().data?.voiceService === true
  /** Nor a transcript service; then no voice note offers its text. */
  const transcriptService = useAppConfig().data?.transcriptService === true
  const mediaLockedFor = messages.data?.pages[0]?.mediaLockedFor ?? 0
  const partners = useProfileCache(partnerId ? [partnerId] : [])
  const partner = partners[partnerId]
  /*
   * The v3 strip's pinned message. Usually in the loaded pages; a pin weeks
   * back is fetched on its own, one row, and only while it is missing from
   * the thread. Undefined while that is on its way, null when it came back
   * gone.
   */
  const pinnedId = pinned?.messageId ?? null
  const pinnedInThread = useMemo(
    () => (pinnedId ? items.find((m) => m._id === pinnedId) : undefined),
    [items, pinnedId],
  )
  const pinnedLookup = usePinnedMessage(
    conversationId,
    v3Thread && pinnedId && !pinnedInThread ? pinnedId : null,
  )
  const pinnedMessage = pinnedInThread ?? (pinnedId ? pinnedLookup.data : undefined)
  const pinnedPartnerName = partner?.displayName
  const pinStrip = useMemo<PinnedStripContent | null>(() => {
    if (!v3Thread || !pinnedId) return null
    const author = pinnedAuthor(pinnedMessage, viewerId, pinnedPartnerName)
    const line = pinnedLine(pinnedMessage)
    const words = 'text' in line ? line.text : t(line.key)
    return {
      messageId: pinnedId,
      label: t('chat.pinnedMessage'),
      line: author
        ? t('chat.pinnedPreview', {
            name: 'text' in author ? author.text : t(author.key),
            text: words,
          })
        : words,
    }
  }, [v3Thread, pinnedId, pinnedMessage, viewerId, pinnedPartnerName, t])
  /**
   * A channel — `@langx` — rather than somebody to talk to.
   *
   * One fact, read in four places below through `readOnly`: there is no
   * composer, no reaction strip, no swipe to reply, and the menu drops every
   * row that would send something. They used to be offered and then quietly
   * do nothing, because the mode banner they fill lives inside the composer
   * that is not drawn and the API answers 403 to anything addressed here.
   *
   * False while the profile loads, which is the same window in which the
   * composer is drawn for a channel — one wrong frame, and the alternative is
   * a thread that starts out looking read-only for everybody.
   */
  const channel = partner?.official === true && partner.acceptsMessages === false
  /**
   * A suspended account takes no messages either — the API refuses them with
   * `RECIPIENT_SUSPENDED` — so its thread reads the way a channel's does:
   * everything that would send is gone, and a line under the history says
   * why. The history itself stays; it is what somebody opening this came for.
   */
  /**
   * What the server last said when it refused a send here, kept for this
   * thread. The profile is the usual source and normally catches up once
   * `recheckPartner` reads it again — but a purged account has no profile to
   * read (404, the same answer a block gets, so a 404 alone proves nothing),
   * and the refusal is then the only word there is. It is safe to believe:
   * both codes are only sent after the block check has passed.
   */
  const [refusal, setRefusal] = useState<{
    conversationId: string
    code: 'RECIPIENT_SUSPENDED' | 'RECIPIENT_DELETED'
    at: number
  } | null>(null)
  /*
   * Until the profile is read again after it: then the profile is the newer
   * word — somebody who signed back in inside the grace period, or whose
   * suspension ended. A purged account's read fails, which moves nothing, so
   * the refusal stands for it. Read off the cache during render; the profile
   * query above is what re-renders this when the answer lands.
   */
  const profileReadAt = queryClient.getQueryState(keys.profile(partnerId))?.dataUpdatedAt ?? 0
  const refusedAs =
    refusal?.conversationId === conversationId && profileReadAt <= refusal.at ? refusal.code : null
  const suspended = partner?.accountStatus === 'suspended' || refusedAs === 'RECIPIENT_SUSPENDED'
  /**
   * Nor does a deleted one — `RECIPIENT_DELETED` — with its own line. It used
   * to keep its composer, and a message to somebody who had left showed
   * "Sent" under it and never an answer.
   */
  const deleted = partner?.accountStatus === 'deleted' || refusedAs === 'RECIPIENT_DELETED'
  /** Nothing sent from here would arrive. The one fact the four places below read. */
  const readOnly = channel || suspended || deleted
  /** What the header says in place of presence — the refusal included. */
  const partnerStatus = deleted ? 'deleted' : suspended ? 'suspended' : partner?.accountStatus
  /**
   * Copilot, on the v3 thread only: the button beside send, its card, and
   * Explain in the long-press menu. Off for everybody the server has not
   * said yes to, and with `flags.v3Home` off it asks nothing at all.
   */
  const copilot = useThreadCopilot({
    enabled: v3Thread && !readOnly,
    conversationId,
    draft,
    correcting: correcting !== null,
    learning: me.data?.learning,
    partnerNative: partner?.nativeLanguages,
    items: jumpAnchor === null ? threadItems : undefined,
    viewerId,
    composerBusy:
      editing !== null ||
      replyingTo !== null ||
      recorder.isRecording ||
      pendingMedia.length > 0 ||
      unsent.length > 0,
    onUse: onChangeDraft,
  })
  /**
   * Whether this thread offers a call, and whether pressing the button places
   * one or explains the gate — see `callAvailability`. The gate is the photo
   * gate's own number: the same messages unlock both.
   */
  const appConfig = useAppConfig()
  const callService = appConfig.data?.callService === true
  const callGate = callAvailability({
    callService,
    engineSupported: engineSupported(),
    readOnly,
    // The thread's first page as well as the profile: until it is in, the
    // gate's number reads 0, and a locked thread would draw as an open one.
    partnerKnown: partner !== undefined && messages.data !== undefined,
    partnerAcceptsCalls: partner?.acceptsCalls !== false,
    viewerRefusesCalls: me.data?.privacy.refuseCalls === true,
    lockedFor: mediaLockedFor,
  })
  /**
   * Whether this pair may review each other, off the thread's first page —
   * two booleans and never the counts behind them. Until `unlocked` nothing
   * in this screen so much as hints that reviews exist.
   */
  const testimonial = messages.data?.pages[0]?.testimonial
  const reviewOpen = testimonial?.unlocked === true && !!partner && !readOnly
  const [reviewing, setReviewing] = useState(false)
  /** Published from this screen: the card becomes a confirmation, not a gap. */
  const [reviewedHere, setReviewedHere] = useState(false)
  // Only fetched once there is something to edit, for the text to open on.
  const partnerReviews = useTestimonials(reviewOpen && testimonial.written ? partner.handle : '')
  const myReview = partnerReviews.data?.pages[0]?.mine?.body ?? null
  /**
   * Which language to send a translation in: the reader's, not the writer's.
   *
   * `translateTargetFor` is the same rule the Translate action uses, pointed
   * the other way — their first native language with a written form.
   * `undefined` means there is none, and the row is not offered.
   */
  /** Reading a translation is free; sending one is Pro. See `PLAN_LIMITS`. */
  const canSendTranslation = hasFeature(useEffectiveTier(), 'sendTranslation')
  /** A refused translation never sells to a Pro account: it has the lot. */
  const plansAtTranslationLimit = offersPlansAtTranslationLimit(useEffectiveTier())
  const translateInto = partner
    ? translateTargetFor({ nativeLanguages: partner.nativeLanguages })
    : undefined
  // "Not yet" and "never" draw differently: a placeholder while the profile
  // loads, the generic title only for an account that is really gone.
  //
  // Including the window before anybody knows who the partner *is*. The
  // profile query cannot report "pending" for an id nobody has yet, so while
  // both sources are still loading this used to fall through to the "never"
  // branch — a `?` avatar and the word "Chat", which reads as a real header
  // with the wrong content. An error leaves `isPending` false, so the generic
  // title still stands for a thread whose partner really cannot be resolved.
  /*
   * The browser tab carries the partner's name while this thread is the one
   * in front. Gated on focus because the screen outlives it — it stays
   * mounted under whatever is pushed over it, and inside a tab that is not
   * showing — and a mounted title is a title, seen or not.
   */
  const focused = useIsFocused()
  const partnerLoading =
    useProfileCacheStatus(partnerId ? [partnerId] : [])[partnerId] === 'pending' ||
    (!partnerId && (messages.isPending || conversation.isPending))

  /**
   * Opening the thread is the read receipt — and *focusing* it, not mounting
   * it. This screen is a hidden tab route, so it stays mounted after the user
   * navigates away: on mount alone, coming back to a thread already open
   * posted nothing, and the app went on believing this conversation was being
   * read for the rest of the session.
   *
   * Which also matters to the in-app banner: `activeConversation` is what
   * stops a message buzzing at somebody who is looking straight at it.
   */
  useFocusEffect(
    useCallback(() => {
      if (!conversationId) return
      let left = false
      setActiveConversation(conversationId)
      /*
       * The count for the "New messages" line comes back from this read rather
       * than from the chat list's cache: the list is last session's on a cold
       * start from a push, and a push is how most threads with something
       * unread get opened. Only this call's answer is kept — the reads
       * `useSocket` posts for messages landing while the thread is open are
       * not news, and must not draw a line of their own.
       */
      void markConversationRead(conversationId, queryClient).then((cleared) => {
        if (!left && cleared) setUnreadAtOpen({ ...cleared, conversationId })
      })
      return () => {
        left = true
        // Before the thread stops being the open one: a read still waiting out
        // a burst covers what was on screen, and nothing after.
        flushPendingRead(conversationId)
        setActiveConversation(null)
        setUnreadAtOpen(null)
      }
    }, [conversationId, queryClient]),
  )

  /**
   * The v3 thread's emoji burst: a message that is one to three emoji showers
   * copies of them over the screen (`EmojiBurstV3`). Played by events — this
   * screen's send, the partner's message pushed over the socket, a tap on the
   * big emoji — and never by the list drawing a row, which is what keeps it
   * from replaying as history loads, scrolls or re-renders. The rules are in
   * `shouldPlayBurst`; the refs let the socket listener read them now rather
   * than as they were when it was attached.
   */
  const myIdRef = useRef(me.data?._id)
  myIdRef.current = me.data?._id
  const [burst, setBurst] = useState<Burst | null>(null)
  const burstPlaying = useRef(false)
  const burstPlayed = useRef(new Set<string>())
  const playBurst = useRef<
    (
      trigger: BurstTrigger,
      message: { body: string; hero: boolean; id?: string; seed?: string; ageMs?: number },
    ) => void
  >(() => undefined)
  playBurst.current = (trigger, { body, hero, id, seed, ageMs }) => {
    const play = shouldPlayBurst({
      trigger,
      body,
      hero,
      v3: v3Thread,
      reduceMotion,
      focused,
      playing: burstPlaying.current,
      played: id !== undefined && burstPlayed.current.has(id),
      ...(ageMs !== undefined ? { ageMs } : {}),
    })
    const emoji = burstEmoji(body)
    if (!play || emoji.length === 0) return
    if (id !== undefined) burstPlayed.current.add(id)
    burstPlaying.current = true
    // Seeded by the message, so a tap replays the shower its first play drew.
    setBurst({ emoji, seed: seed ?? id ?? body, key: Date.now() })
  }
  const endBurst = useCallback(() => {
    burstPlaying.current = false
    setBurst(null)
  }, [])
  // Stable, so the memoised bubbles do not all re-render for it.
  const onBurstTap = useCallback((message: MessageDto) => {
    // The seed its first play used: the sender's own client id, which the
    // server hands back to the sender only, or else the server's id, which
    // is what the partner's live arrival played under.
    playBurst.current('tap', {
      body: message.body,
      hero: true,
      seed: message.clientId ?? message._id,
    })
  }, [])

  useEffect(() => {
    const indicator = typingIndicator(setPartnerTyping)
    let typist: string | undefined
    const onTyping = (event: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (event.conversationId !== conversationId) return
      typist = event.userId
      indicator.set(event.isTyping)
    }
    // Their message landing is the end of their typing, whether the stop
    // signal got here first, arrives after it, or never comes.
    const onMessage = (message: MessageDto) => {
      if (message.conversationId === conversationId && message.senderId === typist) {
        indicator.set(false)
      }
      // Theirs only: this screen bursts its own sends as they leave, and a
      // copy of one coming back over the socket is not news. While `me` is
      // still loading nobody can tell whose it is, so nothing plays.
      const myId = myIdRef.current
      if (message.conversationId === conversationId && myId && message.senderId !== myId) {
        playBurst.current('live', {
          body: message.body,
          // The hero bubble's own condition, so a photo captioned with one
          // emoji does not burst with nothing on screen to explain it.
          hero: drawsAsHero(message),
          id: message._id,
          seed: message.clientId ?? message._id,
          ageMs: Date.now() - Date.parse(message.createdAt),
        })
      }
    }
    const stop = onSocket((socket) => {
      socket.on('typing', onTyping)
      socket.on('message:new', onMessage)
      return () => {
        socket.off('typing', onTyping)
        socket.off('message:new', onMessage)
      }
    })
    return () => {
      indicator.dispose()
      // Here, where React calls it. It used to be returned from the async
      // setup, where nothing did, and every thread opened left its listener
      // on the socket for the rest of the session.
      stop()
    }
  }, [conversationId])

  /** What the other side has been told; see `nextTypingSignal`. */
  const typingSignal = useRef(TYPING_IDLE)
  /**
   * The rows that arrived while this screen was open, for their entrance
   * (`ArrivalEntrance`). Filled by this screen's own sends and by the
   * socket's `message:new` — never by a page loading, a scroll or a
   * reconnect's refetch, which is what keeps history from animating.
   */
  const [arrivals] = useState(createArrivals)
  useEffect(() => {
    if (!v3Thread) return
    const onArrival = (message: MessageDto) => {
      if (String(message.conversationId) !== conversationId) return
      arrivals.note(rowKeyOf(message), Date.now())
    }
    return onSocket((socket) => {
      socket.on('message:new', onArrival)
      return () => {
        socket.off('message:new', onArrival)
      }
    })
  }, [arrivals, conversationId, v3Thread])

  const notifyTyping = useCallback(
    (typing: boolean) => {
      const next = nextTypingSignal(typingSignal.current, {
        typing,
        now: Date.now(),
        ttlMs: TYPING_TTL_MS,
      })
      typingSignal.current = next.state
      const isTyping = next.emit
      if (isTyping === null) return
      void getSocket().then((socket) => socket.emit('typing', { conversationId, isTyping }))
    },
    [conversationId],
  )
  // A field put down is not somebody typing, whatever the idle timer says.
  useEffect(() => {
    if (!fieldFocused) notifyTyping(false)
  }, [fieldFocused, notifyTyping])
  // Another thread is another audience: it has been told nothing yet.
  useEffect(() => {
    typingSignal.current = TYPING_IDLE
  }, [conversationId])

  function onChangeDraft(text: string): void {
    setDraft(text)
    notifyTyping(text.length > 0)
    if (typingTimer.current) clearTimeout(typingTimer.current)
    // Stop advertising "typing" if they pause — otherwise the indicator sticks
    // on the other side until the message is finally sent.
    typingTimer.current = setTimeout(() => notifyTyping(false), TYPING_IDLE_MS)
  }

  /** A single-file row, back in the shape a send takes, for a retry. */
  function attachmentOf(row: PendingMedia): PendingAttachment {
    return {
      kind: row.kind,
      uri: row.uri,
      contentType: row.contentType,
      ...(row.durationSeconds !== undefined ? { durationSeconds: row.durationSeconds } : {}),
      ...(row.width !== undefined ? { width: row.width } : {}),
      ...(row.height !== undefined ? { height: row.height } : {}),
    }
  }

  /** The row's progress as it stands, for the transitions that build on it. */
  function startOf(list: readonly PendingMedia[], clientId: string): UploadProgress {
    return list.find((row) => row.clientId === clientId)?.progress ?? UPLOAD_START
  }

  /**
   * What the "+" opens.
   *
   * It used to open the picker straight, and the only thing resembling a menu
   * was the picker's own "camera or library?" alert — so the one other thing
   * the composer can attach, a voice note, lived on a microphone at the far
   * end of the row, which is a fine place for it once you know and no place at
   * all before.
   *
   * Rows that carry bytes are drawn locked rather than hidden while the media
   * gate is closed: a row that says "after five more messages" teaches the
   * rule, and one that is missing teaches nothing.
   */
  /** A proposal's time, in the reader's own zone. */
  const myTimezone = me.data?.timezone
  const partnerTimezone = partner?.timezone
  const meetingWhenFor = useCallback(
    (message: MessageDto): string => {
      if (!message.meeting) return ''
      return meetingClock(new Date(message.meeting.startsAt), myTimezone, locale)
    },
    [myTimezone, locale],
  )

  /**
   * The same instant where the other person is.
   *
   * Empty when they hide their city — the timezone is withheld with it — and
   * empty when it matches the reader's, because "9 PM, and 9 PM for them" is a
   * line that says nothing twice.
   */
  const meetingTheirWhenFor = useCallback(
    (message: MessageDto): string => {
      if (!message.meeting || !partnerTimezone) return ''
      const at = new Date(message.meeting.startsAt)
      const theirs = meetingClock(at, partnerTimezone, locale)
      /*
       * Compared as drawn, not as named.
       *
       * Comparing the zone *identifiers* looked equivalent and is not: a reader
       * whose own profile has no `timezone` falls back to the device, so the
       * check ran against `undefined` and never matched — and the card drew
       * "9:00 PM" over "9:00 PM theirs", which is the exact line this feature
       * exists to avoid. Two zones can also differ by name and agree right now
       * (`Europe/London` and `Africa/Abidjan` in winter), and that is the same
       * useless line.
       */
      return theirs === meetingClock(at, myTimezone, locale)
        ? ''
        : t('chat.meetingTheirTime', { time: theirs })
    },
    [partnerTimezone, myTimezone, locale, t],
  )

  const meetingLengthFor = useCallback(
    (message: MessageDto): string => {
      if (!message.meeting) return ''
      return t('format.minutes', { count: message.meeting.durationMinutes })
    },
    [t],
  )

  /**
   * Writes an agreed meeting into this person's calendar.
   *
   * The instant is UTC, so the same one is right for both of them: every
   * calendar renders it in the zone its owner is in, which is the same rule
   * the card itself follows and the reason the two cannot disagree.
   */
  async function addToCalendar(message: MessageDto): Promise<void> {
    if (!message.meeting) return
    const result = await addMeetingToCalendar({
      uid: message._id,
      startsAt: new Date(message.meeting.startsAt),
      durationMinutes: message.meeting.durationMinutes,
      summary: t('chat.meetingSummary', { name: partner?.displayName ?? t('chat.them') }),
      note: message.meeting.note,
      url: webUrl(`/chat/${conversationId}`),
    })
    if (result === 'added' || result === 'updated') {
      showToast(t('chat.meetingCalendarAdded'))
      return
    }
    // `saved` is the web, and the file it downloaded says enough by arriving.
    if (result === 'saved') return
    if (result === 'denied') {
      void showAlert(t('chat.meetingCalendarPermissionTitle'), t('chat.meetingCalendarPermission'))
      return
    }
    void showAlert(
      result === 'noCalendar' ? t('chat.meetingCalendarNone') : t('chat.meetingCalendarFailed'),
    )
  }

  /** Answers a quiz. Once, and never your own — both are the server's rules. */
  async function answerQuiz(message: MessageDto, index: number): Promise<void> {
    try {
      const socket = await getSocket()
      await emitWithAck(socket, 'quiz:answer', { conversationId, messageId: message._id, index })
    } catch (caught) {
      void caught
      void showAlert(t('chat.couldNotSend'))
    }
  }

  /**
   * Picks an option of a poll under a broadcast. Offered in a read-only
   * channel too — @langx accepts no messages, but an answer is not one. The
   * tick arrives as a `message:updated`, so nothing is patched here.
   */
  async function answerPoll(message: MessageDto, optionId: string): Promise<void> {
    try {
      const socket = await getSocket()
      await emitWithAck(socket, 'poll:answer', { conversationId, messageId: message._id, optionId })
      if (message.interactive?.kind === 'poll') {
        track({
          name: 'langx_poll_answered',
          properties: { poll_id: message.interactive.pollId, option_id: optionId },
        })
      }
    } catch (caught) {
      void caught
      void showAlert(t('chat.couldNotSend'))
    }
  }

  /** The button on a card under a broadcast. */
  function cardAction(message: MessageDto): void {
    if (message.interactive?.kind !== 'card') return
    const action = message.interactive.button.action
    track({ name: 'langx_card_tapped', properties: { action: action.type } })
    if (action.type === 'storeReview') void openStoreReview()
    else if (action.type === 'openUrl') void Linking.openURL(action.url).catch(() => undefined)
    // A card's own route may point at the paywall without saying why it's
    // there — `openPaywall` is what stamps `paywall_viewed.source` instead of
    // letting `parseSource` fall back to the generic `gate`.
    else if (action.route === '/paywall' || action.route.startsWith('/paywall?')) {
      openPaywall(undefined, undefined, 'langx')
    } else router.push(action.route)
  }

  /** Accepts, declines or withdraws. The server decides who may do which. */
  async function respondMeeting(
    message: MessageDto,
    status: 'accepted' | 'declined' | 'cancelled',
  ): Promise<void> {
    try {
      const socket = await getSocket()
      await emitWithAck(socket, 'meeting:respond', {
        conversationId,
        messageId: message._id,
        status,
      })
    } catch (caught) {
      void caught
      void showAlert(t('chat.couldNotSend'), t('chat.meetingFailed'))
    }
  }

  /**
   * Which requests have already been answered.
   *
   * A correction stamps `corrected` on the message it fixes, so that half is a
   * server fact. A spoken answer is only a voice note quoting the message —
   * there is no flag for it, and nothing but the list itself can see it. Both
   * are worked out here and handed to the bubble, which stays dumb.
   */
  const answeredAsks = useMemo(() => {
    const answered = new Set<string>()
    for (const message of items) {
      if (message.corrected) answered.add(message._id)
      if (message.askAnswered) answered.add(message._id)
      // The fallback, for recordings sent before the server started stamping
      // the message they answer. Wrong in both directions — it counts a voice
      // note that merely quotes, and it sees only the loaded window — which is
      // why it is no longer the rule.
      if (message.type === 'audio' && message.replyTo) answered.add(message.replyTo.messageId)
    }
    return answered
  }, [items])

  /** Null unless the recording about to be sent really is answering an ask. */
  const answersAskId = replyingTo && replyingTo._id === answeringAskId ? answeringAskId : null

  /**
   * Answers the request on somebody else's message.
   *
   * Neither branch is new machinery: a correction opens the composer's own
   * correcting mode, and a spoken answer starts the recorder with the message
   * quoted, which sends an ordinary voice note. That is the whole reason
   * `ask` is a field and not a message type.
   */
  function answerAsk(message: MessageDto, ask: MessageAsk): void {
    if (ask === 'correction') {
      setAsking(null)
      setReplyingTo(null)
      setAnsweringAskId(null)
      setPart(null)
      setCorrecting(message)
      setDraft(message.body)
      return
    }
    // The gate is checked before the quote is set, not after: `toggleRecording`
    // would refuse and return, leaving a reply banner pointing at a recording
    // that never started.
    if (mediaLockedFor > 0) {
      void showAlert(t('chat.mediaLockedTitle'), t('chat.mediaLocked', { count: mediaLockedFor }))
      return
    }
    setReplyingTo(message)
    setAnsweringAskId(message._id)
    void toggleRecording()
  }

  /**
   * A sentence chosen in the parts sheet: the whole-message reply or
   * correction, narrowed to it.
   */
  function pickPart(text: string): void {
    const choice = choosingPart
    setChoosingPart(null)
    if (!choice) return
    const { message, mode } = choice
    if (mode === 'reply') {
      // Cut to what a reply preview holds. The start of a piece of the
      // message is still in the message, so the server still finds it.
      setPart({ messageId: message._id, text: text.slice(0, REPLY_PREVIEW_MAX_LENGTH).trim() })
      setReplyingTo(message)
      return
    }
    setPart({ messageId: message._id, text })
    setCorrecting(message)
    setDraft(text)
  }

  async function openAttachMenu(): Promise<void> {
    const locked = mediaLockedFor > 0
    const choice = await chooseAlert(t('composer.attachMenu'), undefined, [
      { label: t('composer.attachLibrary'), value: 'library' as const, icon: 'image', locked },
      // No camera on the web: `launchCameraAsync` there is an `<input capture>`,
      // which a phone browser honours and a desktop one ignores — so on a
      // laptop the row would open a file dialog, which is worse than no row.
      ...(Platform.OS === 'web'
        ? []
        : [
            { label: t('composer.attachCamera'), value: 'camera' as const, icon: 'camera', locked },
          ]),
      { label: t('composer.attachVoice'), value: 'voice' as const, icon: 'mic', locked },
      // Locked with the files although it carries no bytes: "I am here" from
      // a stranger is what the gate is for. See `sendLocation`.
      { label: t('chat.sendLocation'), value: 'location' as const, icon: 'map-pin', locked },
      // Never locked: neither carries bytes, so neither is what the media gate
      // is protecting anyone from.
      { label: t('chat.askCorrection'), value: 'askCorrection' as const, icon: 'edit-3' },
      { label: t('chat.askPronunciation'), value: 'askPronunciation' as const, icon: 'volume-2' },
      { label: t('chat.sendPhrase'), value: 'phrase' as const, icon: 'bookmark' },
      { label: t('chat.sendMeeting'), value: 'meeting' as const, icon: 'calendar' },
      { label: t('chat.sendQuiz'), value: 'quiz' as const, icon: 'help-circle' },
      { label: t('chat.stickers'), value: 'sticker' as const, icon: 'smile' },
      // Drawn whether or not the tier includes it, and locked when it does
      // not: a row that opens the paywall sells the thing, and a row that is
      // missing sells nothing. Reading a translation stays free either way.
      ...(translateInto
        ? [
            {
              label: sendTranslated
                ? t('chat.sendTranslatedOff')
                : t('chat.sendTranslatedOn', { language: names.language(translateInto) }),
              value: 'translate' as const,
              icon: 'globe',
              ...(canSendTranslation ? {} : { locked: true }),
            },
          ]
        : []),
    ])
    if (!choice) return
    if (choice === 'phrase') {
      router.push({
        pathname: '/(app)/phrase-card',
        params: { id: conversationId, ...(translateInto ? { lang: translateInto } : {}) },
      })
      return
    }
    if (choice === 'meeting') {
      router.push({ pathname: '/(app)/propose-time', params: { id: conversationId } })
      return
    }
    if (choice === 'quiz') {
      router.push({ pathname: '/(app)/quiz', params: { id: conversationId } })
      return
    }
    if (choice === 'sticker') {
      router.push({ pathname: '/(app)/stickers', params: { id: conversationId } })
      return
    }
    if (choice === 'translate') {
      if (!canSendTranslation) {
        openPaywall('sendTranslation', `/(app)/chat/${conversationId}`)
        return
      }
      setSendTranslated((on) => !on)
      return
    }
    if (choice === 'askCorrection' || choice === 'askPronunciation') {
      // Exclusive with a reply: see `asking`.
      setReplyingTo(null)
      setAsking(choice === 'askCorrection' ? 'correction' : 'pronunciation')
      return
    }
    if (locked) {
      await showAlert(t('chat.mediaLockedTitle'), t('chat.mediaLocked', { count: mediaLockedFor }))
      return
    }
    if (choice === 'location') {
      await shareLocation()
      return
    }
    // The chat's own camera now, not the system one: full screen, 16:9, and
    // the only place a view-once photo or video can be shot. See `chat-camera.tsx`.
    if (choice === 'camera') {
      openCamera()
      return
    }
    if (choice === 'voice') {
      await toggleRecording()
      return
    }
    await pickMedia(choice)
  }

  /**
   * A place, once: a fix, its name, and the sender's choice of how much of it
   * to give away.
   *
   * The name is resolved here, on the device, before the sheet — so the
   * approximate row can say which area it means — and only the chosen one is
   * sent. The sheet is the confirmation: nothing leaves the phone until a row
   * is picked, and approximate is first because it is the one to pick without
   * thinking. The server rounds it again regardless.
   */
  async function shareLocation(): Promise<void> {
    setLocating(true)
    let fix: LocationResult
    let address: GeocodedAddress | undefined
    try {
      fix = await captureLocation({ precise: true })
      address = fix.ok ? await geocodePlace(fix.lat, fix.lng) : undefined
    } finally {
      // Before the sheet, not after it: what is left from here on is the
      // person's to answer, and the "+" is not what they are waiting on.
      setLocating(false)
    }
    if (!fix.ok) {
      await reportLocationFailure(fix.reason, t, 'location.failedTitle')
      return
    }
    const area = placeLabel(address, 'approximate')
    const name = partner?.displayName ?? t('chat.them')
    const precision = await chooseAlert(
      t('chat.locationSheetTitle', { name }),
      t('chat.locationSheetBody', { name }),
      [
        {
          label: area
            ? t('chat.locationApproximateAt', { place: area })
            : t('chat.locationApproximate'),
          value: 'approximate' as const,
          icon: 'map',
        },
        { label: t('chat.locationExact'), value: 'exact' as const, icon: 'crosshair' },
      ],
    )
    if (!precision) return
    const label = precision === 'approximate' ? area : placeLabel(address, 'exact')
    const reply = replyingTo
    try {
      const socket = await getSocket()
      await emitWithAck(socket, 'message:location', {
        conversationId,
        lat: fix.lat,
        lng: fix.lng,
        precision,
        ...(label ? { label } : {}),
        ...(reply ? { replyToMessageId: reply._id } : {}),
      })
      if (reply) setReplyingTo(null)
    } catch (error) {
      recheckPartner(error)
      void showAlert(t('chat.couldNotSend'))
    }
  }

  /** How many more files fit — or `null`, after saying that none do. */
  function attachmentRoom(): number | null {
    const remaining = MAX_ATTACHMENTS - pendingMedia.length
    if (remaining > 0) return remaining
    void showAlert(
      t('chat.couldNotSend'),
      t('errors.tooManyAttachments', { count: MAX_ATTACHMENTS }),
    )
    return null
  }

  /**
   * The chat camera, full screen. Behind the media lock like the rows that
   * carry bytes, and said the same way: what it shoots could only be sent
   * into a lock it would then hit.
   */
  function openCamera(): void {
    if (mediaLockedFor > 0) {
      void showAlert(t('chat.mediaLockedTitle'), t('chat.mediaLocked', { count: mediaLockedFor }))
      return
    }
    router.push({ pathname: '/(app)/chat-camera', params: { id: conversationId } })
  }

  async function pickMedia(source: PickSource): Promise<void> {
    const remaining = attachmentRoom()
    if (remaining === null) return
    const picked = await pickMediaAssets({ remaining, source })
    if (picked.status === 'denied') {
      // Which permission was refused, not "photos" for both: being told to
      // allow the photo library after declining the camera is advice that
      // does not work.
      void showAlert(
        picked.source === 'camera' ? t('media.cameraTitle') : t('chat.photosTitle'),
        picked.source === 'camera' ? t('media.cameraPermission') : t('chat.photosPermission'),
      )
      return
    }
    if (picked.status === 'cancelled') return
    attachPicked(picked, remaining)
  }

  /**
   * What the picker or a drop found, into the composer.
   *
   * Said once, for the first file that was left out: naming each of six would
   * be a stack of alerts nobody dismisses.
   */
  function attachPicked(
    picked: { media: PickedMedia[]; refused?: PickRefusal },
    remaining: number,
  ): void {
    if (picked.refused) {
      void showAlert(
        t('chat.couldNotSend'),
        picked.refused.reason === 'tooLong'
          ? t('errors.videoTooLong', { count: MAX_VIDEO_SECONDS })
          : picked.refused.reason === 'tooLarge'
            ? t('errors.attachmentTooLarge')
            : picked.refused.reason === 'tooMany'
              ? t('errors.tooManyAttachments', { count: MAX_ATTACHMENTS })
              : t('errors.attachmentUnsupported'),
      )
    }
    if (picked.media.length === 0) return
    setPendingMedia((items) => [...items, ...picked.media.slice(0, remaining)])
  }

  /**
   * Files dragged onto the page, on the web.
   *
   * The same gates as the attach sheet's library row, in the same order: a
   * drop is a pick without the dialog, and must not be a way past the media
   * lock or the ceiling.
   */
  async function dropFiles(files: File[]): Promise<void> {
    if (mediaLockedFor > 0) {
      await showAlert(t('chat.mediaLockedTitle'), t('chat.mediaLocked', { count: mediaLockedFor }))
      return
    }
    const remaining = attachmentRoom()
    if (remaining === null) return
    const assets = await readDroppedFiles(files)
    // Seconds: read off an HTML5 `<video>`, as the web picker reads them.
    attachPicked(
      validatePickedAssets(assets, { durationUnit: 'seconds', room: remaining }),
      remaining,
    )
  }
  // Off where the composer is: a channel or a suspended thread has nothing
  // to drop into, and the overlay would promise otherwise.
  const dropping = useWebFileDrop((files) => void dropFiles(files), !readOnly)

  /*
   * The ceiling stops the recording, rather than letting it run past what the
   * server will accept. `MAX_AUDIO_SECONDS` was a number the recorder computed
   * and nobody read: a note could run to any length, and the refusal arrived
   * after the bytes had been spoken and uploaded.
   *
   * It lands in the composer like any other, so the last thing that happens at
   * the limit is a draft you can still listen to — not a message sent out from
   * under you.
   */
  useEffect(() => {
    if (!recorder.atLimit) return
    void finishRecording()
    // The flag alone, deliberately: `finishRecording` is re-made every render
    // and listing it here would end a recording on every one of them.
  }, [recorder.atLimit])

  async function toggleRecording(): Promise<void> {
    // Guarded at the microphone rather than at the send, because starting a
    // recording somebody is not allowed to send is a worse answer than not
    // starting one: they would speak, then be told.
    if (mediaLockedFor > 0) {
      await showAlert(t('chat.mediaLockedTitle'), t('chat.mediaLocked', { count: mediaLockedFor }))
      return
    }
    if (!recorder.isRecording) {
      // A note does not travel with pictures — one message carries one kind —
      // so the two cannot both be waiting for the same send button.
      if (pendingMedia.length > 0) {
        showToast(t('chat.voiceNeedsEmptyComposer'))
        return
      }
      const started = await recorder.start()
      if (!started && recorder.error) void showAlert(t('chat.microphoneTitle'), recorder.error)
      return
    }
    await finishRecording()
  }

  /**
   * Stops and keeps what was said.
   *
   * Its own function because the ceiling reaches it too: the effect below ends
   * a recording that has run to `MAX_AUDIO_SECONDS`, and what happens to those
   * bytes must not depend on whether a person or the clock stopped it.
   */
  async function finishRecording(): Promise<void> {
    const recording = await recorder.stop()
    if (!recording) return
    /*
     * Held for the send button rather than sent on stop, which is what this
     * did until now. One gesture was fewer taps, but it also meant a voice
     * note was gone the instant you stopped speaking: no way to hear what you
     * had actually said, and no way to change your mind. A note cannot be
     * un-sent, so it is worth the extra tap.
     */
    setPendingMedia([{ kind: 'audio', ...recording }])
  }

  /**
   * Writes a message the server has just acked into the thread.
   *
   * The ack beats the echo, every time and not by accident: the Mongo adapter
   * publishes a broadcast to the collection and only delivers it locally a
   * tick later, while the ack goes straight back down the socket. So retiring
   * the stand-in row on the ack alone left the thread without the message for
   * the few milliseconds in between — one frame in which the bubble and its
   * day separator vanished and the whole list slid down by their height, and
   * then back. Writing the acked message in first closes that gap; the echo
   * that follows is a duplicate, and `appendIncomingMessage` drops it.
   *
   * `patchThread` writes on the prefix for the reason `useSocket` gives: a
   * jump window open on this thread is a second cache under the same key.
   */
  function landed(message: MessageDto | undefined): void {
    // An API too old to answer with the message would otherwise put
    // `undefined` in the thread, which renders as a crash rather than as a
    // missing row.
    if (!message?._id) return
    patchThread(queryClient, conversationId, (old) =>
      appendIncomingMessage(old, withoutViewOnceFallback(message), viewerId),
    )
  }

  async function sendAttachments(
    items: readonly PendingAttachment[],
    body: string | undefined,
    /** From the camera's pill: a view-once photo or video. Never with a caption. */
    viewOnce: { replay: boolean } | null = null,
  ): Promise<void> {
    const first = items[0]
    if (!first) return
    setSendingMedia(true)
    /*
     * The row goes up before a single byte moves. The whole point is that the
     * thread stops looking like it ignored the tap, so it cannot wait for the
     * upload it is reporting on.
     */
    const clientId = newPendingId()
    setPending((list) =>
      addPending(
        list,
        {
          clientId,
          conversationId,
          ...first,
          ...(items.length > 1 ? { files: [...items] } : {}),
          ...(body ? { body } : {}),
          ...(viewOnce ? { viewOnce } : {}),
        },
        new Date(),
      ),
    )
    try {
      const uploaded = []
      for (const [index, item] of items.entries()) {
        uploaded.push(
          await uploadMessageMedia({
            conversationId,
            ...item,
            /*
             * One bar for the whole message, not one per file. Each upload
             * reports its own bytes, so a file's fraction is folded into the
             * slice of the bar that belongs to it — otherwise the bar would
             * restart at zero six times and read as six failures.
             */
            onProgress: (loaded, total) =>
              setPending((list) =>
                advancePending(
                  list,
                  clientId,
                  (progress) =>
                    advanceUpload(progress, index + (total > 0 ? loaded / total : 0), items.length),
                  new Date(),
                ),
              ),
          }),
        )
      }
      // The bytes are up; the socket round-trip is what is left.
      setPending((list) =>
        updatePending(list, clientId, uploadSent(startOf(list, clientId)), new Date()),
      )
      const socket = await getSocket()
      const saved = await emitWithAck<MessageDto>(socket, 'message:media', {
        conversationId,
        attachments: uploaded,
        ...(body && !viewOnce ? { body } : {}),
        ...(replyingTo ? { replyToMessageId: replyingTo._id } : {}),
        // Separate from the quote: a reply quotes, and quoting is not
        // answering. The server re-checks all of it and drops the claim if the
        // target never asked, or if the asker is the one recording. Never on a
        // view-once file, which the server refuses as an answer.
        ...(answersAskId && !viewOnce ? { answersMessageId: answersAskId } : {}),
        ...(viewOnce ? { viewOnce } : {}),
      })
      track({ name: 'message_sent', properties: { kind: first.kind, reply: replyingTo !== null } })
      // In first, then the uploading row goes: same batch, no frame without
      // the message. See `landed`.
      landed(saved)
      setPending((list) => removePending(list, clientId))
      setReplyingTo(null)
      if (!viewOnce) setAnsweringAskId(null)
    } catch (error) {
      // `emitWithAck` rejects with a plain Error carrying `.code`, not an
      // ApiRequestError, so the `instanceof` this used to do never matched
      // and the quota message had never once been shown.
      const code = errorCodeOf(error)
      recheckPartner(error)
      if (code === 'QUOTA_EXCEEDED') {
        // A plain alert and nothing to buy: the ceiling is the same on every
        // plan since the single one, so the paywall would sell nothing.
        track({ name: 'fair_use_limit_hit', properties: { kind: 'media' } })
        setPending((list) => removePending(list, clientId))
        await showAlert(t('chat.couldNotSend'), t('chat.mediaQuota'))
        return
      }
      // Dropped for the quota's reason: the same file is the same size on
      // every retry, so a row offering one would offer nothing.
      if (code === 'MEDIA_TOO_LARGE') {
        track({ name: 'message_send_failed', properties: { kind: 'media', reason: code } })
        setPending((list) => removePending(list, clientId))
        await showAlert(t('chat.couldNotSend'), t('errors.attachmentTooLarge'))
        return
      }
      // Logged before it is generalised: "could not be sent" once covered an
      // unsupported HEIC for a whole test cycle, and nothing anywhere said so.
      console.warn('attachment failed', code ?? error)
      // The quota refusal above returns before this: it is a fair-use
      // ceiling, not a failure of the send path.
      track({ name: 'message_send_failed', properties: { kind: 'media', reason: code ?? null } })
      const reason =
        code === 'UNSUPPORTED_MEDIA_TYPE'
          ? t('errors.attachmentUnsupported')
          : code === 'MEDIA_TOO_LONG'
            ? t('errors.videoTooLong', { count: MAX_VIDEO_SECONDS })
            : code === 'MEDIA_LOCKED'
              ? t('chat.mediaLocked', { count: Math.max(1, mediaLockedFor) })
              : t('chat.attachmentFailed')
      // Kept as a row rather than an alert-and-discard: the picked files are
      // still there, and tapping it tries again. A quota refusal and an
      // oversized file are the exceptions — retrying cannot help, so those
      // are dropped above.
      setPending((list) =>
        updatePending(list, clientId, uploadFailed(startOf(list, clientId)), new Date()),
      )
      void showAlert(t('chat.couldNotSend'), reason)
    } finally {
      setSendingMedia(false)
    }
  }

  /*
   * What the camera shot, handed back by `snapOutbox`. Through a ref, so the
   * listener is subscribed once per thread and still sends with this
   * render's reply — a photo shot while replying is a reply.
   */
  const sendAttachmentsRef = useRef(sendAttachments)
  sendAttachmentsRef.current = sendAttachments
  useEffect(
    () =>
      onSnap(conversationId, (snap) => {
        void sendAttachmentsRef.current([snap.item], undefined, snap.viewOnce)
      }),
    [conversationId],
  )

  /**
   * A send refused because the other account was suspended or deleted after
   * this screen last read their profile — it is cached for minutes. The
   * refusal is kept at once, and that is what swaps the composer for the line
   * that says so; the profile is read again so the header and the tag catch
   * up, where there is still a profile to read. What was typed stays behind as
   * an unsent row, where it can still be copied.
   */
  function recheckPartner(error: unknown): void {
    const code = errorCodeOf(error)
    if (code === 'RECIPIENT_SUSPENDED' || code === 'RECIPIENT_DELETED') {
      setRefusal({ conversationId, code, at: Date.now() })
      void queryClient.invalidateQueries({ queryKey: keys.profile(partnerId) })
    }
  }

  /**
   * Sends `body`, and on failure keeps it as a visible row rather than losing
   * it.
   *
   * `clientId` is passed in on a retry so the row updates itself instead of
   * stacking a second copy of the same sentence.
   */
  async function deliver(
    body: string,
    clientId: string,
    replyToMessageId?: string,
    ask?: MessageAsk,
    translation?: MessageTranslation,
    quote?: string,
  ): Promise<void> {
    try {
      /*
       * Twelve seconds is what the ack timeout costs, and with no network it
       * can only end one way: a composer that looks like it is thinking, and
       * then a red row. The row is the honest answer, and this is the only
       * thing between it and the person who typed the sentence. `catch` below
       * does the rest — the code rides along so the funnel can count them.
       */
      if (!onlineManager.isOnline()) {
        throw Object.assign(new Error('offline'), { code: 'OFFLINE' })
      }
      const socket = await getSocket()
      const { data: saved, award } = await emitWithAward<MessageDto>(socket, 'message:send', {
        conversationId,
        body,
        clientId,
        ...(replyToMessageId ? { replyToMessageId } : {}),
        ...(replyToMessageId && quote ? { quote } : {}),
        ...(ask ? { ask } : {}),
        ...(translation ? { translation } : {}),
      })
      // Before the `finally` below takes the stand-in away, and in the same
      // batch as it, so the row is never gone from the thread.
      landed(saved)
      setUnsent((list) => removeUnsent(list, clientId))
      noteAward(saved._id, award, 'message')
      track({
        name: 'message_sent',
        properties: { kind: 'text', reply: replyToMessageId !== undefined },
      })
    } catch (error) {
      /*
       * Swallowed on purpose, and this is the whole change: it used to be
       * swallowed by *nothing* — `send()` had a `try/finally` with no `catch`,
       * both call sites were `void send()`, and there is no global rejection
       * handler, so the reader was shown nothing whatsoever. The row below is
       * the report.
       */
      setUnsent((list) =>
        addUnsent(
          list,
          failedSend({ clientId, body, replyToMessageId, quote, ask, translation }, new Date()),
        ),
      )
      recheckPartner(error)
      // Swallowed for the reader, counted for us: an unsent row is quiet by
      // design and a rising number of them is not something to find out from
      // a support message.
      track({
        name: 'message_send_failed',
        properties: { kind: 'text', reason: errorCodeOf(error) ?? null },
      })
    } finally {
      // Landed or failed, the stand-in has somewhere better to be: the echo
      // has usually retired it already, the unsent row takes over otherwise.
      setOutgoing((list) => removeOutgoing(list, clientId))
    }
  }

  async function retry(message: UnsentMessage): Promise<void> {
    const id = message.clientId
    setRetrying((ids) => new Set(ids).add(id))
    try {
      await deliver(
        message.body,
        message.clientId,
        message.replyToMessageId,
        message.ask,
        message.translation,
        message.quote,
      )
    } finally {
      setRetrying((ids) => {
        const next = new Set(ids)
        next.delete(id)
        return next
      })
    }
  }

  /**
   * The long-press on a row that never left. A tap retries; this is the way
   * out for a send that keeps failing, which until now had none — the row sat
   * in the thread, and the persisted queue brought it back every visit.
   *
   * Delete is local and final: there is nothing on the server to withdraw,
   * so it neither asks the socket nor asks twice. Copy sits beside it so the
   * words are not lost with the row.
   */
  async function openUnsentActions(row: {
    body: string
    preview: string
    discard: () => void
  }): Promise<void> {
    const picked = await openMessageMenu({
      preview: row.preview,
      mine: true,
      actions: unsentActionsFor({ hasBody: row.body.trim().length > 0, t }),
    })
    if (picked?.kind !== 'action') return
    if (picked.id === 'copy') {
      await Clipboard.setStringAsync(row.body)
      showToast(t('chat.copied'))
    } else if (picked.id === 'delete') {
      row.discard()
    }
  }

  /**
   * Sends, adding the reader's language when the composer is in that mode.
   *
   * The translation is fetched before the send rather than by the server
   * during it: `POST /translate` is where the quota is spent and the cache is
   * read, and putting a provider round-trip inside `message:send` would make
   * every message wait on it.
   *
   * **A translation that fails does not stop the message.** The sentence the
   * person wrote is the message; the translation is help. Losing the help is a
   * worse outcome than losing nothing, but losing what they typed is worse
   * than both.
   */
  async function deliverTranslated(
    body: string,
    clientId: string,
    replyToMessageId?: string,
    ask?: MessageAsk,
    quote?: string,
  ): Promise<void> {
    if (!sendTranslated || !translateInto) {
      await deliver(body, clientId, replyToMessageId, ask, undefined, quote)
      return
    }
    let translation: MessageTranslation | undefined
    try {
      const result = await translateApi.mutateAsync({ text: body, targetLang: translateInto })
      // Parsed rather than cast: `translateTargetFor` answers with a plain
      // string, and this is the schema the server will check it against
      // anyway. A translation that would be refused is simply not attached.
      const parsed = messageTranslationSchema.safeParse({
        text: result.translatedText,
        lang: translateInto,
        ...(result.sourceLang ? { sourceLang: result.sourceLang } : {}),
      })
      if (parsed.success) translation = parsed.data
    } catch (caught) {
      void caught
      void showAlert(t('chat.couldNotSend'), t('chat.sendTranslatedFailed'))
    }
    await deliver(body, clientId, replyToMessageId, ask, translation, quote)
  }

  async function send(): Promise<void> {
    const body = draft.trim()
    // The attachments are the message when there are any; the draft becomes
    // their caption, which is why this runs before the empty-body guard.
    if (pendingMedia.length > 0) {
      if (sendingMedia) return
      const items = pendingMedia
      setPendingMedia([])
      setDraft('')
      notifyTyping(false)
      await sendAttachments(items, body || undefined)
      listRef.current?.scrollToOffset({ offset: 0, animated: true })
      return
    }
    if (!body) return
    /*
     * The field clears on the press and never locks. What was typed is already
     * on its way into the thread as its own row, so the composer has nothing
     * to hold on to — and the next sentence can be typed while the first is
     * still travelling. Two or three "Sending" rows at once is the normal case
     * for somebody who types the way people talk.
     */
    setDraft('')
    notifyTyping(false)
    if (editing) {
      const target = editing
      setEditing(null)
      void commitEdit(target, body)
      return
    }
    if (correcting) {
      const target = correcting
      const original = correctingPart
      setCorrecting(null)
      void commitCorrection(target, body, original)
    } else {
      const reply = replyingTo
      const quote = replyQuote
      const ask = asking
      setReplyingTo(null)
      setAsking(null)
      const clientId = newClientId(Date.now(), Math.random())
      // Its row mounts under this key, and keeps it through the echo (S18).
      arrivals.note(rowKeyOf({ _id: '', clientId }), Date.now())
      setOutgoing((list) =>
        addOutgoing(list, {
          clientId,
          body,
          sentAt: new Date().toISOString(),
          ...(reply
            ? {
                replyTo: {
                  messageId: reply._id,
                  senderId: reply.senderId,
                  preview: stripFormatting(quote ?? reply.body),
                },
              }
            : {}),
          ...(ask ? { ask } : {}),
        }),
      )
      // `deliver` never rejects — a failure becomes an unsent row.
      void deliverTranslated(body, clientId, reply?._id, ask ?? undefined, quote)
      playBurst.current('sent', { body, hero: true, id: clientId })
    }
    // Sending is a statement about the live conversation, so it ends a
    // detour into the history rather than posting into the middle of it.
    setJumpAnchor(null)
    // Inverted, so the newest message is offset 0.
    listRef.current?.scrollToOffset({ offset: 0, animated: true })
    setAwayFrom(null)
  }

  /**
   * "Send later" is plain text only, so it is offered only while the composer
   * holds nothing else: a reply, an ask, a translation or an attachment would
   * each be dropped from a message sent tomorrow without saying so, and an
   * edit or a correction is not a new message at all.
   */
  const canSchedule =
    draft.trim().length > 0 &&
    pendingMedia.length === 0 &&
    !editing &&
    !correcting &&
    !replyingTo &&
    !asking &&
    !sendTranslated

  async function openScheduleMenu(): Promise<void> {
    // Nine on the clock, in this reader's way of writing it. UTC on both
    // sides, so the device's own zone cannot shift the hour being named.
    const morning = new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(Date.UTC(2000, 0, 1, THEIR_MORNING_HOUR))
    const choice = await chooseAlert(t('chat.scheduleTitle'), undefined, [
      // Only when their public profile carries a zone. The server works the
      // time out from the same field, and a hidden one is hidden from both.
      ...(partner?.timezone
        ? [
            {
              label: t('chat.scheduleTheirMorning', { time: morning }),
              value: 'morning' as const,
              icon: 'sunrise',
            },
          ]
        : []),
      { label: t('chat.schedulePick'), value: 'pick' as const, icon: 'clock' },
    ])
    if (choice === 'morning') void scheduleDraft({ mode: 'theirMorning' })
    if (choice === 'pick') setPickingSendTime(true)
  }

  /** The draft leaves the composer only once the server has it. */
  async function scheduleDraft(when: { sendAt: string } | { mode: 'theirMorning' }): Promise<void> {
    const body = draft.trim()
    if (!body) return
    try {
      await scheduleMessage.mutateAsync({
        body,
        clientId: newClientId(Date.now(), Math.random()),
        ...when,
      })
      setPickingSendTime(false)
      setDraft('')
      notifyTyping(false)
    } catch (caught) {
      recheckPartner(caught)
      const code = errorCodeOf(caught)
      // Nothing to pick a time for any more: the thread has gone read-only.
      if (code === 'RECIPIENT_DELETED' || code === 'RECIPIENT_SUSPENDED') {
        setPickingSendTime(false)
        void showAlert(
          t('chat.couldNotSend'),
          t(code === 'RECIPIENT_DELETED' ? 'chat.deletedOnly' : 'chat.suspendedOnly'),
        )
        return
      }
      void showAlert(
        t('chat.couldNotSend'),
        code === ERROR_CODES.QUOTA_EXCEEDED
          ? t('chat.scheduleTooMany', { count: MAX_SCHEDULED_PER_CONVERSATION })
          : t('chat.scheduleFailed'),
      )
    }
  }

  /**
   * An edit changes a row that exists, so it has nothing to draw ahead of the
   * ack; it waits quietly, and a refusal puts the text back where it was typed
   * so nothing is lost.
   */
  async function commitEdit(target: MessageDto, body: string): Promise<void> {
    try {
      const socket = await getSocket()
      await emitWithAck(socket, 'message:edit', {
        conversationId,
        messageId: target._id,
        body,
      })
    } catch {
      setEditing(target)
      setDraft(body)
      void showAlert(t('chat.actionFailed'), t('common.retry'))
    }
  }

  /** The same rule for a correction: the card appears when the server echoes it. */
  async function commitCorrection(
    target: MessageDto,
    corrected: string,
    original?: string,
  ): Promise<void> {
    try {
      const socket = await getSocket()
      const { data: saved, award } = await emitWithAward<{ _id: string }>(
        socket,
        'message:correct',
        {
          conversationId,
          targetMessageId: target._id,
          corrected,
          ...(original ? { original } : {}),
        },
      )
      noteAward(saved._id, award, 'correction')
      track({ name: 'message_sent', properties: { kind: 'correction', reply: false } })
      review.request({ kind: 'correction' })
    } catch (error) {
      recheckPartner(error)
      setCorrecting(target)
      // Put back with it, or the retry would correct the whole message
      // against what was written for one sentence of it.
      if (original) setPart({ messageId: target._id, text: original })
      setDraft(corrected)
      void showAlert(t('chat.actionFailed'), t('common.retry'))
    }
  }

  const isMine = (message: MessageDto) => message.senderId === me.data?._id

  /**
   * Translates into the caller's first native language *that can be written*
   * — the one they read fluently. Asking which language every time would be a
   * question with an obvious answer, and translating into what they are
   * *learning* would defeat the purpose. Somebody with more than one native
   * language picks between them in Settings; `translateTargetFor` applies
   * that choice, falls back to the first native language, and skips a signed
   * one, which has no written form and which the server refuses as a target.
   */
  const translateTarget = me.data ? translateTargetFor(me.data) : undefined
  async function translate(message: MessageDto, alreadyTranslated: boolean): Promise<void> {
    const target = translateTarget
    if (!target || alreadyTranslated) return
    setTranslating(message._id)
    try {
      // Without the markers, which a translator mangles, and with a spoiler
      // still covered: the translation is drawn in the open under the bubble.
      const result = await translateApi.mutateAsync({
        text: stripFormatting(message.body),
        targetLang: target,
      })
      setTranslations((current) => ({ ...current, [message._id]: result.translatedText }))
    } catch (error) {
      if (errorCodeOf(error) === 'QUOTA_EXCEEDED') {
        const fairUse = isTranslationFairUse(error)
        if (fairUse) track({ name: 'fair_use_limit_hit', properties: { kind: 'translations' } })
        await showAlert(t('chat.translationUnavailable'), translationQuotaText(t, fairUse))
        // Only for an account that can still buy something, and never from
        // the fair-use ceiling: whoever meets that has been told what it is,
        // and that is all.
        //
        // Bare, deliberately. `unlimitedTranslation` is a `ProBenefit` and
        // not a `PlanFeature` — it is a quota that stops applying rather than
        // a capability flag — so there is no key to pass. The paywall's Pro
        // column already lists it.
        if (plansAtTranslationLimit && !fairUse) {
          openPaywall(undefined, `/(app)/chat/${conversationId}`)
        }
      } else {
        await showAlert(t('chat.translationUnavailable'), t('chat.translationFailed'))
      }
    } finally {
      setTranslating(null)
    }
  }

  /**
   * The languages these two people have between them, which is what a detected
   * language has to agree with before anything is read aloud.
   *
   * `franc` is not reliable enough on one chat message to be trusted alone —
   * it scores Norwegian above Turkish on a Turkish sentence — and this is the
   * thing a language-exchange app knows that a detector does not.
   */
  const conversationLangs = useMemo(
    () => [
      ...(me.data?.nativeLanguages ?? []).map((language) => language.code),
      ...(me.data?.learning ?? []).map((language) => language.code),
      ...(partner?.nativeLanguages ?? []).map((language) => language.code),
      ...(partner?.learning ?? []).map((language) => language.code),
    ],
    [me.data, partner],
  )

  /**
   * Read a message aloud, through the one player this screen owns.
   *
   * One at a time: the voice service runs a single synthesis at a time behind
   * a lock and answers two concurrent callers at most, so a second tap while
   * one is in flight would queue behind it and, on a cold machine, wait out a
   * second start.
   */
  async function play(url: string): Promise<void> {
    await ensurePlaybackAudioMode()
    player.replace({ uri: url })
    // Replaying the same reading starts from the top rather than from wherever
    // the last play stopped — one player serves every bubble in the thread.
    await player.seekTo(0)
    player.play()
  }

  /**
   * Chinese or Japanese in Latin letters, from the voice service — the two
   * scripts where the reading depends on the word, which the rules on this
   * device cannot know. One at a time, like `speak`: it is the same machine.
   * No quota to explain on failure; busy or broken, the answer is "try again".
   */
  async function romanizeRemotely(message: MessageDto): Promise<void> {
    setRomanizing(message._id)
    try {
      const reading = await romanizeApi.mutateAsync({ conversationId, messageId: message._id })
      setRomanizations((current) => ({ ...current, [message._id]: reading.text }))
    } catch {
      await showAlert(t('chat.romanizeUnavailable'), t('chat.romanizeFailed'))
    } finally {
      setRomanizing(null)
    }
  }

  async function speak(message: MessageDto): Promise<void> {
    const known = speech[message._id]
    if (known) {
      await play(known)
      return
    }
    if (speaking !== null) return
    setSpeaking(message._id)
    try {
      const reading = await speakMessageApi.mutateAsync({
        conversationId,
        messageId: message._id,
      })
      setSpeech((current) => ({ ...current, [message._id]: reading.url }))
      await play(reading.url)
    } catch (error) {
      if (errorCodeOf(error) === 'QUOTA_EXCEEDED') {
        // A ceiling, not a gate: `chatVoicesPerDay` is finite on every tier,
        // so there is nothing to sell here. The same stance `ReadAloud` takes
        // on an Echo card.
        await showAlert(t('chat.speakUnavailable'), chatVoiceLimitText(t))
      } else {
        await showAlert(t('chat.speakUnavailable'), t('chat.speakFailed'))
      }
    } finally {
      setSpeaking(null)
    }
  }

  /**
   * A voice note as text, under its bubble.
   *
   * Free and instant when anybody in the thread already asked — the words came
   * with the message. Otherwise one at a time, like `speak`: the service writes
   * out one note at a time, and a second request would only queue behind it.
   */
  async function showText(message: MessageDto): Promise<void> {
    const kept = attachmentsOf(message).find((media) =>
      isAudioContentType(media.contentType),
    )?.transcript
    if (kept) {
      setTranscripts((current) => ({ ...current, [message._id]: kept.text }))
      return
    }
    if (transcribing !== null) return
    setTranscribing(message._id)
    try {
      const result = await transcribeApi.mutateAsync({ conversationId, messageId: message._id })
      setTranscripts((current) => ({ ...current, [message._id]: result.text }))
    } catch (error) {
      // A ceiling, not a gate, for `speak`'s reason: `transcriptsPerDay` is
      // finite on every tier, so there is nothing to sell here.
      await showAlert(
        t('chat.transcriptUnavailable'),
        t(
          errorCodeOf(error) === 'QUOTA_EXCEEDED'
            ? 'chat.transcriptLimit'
            : 'chat.transcriptFailed',
        ),
      )
    } finally {
      setTranscribing(null)
    }
  }

  /**
   * Long-press on any bubble. Correction used to *be* the gesture, on the
   * other person's text only; it is one row here, which is what let the other
   * three exist at all.
   */
  async function openActions(
    message: MessageDto,
    alreadyTranslated: boolean,
    anchor?: AnchorRect,
  ): Promise<void> {
    const picture = pictureOf(message)
    /*
     * Which languages the letters could be in, the author's first: a Russian
     * sentence without `ы` or `ё` reads the same through the Ukrainian table,
     * and the person who wrote it is the best guess at which one they meant.
     */
    const author = isMine(message) ? me.data : partner
    const romanization =
      message.type === 'text' && romanizations[message._id] === undefined
        ? romanizationFor(message.body, [
            message.translation?.sourceLang,
            ...(author?.nativeLanguages ?? []).map((language) => language.code),
            ...(author?.learning ?? []).map((language) => language.code),
            ...conversationLangs,
          ])
        : null
    // Nothing left to act on: a withdrawn message is a placeholder, and the
    // one thing anyone might want — hiding it — is offered through the same
    // row, so it is still worth opening.
    const actions = messageActionsFor({
      canTranslate: translateTarget !== undefined,
      /*
       * The same detection the server runs, for the same message, so the row
       * appears exactly when the tap would work. Its answer is never sent —
       * the server decides again from the text it holds, because a language
       * named by a client would pick the cache key it writes under.
       */
      canSpeak:
        voiceService &&
        speechLanguageFor(message.body, {
          sourceLang: message.translation?.sourceLang,
          contextLangs: conversationLangs,
        }) !== undefined,
      // The rules run here. Chinese and Japanese need the voice service, so
      // they wait for a deployment that has one — and for any reading of
      // theirs already in flight.
      canRomanize:
        romanization?.engine === 'rules' ||
        (romanization?.engine === 'service' && voiceService && romanizing === null),
      canExplain: copilot.canExplain,
      bodyLength: message.body.trim().length,
      sentenceCount: splitSentences(message.body).length,
      wordCount: lookupWords(message.body).length,
      mine: isMine(message),
      type: message.type,
      // Nothing to copy, translate, share or keep in a view-once message:
      // `withoutViewOnceFallback` has already emptied its body, and its file
      // never reaches the thread. Said here too so the rule does not depend on
      // where the message came in.
      hasBody: !message.viewOnce && message.body.trim().length > 0,
      hasMedia: attachmentsOf(message).length > 0,
      alreadyTranslated,
      // Evaluated here rather than in the menu, so the row and the server
      // agree on one rule from `@langx/shared` instead of two copies of it.
      // Not where the composer an edit opens is not drawn.
      canEdit: !readOnly && canEditMessage(message, me.data?._id ?? '', new Date()),
      corrected: message.corrected === true,
      // The menu's rule is "drop every row that sends", which is exactly what
      // a suspended or deleted account needs too — except Forward, which
      // sends to somebody else and is refused only out of a real channel.
      channel: readOnly,
      fromChannel: channel,
      starred: message.starred === true,
      pinned: pinned?.messageId === message._id,
      // Strict, like `corrected` above: an unknown shape reads as "not kept"
      // rather than offering to remove a card that does not exist.
      echoed: message.echoed === true,
      t,
    })

    const picked = await openMessageMenu({
      preview: message.call
        ? // Worded for whoever is reading, as the row itself is.
          t(callRowLabel(message.call, isMine(message)).title)
        : stripFormatting(message.body) || t(messagePreviewKey(message.type)),
      mine: isMine(message),
      // Their bubble's hue, so the lifted copy is the bubble under the finger.
      // Not a call's or a gift's row, which is not drawn as their bubble.
      ...(partnerHue && !isMine(message) && !isServerRecord(message) ? { tint: partnerHue } : {}),
      // So the menu lifts the picture out of the thread rather than the word
      // "Photo". Audio is left out on purpose: see `MessageMenuRequest`.
      ...(picture ? { picture, caption: message.body } : {}),
      // Looked up rather than passed down: `endsGroup` belongs to the row, and
      // a fourth positional argument on `onLongPress` is how the anchor and
      // the flag start arriving in the wrong order.
      tail: rows.some(
        (row) => row.kind === 'message' && row.message._id === message._id && row.endsGroup,
      ),
      actions,
      ...(anchor ? { anchor } : {}),
      // A withdrawn message cannot carry a reaction, so it gets no strip. Nor
      // does anything in a channel: a reaction is addressed to whoever wrote
      // the message, and `@langx` is a process that will never read one.
      // Nor does the row a call or a gift leaves, which is not something
      // anybody said.
      ...(message.deleted || readOnly || isServerRecord(message)
        ? {}
        : { reactions: MESSAGE_REACTIONS, myReaction: message.myReaction }),
    })
    if (!picked) return

    if (picked.kind === 'reaction') {
      await react(message, picked.emoji)
      return
    }

    if (picked.id === 'reply') {
      setPart(null)
      setReplyingTo(message)
    } else if (picked.id === 'replyPart' || picked.id === 'correctPart') {
      setChoosingPart({ message, mode: picked.id === 'replyPart' ? 'reply' : 'correct' })
    } else if (picked.id === 'words') {
      setLookingUp({ message, word: null })
    } else if (picked.id === 'copy') {
      await Clipboard.setStringAsync(message.body)
      showToast(t('chat.copied'))
    } else if (picked.id === 'share') {
      await shareLink({ message: message.body })
    } else if (picked.id === 'translate') {
      await translate(message, alreadyTranslated)
    } else if (picked.id === 'explain') {
      copilot.explain(message)
    } else if (picked.id === 'speak') {
      await speak(message)
    } else if (picked.id === 'romanize') {
      if (romanization?.engine === 'rules') {
        const latin = romanization.romanize(message.body)
        setRomanizations((current) => ({ ...current, [message._id]: latin }))
      } else if (romanization?.engine === 'service') {
        await romanizeRemotely(message)
      }
    } else if (picked.id === 'correct') {
      setPart(null)
      setCorrecting(message)
      setDraft(message.body)
    } else if (picked.id === 'delete') {
      await removeMessage(message)
    } else if (picked.id === 'edit') {
      setEditing(message)
      setCorrecting(null)
      setReplyingTo(null)
      setDraft(message.body)
    } else if (picked.id === 'star') {
      await emit('message:star', {
        conversationId,
        messageId: message._id,
        starred: message.starred !== true,
      })
    } else if (picked.id === 'pin') {
      await emit('conversation:pin', {
        conversationId,
        messageId: pinned?.messageId === message._id ? null : message._id,
      })
    } else if (picked.id === 'phrase') {
      /*
       * Their sentence, already in the example field, with the term left for
       * the reader to write — the word they want is a judgement the app cannot
       * make from a sentence.
       *
       * Sliced to `PHRASE_EXAMPLE_MAX_LENGTH`, because `FormField`'s
       * `maxLength` bounds *typing* and not a value handed to it: an unsliced
       * 2000-character body would look accepted in the form and then be
       * refused by `sendPhraseSchema` on save.
       *
       * `params`, never a query string built by hand: `routeLiterals.test.ts`
       * treats an interpolated literal as a wildcard, so a typo in one is
       * exactly what it cannot catch.
       */
      router.push({
        pathname: '/(app)/phrase-card',
        params: {
          id: conversationId,
          ...(translateInto ? { lang: translateInto } : {}),
          example: message.body.slice(0, PHRASE_EXAMPLE_MAX_LENGTH),
        },
      })
    } else if (picked.id === 'echo') {
      await (message.echoed ? removeEcho(message) : addEcho(message))
    } else if (picked.id === 'forward') {
      setForwarding(message)
    } else if (picked.id === 'saveMedia') {
      await saveMessageMedia(message)
    } else if (picked.id === 'report') {
      reportMessage(message)
    }
  }

  /**
   * Sends the message the picker was opened for into the thread picked.
   *
   * Only the ids travel; the server reads the words and the files itself and
   * checks the target the way it checks any send. The refusals worth naming
   * are the two a person can do something about, and both are about the
   * *target*: its media gate, and today's attachments.
   */
  async function forwardTo(target: ConversationDto): Promise<void> {
    const message = forwarding
    setForwarding(null)
    if (!message) return
    try {
      const socket = await getSocket()
      const saved = await emitWithAck<MessageDto>(socket, 'message:forward', {
        conversationId: target._id,
        messageId: message._id,
      })
      // Into this very thread: drawn from the ack, as a send is. See `landed`.
      if (target._id === conversationId) landed(saved)
      showToast(t('conversationPicker.forwarded'))
    } catch (error) {
      const code = errorCodeOf(error)
      void showAlert(
        t('chat.couldNotSend'),
        code === 'QUOTA_EXCEEDED'
          ? t('chat.mediaQuota')
          : code === 'MEDIA_LOCKED'
            ? t('chat.mediaLocked', { count: Math.max(1, target.mediaLockedFor) })
            : t('common.retry'),
      )
    }
  }

  /**
   * Every file on the message into the phone's gallery, in the order the
   * bubble shows them. Out here a toast is visible — unlike inside the
   * viewer, whose `Modal` sits above `ToastHost` — so success gets one and a
   * failure gets an alert, which is the split `toast.ts` asks for.
   */
  async function saveMessageMedia(message: MessageDto): Promise<void> {
    try {
      for (const item of attachmentsOf(message)) {
        if ((await saveMediaToDevice(item)) === 'denied') {
          await showAlert(t('photo.saveFailed'), t('photo.saveDenied'))
          return
        }
      }
    } catch {
      await showAlert(t('photo.saveFailed'), t('common.retry'))
      return
    }
    showToast(t('photo.saved'))
  }

  /**
   * Keeps a sentence.
   *
   * The private translation this screen is holding travels with the request.
   * It lives only in `translations` — a reader's own view of somebody else's
   * sentence, never stored — so the server cannot find it, and sending it is
   * what stops a second translation being paid for.
   */
  async function addEcho(message: MessageDto): Promise<void> {
    try {
      const result = await captureEcho.mutateAsync({
        source: {
          kind: 'chat',
          conversationId,
          messageId: message._id,
          ...(translations[message._id] && translateTarget
            ? { translation: translations[message._id], translationLang: translateTarget }
            : {}),
        },
      })
      if (result.created) track({ name: 'echo_card_captured', properties: { source: 'chat' } })
      showToast(t(result.created ? 'echo.added' : 'echo.alreadyAdded'))
    } catch (error) {
      /*
       * No paywall, deliberately — and this is the one place the difference
       * from `translate` above matters. `echoCapturesPerDay` is the same 250
       * on every plan, so the upgrade screen would be offering something that
       * does not exist. A ceiling gets an explanation; only a gate gets a
       * price.
       */
      if (errorCodeOf(error) === 'QUOTA_EXCEEDED') {
        await showAlert(
          t('echo.limitTitle'),
          t('echo.limitBody', { count: PLAN_LIMITS.free.echoCapturesPerDay ?? 0 }),
        )
      } else {
        await showAlert(t('echo.addFailedTitle'), t('common.retry'))
      }
    }
  }

  async function removeEcho(message: MessageDto): Promise<void> {
    try {
      await removeEchoApi.mutateAsync({ idOrSourceKey: `msg:${message._id}`, conversationId })
      showToast(t('echo.removed'))
    } catch {
      await showAlert(t('echo.removeFailedTitle'), t('common.retry'))
    }
  }

  /**
   * Every mutation is the same three lines, and the failure is always the same
   * sentence: the server has already refused with a reason the user cannot act
   * on ("only within two days"), so the alert says what happened rather than
   * repeating a rule the menu should not have offered in the first place.
   */
  async function emit(event: string, payload: Record<string, unknown>): Promise<void> {
    const socket = await getSocket()
    try {
      await emitWithAck(socket, event, payload)
    } catch {
      void showAlert(t('chat.actionFailed'), t('common.retry'))
    }
  }

  /**
   * Tapping the emoji already on the message clears it — the server treats a
   * repeat as a toggle, so nothing here has to know the current state.
   */
  async function react(message: MessageDto, emoji: string): Promise<void> {
    await emit('message:react', { conversationId, messageId: message._id, emoji })
  }

  /**
   * Two different things behind one row.
   *
   * "Delete for me" is a filter on your own copy and never expires; withdrawing
   * it from the other person is only your own message, only within
   * `MESSAGE_DELETE_WINDOW_MS`, and is the one that needs asking about. When
   * only one of them is possible there is nothing to choose between, so it is
   * confirmed rather than offered as a menu of one.
   */
  async function removeMessage(message: MessageDto): Promise<void> {
    const canWithdraw = canDeleteForEveryone(message, me.data?._id ?? '', new Date())
    const scope = canWithdraw
      ? await chooseAlert(t('chat.deleteTitle'), t('chat.deleteBothSides'), [
          { label: t('chat.deleteForEveryone'), value: 'everyone', destructive: true },
          { label: t('chat.deleteForMe'), value: 'me' },
        ])
      : await chooseAlert(t('chat.deleteTitle'), t('chat.deleteOwnSide'), [
          { label: t('chat.deleteForMe'), value: 'me' },
        ])
    if (!scope) return

    await emit('message:delete', { conversationId, messageId: message._id, scope })
  }

  /**
   * Tapping a quote.
   *
   * `planJump` decides between scrolling and fetching, and the common case is
   * scrolling — most replies answer something a few rows up. `rowsRef` keeps
   * this handler stable so it does not defeat `MessageBubble`'s memo, the same
   * trick `onLongPress` uses below.
   */
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  })

  const flash = useCallback((messageId: string) => {
    setHighlighted(messageId)
    setTimeout(() => setHighlighted((current) => (current === messageId ? null : current)), 1400)
  }, [])

  const onJumpTo = useCallback(
    (messageId: string) => {
      const plan = planJump(rowsRef.current, messageId)
      if (plan.kind === 'scroll') {
        listRef.current?.scrollToIndex({ index: plan.index, viewPosition: 0.5, animated: true })
      } else {
        setJumpAnchor(plan.anchorId)
      }
      flash(messageId)
    },
    [flash],
  )

  const onReply = useCallback((message: MessageDto) => {
    setPart(null)
    setReplyingTo(message)
  }, [])
  /**
   * Stable, for the same reason `onLongPress` below is.
   *
   * It was an inline arrow passed straight into a `memo`'d `MessageBubble`, so
   * every bubble's props were unequal on every render — which meant every
   * keystroke in the composer re-rendered every visible bubble, on the same JS
   * thread the swipe gesture used to run on. `setViewing` is a setter and is
   * already stable, so this needs no ref.
   */
  const onOpenMedia = useCallback(
    (items: Media[], index: number) => setViewing({ items, index }),
    [],
  )

  /**
   * A view-once bubble tapped. Its own screen rather than `PhotoViewer` — see
   * `view-once.tsx` for why it cannot be a modal. The sender is told why
   * nothing opens instead of being shown nothing; a used-up one says it has
   * been opened, which is what a second device needs to hear.
   */
  const viewerIdRef = useRef(me.data?._id)
  viewerIdRef.current = me.data?._id
  const onOpenViewOnce = useCallback(
    (message: MessageDto) => {
      const view = message.viewOnce
      if (!view) return
      if (message.senderId === viewerIdRef.current) {
        showToast(t('viewOnce.onlyRecipient'))
        return
      }
      if (viewOnceState(view) === 'gone') {
        showToast(t('viewOnce.gone'))
        return
      }
      router.push({
        pathname: '/(app)/view-once',
        params: { conversationId, messageId: message._id, senderId: message.senderId },
      })
    },
    [conversationId, t],
  )

  /**
   * Centre the window on what it was opened for, once — not on every page it
   * loads afterwards, or paging further back would keep yanking the reader
   * to the anchor.
   */
  const centred = useRef<string | null>(null)
  useEffect(() => {
    if (!jumpAnchor) {
      centred.current = null
      return
    }
    if (centred.current === jumpAnchor) return
    const index = rows.findIndex(
      (row) => row.kind === 'message' && String(row.message._id) === jumpAnchor,
    )
    if (index < 0) return
    centred.current = jumpAnchor
    listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false })
  }, [jumpAnchor, rows])

  /**
   * Referentially stable for the life of the screen, which is what keeps
   * `MessageBubble`'s `memo` worth having: a handler rebuilt every render would
   * make every bubble's props unequal and re-render the whole thread on each
   * keystroke. The ref is what lets it go on closing over fresh state anyway.
   */
  const openActionsRef = useRef(openActions)
  useEffect(() => {
    openActionsRef.current = openActions
  })
  const onLongPress = useCallback(
    (message: MessageDto, alreadyTranslated: boolean, anchor?: AnchorRect) => {
      void openActionsRef.current(message, alreadyTranslated, anchor)
    },
    [],
  )

  /**
   * Double tap to heart it, stabilised for the same reason.
   *
   * Sends the heart from `MESSAGE_REACTIONS` rather than a new one, so this is
   * the gesture and nothing else: the same emoji the menu's strip offers, the
   * same toggle, and a second double tap takes it off again.
   */
  const reactRef = useRef(react)
  useEffect(() => {
    reactRef.current = react
  })
  const onReact = useCallback((message: MessageDto) => {
    void reactRef.current(message, DOUBLE_TAP_REACTION)
  }, [])

  /** The bubble's replay control, stabilised for the same reason. */
  const speakRef = useRef(speak)
  useEffect(() => {
    speakRef.current = speak
  })
  const onReplayReading = useCallback((message: MessageDto) => {
    void speakRef.current(message)
  }, [])

  /** The voice note's "Show text", stabilised for the same reason. */
  const showTextRef = useRef(showText)
  useEffect(() => {
    showTextRef.current = showText
  })
  const onShowText = useCallback((message: MessageDto) => {
    void showTextRef.current(message)
  }, [])

  /** The bubble's Echo chip, stabilised for the same reason. */
  const addEchoRef = useRef(addEcho)
  useEffect(() => {
    addEchoRef.current = addEcho
  })
  const onEcho = useCallback((message: MessageDto) => {
    void addEchoRef.current(message)
  }, [])

  /**
   * The last six of the bubble's handlers, stabilised for the same reason.
   *
   * Four were inline arrows and two were passed by name, so every bubble's
   * props were still unequal on every render: a message arriving, a page of
   * history landing or the typing dots appearing re-rendered every row on
   * screen, on the JS thread that also has to keep up with the scroll.
   */
  const bubbleActionsRef = useRef({
    answerAsk,
    respondMeeting,
    answerQuiz,
    answerPoll,
    cardAction,
    addToCalendar,
  })
  useEffect(() => {
    bubbleActionsRef.current = {
      answerAsk,
      respondMeeting,
      answerQuiz,
      answerPoll,
      cardAction,
      addToCalendar,
    }
  })
  const onAnswerAsk = useCallback((message: MessageDto, ask: MessageAsk) => {
    bubbleActionsRef.current.answerAsk(message, ask)
  }, [])
  const onRespondMeeting = useCallback(
    (message: MessageDto, status: 'accepted' | 'declined' | 'cancelled') => {
      void bubbleActionsRef.current.respondMeeting(message, status)
    },
    [],
  )
  const onAnswerQuiz = useCallback((message: MessageDto, index: number) => {
    void bubbleActionsRef.current.answerQuiz(message, index)
  }, [])
  const onAnswerPoll = useCallback((message: MessageDto, optionId: string) => {
    void bubbleActionsRef.current.answerPoll(message, optionId)
  }, [])
  const onCardAction = useCallback((message: MessageDto) => {
    bubbleActionsRef.current.cardAction(message)
  }, [])
  const onAddToCalendar = useCallback((message: MessageDto) => {
    void bubbleActionsRef.current.addToCalendar(message)
  }, [])

  /**
   * Places a call from this thread.
   *
   * The two refusals that come back here are the ones that happen before
   * anything rings — a microphone or camera that could not be had, a call
   * already in progress — and they are an alert over the thread. Everything
   * the *server* refuses is said by the call screen itself, as the line it
   * closes with.
   */
  async function startCall(
    media: CallMedia,
    source: 'header' | 'row' | 'meeting' | 'siri',
  ): Promise<void> {
    if (!partner || callGate === 'hidden') return
    if (callGate === 'locked') {
      void showAlert(t('chat.mediaLockedTitle'), t('calls.locked', { count: mediaLockedFor }))
      return
    }
    try {
      await placeCall({
        conversationId,
        peer: {
          _id: partner._id,
          handle: partner.handle,
          displayName: partner.displayName,
          ...(partner.avatarUrl ? { avatarUrl: partner.avatarUrl } : {}),
        },
        media,
        source,
      })
    } catch (error) {
      if (!(error instanceof CallRefusal)) return
      void showAlert(
        t(media === 'video' ? 'calls.videoCall' : 'calls.voiceCall'),
        t(closingLine({ kind: 'refused', code: error.code }), { name: partner.displayName }),
      )
    }
  }

  /** "Call back" on a call's row, stabilised for `MessageBubble`'s memo like the rest. */
  const startCallRef = useRef(startCall)
  useEffect(() => {
    startCallRef.current = startCall
  })
  const onCallBack = useCallback((message: MessageDto) => {
    if (message.call) void startCallRef.current(message.call.media, 'row')
  }, [])
  /*
   * A call asked for from outside the thread — Siri, which cannot place one
   * itself (see `CallingHandler.swift`). Placed once, and only when the gate's
   * every input has arrived: until the app config, the profile and the first
   * page are in, the gate reads "hidden" for a thread that may well be open,
   * and deciding then would drop the call. Through `startCall`, so a locked
   * thread explains itself rather than ringing.
   */
  const requestedCall = useRef<CallMedia | null>(
    callParam === 'audio' || callParam === 'video' ? callParam : null,
  )
  const callGateSettled =
    appConfig.data !== undefined &&
    me.data !== undefined &&
    partner !== undefined &&
    messages.data !== undefined
  useEffect(() => {
    const media = requestedCall.current
    if (!media || !callGateSettled) return
    requestedCall.current = null
    if (callGate !== 'hidden') void startCallRef.current(media, 'siri')
  }, [callGateSettled, callGate])
  /** "Call now" on an agreed time's card. A voice call: the card never said which. */
  const onMeetingCall = useCallback(() => {
    void startCallRef.current('audio', 'meeting')
  }, [])
  /*
   * The clock the meeting cards' "Call now" is decided against, moved on every
   * half minute — but only while there is an agreed time in the thread to
   * decide about, so a thread without one never re-renders for it.
   */
  const hasAgreedTime = useMemo(
    () => rows.some((row) => row.kind === 'message' && row.message.meeting?.status === 'accepted'),
    [rows],
  )
  const [meetingNow, setMeetingNow] = useState(() => Date.now())
  useEffect(() => {
    if (!hasAgreedTime || callGate === 'hidden') return
    setMeetingNow(Date.now())
    const timer = setInterval(() => setMeetingNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [hasAgreedTime, callGate])

  /**
   * The header's call button. Behind the consent gate it explains the gate
   * rather than offering a choice that would only be refused; otherwise it
   * drops down the two kinds of call, under the button.
   */
  const callButton = useRef<View>(null)
  const [callMenu, setCallMenu] = useState<AnchorRect | null>(null)
  function openCallMenu(): void {
    if (callGate === 'locked') {
      void showAlert(t('chat.mediaLockedTitle'), t('calls.locked', { count: mediaLockedFor }))
      return
    }
    callButton.current?.measureInWindow((x, y, width, height) =>
      setCallMenu({ x, y, width, height }),
    )
  }

  function reportMessage(message: MessageDto): void {
    if (!partnerId) return
    router.push({
      pathname: '/(app)/report',
      params: { userId: partnerId, conversationId, messageId: message._id },
    })
  }

  /**
   * The header's overflow: what the prototype's chat sheet offers that the app
   * already has. Pinning the *chat* is left out — this screen's page carries
   * the pinned message, not the conversation's own flags, so the row could not
   * say whether it would pin or unpin.
   */
  async function openThreadMenu(): Promise<void> {
    if (!partner) return
    const pinned = conversation.data?.pinned ?? false
    const muted = conversation.data?.muted ?? false
    const choice = await chooseAlert(partner.displayName, undefined, [
      { label: t('chat.viewProfile'), value: 'profile' },
      // First of the "find something in here" rows, because it is the one
      // that needs nothing to have been kept.
      { label: t('chatSearch.open'), value: 'search' },
      { label: t('chats.starredMessages'), value: 'starred' },
      // Beside Starred, because the two answer the same question — where did
      // the thing I wanted to keep go — and differ only in how much shape it
      // had when it was kept.
      { label: t('chat.phraseDeck'), value: 'phrases' },
      // The third answer to the same question, and the only one that needs
      // nothing kept first: a photo is already saved by having been sent.
      { label: t('chat.media'), value: 'media' },
      // The same toggle the list offers, where the design puts it as well.
      { label: pinned ? t('chats.unpin') : t('chats.pin'), value: 'pin' },
      // Here as well as on the list, because the thread that is too loud is
      // usually the one somebody is looking at when they decide so.
      { label: muted ? t('chats.unmute') : t('chats.mute'), value: 'mute' },
      // The way back to the review after the card was closed. Absent, not
      // disabled, before unlock: the menu says nothing about a gate.
      ...(reviewOpen
        ? [
            {
              label: t(testimonial.written ? 'testimonials.editMine' : 'testimonials.write'),
              value: 'review' as const,
            },
          ]
        : []),
      // Beside Block and worded like the profile's sheet, so the person who
      // wants out of this thread finds both ways in one place. The redesign
      // only: the current look's menu stays as it shipped.
      ...(v3Thread
        ? [{ label: t('common.report'), value: 'report' as const, destructive: true }]
        : []),
      { label: t('common.block'), value: 'block', destructive: true },
    ])
    if (choice === 'profile') {
      openProfile(partner.handle, `/(app)/chat/${conversationId}`)
    } else if (choice === 'search') {
      setSearching(true)
    } else if (choice === 'starred') {
      router.push('/(app)/starred')
    } else if (choice === 'phrases') {
      router.push({ pathname: '/(app)/phrases', params: { id: conversationId } })
    } else if (choice === 'media') {
      router.push({ pathname: '/(app)/chat-media', params: { id: conversationId } })
    } else if (choice === 'pin') {
      flags.mutate({ conversationId, pinned: !pinned })
    } else if (choice === 'mute') {
      flags.mutate({ conversationId, muted: !muted })
    } else if (choice === 'review') {
      setReviewing(true)
    } else if (choice === 'report') {
      // The person, not one message: the conversation id only says where it
      // happened. The operator panel finds the last messages by the pair.
      router.push({ pathname: '/(app)/report', params: { userId: partnerId, conversationId } })
    } else if (choice === 'block') {
      // The same question the profile asks, so the two places agree.
      const yes = await confirmAlert({
        title: t('common.block'),
        message: t('profile.blockConfirm', { name: partner.displayName }),
        confirmLabel: t('common.block'),
        destructive: true,
      })
      if (!yes) return
      block.mutate(partnerId, {
        onSuccess: () => {
          /*
           * Blocking leaves nothing to look at. Pushed, that means going back
           * to the list; in a panel the list is already there, so the panel
           * empties instead — `goBackTo` would navigate the chats tab to
           * itself and leave the blocked thread on screen.
           */
          if (embedded) onClose?.()
          else goBackTo('/(app)/(tabs)/chats')
          showToast(t('profile.blocked', { name: partner.displayName }))
        },
      })
    }
  }

  /**
   * The composer's mode, as the banner shows it: what it says and what its
   * cross undoes. Edit wins over correct wins over reply — the order `send`
   * checks them in, so the banner never names a mode the send would not take.
   */
  const mode = editing
    ? {
        label: t('chat.editing'),
        preview: editing.body,
        clear: () => {
          setEditing(null)
          setDraft('')
        },
      }
    : correcting
      ? {
          label: t('chat.correcting'),
          preview: stripFormatting(correctingPart ?? correcting.body),
          clear: () => {
            setCorrecting(null)
            setDraft('')
          },
        }
      : asking
        ? {
            label:
              asking === 'correction' ? t('chat.askingCorrection') : t('chat.askingPronunciation'),
            preview:
              asking === 'correction'
                ? t('chat.askingCorrectionHint')
                : t('chat.askingPronunciationHint'),
            clear: () => setAsking(null),
          }
        : sendTranslated && translateInto
          ? {
              label: t('chat.sendTranslatedBanner', { language: names.language(translateInto) }),
              preview: t('chat.sendTranslatedHint'),
              clear: () => setSendTranslated(false),
            }
          : replyingTo
            ? {
                label: isMine(replyingTo)
                  ? t('chat.replyingToYourself')
                  : t('chat.replyingTo', { name: partner?.displayName ?? t('chat.them') }),
                preview:
                  stripFormatting(replyQuote ?? replyingTo.body) ||
                  t(messagePreviewKey(replyingTo.type)),
                clear: () => setReplyingTo(null),
              }
            : null

  /*
   * Conversation starters, when the thread has nothing to answer: no message
   * yet, or a newest one that has gone stale. `threadItems`, not `items`, so a
   * sentence just sent — still a stand-in — puts them away at once; an unsent
   * row, a scheduled message, a picked attachment or a recording does the
   * same, since the person has plainly started. Not in a window
   * opened on an old message (the newest is not loaded there), not in a mode
   * (a reply or an edit is already a sentence with a purpose), and not while
   * the thread is loading or failed, when "empty" is not known yet.
   */
  // The same query the pending rows draw from, so this costs no request.
  const scheduledCount = useScheduledMessages(conversationId).data?.length ?? 0
  const offerTopics =
    !readOnly &&
    !mode &&
    jumpAnchor === null &&
    unsent.length === 0 &&
    scheduledCount === 0 &&
    pendingMedia.length === 0 &&
    !recorder.isRecording &&
    (state === 'empty' || state === 'content') &&
    startersDue(threadItems[0]?.createdAt, Date.now())

  /*
   * The v3 composer's Correct, Translate, Echo and Explain: the long-press
   * menu's own four rows, for the other person's newest message. Not in a window opened
   * on an old message, whose "newest" is only the newest loaded. The composer
   * decides when to draw them; this decides what they would do.
   */
  const theirLatest = useMemo(() => latestToActOn(items, viewerId), [items, viewerId])
  const latestActions: LatestActions | null =
    v3Thread && !readOnly && jumpAnchor === null && theirLatest
      ? {
          // The menu's Correct, exactly: the whole message into the field.
          correct: () => {
            setPart(null)
            setCorrecting(theirLatest)
            setDraft(theirLatest.body)
          },
          translate:
            translateTarget && translations[theirLatest._id] === undefined
              ? () => void translate(theirLatest, false)
              : undefined,
          translating: translating === theirLatest._id,
          echo: theirLatest.echoed === true ? undefined : () => void addEcho(theirLatest),
          // The menu's own gate: `latestToActOn` has already narrowed this to
          // their text, and `readOnly` keeps it out of a channel.
          explain: copilot.canExplain ? () => copilot.explain(theirLatest) : undefined,
        }
      : null
  /**
   * Their bubbles' fill in the v3 look: the hue the band above is drawn in.
   * A string, so the bubbles' memo compares it by value.
   */
  const partnerHue = v3Thread && partner ? v3.hues[partnerHueFor(partner._id)] : undefined
  /**
   * What the celebrating row draws. Share opens the streak's card — the one
   * the streak screen shares — with the sentence as its fallback: the days
   * and the invite, never tokens.
   */
  const myHandle = me.data?.handle
  const celebrated = celebrating
    ? rewards[celebrating]?.chips.find((chip) => chip.kind === 'streak')
    : undefined
  const rowCelebration = useMemo(
    () => ({
      onShare:
        celebrated?.kind === 'streak' && myHandle
          ? () =>
              setStreakCard({
                kind: 'streak',
                headline: String(celebrated.days),
                caption: t('share.cardStreakCaption', { count: celebrated.days }),
                fallback: streakShareText(t, { count: celebrated.days, handle: myHandle }),
              })
          : undefined,
      compact: keyboardUp,
      onClose: () => setCelebrating(null),
    }),
    [celebrated, myHandle, t, keyboardUp],
  )
  /** One sentence for both composers: what the field says before anything is typed. */
  const composerPlaceholder = correcting
    ? t('chat.writeCorrection')
    : // `state`, not `items.length`: a thread that failed to load
      // also has no rows, and inviting somebody to say hello to a
      // person they have been talking to for months is the same
      // wrong answer the list above used to give.
      state === 'empty' && partner
      ? t('chat.sayHello', { name: partner.displayName })
      : t('chat.writeMessage')

  /*
   * Every prop the thread's FlatList gets, made stable across a keystroke.
   *
   * FlatList is a PureComponent, and it was handed a new renderItem, header,
   * footer, scroll handler and `maintainVisibleContentPosition` object on
   * every render of this screen — which typing is, once per character. Each
   * one re-rendered every mounted cell: the bubbles' own `memo` bailed out,
   * but the cells, the reward wrappers and the header's cards did not. Now
   * the list re-renders only when something it draws has changed.
   */
  const partnerName = partner?.displayName ?? t('chat.them')
  /** The header's send paths, read at press time so the header can stay memoised. */
  const headerActions = useRef({ sendAttachments, retry, openUnsentActions })
  headerActions.current = { sendAttachments, retry, openUnsentActions }
  /*
   * An unsent row whose message has arrived after all — a retry that landed,
   * an ack lost on the way back — is dropped here, in the render the message
   * arrives in, rather than a commit later by the effect that retires it
   * from state. The same rule `threadItems` applies to stand-ins.
   */
  const visibleUnsent = useMemo(() => {
    if (unsent.length === 0) return unsent
    const arrived = new Set(items.map((message) => message.clientId).filter(Boolean))
    return arrived.size === 0 ? unsent : unsent.filter((row) => !arrived.has(row.clientId))
  }, [unsent, items])
  const listHeader = useMemo(
    () => (
      <>
        {pending.length > 0 ? (
          <View style={styles.unsentBlock}>
            {pending.map((row) => {
              const discard = () => setPending((list) => removePending(list, row.clientId))
              return (
                <PendingMediaBubble
                  key={row.clientId}
                  item={row}
                  onRetry={() => {
                    setPending((list) => removePending(list, row.clientId))
                    void headerActions.current.sendAttachments(
                      row.files ?? [attachmentOf(row)],
                      row.body,
                      row.viewOnce,
                    )
                  }}
                  onDiscard={discard}
                  onLongPress={() =>
                    void headerActions.current.openUnsentActions({
                      body: row.body ?? '',
                      preview: row.body || t(messagePreviewKey(row.kind)),
                      discard,
                    })
                  }
                />
              )
            })}
          </View>
        ) : null}
        {visibleUnsent.length > 0 ? (
          <View style={styles.unsentBlock}>
            {visibleUnsent.map((message) => {
              const discard = () => setUnsent((list) => removeUnsent(list, message.clientId))
              const openActions = () =>
                void headerActions.current.openUnsentActions({
                  body: message.body,
                  preview: message.body,
                  discard,
                })
              if (v3Thread) {
                return (
                  <UnsentRowV3
                    key={message.clientId}
                    body={message.body}
                    retrying={retrying.has(message.clientId)}
                    onRetry={() => void headerActions.current.retry(message)}
                    onDiscard={discard}
                    onLongPress={openActions}
                  />
                )
              }
              return (
                <View key={message.clientId} style={styles.unsentRow}>
                  <DiscardUnsentButton onPress={discard} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('chat.notSentRetry')}
                    onPress={() => void headerActions.current.retry(message)}
                    onLongPress={() =>
                      void headerActions.current.openUnsentActions({
                        body: message.body,
                        preview: message.body,
                        discard,
                      })
                    }
                    style={({ pressed }) => [styles.unsent, pressed && styles.unsentPressed]}
                  >
                    <Text style={styles.unsentBody}>{message.body}</Text>
                    <Text style={styles.unsentNote}>
                      <Feather name="alert-circle" size={12} /> {t('chat.notSentRetry')}
                    </Text>
                  </Pressable>
                </View>
              )
            })}
          </View>
        ) : null}
        {/* Your own words still to come, under everything already sent. */}
        <ScheduledMessageRows conversationId={conversationId} />
        {/*
        Last, so it sits nearest the composer: inverted, this header
        is the bottom of the thread, and the other person typing is
        the newest thing in it.
      */}
        {partnerTyping ? <TypingIndicator v3={v3Thread} hue={partnerHue} /> : null}
        {/*
          Nearest the composer, and not a message: the first time
          somebody wrote back, once it has been answered. A jump
          into the history is a slice, and says nothing about who
          spoke first.
        */}
        {partner ? (
          <FirstReplyCard
            conversationId={conversationId}
            partnerId={partnerId}
            partnerName={partnerName}
            partnerIsPerson={partner.official !== true && !readOnly}
            messages={items}
            hasOlder={jumpAnchor !== null || messages.hasNextPage}
          />
        ) : null}
        {/* Last of all, nearest the composer — and not a message. */}
        {reviewOpen && (!testimonial.written || reviewedHere) ? (
          <ThreadTestimonialCard
            conversationId={conversationId}
            name={partnerName}
            done={testimonial.written && reviewedHere}
            onWrite={() => setReviewing(true)}
            onEdit={() => setReviewing(true)}
          />
        ) : null}
      </>
    ),
    [
      pending,
      visibleUnsent,
      retrying,
      styles,
      t,
      conversationId,
      partnerTyping,
      v3Thread,
      partnerHue,
      partner,
      partnerId,
      partnerName,
      readOnly,
      items,
      jumpAnchor,
      messages.hasNextPage,
      reviewOpen,
      testimonial?.written,
      reviewedHere,
    ],
  )
  const showThreadTip = items.length < SHORT_THREAD_MESSAGES && !offerTopics
  const listFooter = useMemo(
    () => (
      <>
        {thread.isFetchingNextPage ? <ActivityIndicator style={styles.older} /> : null}
        {/* One opener at a time: the starters above the composer
        are the same invitation, and a better one when offered. */}
        {showThreadTip ? <ComposerHint slot="chat" style={styles.threadTip} /> : null}
      </>
    ),
    [thread.isFetchingNextPage, showThreadTip, styles],
  )
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = thread
  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])
  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      listRef.current?.scrollToOffset({
        offset: info.averageItemLength * info.index,
        animated: false,
      })
      setTimeout(
        () =>
          listRef.current?.scrollToIndex({
            index: info.index,
            viewPosition: 0.5,
            animated: false,
          }),
        120,
      )
    },
    [],
  )
  const newestId = items[0] ? String(items[0]._id) : null
  const onScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      // Nothing to measure against the content height any more: the
      // bottom of an inverted list is offset 0.
      if (nativeEvent.contentOffset.y <= BOTTOM_ANCHOR_SLACK) {
        if (awayFrom !== null) setAwayFrom(null)
      } else if (awayFrom === null) {
        setAwayFrom(newestId)
      }
    },
    [awayFrom, newestId],
  )
  const renderRow = useCallback(
    ({ item: row, index }: ListRenderItemInfo<MessageRow>) =>
      row.kind === 'day' ? (
        <View style={styles.dayRow}>
          <Text style={[styles.dayLabel, v3Thread && v3Styles.dayChip]}>
            {dayLabel(row.day, { t, locale })}
          </Text>
        </View>
      ) : row.kind === 'unread' ? (
        <View style={styles.unreadRow}>
          <View style={[styles.unreadLine, v3Thread && rowsV3.unreadLine]} />
          <Text style={[styles.unreadLabel, v3Thread && rowsV3.unreadLabel]}>
            {t('chat.newMessages')}
          </Text>
          <View style={[styles.unreadLine, v3Thread && rowsV3.unreadLine]} />
        </View>
      ) : (
        // A stand-in has no server id yet, so a menu or a reply on it
        // would have nothing to act on until the server's copy
        // arrives.
        <ArrivalEntrance
          play={
            v3Thread &&
            !reduceMotion &&
            index < aheadOfSeen.current &&
            arrivals.take(row.key, Date.now())
          }
        >
          <WithRewardChips
            rewards={v3Thread ? rewards[row.message._id] : undefined}
            partnerName={partnerName}
            hue={partnerHue}
            celebration={v3Thread && celebrating === row.message._id ? rowCelebration : undefined}
          >
            <MessageBubble
              message={row.message}
              mine={row.message.senderId === viewerId}
              endsGroup={row.endsGroup}
              partnerName={partnerName}
              translation={translations[row.message._id]}
              translating={translating === row.message._id}
              romanization={romanizations[row.message._id]}
              romanizing={romanizing === row.message._id}
              speaking={speaking === row.message._id}
              hasReading={speech[row.message._id] !== undefined}
              onReplayReading={onReplayReading}
              transcript={transcripts[row.message._id]}
              transcribing={transcribing === row.message._id}
              {...(transcriptService && !isOutgoingId(row.message._id) ? { onShowText } : {})}
              highlighted={highlighted === row.message._id}
              askAnswered={answeredAsks.has(row.message._id)}
              onAnswerAsk={onAnswerAsk}
              onRespondMeeting={onRespondMeeting}
              onAnswerQuiz={onAnswerQuiz}
              onAnswerPoll={onAnswerPoll}
              onCardAction={onCardAction}
              onAddToCalendar={onAddToCalendar}
              meetingWhen={meetingWhenFor(row.message)}
              meetingLength={meetingLengthFor(row.message)}
              meetingTheirWhen={meetingTheirWhenFor(row.message)}
              pending={isOutgoingId(row.message._id)}
              onLongPress={isOutgoingId(row.message._id) ? ignore : onLongPress}
              onEcho={isOutgoingId(row.message._id) ? ignore : onEcho}
              onReply={isOutgoingId(row.message._id) ? ignore : onReply}
              canReply={!readOnly}
              onReact={isOutgoingId(row.message._id) ? ignore : onReact}
              /*
               * The same pair the menu's emoji strip is hidden for, and
               * for the same reason: the server refuses a reaction to a
               * withdrawn message and to an official channel, so offering
               * the gesture there would end in an alert.
               */
              canReact={!readOnly && !row.message.deleted && !isServerRecord(row.message)}
              // Only on the newest call, and not where a call cannot be
              // placed from here at all: then a row is only a record.
              onCallBack={
                callGate !== 'hidden' && row.message._id === newestCallId ? onCallBack : undefined
              }
              onMeetingCall={
                callGate !== 'hidden' && meetingCallOpen(row.message.meeting, meetingNow)
                  ? onMeetingCall
                  : undefined
              }
              onJumpTo={onJumpTo}
              onOpenMedia={onOpenMedia}
              onOpenViewOnce={onOpenViewOnce}
              {...(v3Thread ? { onBurst: onBurstTap } : {})}
              v3={v3Thread}
              partnerHue={partnerHue}
            />
          </WithRewardChips>
        </ArrivalEntrance>
      ),
    [
      styles,
      v3Styles,
      reduceMotion,
      arrivals,
      t,
      locale,
      v3Thread,
      rewards,
      partnerName,
      partnerHue,
      celebrating,
      rowCelebration,
      viewerId,
      translations,
      translating,
      romanizations,
      romanizing,
      speaking,
      speech,
      onReplayReading,
      transcripts,
      transcribing,
      transcriptService,
      onShowText,
      highlighted,
      answeredAsks,
      onAnswerAsk,
      onRespondMeeting,
      onAnswerQuiz,
      onAnswerPoll,
      onCardAction,
      onAddToCalendar,
      meetingWhenFor,
      meetingLengthFor,
      meetingTheirWhenFor,
      onLongPress,
      onEcho,
      onReply,
      readOnly,
      onReact,
      callGate,
      newestCallId,
      onCallBack,
      meetingNow,
      onMeetingCall,
      onJumpTo,
      onOpenMedia,
      onOpenViewOnce,
      onBurstTap,
      rowsV3,
    ],
  )

  return (
    /*
     * `tabbed` only in a panel: there the tab bar is below this, already
     * paying the bottom inset, and paying it twice leaves a band of bare
     * background above the tab line. Pushed, this screen covers the bar and
     * owes the inset itself.
     *
     * v3's ground under v3's header and composer: the dark scheme's is a step
     * deeper than the current look's, and the composer's grey field would
     * nearly vanish against the current one.
     */
    <Screen
      fluid
      tabbed={embedded}
      style={styles.screen}
      {...(v3Thread ? { ground: v3.colors.bg } : {})}
      underStatusBar={v3Thread && !embedded}
    >
      {focused && partner ? <WebTitle page={partner.displayName} /> : null}
      {/*
        The v3 band runs behind the status bar, and every partner hue is light
        in both schemes, so the bar's glyphs go dark over it. Only while this
        screen is focused: unmounting hands the bar back to the root's style,
        so the profile pushed on top, or the list it goes back to, is not left
        with dark glyphs on a dark ground. Before the partner is known the
        band is the surface grey and the root's style already fits it.
      */}
      {v3Thread && !embedded && focused && partner ? <StatusBar style="dark" /> : null}
      {/*
        The whole screen pads for the keyboard, by the keyboard's own reported
        height — see `useKeyboardInset` for why `KeyboardAvoidingView` did not
        do this job here, around the composer or around the screen.
      */}
      <Animated.View style={[styles.avoid, { paddingBottom: keyboardInset }]}>
        {v3Thread ? (
          <ThreadHeaderV3
            partner={partner}
            accountStatus={partnerStatus}
            loading={partnerLoading}
            typing={partnerTyping}
            onBack={embedded ? undefined : () => goBackTo('/(app)/(tabs)/chats')}
            onOpenProfile={() =>
              partner && openProfile(partner.handle, `/(app)/chat/${conversationId}`)
            }
            call={{ gate: callGate, anchor: callButton, onPress: openCallMenu }}
            onMore={() => void openThreadMenu()}
            compact={keyboardUp}
            underStatusBar={!embedded}
          />
        ) : (
          <View style={styles.header}>
            {embedded ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.backPlain')}
                onPress={() => goBackTo('/(app)/(tabs)/chats')}
                hitSlop={12}
                style={styles.back}
              >
                <Feather
                  name={isRtl ? 'arrow-right' : 'arrow-left'}
                  size={22}
                  color={colors.text}
                />
              </Pressable>
            )}
            <Pressable
              style={styles.headerUser}
              onPress={() =>
                partner && openProfile(partner.handle, `/(app)/chat/${conversationId}`)
              }
            >
              {partnerLoading ? (
                <Skeleton width={40} height={40} radius={20} />
              ) : (
                <Avatar
                  url={partner?.avatarUrl}
                  name={partner?.displayName ?? '?'}
                  seed={partner?._id}
                  size={40}
                  online={partner?.isOnline ?? false}
                />
              )}
              <View style={styles.headerText}>
                {partnerLoading ? (
                  <>
                    <Skeleton width={120} height={14} />
                    <Skeleton width={80} height={12} style={styles.headerSkeletonGap} />
                  </>
                ) : (
                  <View style={styles.headerNameRow}>
                    <Text style={styles.headerName} numberOfLines={1}>
                      {partner?.displayName ?? t('chat.title')}
                    </Text>
                    {partner?.official ? <OfficialMark size={14} /> : null}
                    {partner?.country && partnerStatus === 'active' ? (
                      <CountryFlag code={partner.country} size={14} />
                    ) : null}
                  </View>
                )}
                {/*
              One line that is either presence or typing, never both stacked —
              the header is 40px tall and a third line pushes the avatar out of
              alignment with the name. `PresenceLine` keeps that true: online
              and last-seen are mutually exclusive states of one line, not two.
            */}
                {partnerLoading ? null : partnerTyping ? (
                  <Text style={styles.typing}>{t('chat.typing')}</Text>
                ) : (
                  <PresenceLine
                    lastActiveAt={partner?.lastActiveAt}
                    timezone={partner?.timezone}
                    accountStatus={partnerStatus}
                  />
                )}
              </View>
            </Pressable>
            {/*
            Drawn faint while the consent gate is closed, and still pressable:
            the press is what says how many more messages it takes. Not drawn
            at all where a call could never happen — see `callAvailability`.
          */}
            <View style={styles.headerActions}>
              {callGate !== 'hidden' ? (
                <Pressable
                  ref={callButton}
                  accessibilityRole="button"
                  accessibilityLabel={t('calls.call')}
                  hitSlop={6}
                  onPress={openCallMenu}
                  style={styles.more}
                >
                  <Feather
                    name="phone"
                    size={20}
                    color={callGate === 'locked' ? colors.textFaint : colors.text}
                  />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('messageMenu.more')}
                hitSlop={8}
                onPress={() => void openThreadMenu()}
                style={styles.more}
              >
                <Feather name="more-horizontal" size={22} color={colors.text} />
              </Pressable>
            </View>
          </View>
        )}

        {/*
        Above the thread rather than floating over it: a pin is a standing fact
        about the conversation, not a transient control, and it has to survive
        scrolling to the top of the history.
      */}
        {v3Thread ? (
          <PinnedStripV3
            pin={pinStrip}
            hue={partnerHue}
            onJump={onJumpTo}
            onUnpin={() => void emit('conversation:pin', { conversationId, messageId: null })}
          />
        ) : pinned ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chat.goToPinned')}
            onPress={() => onJumpTo(pinned.messageId)}
            style={styles.pinBanner}
          >
            <Feather name="bookmark" size={14} color={colors.accent} />
            <Text style={styles.pinText} numberOfLines={1}>
              {items.find((m) => m._id === pinned.messageId)?.body ?? t('chat.pinnedMessage')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('messageActions.unpin')}
              hitSlop={8}
              onPress={() => void emit('conversation:pin', { conversationId, messageId: null })}
            >
              <Feather name="x" size={15} color={colors.textMuted} />
            </Pressable>
          </Pressable>
        ) : null}

        <View style={styles.thread}>
          {/* The jump button floats over the thread, so it lives in the thread's
          own box rather than the screen's — that keeps it above the composer
          whatever height the composer has grown to. */}
          <View style={styles.listWrap}>
            {state === 'failed' && rows.length === 0 ? (
              /*
               * A thread that did not load drew as an empty one — no messages,
               * composer ready, exactly what a conversation nobody has written
               * in looks like. The two must not share a picture: one invites you
               * to say hello, the other loses what was already said.
               *
               * `rows.length` as well as the state, because a thread that failed
               * to load can still have something to show: a message typed into a
               * tunnel is an unsent row, and an error panel over it would take
               * away the one copy of that sentence there is.
               *
               * The same `flex: 1` the skeleton needs, and for the same reason.
               * The composer stays live: sending does not depend on the history
               * having arrived, and taking it away would strand somebody who
               * only wanted to reply.
               */
              <View style={[styles.list, styles.skeletonFill]}>
                <LoadFailed onRetry={() => void thread.refetch()} />
              </View>
            ) : state === 'skeleton' ? (
              // `flex: 1` because the FlatList it stands in for takes the whole
              // height; without it the composer rides up under the placeholders and
              // then drops when the real thread arrives.
              <View style={[styles.list, styles.skeletonFill]}>
                {SKELETON_BUBBLES.map((key, index) => (
                  <MessageBubbleSkeleton key={key} index={index} />
                ))}
              </View>
            ) : (
              <FlatList
                ref={listRef}
                data={rows}
                keyExtractor={rowKey}
                contentContainerStyle={styles.list}
                /**
                 * The newest message sits at offset 0, and the list grows upward.
                 *
                 * This one prop replaces all the scroll anchoring this screen used
                 * to do by hand. Staying pinned to the newest message becomes the
                 * resting state rather than a `scrollToEnd` chased one frame behind
                 * layout, and a page of history is appended at the *far* end, off
                 * screen, so it can no longer shove what the reader is looking at.
                 * The `atBottom` ref, the `requestAnimationFrame` and the
                 * top-offset threshold all existed to approximate those two
                 * properties, and none of them could do it while the reader was
                 * scrolling.
                 */
                inverted
                /**
                 * Holds the reader's place while they are up in the history.
                 *
                 * `inverted` leaves one case open. Everything new arrives at
                 * index 0, under the reader — a message, the typing dots, a photo
                 * learning its height — and scrolled up, each of those moved the
                 * thread. A message did worse than move it by its own height:
                 * VirtualizedList keeps each row's measurement with the index it
                 * was taken at, so one row added at 0 voided the measurement of
                 * every row it had unmounted, and the average-height guesses it
                 * fell back on threw the thread hundreds of points at a time, and
                 * blanked it for a few frames, for as long as the reader went on
                 * scrolling.
                 *
                 * This pins the first row on screen natively, and VirtualizedList
                 * moves its render window along with it. Only while away: at the
                 * bottom a new message has to push the thread up into view, which
                 * the inverted list already does, and pinned there it would
                 * arrive out of sight. React Native Web has no such prop.
                 */
                maintainVisibleContentPosition={awayFrom !== null ? HOLD_FIRST_VISIBLE : undefined}
                /**
                 * "End" is the end of the data, and inverted that is the oldest
                 * message — so the same prop that means "load more" everywhere else
                 * in the app means "load older" here. It also sidesteps
                 * `onStartReached`, which react-native-web's FlatList does not have.
                 */
                onEndReached={onEndReached}
                onEndReachedThreshold={0.4}
                /**
                 * Header, not footer: inverted, the header is what sits at the
                 * bottom — under the newest message and directly above the
                 * composer, which is where something that failed to send belongs.
                 */
                ListHeaderComponent={listHeader}
                /**
                 * Footer, not header: inverted, the footer is what sits on top —
                 * the spinner for older pages and, on a thread too short to have
                 * any, the opening tip.
                 */
                ListFooterComponent={listFooter}
                /**
                 * Mandatory, not defensive: bubbles are variable height and there
                 * is no `getItemLayout`, so `scrollToIndex` throws outright on a
                 * row the list has not measured. Nudging to an estimate and asking
                 * again is the documented recovery.
                 */
                onScrollToIndexFailed={onScrollToIndexFailed}
                onScroll={onScroll}
                scrollEventThrottle={16}
                /*
                 * Dragging the thread puts the keyboard away, the way every
                 * messenger does, and a tap on a bubble acts on the first try
                 * instead of only closing the keyboard. Taps on bare thread
                 * still dismiss it.
                 */
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                renderItem={renderRow}
              />
            )}

            {/*
          A window is a detour, and the way back has to be obvious — otherwise
          the only exit is sending a message or leaving the screen.
        */}
            {jumpAnchor !== null ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setJumpAnchor(null)}
                style={styles.backToLatest}
              >
                <Feather name="arrow-down-circle" size={15} color={colors.textInverse} />
                <Text style={styles.backToLatestText}>{t('chat.backToLatest')}</Text>
              </Pressable>
            ) : null}

            {awayFrom !== null && jumpAnchor === null ? (
              <JumpToNewest
                v3={v3Thread}
                missed={missed}
                label={missed > 0 ? t('chat.jumpToNew', { count: missed }) : t('chat.jumpToNewest')}
                onPress={() => {
                  listRef.current?.scrollToOffset({ offset: 0, animated: true })
                  setAwayFrom(null)
                }}
              />
            ) : null}
          </View>

          {/*
          The block under the hairline is `ChatComposer`, shared with the
          screen that starts a conversation. What needs a conversation — the
          attach control, the recorder, the microphone — is passed in from
          here, and the mode banner and picked attachments ride above the row.
        */}
          {/*
          A channel has no composer. `@langx` welcomes and announces, and the
          API refuses a message to it — so a box to type in would be offering
          something that answers 403. The line in its place says what the
          thread is, rather than leaving the screen ending in nothing. A
          suspended account gets the same, with its own line.
        */}
          {copilot.card}
          {readOnly ? (
            <View style={styles.channelNote}>
              <Text style={[styles.channelNoteText, v3Thread && rowsV3.channelNoteText]}>
                {t(
                  deleted
                    ? 'chat.deletedOnly'
                    : suspended
                      ? 'chat.suspendedOnly'
                      : 'chat.channelOnly',
                )}
              </Text>
            </View>
          ) : v3Thread ? (
            <ComposerV3
              value={draft}
              onChangeText={onChangeDraft}
              placeholder={composerPlaceholder}
              onSend={() => void send()}
              {...(canSchedule ? { onSendLongPress: () => void openScheduleMenu() } : {})}
              hasAttachment={pendingMedia.length > 0}
              busy={sendingMedia}
              mode={mode}
              attachments={
                <AttachmentPreviewRow
                  pending={pendingMedia}
                  onRemove={(index) =>
                    setPendingMedia((items) => items.filter((_, at) => at !== index))
                  }
                />
              }
              topicSeed={offerTopics ? conversationId : undefined}
              topicInterests={partner?.interests}
              recording={
                recorder.isRecording
                  ? { seconds: recorder.seconds, cancel: () => void recorder.cancel() }
                  : null
              }
              onMic={() => void toggleRecording()}
              conversationId={conversationId}
              onCamera={openCamera}
              cameraDisabled={sendingMedia}
              onAttach={() => void openAttachMenu()}
              // The current "+"'s own rule, for the same sheet.
              attachDisabled={
                sendingMedia ||
                locating ||
                pendingMedia.length >= MAX_ATTACHMENTS ||
                pendingMedia.some((item) => item.kind === 'audio')
              }
              locating={locating}
              latest={latestActions}
              partnerName={partner?.displayName ?? t('chat.them')}
              compact={keyboardUp}
              onFocusChange={setFieldFocused}
              copilot={copilot.composer}
            />
          ) : (
            <ChatComposer
              value={draft}
              onChangeText={onChangeDraft}
              placeholder={composerPlaceholder}
              onSend={() => void send()}
              topicSeed={offerTopics ? conversationId : undefined}
              topicInterests={partner?.interests}
              {...(canSchedule ? { onSendLongPress: () => void openScheduleMenu() } : {})}
              hasAttachment={pendingMedia.length > 0}
              busy={sendingMedia}
              above={
                <>
                  {/*
                One shape for all three modes — reply, edit, correct. The label
                says which; the line under it is the message it is about, cut
                to one line because the field below already holds the text
                being written.
              */}
                  {mode ? (
                    <View style={styles.modeBanner}>
                      <View style={styles.modeText}>
                        <Text style={styles.modeLabel} numberOfLines={1}>
                          {mode.label}
                        </Text>
                        <Text style={styles.modePreview} numberOfLines={1}>
                          {mode.preview}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('common.cancel')}
                        hitSlop={8}
                        onPress={mode.clear}
                      >
                        <Feather name="x" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  ) : null}
                  {/* Above the row rather than inside it: the row holds the send
                button, and anything that grows in there competes for width with
                the only control that sends the message. */}
                  <AttachmentPreviewRow
                    pending={pendingMedia}
                    onRemove={(index) =>
                      setPendingMedia((items) => items.filter((_, at) => at !== index))
                    }
                  />
                </>
              }
              leading={
                recorder.isRecording ? (
                  <View style={styles.recording}>
                    <Text style={styles.recordingDot}>●</Text>
                    <Text style={styles.recordingTime}>
                      {Math.floor(recorder.seconds / 60)}:
                      {String(recorder.seconds % 60).padStart(2, '0')}
                    </Text>
                    <Pressable onPress={() => void recorder.cancel()} hitSlop={8}>
                      <Text style={styles.recordingCancel}>{t('common.cancel')}</Text>
                    </Pressable>
                  </View>
                ) : (
                  /*
                Neither greyed nor disabled by the media lock any more: it
                opens a menu, and the lock belongs to the rows inside that
                carry bytes — which is where the sheet draws it, with the
                number of messages still to come.
              */
                  <View style={styles.leadingRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('composer.attachMenu')}
                      onPress={() => void openAttachMenu()}
                      disabled={
                        sendingMedia ||
                        locating ||
                        pendingMedia.length >= MAX_ATTACHMENTS ||
                        // A voice draft is waiting for the send button, and a note
                        // travels alone. Send it or throw it away first.
                        pendingMedia.some((item) => item.kind === 'audio')
                      }
                      hitSlop={8}
                      style={styles.attach}
                    >
                      {locating ? (
                        <ActivityIndicator size="small" color={colors.textMuted} />
                      ) : (
                        <Feather name="plus" size={22} color={colors.textMuted} />
                      )}
                    </Pressable>
                    {/*
                      The camera beside it, where Instagram keeps its own: the
                      way into a view-once photo, so it cannot live two taps
                      down a sheet. Locked the way the sheet's rows are.
                    */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('composer.attachCamera')}
                      onPress={openCamera}
                      disabled={sendingMedia}
                      hitSlop={8}
                      style={styles.attach}
                    >
                      <Feather name="camera" size={21} color={colors.textMuted} />
                    </Pressable>
                  </View>
                )
              }
              idleAction={
                /* A microphone when there is nothing to send, which is the gesture
              people already expect from a chat app. */
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.voiceMessage')}
                  onPress={() => void toggleRecording()}
                  disabled={sendingMedia}
                  style={[
                    styles.mic,
                    recorder.isRecording && styles.recordButtonActive,
                    sendingMedia && styles.micDisabled,
                  ]}
                >
                  <Feather
                    name={recorder.isRecording ? 'square' : 'mic'}
                    size={20}
                    color={recorder.isRecording ? colors.textInverse : colors.text}
                  />
                </Pressable>
              }
            />
          )}
        </View>
        {copilot.sheets}
        <ShareCardSheet request={streakCard} onClose={() => setStreakCard(null)} />
        <ScheduleTimeSheet
          visible={pickingSendTime}
          busy={scheduleMessage.isPending}
          onClose={() => setPickingSendTime(false)}
          onConfirm={(at) => void scheduleDraft({ sendAt: at.toISOString() })}
        />
        {partner ? (
          <TestimonialSheet
            visible={reviewing}
            subject={partner}
            existing={testimonial?.written ? myReview : null}
            conversationId={conversationId}
            onClose={() => setReviewing(false)}
            onSaved={(created) => {
              if (created) setReviewedHere(true)
            }}
            onDeleted={() => setReviewedHere(false)}
          />
        ) : null}
        {searching ? (
          <ChatSearch
            conversationId={conversationId}
            myId={me.data?._id}
            partnerName={partner?.displayName ?? ''}
            onClose={() => setSearching(false)}
            onPick={(messageId) => {
              setSearching(false)
              onJumpTo(messageId)
            }}
          />
        ) : null}
        <PhotoViewer
          photos={viewing?.items ?? []}
          index={viewing?.index ?? null}
          onClose={() => setViewing(null)}
          onIndexChange={(index) => setViewing((open) => (open ? { ...open, index } : open))}
        />
        {/* Mounted only while open, so a thread never reads the chat list it
            is not showing. */}
        {forwarding ? (
          <ConversationPicker
            visible
            title={t('conversationPicker.forwardTitle')}
            onPick={(target) => void forwardTo(target)}
            onClose={() => setForwarding(null)}
          />
        ) : null}
        <MessagePartsSheet
          title={
            choosingPart?.mode === 'correct'
              ? t('chat.partsCorrectTitle')
              : t('chat.partsReplyTitle')
          }
          parts={choosingPart ? splitSentences(choosingPart.message.body) : null}
          onPick={pickPart}
          onClose={() => setChoosingPart(null)}
        />
        <MessagePartsSheet
          title={t('chat.wordsTitle')}
          layout="words"
          parts={lookingUp ? lookupWords(lookingUp.message.body) : null}
          selected={lookingUp?.word ?? null}
          onPick={(word) => setLookingUp((open) => (open ? { ...open, word } : open))}
          onClose={() => setLookingUp(null)}
          detail={
            lookingUp?.word && translateTarget ? (
              <WordLookup
                key={`${lookingUp.message._id}:${lookingUp.word}`}
                word={lookingUp.word}
                messageId={lookingUp.message._id}
                targetLang={translateTarget}
                cardLang={wordCardLang({
                  partnerNativeLanguages: partner?.nativeLanguages,
                  sourceLang: lookingUp.message.translation?.sourceLang,
                  myLearning: me.data?.learning,
                })}
                onSeePlans={
                  plansAtTranslationLimit
                    ? () => {
                        setLookingUp(null)
                        // Bare, as Translate's own quota refusal is: see `translate`.
                        openPaywall(undefined, `/(app)/chat/${conversationId}`)
                      }
                    : undefined
                }
              />
            ) : null
          }
        />
      </Animated.View>
      {dropping ? (
        <View pointerEvents="none" style={styles.dropZone}>
          <View style={styles.dropCard}>
            <Feather name="upload" size={28} color={colors.accent} />
            <Text style={styles.dropText}>{t('chat.dropToAttach')}</Text>
          </View>
        </View>
      ) : null}
      <CallMenu
        anchor={callMenu}
        onPick={(media) => void startCall(media, 'header')}
        onClose={() => setCallMenu(null)}
      />
      {burst ? <EmojiBurstV3 key={burst.key} burst={burst} onDone={endBurst} /> : null}
    </Screen>
  )
}

const useStyles = makeStyles(({ colors, font, spacing, radius, cardShadow }) => ({
  /**
   * Not the column `fluid` keeps on the web. The header and the pin banner
   * span the whole pane, so their hairlines meet its edges; the thread under
   * them is the part that takes a cap, and it takes its own — see `thread`.
   */
  screen: { maxWidth: '100%', paddingHorizontal: 0 },
  avoid: { flex: 1 },
  /** The web's drop target is the whole thread, said once in the middle of it. */
  dropZone: {
    alignItems: 'center',
    backgroundColor: colors.scrim,
    bottom: 0,
    end: 0,
    justifyContent: 'center',
    position: 'absolute',
    start: 0,
    top: 0,
    zIndex: 10,
  },
  dropCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderRadius: radius.xl,
    borderStyle: 'dashed',
    borderWidth: 2,
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xl,
  },
  dropText: { ...font.heading, color: colors.text },
  channelNote: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
  channelNoteText: { ...font.caption, color: colors.textFaint, textAlign: 'center' },
  header: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: 6,
  },
  // v3 draws the back control as a bare arrow in the 34 box `ScreenHeader`
  // gives it — the hairline under the header is all the chrome this row carries.
  back: {
    alignItems: 'center',
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  headerUser: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minWidth: 0,
  },
  headerText: { flex: 1, minWidth: 0 },
  headerNameRow: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  headerName: { ...font.heading, color: colors.text, fontSize: 17 },
  headerSkeletonGap: { marginTop: 6 },
  // The accent, like Online: somebody typing is as live as the status line gets.
  typing: { ...font.caption, color: colors.accent, fontSize: 13 },
  more: { alignItems: 'center', height: 36, justifyContent: 'center', width: 36 },
  // One group, tighter than the header's own gap: with the two call buttons
  // beside it, three controls spaced like three header items would squeeze a
  // name off a narrow phone.
  headerActions: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  presence: { ...font.caption, color: colors.success, fontSize: 13, fontWeight: '600' },
  /** Under the newest message, above the composer. */
  unsentBlock: { gap: spacing.xs, paddingTop: spacing.xs },
  /**
   * Shaped like one of your own bubbles but drained of it: same side, same
   * radius, an `error` outline instead of the accent fill. It has to read as
   * "this is your message and it did not go", which a toast cannot say because
   * a toast does not sit next to the sentence.
   */
  /** The bin on the left, the bubble on your own side, as before. */
  unsentRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  unsent: {
    alignSelf: 'flex-end',
    borderColor: colors.danger,
    borderRadius: 20,
    borderWidth: 1,
    flexShrink: 1,
    gap: 2,
    maxWidth: '82%',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  unsentPressed: { opacity: 0.6 },
  unsentBody: { ...font.body, color: colors.text, fontSize: 16, lineHeight: 24 },
  unsentNote: { ...font.caption, color: colors.danger, fontSize: 12 },
  /**
   * The thread and its composer span the pane, edge to edge like the header.
   * They used to sit in a centred 1000px column, which on a desktop window
   * drew the conversation as a strip between two bands of bare ground and put
   * the composer's hairline short of the header's. What keeps a line
   * readable on a wide pane is the bubble's own cap — `lane` in
   * `MessageBubble` — not a narrower thread.
   */
  thread: { flex: 1 },
  listWrap: { flex: 1 },
  /**
   * Inverted, so the two vertical paddings swap: the prototype's 16 at the top
   * of the thread is this container's *bottom*, and its 8 above the composer
   * is the top.
   */
  list: {
    gap: 10,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  skeletonFill: { flex: 1 },
  // The cell is flipped back upright, so this reads as written: 4 above, 10 below.
  dayRow: { alignItems: 'center', paddingBottom: 10, paddingTop: spacing.xs },
  // Bare faint text, no pill: on a white ground the whitespace is the divider.
  dayLabel: { ...font.caption, color: colors.textFaint, fontWeight: '600' },
  /**
   * Ruled, where the day heading is not, so the two never read as the same
   * thing when they stack; the label a shade darker than the date for the same
   * reason. Still grey: it marks a place in the thread and asks for nothing.
   */
  unreadRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  unreadLine: { backgroundColor: colors.border, flex: 1, height: StyleSheet.hairlineWidth },
  unreadLabel: { ...font.caption, color: colors.textMuted, fontWeight: '600' },
  /**
   * The opening tip, centred in the thread: a tinted line rather than a card,
   * because it is the thread speaking and not a control to be sent away.
   */
  threadTip: {
    ...font.caption,
    alignSelf: 'center',
    backgroundColor: colors.accentBg,
    borderRadius: radius.lg,
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
    maxWidth: 300,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    textAlign: 'center',
  },
  // Their bubble with nothing in it yet but the three dots.
  typingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.fill,
    borderBottomStartRadius: 6,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  typingDot: { backgroundColor: colors.textMuted, borderRadius: radius.pill, height: 7, width: 7 },
  /**
   * Accent, not primary: v3 spends yellow exactly once per screen, on the
   * send button, so every other floating control here is ordinary blue.
   */
  jump: {
    ...cardShadow,
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    bottom: spacing.lg,
    flexDirection: 'row',
    gap: 5,
    height: 40,
    justifyContent: 'center',
    minWidth: 40,
    paddingHorizontal: spacing.md,
    position: 'absolute',
    end: spacing.lg,
  },
  jumpCount: { ...font.caption, color: colors.textInverse, fontWeight: '700' },
  backToLatest: {
    ...cardShadow,
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    position: 'absolute',
    top: spacing.md,
  },
  backToLatestText: { ...font.caption, color: colors.textInverse, fontWeight: '700' },
  /** The reply / edit / correct banner: a fill panel behind an accent edge. */
  modeBanner: {
    alignItems: 'center',
    backgroundColor: colors.fill,
    borderRadius: radius.lg,
    borderStartColor: colors.accent,
    borderStartWidth: 3,
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  modeText: { flex: 1, minWidth: 0 },
  modeLabel: { ...font.caption, color: colors.accent, fontWeight: '700' },
  modePreview: { ...font.body, color: colors.textMuted, fontSize: 14 },
  pinBanner: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  pinText: { ...font.caption, color: colors.text, flex: 1 },
  older: { paddingVertical: spacing.md },
  // A fill circle: the microphone is the resting state, not the committing one.
  mic: {
    alignItems: 'center',
    backgroundColor: colors.fill,
    borderRadius: radius.pill,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  recordButtonActive: { backgroundColor: colors.danger },
  micDisabled: { opacity: 0.35 },
  leadingRow: { flexDirection: 'row' },
  // A bare muted glyph, sized to line up with the pill beside it.
  attach: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    width: 44,
  },
  recording: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  recordingDot: { color: colors.danger, fontSize: 12 },
  recordingTime: { ...font.caption, color: colors.text, fontVariant: ['tabular-nums'] },
  recordingCancel: { ...font.caption, color: colors.textMuted },
}))

/** A thread's worth; the composer sits below them either way. */
const SKELETON_BUBBLES = ['a', 'b', 'c', 'd', 'e', 'f']

/** For a stand-in row: the server has not named it yet, so its actions wait. */
const ignore = () => undefined

/** Module-level so the FlatList is handed the same function on every render. */
const rowKey = (row: MessageRow): string => row.key

/**
 * `maintainVisibleContentPosition` while the reader is away from the bottom.
 * One object for the life of the app: an inline literal was a new prop on
 * every render, and FlatList re-rendered every cell for it.
 */
const HOLD_FIRST_VISIBLE = { minIndexForVisible: 0 } as const

/**
 * Below this many messages the thread still shows its opening tip. Three is
 * the prototype's cut-off: after a couple of exchanges the reader has found
 * the composer and does not need telling how a thread works.
 */
const SHORT_THREAD_MESSAGES = 3

/** The dots' resting opacity; the prototype's `blink` swings between this and 1. */
const TYPING_DIM = 0.3

/**
 * Three dots in their bubble, blinking in turn.
 *
 * The stagger sits *outside* each loop: a delay inside it would lengthen a
 * dot's cycle by its own offset and the three would drift out of step within a
 * few seconds. Still when the reader has asked for less motion — three dots
 * already say what they mean.
 */
function TypingIndicator({ v3, hue }: { v3: boolean; hue: string | undefined }) {
  const styles = useStyles()
  const v3Styles = useThreadV3Styles()
  const t = useT()
  const reduceMotion = useReduceMotion()
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(TYPING_DIM))).current

  useEffect(() => {
    if (reduceMotion) return
    const animation = Animated.parallel(
      dots.map((dot, index) =>
        Animated.sequence([
          Animated.delay(index * 200),
          Animated.loop(
            Animated.sequence([
              Animated.timing(dot, { toValue: 1, duration: 480, useNativeDriver: true }),
              Animated.timing(dot, { toValue: TYPING_DIM, duration: 480, useNativeDriver: true }),
              Animated.delay(240),
            ]),
          ),
        ]),
      ),
    )
    animation.start()
    return () => animation.stop()
  }, [dots, reduceMotion])

  return (
    <View
      style={[
        styles.typingBubble,
        // Their bubble as the v3 thread draws it: the partner's hue with ink
        // dots, or the surface grey until the partner is known.
        v3 && v3Styles.typingBubble,
        v3 && hue !== undefined ? { backgroundColor: hue } : null,
      ]}
      accessibilityLabel={t('chat.typing')}
    >
      {dots.map((dot, index) => (
        <Animated.View
          key={index}
          style={[
            styles.typingDot,
            v3 && (hue !== undefined ? v3Styles.typingDotOnHue : v3Styles.typingDot),
            { opacity: dot },
          ]}
        />
      ))}
    </View>
  )
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/** Where the v3 pill starts as it arrives: a little small, so it is seen to appear. */
const JUMP_FROM_SCALE = 0.86
/** How far the count swells as it goes up, and back. */
const JUMP_TICK_SCALE = 1.2

/**
 * "Back to the newest", floating over the thread while the reader is up in
 * the history, with how many arrived since they left.
 *
 * In the v3 look it is the flat ink pill — no shadow, v3 draws none — that
 * grows into place when it appears and ticks its count when another message
 * lands. On the native driver, transform and opacity only; simply there,
 * with the number changing, under reduced motion. The current look keeps
 * its blue shadowed button exactly as it was.
 */
function JumpToNewest({
  v3,
  missed,
  label,
  onPress,
}: {
  v3: boolean
  missed: number
  label: string
  onPress: () => void
}) {
  const styles = useStyles()
  const v3Styles = useThreadV3Styles()
  const theme = useTheme()
  const reduce = useReduceMotion()
  const shown = useRef(new Animated.Value(v3 ? 0 : 1)).current
  const tick = useRef(new Animated.Value(1)).current
  const lastMissed = useRef(missed)

  useEffect(() => {
    if (!v3) return
    if (reduce) {
      shown.setValue(1)
      return
    }
    const arrival = Animated.timing(shown, {
      toValue: 1,
      // A fade's length: it is small, and arrives under the reader's eye.
      duration: DURATION.fade,
      easing: EASE_OUT,
      useNativeDriver: true,
    })
    arrival.start()
    return () => arrival.stop()
  }, [v3, reduce, shown])

  useEffect(() => {
    const grew = missed > lastMissed.current
    lastMissed.current = missed
    if (!v3 || reduce || !grew) return
    tick.setValue(1)
    const swell = Animated.sequence([
      Animated.timing(tick, {
        toValue: JUMP_TICK_SCALE,
        duration: DURATION.press,
        easing: EASE_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(tick, {
        toValue: 1,
        duration: DURATION.release,
        easing: EASE_OUT,
        useNativeDriver: true,
      }),
    ])
    swell.start()
    return () => swell.stop()
  }, [missed, v3, reduce, tick])

  const ink = v3 ? theme.v3.colors.pillText : theme.colors.textInverse
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.jump,
        v3 && v3Styles.jump,
        v3
          ? {
              opacity: shown,
              transform: [
                {
                  scale: shown.interpolate({
                    inputRange: [0, 1],
                    outputRange: [JUMP_FROM_SCALE, 1],
                  }),
                },
              ],
            }
          : null,
      ]}
    >
      <Feather name="arrow-down" size={18} color={ink} />
      {missed > 0 ? (
        <Animated.Text
          style={[
            styles.jumpCount,
            v3 && v3Styles.jumpCount,
            v3 ? { transform: [{ scale: tick }] } : null,
          ]}
        >
          {missed}
        </Animated.Text>
      ) : null}
    </AnimatedPressable>
  )
}

/**
 * The v3 thread's overrides for what this file draws itself — the typing
 * bubble, the day chip and the jump pill. Same keys idea as `bubbleLookV3`:
 * layered over the current look's sheet, so v2 is untouched.
 */
const useThreadV3Styles = makeStyles(({ v3 }) => ({
  // Their bubble's corners and padding, from `bubbleLookV3`.
  typingBubble: {
    backgroundColor: v3.colors.surface,
    borderBottomStartRadius: v3.space[8],
    borderRadius: v3.radius.tile,
    paddingHorizontal: v3.space[16],
    paddingVertical: v3.space[14],
  },
  typingDot: { backgroundColor: v3.colors.muted },
  // Ink on a partner hue, as every hue-lettered thing has.
  typingDotOnHue: { backgroundColor: v3.colors.ink },
  // The date as a quiet grey chip, like the drawing's: the label is the chip.
  dayChip: {
    ...v3.type.label,
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.pill,
    color: v3.colors.muted,
    overflow: 'hidden',
    paddingHorizontal: v3.space[10],
    paddingVertical: v3.space[4],
  },
  // Flat: v3 keeps no shadow on a floating control.
  jump: {
    backgroundColor: v3.colors.pill,
    elevation: 0,
    shadowOpacity: 0,
  },
  jumpCount: { ...v3.type.label, color: v3.colors.pillText },
}))

/**
 * The rest of the thread's own rows in the v3 look, over the current sheet's
 * (the day chip, typing and jump are `useThreadV3Styles`'): the "New messages"
 * divider in v3's caption, semibold, on a two-point line, and the read-only
 * note in its caption.
 */
const useRowStylesV3 = makeStyles(({ v3 }) => ({
  unreadLine: { backgroundColor: v3.colors.line, height: 2 },
  unreadLabel: { ...v3.type.caption, color: v3.colors.echoText, fontWeight: '600' },
  channelNoteText: { ...v3.type.caption, color: v3.colors.muted },
}))

/**
 * What the menu's copy of the bubble should draw, for the messages that draw a
 * picture rather than a sentence.
 *
 * Audio is not one of them even though it carries an attachment: its bubble is
 * a player, and the copy would mount a second one.
 */
function pictureOf(message: MessageDto): MessageMenuRequest['picture'] {
  if (message.type === 'sticker') {
    return message.sticker ? { kind: 'sticker', ...message.sticker } : undefined
  }
  if (message.type !== 'image' && message.type !== 'video') return undefined
  const items = attachmentsOf(message)
  return items.length > 0 ? { kind: 'media', items } : undefined
}

/**
 * How far off the bottom still counts as "following the conversation", and so
 * how far the reader must scroll before the jump button appears.
 *
 * Wide enough that a rubber-band overscroll or a settling animation does not
 * flash the button, narrow enough that a deliberate scroll into the history
 * shows it at once.
 */
const BOTTOM_ANCHOR_SLACK = 120
