import { useRef, useState } from 'react'
import { PanResponder, Text, View } from 'react-native'
import { useLocale } from '../../i18n'
import { makeStyles } from '../../lib/theme'

interface RangeSliderProps {
  min: number
  max: number
  /** Inclusive pair, always `low <= high`. */
  values: readonly [number, number]
  onChange: (values: [number, number]) => void
  accessibilityLabel: string
  /**
   * The words under each end of the track — "18", "55+" (V-Filters).
   */
  scaleLabels?: readonly [string, string]
  /**
   * A name for each handle — "Youngest age", "Oldest age". Each handle is
   * its own adjustable control, so a screen reader moves one end at a time.
   */
  thumbLabels?: readonly [string, string]
}

/**
 * v3's two-handled slider — the age filter. Whole-number steps, because every
 * range this app asks for is one (years of age, kilometres).
 *
 * Hand-rolled on `PanResponder` rather than a slider dependency: RN ships no
 * two-thumb slider, the community ones pull in gesture-handler, and this is
 * forty lines of arithmetic. Each thumb owns its own responder, so a drag that
 * starts on the low thumb can never seize the high one — they only meet, never
 * cross: each is clamped at the other's current value.
 */
export function RangeSlider({
  min,
  max,
  values,
  onChange,
  accessibilityLabel,
  scaleLabels,
  thumbLabels,
}: RangeSliderProps) {
  const styles = useStylesV3()
  const { isRtl } = useLocale()
  const [trackWidth, setTrackWidth] = useState(0)

  /*
   * The track runs from the reading start (V-Filters: "the age slider runs
   * right to left" in RTL), so a drag towards the start lowers the value
   * whichever side that is.
   */
  const direction = isRtl ? -1 : 1

  // Refs mirror props so the responders — created once — read current state.
  const state = useRef({ values, min, max, trackWidth, onChange, direction })
  state.current = { values, min, max, trackWidth, onChange, direction }

  // The value a thumb had when its drag began; deltas apply against this.
  const dragStart = useRef<[number, number]>([values[0], values[1]])

  function makeResponder(thumb: 0 | 1) {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStart.current = [state.current.values[0], state.current.values[1]]
      },
      onPanResponderMove: (_event, gesture) => {
        const {
          min: lo,
          max: hi,
          trackWidth: width,
          values: current,
          onChange: emit,
          direction: sign,
        } = state.current
        if (width <= 0) return
        const perPixel = (hi - lo) / width
        const raw = dragStart.current[thumb] + sign * gesture.dx * perPixel
        const stepped = Math.round(Math.min(hi, Math.max(lo, raw)))
        const next: [number, number] =
          thumb === 0
            ? [Math.min(stepped, current[1]), current[1]]
            : [current[0], Math.max(stepped, current[0])]
        if (next[0] !== current[0] || next[1] !== current[1]) emit(next)
      },
    })
  }

  const lowResponder = useRef(makeResponder(0)).current
  const highResponder = useRef(makeResponder(1)).current

  /** One step of one handle, kept inside the range and never past the other handle. */
  function nudge(thumb: number, by: 1 | -1): void {
    const next: [number, number] =
      thumb === 0
        ? [Math.min(values[1], Math.max(min, values[0] + by)), values[1]]
        : [values[0], Math.max(values[0], Math.min(max, values[1] + by))]
    if (next[0] !== values[0] || next[1] !== values[1]) onChange(next)
  }

  const span = max - min
  const lowPct = span > 0 ? ((values[0] - min) / span) * 100 : 0
  const highPct = span > 0 ? ((values[1] - min) / span) * 100 : 100

  /*
   * The fill and the thumbs are placed by flex rather than by `left` or
   * `start`: react-native-web turns `start` into `left` whatever the
   * page's `dir`, so in Arabic on the web the track drew left to right
   * under a "55+ … 18" scale that runs the other way. A row follows the
   * reading direction on every platform and needs no measured width to
   * draw, so the thumbs cannot drift off the ends of the fill either.
   */
  return (
    <View style={styles.root}>
      {/*
          Each handle is the adjustable control rather than the track: one
          control for two ends offered no increment or decrement, so a
          screen reader could not change the range at all.
        */}
      <View style={styles.slider}>
        <View style={styles.track} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
          <View style={{ flexGrow: lowPct }} />
          <View style={[styles.fill, { flexGrow: highPct - lowPct }]} />
          <View style={{ flexGrow: 100 - highPct }} />
        </View>
        {([lowPct, highPct] as const).map((pct, thumb) => (
          <View key={thumb} style={styles.thumbRow} pointerEvents="box-none">
            <View style={{ flexGrow: pct }} pointerEvents="none" />
            <View
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={thumbLabels?.[thumb] ?? accessibilityLabel}
              accessibilityValue={{ min, max, now: thumb === 0 ? values[0] : values[1] }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === 'increment') nudge(thumb, 1)
                if (event.nativeEvent.actionName === 'decrement') nudge(thumb, -1)
              }}
              style={styles.thumb}
              {...(thumb === 0 ? lowResponder : highResponder).panHandlers}
            >
              <View style={styles.knob}>
                <View style={styles.knobCore} />
              </View>
            </View>
            <View style={{ flexGrow: 100 - pct }} pointerEvents="none" />
          </View>
        ))}
      </View>
      {scaleLabels ? (
        <View style={styles.scale} importantForAccessibility="no-hide-descendants">
          <Text style={styles.scaleLabel}>{scaleLabels[0]}</Text>
          <Text style={styles.scaleLabel}>{scaleLabels[1]}</Text>
        </View>
      ) : null}
    </View>
  )
}

/** Thumb's touch target: the drawing's 44pt square around a 30pt knob. */
const V3_TARGET = 44

const useStylesV3 = makeStyles(({ v3 }) => ({
  root: { gap: v3.space[4] },
  slider: { height: V3_TARGET, justifyContent: 'center' },
  /*
   * The track is inset by half a target at each end — the drawing's
   * `margin: 0 22px`. Each thumb gets a full-width row of its own, and the
   * free width beside its 44pt square is split in the value's proportion, so
   * the square's centre lands on the inset track's point for that value. At
   * either end the whole square stays inside the slider's own frame, which
   * matters because Android does not hit-test a child outside its parent's
   * bounds.
   */
  track: {
    backgroundColor: v3.colors.line,
    borderRadius: v3.radius.pill,
    flexDirection: 'row',
    height: 10,
    marginHorizontal: V3_TARGET / 2,
    overflow: 'hidden',
  },
  fill: { backgroundColor: v3.colors.fg, borderRadius: v3.radius.pill },
  thumbRow: { bottom: 0, flexDirection: 'row', left: 0, position: 'absolute', right: 0, top: 0 },
  thumb: {
    alignItems: 'center',
    height: V3_TARGET,
    justifyContent: 'center',
    width: V3_TARGET,
  },
  /*
   * The ink knob with a ring of the ground and an ink edge outside it: flat,
   * no shadow, and it reads on the ink fill as well as on the grey track.
   * The drawing's 2pt outline is this view's own ink fill showing round the
   * ring, since `outline` is not drawn on every platform this app runs on.
   */
  knob: {
    alignItems: 'center',
    backgroundColor: v3.colors.fg,
    borderRadius: v3.radius.pill,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  knobCore: {
    backgroundColor: v3.colors.pill,
    borderColor: v3.colors.bg,
    borderRadius: v3.radius.pill,
    borderWidth: 3,
    height: 30,
    width: 30,
  },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleLabel: { ...v3.type.caption, color: v3.colors.muted },
}))
