import Feather from '@expo/vector-icons/Feather'
import { Tabs, useIsFocused } from 'expo-router'
import { useEffect, useRef, type ReactNode } from 'react'
import {
  Animated,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useEchoSummary, useNotificationUnread, useUnreadTotal } from '../../../src/api/queries'
import { TourTarget } from '../../../src/components/TourTarget'
import type { TourTargetId } from '../../../src/lib/tour'
import { PAD } from '../../../src/lib/tourLayout'
import { makeStyles, useTheme } from '../../../src/lib/theme'
import { useT } from '../../../src/i18n'
import { authClient } from '../../../src/lib/auth-client'
import { shouldGateGuest } from '../../../src/lib/guestGate'
import { syncIconBadge } from '../../../src/lib/iconBadge'
import { TAB_BADGE_SIZE, badgeGrew, v3TabBadgeStyle } from '../../../src/lib/countBadge'
import { unreadBadge } from '../../../src/lib/unreadBadge'
import { v3TabBarHeight, v3TabLabelScale } from '../../../src/lib/tabLabelScale'
import { useReduceMotion } from '../../../src/hooks/useReduceMotion'
import { PressableScale } from '../../../src/components/ui/PressableScale'
import { EASE_OUT } from '../../../src/lib/theme/motionAnimated'
import { DURATION, PRESS_SCALE_GLYPH } from '../../../src/lib/theme/motionValues'

/**
 * The redesign's bar: Home · Chats · Echo · People ·
 * Me, drawn from the design canvas's tab bar.
 *
 * The tab you are on sits in a grey pill; the rest are the muted glyph alone.
 * Echo included: an always-on blue pill under Echo read on a phone as a
 * second selected tab, so Echo is told apart by its due-count badge and its
 * centre place, never by a layer of its own (_The Echo tab drops its
 * standing tint_ in `docs/decisions.md`).
 *
 * The pill is 56 by 32, so the icon slot is widened to hold it rather than
 * the glyph spilling out of the 31 by 28 the bar lays out by default.
 */
const V3_PILL = { width: 56, height: 32 } as const

/** The bar above the bottom inset: the pill, the word and the padding round them. */
const V3_BAR_HEIGHT = 62

/** A badge in the redesign's bar: the count as drawn, and the number behind it. */
interface V3Badge {
  text: string | undefined
  count: number | undefined
  look: 'blue' | 'pill'
}

/*
 * The bar draws every icon twice, an active copy over an inactive one, and
 * swaps their opacity in one frame — so the `focused` it passes says which
 * copy this is, not whether the tab is on. The pill follows the tab's real
 * focus instead (`useIsFocused`: each item sits under its own route's
 * navigation), in both copies alike, so whichever copy is showing shows it
 * arriving or leaving. The glyph's colour still swaps with the copies.
 *
 * On RN `Animated` with the native driver: the tab bar is on the launch path.
 */
function V3TabIcon({
  name,
  focused,
  badge,
}: {
  name: keyof typeof Feather.glyphMap
  focused: boolean
  badge?: V3Badge
}) {
  const styles = useV3Styles()
  const { v3 } = useTheme()
  const on = useIsFocused()
  const reduce = useReduceMotion()
  const shown = useRef(new Animated.Value(on ? 1 : 0)).current
  useEffect(() => {
    const toValue = on ? 1 : 0
    if (reduce) {
      shown.setValue(toValue)
      return
    }
    // In at `fade`'s 200 ms, out quicker at `release`'s 150: nobody watches
    // the tab they are leaving.
    Animated.timing(shown, {
      toValue,
      duration: on ? DURATION.fade : DURATION.release,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start()
  }, [on, reduce, shown])
  const pill = (
    <View style={styles.pill}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.pillOn,
          {
            opacity: shown,
            transform: [
              { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
            ],
          },
        ]}
      />
      <Feather name={name} size={v3.icon.xl} color={focused ? v3.colors.fg : v3.colors.muted} />
    </View>
  )
  return (
    <View style={styles.pill}>
      {pill}
      {/*
        The bar draws this twice; only the active copy's count is read out,
        or a screen reader says it twice.
      */}
      {badge ? <V3TabBadge {...badge} hidden={!focused} /> : null}
    </View>
  )
}

/**
 * The count on a tab, drawn here rather than by the bar's own badge so it can
 * pop — 1 → 1.18 → 1 — when the number goes up, and only then: a count
 * falling is somebody catching up, which needs no fanfare, and the first
 * number a launch shows is not news either (`badgeGrew`).
 *
 * Where the bar put its own: three points over the slot's top end corner.
 */
function V3TabBadge({ text, count, look, hidden }: V3Badge & { hidden: boolean }) {
  const { v3 } = useTheme()
  const reduce = useReduceMotion()
  const scale = useRef(new Animated.Value(1)).current
  const previous = useRef(count)
  useEffect(() => {
    const grew = badgeGrew(previous.current, count)
    previous.current = count
    if (!grew || reduce) return
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.18,
        duration: DURATION.press,
        easing: EASE_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: DURATION.release,
        easing: EASE_OUT,
        useNativeDriver: true,
      }),
    ]).start()
  }, [count, reduce, scale])
  if (!text) return null
  return (
    <Animated.Text
      numberOfLines={1}
      /*
       * Never grown, as the bar's own badge is not on iOS, which shows the
       * large-content viewer instead. Its pill is a fixed `TAB_BADGE_SIZE`
       * tall over a glyph that does not grow either, and a count grown with
       * the text size, as Android grew it, was cut off at its top and bottom.
       */
      allowFontScaling={false}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      aria-hidden={hidden}
      style={[
        v3TabBadgeStyle(
          v3.type.label,
          look === 'blue' ? v3.colors.blue : v3.colors.pill,
          look === 'blue' ? v3.colors.onBlue : v3.colors.pillText,
        ),
        BADGE_BOX,
        { transform: [{ scale }] },
      ]}
    >
      {text}
    </Animated.Text>
  )
}

