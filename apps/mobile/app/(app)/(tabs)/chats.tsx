import { CONVERSATION_FILTERS, PLAN_LIMITS, type ConversationFilter } from '@langx/shared'
import Feather from '@expo/vector-icons/Feather'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import {
  useDeleteConversation,
  useConversationFlags,
  useConversations,
  useMe,
  type ConversationDto,
} from '../../../src/api/queries'
import { Tip } from '../../../src/components/Tip'
import { SwipeableRow } from '../../../src/components/SwipeableRow'
import { ConversationRowSkeleton } from '../../../src/components/skeletons/ConversationRowSkeleton'
import { Avatar } from '../../../src/components/ui/Avatar'
import { LoadFailed } from '../../../src/components/LoadFailed'
import { EmptyState } from '../../../src/components/ui/EmptyState'
import { IconButton } from '../../../src/components/ui/IconButton'
import { Screen } from '../../../src/components/ui/Screen'
import { SegmentedControl } from '../../../src/components/ui/SegmentedControl'
import { Skeleton } from '../../../src/components/ui/Skeleton'
import { useConversationPartners } from '../../../src/hooks/useConversationPartners'
import { usePushPermissionPrompt } from '../../../src/hooks/usePushRegistration'
import { chooseAlert, confirmAlert, showAlert } from '../../../src/lib/alert'
import { showToast } from '../../../src/lib/toast'
import { dedupeById } from '../../../src/lib/dedupeById'
import { listState } from '../../../src/lib/listState'
import { makeStyles, useTheme } from '../../../src/lib/theme'
import { relativeTimeCompact } from '../../../src/lib/format'
import { useLocale, useT } from '../../../src/i18n'
import type { MessageKey } from '../../../src/i18n/runtime'
import { usePullToRefresh } from '../../../src/hooks/usePullToRefresh'
import { useScreenInteractive } from '../../../src/hooks/useScreenInteractive'
import { useTwoPane } from '../../../src/hooks/useTwoPane'
import { TwoPane } from '../../../src/components/TwoPane'
import { ChatScreen } from '../../../src/screens/ChatScreen'
import { ChatsV3Screen } from '../../../src/screens/ChatsV3Screen'
import { useV3HomeDecision } from '../../../src/hooks/useV3Home'
import { OfficialMark } from '../../../src/components/OfficialMark'
import { CountryFlag } from '../../../src/components/CountryFlag'
import { acceptsSends } from '../../../src/lib/conversationPicker'
import { callRowIcon, callRowLabel } from '../../../src/lib/calls/callLabels'
import { chatRowPreview } from '../../../src/lib/chatRowPreview'

/** The design draws chat avatars at 56, the same size as Discover's rows. */
const AVATAR_SIZE = 56

/** Per tab, keyed so a missing entry does not compile. */
const EMPTY_COPY: Record<ConversationFilter, { title: MessageKey; body: MessageKey }> = {
  all: { title: 'chats.emptyTitle', body: 'chats.emptyBody' },
  unreplied: { title: 'chats.unrepliedEmptyTitle', body: 'chats.unrepliedEmptyBody' },
  archived: { title: 'chats.archivedEmptyTitle', body: 'chats.archivedEmptyBody' },
}

/**
 * Today's chat list, or — with `flags.v3Home` on — the redesign's, which
 * leads with the people waiting on you (`src/screens/ChatsV3Screen`). Read
 * once per launch like the rest of that flag; with it off, this is the screen
 * it was.
 *
 * Bare until the config has said which, as Home's route is. A launch through
 * `app/index.tsx` has already waited for it, so this is only ever seen on a
 * start straight into the tab — a web page load at `/chats`, a link — and for
 * at most `V3_HOME_WAIT_MS`. Drawing today's list meanwhile would swap it for
 * the other one under the reader, and would have spent today's tip on a
 * screen nobody read.
 */
export default function ChatsRoute() {
  const v3Home = useV3HomeDecision()
  if (v3Home === undefined) {
    return (
      <Screen fluid tabbed>
        {null}
      </Screen>
    )
  }
  return v3Home ? <ChatsV3Screen /> : <ChatsScreen />
}

