import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated } from 'react-native'
import { EASE_OUT } from '../../lib/theme/motionAnimated'

/** How far a new bubble rises into place, in points. */
const RISE = 10
/** Short: a chat is read as it arrives, and nothing should wait on the motion. */
const DURATION = 180
/** What the row's view carries once the entrance is over: nothing animated. */
const SETTLED = { opacity: 1, transform: [{ translateY: 0 }] }

/**
 * A message that has just arrived rises a few points and fades in, once,
 * inside its own row.
 *
 * Rule 13 holds: nothing animates the list or the row's height — only this
 * row's transform and opacity, on the native driver, started from an effect.
 * Whether to play is decided once, on mount, by the caller (`play`: the row
 * arrived live, per the screen's arrival map, and is newer than the newest
 * row already on screen), and a row that does not play renders its
 * children with no animated node around them, so history costs nothing.
 *
 * Bottom to top on screen even though the thread is an inverted list: the
 * list flips every cell back upright, so inside a row a positive translateY
 * is still downward, and the bubble starts below its place and rises.
 */
export function ArrivalEntrance({ play, children }: { play: boolean; children: ReactNode }) {
  // Frozen at mount: the row's shape must not change under it afterwards, or
  // React would remount the bubble when the wrapper appeared or went.
  const [animated] = useState(play)
  if (!animated) return <>{children}</>
  return <Rising>{children}</Rising>
}

/*
 * The entrance starts at opacity 0, so the one thing it must never do is stay
 * there. It did: on Reanimated, the sender's own bubble sometimes held its
 * place in the thread but never became visible until something remounted the
 * row. The likeliest reading: the send re-renders this row (the stand-in
 * becomes the server's copy) and the keyboard re-lays out the screen, both
 * inside the 180 ms, and a commit from React carried the mount-time opacity
 * back over the animated one. The animated value was the only place the
 * visible state lived, so nothing ever put it back.
 *
 * So the animation now ends by handing its final values to React as a plain
 * style. Whatever commits after that commits a visible row, and a finish that
 * never reports (the row went away first) leaves nothing to show anyway.
 */
function Rising({ children }: { children: ReactNode }) {
  const shown = useRef(new Animated.Value(0)).current
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const entrance = Animated.timing(shown, {
      toValue: 1,
      duration: DURATION,
      easing: EASE_OUT,
      useNativeDriver: true,
    })
    // Interrupted or not: either way the row should now simply be there.
    entrance.start(() => setSettled(true))
    return () => entrance.stop()
  }, [shown])
  const style = settled
    ? SETTLED
    : {
        opacity: shown,
        transform: [
          { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] }) },
        ],
      }
  return <Animated.View style={style}>{children}</Animated.View>
}
