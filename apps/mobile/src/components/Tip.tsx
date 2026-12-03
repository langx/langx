import { useEffect, useRef, useState } from 'react'
import { Animated } from 'react-native'
import { useReduceMotion } from '../hooks/useReduceMotion'
import { useTips } from '../hooks/useTips'
import { useT } from '../i18n'
import type { MessageKey } from '../i18n/runtime'
import { track } from '../lib/analytics'
import { EASE_OUT } from '../lib/theme/motionAnimated'
import { DURATION } from '../lib/theme/motionValues'
import type { TipId, TipSlot } from '../lib/tips'
import { TipV3 } from './TipV3'

interface TipProps {
  slot: TipSlot
  /**
   * Whether the tip owns the gaps around itself. True everywhere it sits in a
   * plain column, which is every screen but one.
   *
   * False in `chat/[id].tsx`, where it is part of an **inverted** list's
   * header: the list's own `gap` already spaces that cell, and a margin inside
   * a flipped cell lands visually *above* the tip rather than below it, so it
   * would double the gap at the top and leave none at the bottom.
   */
  spaced?: boolean
}

/**
 * A one-line hint that can be sent away and does not come back.
 *
 * The accent wash with plain ink text, and deliberately **not** a `Callout`:
 * that component's doc comment reserves `info` for Copilot and `success` for
 * corrections, because those two are the voices of the core loop and a reader
 * has to tell them apart at a glance. A tip is neither — no icon, no coloured
 * title, and its sentence set in `text` rather than in a tone's colour — which
 * is what keeps it from reading as either of them.
 *
 * Renders nothing once dismissed, and nothing at all when tips are switched
 * off. Both are the same check, so a screen never has to ask twice.
 */
export function Tip({ slot, spaced = true }: TipProps) {
  const t = useT()
  const tips = useTips()
  const reduceMotion = useReduceMotion()
  const [sentAway, setSentAway] = useState(false)
  /*
   * v3's card fades before it is removed, so the list under it is not
   * yanked up by the card's height in the frame of the tap. Only the
   * opacity: the removal itself is still one frame, but by then there is
   * nothing left to see go.
   */
  const fade = useRef(new Animated.Value(1)).current
  // A second tap on the ✕ while the card fades is the same dismissal.
  const leaving = useRef(false)
  /*
   * Held for the life of this mount, and that is load-bearing rather than an
   * optimisation. Advancing the cursor publishes, which re-renders this
   * component — so a tip read live from the store would be replaced by its own
   * successor in the same frame, and the first entry in every slot would never
   * be seen at all.
   */
  const [id, setId] = useState<TipId | null>(null)

  const candidate = tips.settled ? tips.pick(slot) : null

  /*
   * Moved on as soon as something is shown, not when it is dismissed: most
   * tips are read and left alone, and a cursor that only advanced on dismissal
   * would teach the same thing until the reader actively refused it — which is
   * the behaviour this replaces.
   */
  useEffect(() => {
    if (id || !candidate) return
    setId(candidate)
    // `tips` is rebuilt every render; `id` above is what makes this happen once.
    tips.advance(slot)
    track({ name: 'tip_shown', properties: { tip: candidate, slot } })
  }, [candidate, id, slot, tips])

  // Sending one away empties the row for this visit rather than sliding the
  // next one into its place, which would read as the dismissal having failed.
  if (!id || sentAway) return null
  const body = `tips.${id}` as MessageKey
  const tipId = id

  function dismiss(): void {
    if (leaving.current) return
    leaving.current = true
    tips.dismiss(tipId)
    track({ name: 'tip_dismissed', properties: { tip: tipId, slot } })
    if (reduceMotion) {
      setSentAway(true)
      return
    }
    Animated.timing(fade, {
      toValue: 0,
      duration: DURATION.release,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start(() => setSentAway(true))
  }

  return (
    <Animated.View style={{ opacity: fade }}>
      <TipV3 body={t(body)} spaced={spaced} onDismiss={dismiss} />
    </Animated.View>
  )
}