function ChatsScreen() {
  useScreenInteractive()
  /*
   * Wide enough for both halves, asked of the window rather than the device —
   * see `useTwoPane`. Everything below branches on this one boolean: the list
   * is the same list either way, and the only difference is whether tapping a
   * row opens a panel or pushes a screen.
   */
  const twoPane = useTwoPane()
  /*
   * Which thread the panel is holding. It arrives as a parameter because
   * `chat/[id]` redirects here when there is room for two panes, so a
   * notification, a widget link and a tap on a row all end up in the same
   * place. A tap sets it directly; nothing navigates.
   */
  const { open, at, call } = useLocalSearchParams<{ open?: string; at?: string; call?: string }>()
  const [selected, setSelected] = useState<string | undefined>(open)
  useEffect(() => {
    if (open) setSelected(open)
  }, [open])
  /*
   * The window lost the room for two panes while a thread was open — a Duo
   * closing, an iPad entering Split View, a Mac window dragged narrow. The
   * thread goes back to being a pushed screen rather than vanishing, which is
   * what leaving it in `selected` would do: the panel stops being drawn and
   * the person is looking at the list they were not reading.
   *
   * The reverse needs nothing. `chat/[id]` redirects here the moment there is
   * room again, so widening puts the thread back in the panel by itself.
   */
  useEffect(() => {
    if (twoPane || selected === undefined) return
    setSelected(undefined)
    router.push(`/(app)/chat/${selected}`)
  }, [twoPane, selected])
  const { colors } = useTheme()
  const styles = useStyles()
  const t = useT()
  const { locale } = useLocale()

  const me = useMe()
  usePushPermissionPrompt()
  const [filter, setFilter] = useState<ConversationFilter>('all')
  const conversations = useConversations(filter)
  const pull = usePullToRefresh(() => conversations.refetch())
  const flags = useConversationFlags()
  const removeConversation = useDeleteConversation()
  /** One row at a time: two open drawers is two sets of buttons and no way to tell them apart. */
  const [openRow, setOpenRow] = useState<string | null>(null)

  /**
   * Confirmed, and destructive, because it cannot be undone from here — unlike
   * archiving, which has a tab of its own to come back from. `profile`'s note
   * on unfollow states the rule this follows.
   */
  async function confirmDelete(conversationId: string): Promise<void> {
    const yes = await confirmAlert({
      title: t('chats.deleteTitle'),
      message: t('chats.deleteBody'),
      confirmLabel: t('chats.delete'),
      destructive: true,
    })
    if (!yes) return
    removeConversation.mutate(conversationId, {
      onSuccess: () => showToast(t('chats.deleted')),
      // Said out loud: somebody who confirmed a destructive action and saw
      // nothing has every reason to think it worked.
      onError: () => void showAlert(t('chats.deleteTitle'), t('common.retry')),
    })
  }

  /**
   * The `⋯` at the end of every row opens this, and so does a long press on
   * the row itself — the gesture the app teaches on every message bubble.
   *
   * `chooseAlert` rather than a new menu host: it already draws a list of
   * choices on every platform, including web, where react-native's own `Alert`
   * is an empty function. And it is here as well as behind the swipe because
   * on a desktop browser the swipe is not offered at all, so this menu is the
   * only way to reach any of these.
   */
  function openMenu(item: ConversationDto, title: string): void {
    void chooseAlert(title, undefined, [
      { label: item.pinned ? t('chats.unpin') : t('chats.pin'), value: 'pin' },
      { label: item.archived ? t('chats.unarchive') : t('chats.archive'), value: 'archive' },
      { label: item.muted ? t('chats.unmute') : t('chats.mute'), value: 'mute' },
      { label: t('chats.delete'), value: 'delete', destructive: true },
    ]).then((choice) => {
      if (choice === 'pin') flags.mutate({ conversationId: item._id, pinned: !item.pinned })
      if (choice === 'archive') {
        flags.mutate({ conversationId: item._id, archived: !item.archived })
      }
      if (choice === 'mute') flags.mutate({ conversationId: item._id, muted: !item.muted })
      if (choice === 'delete') void confirmDelete(item._id)
    })
  }

  /*
   * Pinned first, then the rest. The server returns them as two lists because
   * pinning makes the sort compound and the cursor cannot express that — so
   * the join happens here, where it is one concatenation rather than a widened
   * cursor format.
   */
  const pinned = conversations.data?.pages[0]?.pinned ?? []
  // Deduped on flatten: a keyset cursor over a moving sort key can emit the
  // same row on two pages, and a duplicate `key` in a FlatList is a warning
  // plus a row that never updates.
  const rest = dedupeById(conversations.data?.pages.flatMap((page) => page.items) ?? [])
  const items = [...pinned, ...rest]

  // The list names its own partners; see `useConversationPartners`.
  const partners = useConversationPartners(items, me.data?._id)
  const state = listState({
    isPending: conversations.isPending,
    isError: conversations.isError,
    itemCount: items.length,
    isPaused: conversations.fetchStatus === 'paused',
  })

  const list = (
    <Screen fluid tabbed>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{t('tabs.chats')}</Text>
          {/*
            The only way into the starred list. A star is private and one-sided,
            so without an entry point here it is a write with no read.
          */}
          <IconButton
            icon="star"
            accessibilityLabel={t('chats.starredMessages')}
            hitSlop={8}
            onPress={() => router.push('/(app)/starred')}
          />
        </View>

        {/*
          Three tabs, matching the pattern `feed.tsx` set: the filter lives in
          `useState`, goes into the query key, and the server does the narrowing.
          Filtering the loaded pages on the client instead would show whatever
          happened to be fetched, which is exactly wrong for "who am I keeping
          waiting" — the answer is usually further down the list.
        */}
        <View style={styles.filters}>
          <SegmentedControl<ConversationFilter>
            options={CONVERSATION_FILTERS.map((value) => ({
              value,
              label: t(`chats.tab_${value}` as MessageKey),
            }))}
            selected={[filter]}
            onToggle={setFilter}
            accessibilityLabel={t('chats.filterPicker')}
          />
        </View>
      </View>

      {/* Above the list rather than inside it: a hint that scrolls away is
          one nobody reads. */}
      <Tip slot="chats" />

      {state === 'skeleton' ? (
        <View style={styles.list}>
          {SKELETON_ROWS.map((key) => (
            <ConversationRowSkeleton key={key} />
          ))}
        </View>
      ) : state === 'failed' ? (
        /*
         * Otherwise the empty state below tells somebody with a full list that
         * they have no chats at all, and offers them the free plan's daily
         * allowance for starting one — advice about a screen that never loaded.
         */
        <LoadFailed onRetry={() => void conversations.refetch()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl {...pull} />}
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (conversations.hasNextPage && !conversations.isFetchingNextPage) {
              void conversations.fetchNextPage()
            }
          }}
          ListFooterComponent={
            conversations.isFetchingNextPage ? <ActivityIndicator style={styles.footer} /> : null
          }
          ListEmptyComponent={
            /*
              Per tab, because "no chats at all" and "nothing waiting on you"
              are opposite news and the generic copy makes the second read as
              the first — with a button offering to go and start one.
            */
            <EmptyState
              icon="message-square"
              title={t(EMPTY_COPY[filter].title)}
              body={
                filter === 'all'
                  ? t('chats.emptyBody', { count: PLAN_LIMITS.free.initiationsPer24h ?? 0 })
                  : t(EMPTY_COPY[filter].body)
              }
              actionLabel={t('chats.goToDiscover')}
              actionVariant="secondary"
              onAction={() => router.push('/(app)/(tabs)/discover')}
            />
          }
          renderItem={({ item, index }) => {
            const partnerId = item.participants.find((p) => p !== me.data?._id) ?? ''
            const partner = partners[partnerId]
            const unread = item.unread
            const mine = item.lastMessage.senderId === me.data?._id
            const preview = chatRowPreview(item.lastMessage)
            /*
             * A call's row is worded for whoever is reading it — "missed" to
             * one of them, "no answer" to the other — so the server's line,
             * which is one English sentence for both, is not what is drawn.
             */
            const lastCall = item.lastMessage.call
            const callLabel = lastCall ? callRowLabel(lastCall, mine) : null
            /*
             * "Your turn", for the thread that was read and not answered. An
             * unread thread is always unreplied, so its badge already says it;
             * the arrow takes the badge's place once opening the thread has
             * cleared it. Not on the Unreplied tab, where every row would carry
             * it, and not on a thread nobody can write to — the arrow could
             * never be crossed off, which is why the server keeps those off
             * that tab too.
             */
            const rowPartner = item.partner ?? partner
            const awaitsReply =
              item.unreplied &&
              unread === 0 &&
              filter !== 'unreplied' &&
              rowPartner !== undefined &&
              acceptsSends(rowPartner)

            const pin = {
              id: 'pin',
              icon: item.pinned ? ('chevrons-down' as const) : ('chevrons-up' as const),
              label: item.pinned ? t('chats.unpin') : t('chats.pin'),
              colour: colors.accent,
              onAction: () => {
                setOpenRow(null)
                flags.mutate({ conversationId: item._id, pinned: !item.pinned })
              },
            }
            const mute = {
              id: 'mute',
              icon: item.muted ? ('bell' as const) : ('bell-off' as const),
              label: item.muted ? t('chats.unmute') : t('chats.mute'),
              colour: colors.textMuted,
              onAction: () => {
                setOpenRow(null)
                flags.mutate({ conversationId: item._id, muted: !item.muted })
              },
            }
            const archive = {
              id: 'archive',
              icon: item.archived ? ('inbox' as const) : ('archive' as const),
              label: item.archived ? t('chats.unarchive') : t('chats.archive'),
              colour: colors.textMuted,
              onAction: () => {
                setOpenRow(null)
                flags.mutate({ conversationId: item._id, archived: !item.archived })
              },
            }
            const remove = {
              id: 'delete',
              icon: 'trash-2' as const,
              label: t('chats.delete'),
              colour: colors.danger,
              destructive: true,
              onAction: () => {
                setOpenRow(null)
                void confirmDelete(item._id)
              },
            }

            return (
              <SwipeableRow
                // Delete is last, so it is the furthest thing from a thumb that
                // opened the drawer meaning to archive.
                right={[pin, mute]}
                left={[archive, remove]}
                open={openRow === item._id}
                onOpenChange={(open) => setOpenRow(open ? item._id : null)}
              >
                <View
                  style={[
                    styles.row,
                    index === items.length - 1 && styles.rowLast,
                    twoPane && selected === item._id && styles.rowSelected,
                  ]}
                >
                  <Pressable
                    /*
                     * An open row closes rather than opening the thread. Tapping
                     * the part of a row that is holding its own buttons open
                     * means "never mind", and navigating away from a drawer that
                     * was never closed leaves it open behind you.
                     */
                    onPress={() => {
                      if (openRow === item._id) {
                        setOpenRow(null)
                      } else if (twoPane) {
                        setSelected(item._id)
                      } else {
                        router.push(`/(app)/chat/${item._id}`)
                      }
                    }}
                    onLongPress={() => openMenu(item, partner?.displayName ?? '')}
                    style={({ pressed }) => [styles.thread, pressed && styles.pressed]}
                  >
                    {partner ? (
                      <Avatar
                        url={partner.avatarUrl}
                        name={partner.displayName}
                        seed={partner._id}
                        online={partner.isOnline}
                        size={AVATAR_SIZE}
                      />
                    ) : (
                      <Skeleton width={AVATAR_SIZE} height={AVATAR_SIZE} radius={AVATAR_SIZE / 2} />
                    )}
                    <View style={styles.body}>
                      <View style={styles.top}>
                        {partner ? (
                          <View style={styles.nameRow}>
                            <Text style={styles.name} numberOfLines={1}>
                              {partner.displayName}
                            </Text>
                            {partner.official ? <OfficialMark size={14} /> : null}
                            {partner.country ? (
                              <CountryFlag code={partner.country} size={14} />
                            ) : null}
                          </View>
                        ) : (
                          // The row is real, its partner is not resolved yet: a
                          // list from an older API carries no names, and the
                          // fallback lookup is still on its way. This used to
                          // read "Loading…", which looked like somebody's name.
                          <View style={styles.grow}>
                            <Skeleton width={132} height={17} />
                          </View>
                        )}
                        {item.pinned ? (
                          <Feather name="bookmark" size={14} color={colors.textFaint} />
                        ) : null}
                        {/* The unread badge still counts a muted thread, so
                            this is the only thing on the row that says why it
                            never buzzed. */}
                        {item.muted ? (
                          <Feather
                            name="bell-off"
                            size={14}
                            color={colors.textFaint}
                            accessibilityLabel={t('chats.muted')}
                          />
                        ) : null}
                        <Text style={styles.time}>
                          {relativeTimeCompact(item.lastMessage.createdAt, { t, locale })}
                        </Text>
                      </View>
                      <View style={styles.bottom}>
                        {lastCall && callLabel ? (
                          <View style={styles.callPreview}>
                            <Feather
                              name={callRowIcon(lastCall, mine)}
                              size={14}
                              color={callLabel.missed ? colors.danger : colors.textMuted}
                            />
                            <Text
                              style={[styles.preview, callLabel.missed && styles.previewMissed]}
                              numberOfLines={1}
                            >
                              {t(callLabel.title)}
                            </Text>
                          </View>
                        ) : (
                          <Text style={styles.preview} numberOfLines={1}>
                            {mine ? `${t('chats.youPrefix')} ` : ''}
                            {'key' in preview ? t(preview.key) : preview.text}
                          </Text>
                        )}
                        {unread > 0 ? (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>{unread}</Text>
                          </View>
                        ) : awaitsReply ? (
                          <Feather
                            name="corner-up-left"
                            size={16}
                            color={colors.accent}
                            accessibilityLabel={t('chats.awaitingReply')}
                          />
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('messageMenu.more')}
                    onPress={() => openMenu(item, partner?.displayName ?? '')}
                    hitSlop={6}
                    style={({ pressed }) => [styles.more, pressed && styles.morePressed]}
                  >
                    <Feather name="more-horizontal" size={20} color={colors.textFaint} />
                  </Pressable>
                </View>
              </SwipeableRow>
            )
          }}
        />
      )}
    </Screen>
  )

  if (!twoPane) return list

  /*
   * Two panes, and the list is the same list — not a second, narrower copy of
   * it. That is the whole reason the thread had to stop being a route file:
   * `src/screens/ChatScreen` can be drawn here, beside the list, while
   * `chat/[id]` keeps pushing it on a phone.
   *
   * The panel is keyed on the conversation. Without that, choosing another
   * thread would keep the first one's composer draft, scroll position and
   * pending sends and quietly show them under a new name.
   */
  return (
    <TwoPane
      list={list}
      empty={{
        icon: 'message-circle',
        title: t('chats.pickTitle'),
        body: t('chats.pickBody'),
      }}
      detail={
        selected === undefined ? null : (
          <ChatScreen
            key={selected}
            conversationId={selected}
            embedded
            onClose={() => setSelected(undefined)}
            // Only for the thread the parameter named: "open at that message"
            // belongs to the link that carried it, not to the next row tapped.
            {...(at && open === selected ? { at } : {})}
            {...(call && open === selected ? { call } : {})}
          />
        )
      }
    />
  )
}

