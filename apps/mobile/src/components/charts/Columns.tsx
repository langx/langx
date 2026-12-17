import { useEffect, useRef } from 'react'
import { Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { useReduceMotion } from '../../hooks/useReduceMotion'
import { makeStyles, useTheme } from '../../lib/theme'
import { LOOP, STAGGER_TIGHT, TIMING } from '../../lib/theme/motion'

export interface ColumnPoint {
  /** Unique within the series — a day key, a minute. */
  key: string
  /** `null` is a slot nobody recorded, which is not the same as zero. */
  value: number | null
  /** Drawn under the column. Leave out on a series too dense to label. */
  label?: string
}

interface ColumnsProps {
  points: ColumnPoint[]
  /** Defaults to `accent`. One series, so one colour and no legend. */
  color?: string
  /** The bar area, above the labels. */
  height?: number
  /**
   * Ground between bars. 2 by default; a day of quarter hours needs 1, since
   * at 2 the 95 gaps would take more width than the 96 bars between them.
   */
  gap?: number
  /**
   * A series that is still being counted: the columns rise from the baseline
   * when they first appear, move to their new heights when the numbers change,
   * and the newest one — today so far — breathes. Off by default; the
   * operator panel's charts stand still.
   */
  live?: boolean
  accessibilityLabel: string
}

/**
 * One series as columns, drawn with Views.
 *
 * `WeekBars` is the member-facing version of this and stays where it is: it
 * draws exactly seven days, stacks a second series, and labels its columns
 * with weekday initials in the reader's own locale. This one takes any number
 * of slots and carries no second series, and its labels arrive as strings from
 * the caller rather than being derived. That is what lets the English operator
 * panel and the translated Transparency page draw the same chart without this
 * file knowing which language either is in. It lives here rather than under
 * `admin/` so that a public page never has to reach into the operator
 * panel's folder for anything.
 *
 * A slot with no reading is a gap and draws nothing. A slot with a zero draws
 * the same hairline trace `WeekBars` uses. The two must not look alike: one
 * says nobody was counted, the other says nobody was there.
 */
export function Columns({
  points,
  color,
  height = 72,
  gap = 2,
  live = false,
  accessibilityLabel,
}: ColumnsProps) {
  const { v3 } = useTheme()
  const styles = useStyles()

  // `|| 1` rather than a guard: an empty series divides by one and draws its
  // traces, which is the correct picture of a window with nothing in it.
  const peak = Math.max(...points.map((point) => point.value ?? 0), 0) || 1

  return (
    <View accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={[styles.plot, { height, gap }]}>
        {points.map((point, index) => {
          if (point.value === null) return <View key={point.key} style={styles.column} />
          // MIN_BAR: a slot that counted something never disappears, however
          // tall the peak beside it.
          const barHeight = point.value > 0 ? Math.max(4, (point.value / peak) * height) : null
          const style = [
            styles.bar,
            { backgroundColor: color ?? v3.colors.blue },
            barHeight === null ? styles.empty : { height: barHeight },
          ]
          return (
            <View key={point.key} style={styles.column}>
              {live && barHeight !== null ? (
                <LiveBar
                  style={style}
                  height={barHeight}
                  delay={index * STAGGER_TIGHT}
                  newest={index === points.length - 1}
                />
              ) : (
                <View style={style} />
              )}
            </View>
          )
        })}
      </View>
      {/* The hairline the columns stand on — the only axis this chart has. */}
      <View style={styles.baseline} />
      {points.some((point) => point.label) ? (
        <View style={[styles.labels, { gap }]}>
          {points.map((point, index) => (
            <View key={point.key} style={styles.column}>
              <Text
                numberOfLines={1}
                style={[styles.label, index === points.length - 1 && styles.labelLast]}
              >
                {point.label ?? ''}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** How faint the newest column gets at the bottom of a breath. */
const BREATH_LOW = 0.45

/**
 * One column of a `live` chart. Rises from nothing on its first frame, a
 * little after the column before it, so the chart fills left to right towards
 * today; after that it moves to each new height on the `enter` timing, which
 * is what a metric switch or a fresh count looks like. The newest column then
 * breathes on `LOOP.breathe`, the one thing on the page that says the last day
 * is not over. Under reduce motion every column is simply at its height and
 * nothing breathes.
 */
function LiveBar({
  style,
  height,
  delay,
  newest,
}: {
  style: StyleProp<ViewStyle>
  height: number
  delay: number
  newest: boolean
}) {
  const reduce = useReduceMotion()
  const shown = useSharedValue(reduce ? height : 0)
  const opacity = useSharedValue(1)
  // When this column's turn comes, on the clock rather than by reading
  // `shown` back. The newest column is the one whose number changes while
  // the others are still waiting (a fresh count only ever moves today), and
  // a JS-side read of a value with a delayed animation on it is not one to
  // build on: on the phone, today went up at once, ahead of the twenty-nine
  // before it. A change before the turn now waits for it too.
  const turn = useRef(Date.now() + delay)
  // Started from an effect, never during render: see `lib/theme/motion`.
  useEffect(() => {
    if (reduce) {
      shown.set(height)
      return
    }
    const wait = turn.current - Date.now()
    const to = withTiming(height, TIMING.enter)
    shown.set(wait > 0 ? withDelay(wait, to) : to)
  }, [height, reduce, shown])

  useEffect(() => {
    if (reduce || !newest) {
      cancelAnimation(opacity)
      opacity.set(1)
      return
    }
    const ease = Easing.inOut(Easing.sin)
    // Not until it has risen: the last beat of the fill, then the breath.
    opacity.set(
      withDelay(
        Math.max(0, turn.current - Date.now()) + TIMING.enter.duration,
        withRepeat(
          withSequence(
            withTiming(BREATH_LOW, { duration: LOOP.breathe / 2, easing: ease }),
            withTiming(1, { duration: LOOP.breathe / 2, easing: ease }),
          ),
          -1,
        ),
      ),
    )
    return () => cancelAnimation(opacity)
  }, [newest, reduce, opacity])

  const animated = useAnimatedStyle(() => ({ height: shown.get(), opacity: opacity.get() }))
  return <Animated.View style={[style, animated]} />
}

const useStyles = makeStyles(({ v3 }) => ({
  // 2px of ground between touching bars, which is what separates them — never
  // a border, which would add ink that is not data.
  plot: { alignItems: 'flex-end', flexDirection: 'row', gap: 2 },
  column: { alignItems: 'center', flex: 1 },
  /*
   * Rounded at the data end, square on the baseline it grows from.
   *
   * `width` rather than `alignSelf: 'stretch'`, and the difference is not
   * cosmetic: a stretched item whose width is clamped by `maxWidth` is laid
   * out from the start of its slot, not centred in it — flexbox treats a
   * clamped stretch as `flex-start`, and Yoga agrees. So on the seven-column
   * charts, the only ones whose slots are wider than the cap, every bar sat a
   * quarter of a slot left of the label under it and the whole series read as
   * shifted by a day. A percentage width clamped the same way inherits the
   * column's own `alignItems: 'center'` and lands over its label.
   */
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4, maxWidth: 24, width: '100%' },
  empty: { height: 2, opacity: 0.3 },
  baseline: { backgroundColor: v3.colors.line, height: 1, marginTop: v3.space[4] },
  labels: { flexDirection: 'row', gap: 2, marginTop: v3.space[6] },
  label: { ...v3.type.label, color: v3.colors.muted },
  /** The newest slot, in ink: every series here ends at now. */
  labelLast: { color: v3.colors.fg },
}))