const BADGE_BOX = {
  borderRadius: TAB_BADGE_SIZE / 2,
  end: -3,
  minWidth: TAB_BADGE_SIZE,
  overflow: 'hidden',
  paddingHorizontal: 4,
  position: 'absolute',
  top: -3,
} as const

/*
 * The redesign's tab press: the shared `PressableScale`, not the bar's
 * `PlatformPressable`, whose 0.3 dim was the one press in the app that
 * looked unlike every other. The glyph scale, because the face is a glyph
 * and its word. No haptic: a tab switch is plain navigation
 * (`lib/haptics.ts`). The bar's own link, ripple and hover are dropped; the
 * press navigates through `onPress` either way.
 */
type V3TabButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  href?: string
  pressOpacity?: number
  hoverEffect?: unknown
  /**
   * The id the first-run tour points at, on the two tabs it introduces.
   * People has none: it is the tab the tour plays on.
   */
  tour?: TourTargetId
}

function V3TabButton({
  children,
  style,
  tour,
  href: _href,
  pressOpacity: _pressOpacity,
  hoverEffect: _hoverEffect,
  android_ripple: _ripple,
  ...rest
}: V3TabButtonProps) {
  return (
    <PressableScale {...rest} touchStyle={style} style={TAB_FACE} scaleTo={PRESS_SCALE_GLYPH}>
      {/*
        The tour points at the face's whole content, the icon and its word,
        not at the icon: a hole cut round the pill left the word underneath
        it, with the ring running through the word. Measured rather than
        worked out, so the hole is as wide as the wider of the pill and the
        word and as tall as both, at whatever size the word is drawn
        (`v3TabLabelScale`) and in either direction. The wrapper is the face's
        only child and centres the two as the face did, so the bar lays out
        as it did without it.
      */}
      {tour ? (
        <TourTarget id={tour} pad={V3_TOUR_PAD} radius={V3_TOUR_RADIUS} style={TAB_FACE}>
          {children}
        </TourTarget>
      ) : (
        children
      )}
    </PressableScale>
  )
}

const TAB_FACE = { alignItems: 'center' } as const

/**
 * How far the tour's hole on a tab reaches past the icon and its word, before
 * the hole's own `PAD`; and its corner, the pill's own end radius carried out
 * by both, so the ring runs as far from the pill round its ends as along its
 * top.
 */
const V3_TOUR_PAD = 4
const V3_TOUR_RADIUS = V3_PILL.height / 2 + V3_TOUR_PAD + PAD

const useV3Styles = makeStyles(({ v3 }) => ({
  pill: {
    alignItems: 'center',
    borderRadius: v3.radius.pill,
    height: V3_PILL.height,
    justifyContent: 'center',
    width: V3_PILL.width,
  },
  pillOn: { backgroundColor: v3.colors.tabOn, borderRadius: v3.radius.pill },
}))

/**
 * The five tabs, and only the five tabs.
 *
 * The rule the number is standing in for is the one that matters, and adding
 * Echo did not touch it: nothing that is not a tab may be registered here.
 *
 * Every other signed-in screen used to be registered here too, as a
 * `Tabs.Screen` with `href: null` and a hidden bar — which made them tabs
 * rather than stack entries. A tab navigator has no stack: pushing one
 * *switched* to it, nothing was pushed, so there was nothing for iOS's swipe
 * gesture to pop and every back control was a `router.replace`. They are stack
 * screens now, in the layout above this one; this navigator is the stack's
 * first entry.
 *
 * The five are Home · Chats · Echo · People · Me. People is the `discover`
 * route under a new word, with Discover and Feed as its two segments, so every
 * link and push that names `/discover` still lands. `feed` is registered with
 * `href: null` — expo-router makes a tab of every file in this folder, and a
 * hidden one is the only way for a route to exist without a button. It is
 * still a tab, not a stack screen, so the rule above holds; it redirects to
 * People's Posts segment.
 */