const useStyles = makeStyles(({ colors, font, spacing, radius }) => ({
  /** The row whose thread is in the panel. Only drawn when there is one. */
  rowSelected: { backgroundColor: colors.fill },
  // The bottom half is the gap above the tip; `Tip` owns the one below it.
  header: { paddingBottom: spacing.sm, paddingTop: spacing.md },
  // The title's `flex: 1` is what holds the star on the trailing edge;
  // `ScreenHeader` and `me.tsx` pin their actions with a flexible middle the
  // same way.
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: 14, minHeight: 48 },
  title: { ...font.title, color: colors.text, flex: 1, fontSize: 34 },
  filters: { marginTop: 18 },
  list: { paddingBottom: spacing.xxl },
  footer: { paddingVertical: spacing.lg },
  row: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: 18,
  },
  rowLast: { borderBottomWidth: 0 },
  // Surface === bg in v3, so a background highlight would be invisible; the
  // opacity dip is the app's press idiom for plain rows.
  pressed: { opacity: 0.7 },
  /** The tappable part of the row — everything but the `⋯`. */
  thread: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: spacing.lg, minWidth: 0 },
  body: { flex: 1, gap: spacing.xs, minWidth: 0 },
  grow: { flex: 1 },
  top: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  bottom: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  nameRow: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 6 },
  name: { ...font.heading, color: colors.text, flexShrink: 1, fontSize: 17 },
  time: { color: colors.textFaint, fontSize: 13 },
  preview: { color: colors.textMuted, flex: 1, fontSize: 15 },
  callPreview: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 6 },
  previewMissed: { color: colors.danger },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    minWidth: 20,
    paddingHorizontal: 6,
  },
  badgeText: { color: colors.textInverse, fontSize: 12, fontWeight: '700', lineHeight: 20 },
  more: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  // The one press state that is a fill rather than a dip: a round button on a
  // plain row has nothing else to show it was hit.
  morePressed: { backgroundColor: colors.fill },
}))

/** Enough to fill a phone; the list scrolls before it needs more. */
const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