export default function TabsLayout() {
  const { v3 } = useTheme()
  const t = useT()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  /*
   * The redesign's words at the reader's size, up to `V3_LABEL_MAX_SCALE`.
   * Set here, with the bar's own scaling off, because the bar takes no cap
   * for its words and its height has to know how tall they are.
   */
  const labelScale = v3TabLabelScale(Platform.OS, fontScale)
  const v3Label = {
    ...v3.type.label,
    fontSize: v3.type.label.fontSize * labelScale,
    lineHeight: v3.type.label.lineHeight * labelScale,
  }
  const { data: session } = authClient.useSession()
  // A guest has no conversations, so asking for a total would be a request
  // that can only ever answer zero.
  const unread = useUnreadTotal(!shouldGateGuest(session?.user))
  // Spread rather than passed as `undefined`: the option is typed as present
  // or absent, and an explicit `undefined` is neither.
  const badge = unreadBadge(unread.data)
  /*
   * The bell's number, on the tab as well as in the Me header.
   *
   * Same guest gate and the same reason: a guest follows nobody and posts
   * nothing, so the request could only ever answer zero — and would 401
   * rather than answer it.
   */
  const meCount = useNotificationUnread(!shouldGateGuest(session?.user)).data
  const meBadge = unreadBadge(meCount)
  /*
   * Cards due. Same guest gate: a guest has no cards, and the request would
   * 401 rather than answer zero.
   */
  const echoDue = useEchoSummary(!shouldGateGuest(session?.user)).data?.due
  const echoBadge = unreadBadge(echoDue)
  /*
   * The icon follows the same number as the tab, from the same query — see
   * `syncIconBadge`. Whatever changes the total invalidates that query, so
   * this runs on read, on a new message and on archive alike.
   *
   * Keyed on `dataUpdatedAt` as well as the number, because the icon has a
   * second writer: a push notification carries its own `badge` and sets it
   * without asking this app. When the phone comes back and the refetch
   * returns the same total it already held, the value is unchanged, this
   * effect would not run, and the number the push left behind would stand —
   * which is how the icon, the tab and the row ended up disagreeing. The
   * timestamp moves on every fetch, so a confirmed total always overwrites.
   */
  useEffect(() => {
    if (unread.data !== undefined) void syncIconBadge(unread.data)
  }, [unread.data, unread.dataUpdatedAt])

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: v3.colors.fg,
        tabBarInactiveTintColor: v3.colors.muted,
        tabBarShowLabel: true,
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: v3Label,
        tabBarLabelPosition: 'below-icon',
        tabBarIconStyle: V3_PILL,
        tabBarButton: (props) => <V3TabButton {...props} />,
        /*
         * A tab out of sight stops rendering until it is back: every socket
         * patch used to re-render all five, the four nobody was looking at
         * included. Updates queued meanwhile land when it is focused again.
         */
        freezeOnBlur: true,
        /*
         * Taller than the bar's own 49: the pill is 32 and the word under it
         * 16, which the default height clips. A custom height replaces the
         * bar's whole sum, so the bottom inset is added back here, and so is
         * whatever the word's line has grown by. A smaller text size leaves
         * the bar as it is.
         */
        tabBarStyle: {
          backgroundColor: v3.colors.bg,
          borderTopColor: v3.colors.line,
          height: v3TabBarHeight({
            base: V3_BAR_HEIGHT,
            lineHeight: v3.type.label.lineHeight,
            labelScale,
            bottomInset: insets.bottom,
          }),
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ focused }) => <V3TabIcon name="home" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: t('tabs.chats'),
          // Blue, as the drawing has it: in this bar a count is news, and
          // red is kept for what went wrong.
          tabBarIcon: ({ focused }) => (
            <V3TabIcon
              name="message-square"
              focused={focused}
              badge={{ text: badge, count: unread.data, look: 'blue' }}
            />
          ),
          tabBarButton: (props) => <V3TabButton {...props} tour="tabChats" />,
        }}
      />
      <Tabs.Screen
        name="echo"
        options={{
          title: t('tabs.echo'),
          tabBarIcon: ({ focused }) => (
            <V3TabIcon
              name="repeat"
              focused={focused}
              badge={{ text: echoBadge, count: echoDue, look: 'pill' }}
            />
          ),
          tabBarButton: (props) => <V3TabButton {...props} tour="tabEcho" />,
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: t('tabs.people'),
          tabBarIcon: ({ focused }) => <V3TabIcon name="users" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: t('tabs.me'),
          tabBarIcon: ({ focused }) => (
            <V3TabIcon
              name="user"
              focused={focused}
              badge={{ text: meBadge, count: meCount, look: 'blue' }}
            />
          ),
        }}
      />
      {/* People's Posts segment now; reached by a link, it redirects there. */}
      <Tabs.Screen name="feed" options={{ href: null }} />
    </Tabs>
  )
}
