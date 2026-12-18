import Feather from '@expo/vector-icons/Feather'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated as RNAnimated, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated'
import { useReduceMotion } from '../../hooks/useReduceMotion'
import { useLocale } from '../../i18n'
import { PRODUCT_TEXT_SCALE } from '../../lib/productPage'
import { makeStyles, useTheme } from '../../lib/theme'
import {
  PRESS_DIM,
  PRESS_SCALE_CARD,
  PRESS_SCALE_GLYPH,
  SPRING,
  STAGGER,
  unlessReduced,
} from '../../lib/theme/motion'
import { BALANCED, ROW_SQUARE, useGlyphScale, useStacked } from '../product/ProductGroup'
import { ProductMark, type ProductMarkName } from '../product/ProductMark'
import type { ProductTone } from '../product/tone'
import { PressableScale } from '../ui/PressableScale'
import { CARD_INSET, HomeCardRows } from './HomeCards'

/** How far a card rises as it arrives: enough to read as arriving, not as travelling. */
const RISE = 8

/** Today's video's ▶: as tall as the mark beside it, 40 drawn and 48 to the touch. */
const PLAY = ROW_SQUARE

/** The unwatched dot on Venus's mark, edge and all. */
const DOT = 14

export interface HomeProductCard {
  key: string
  tone: ProductTone
  mark: ProductMarkName
  name: string
  /** One live line: a count, a balance, a state. */
  line: string
  onPress: () => void
  /** Venus's: today's video not yet watched to its end, a dot on her mark. */
  dot?: boolean | undefined
  /** Venus's: today's video, when there is one — a ▶ on the card's corner that plays it. */
  play?: { label: string; onPress: () => void } | undefined
}

/**
 * Home's product cards (plan #2067, §8): a card for each product page,
 * two by two while their words fit and one to a row when they do not
 * (`HomeCardRows`). Each card is the product's mark in its own colour, its
 * name and one live line, and opens its page — the colour and mark the page
 * itself opens with, so the card and the page read as one thing.
 *
 * No heading over them (plan #2067, decision 22 of 27 Oct): it said
 * "LangX", inside LangX, and the four cards already say what they are. Nor
 * does a screen reader need one in its place — each card is a button named
 * for its product and its line, found the way the streak row and the gift
 * row are, without a heading of their own — so the cards sit in Home's
 * stack like any other block, with the stack's gap above them.
 *
 * Venus's card is also where today's video is (plan #2067, decision 1 of
 * 27 Oct): a ▶ on its corner plays it, and until it has been watched to its
 * end her mark wears the unwatched dot. The ▶ is a sibling laid over the
 * card rather than a button inside it — a screen reader cannot reach a
 * button nested in another one on iOS — so it is found as a target of its
 * own after the card, named for what it does. Being outside the card, it
 * does not shrink with the card's face on its own; it is handed the face's
 * press scale (`pressScale`), so a held card takes its ▶ with it — and with
 * reduce motion on, where the face dims instead, the ▶ dims with it.
 *
 * The cards arrive one after another, once, the first time Home draws them;
 * with reduce motion on they are simply there. Dumb like Home's other
 * blocks: the screen chooses the words.
 */
export function HomeProducts({ cards }: { cards: readonly HomeProductCard[] }) {
  const styles = useStyles()
  return (
    <HomeCardRows
      texts={cards.flatMap((card) => [
        { text: card.name, style: styles.name, maxScale: PRODUCT_TEXT_SCALE.rowTitle },
        { text: card.line, style: styles.line, maxScale: PRODUCT_TEXT_SCALE.text },
      ])}
      render={({ beside, cell }) =>
        cards.map((card, index) => (
          <Arrive key={card.key} index={index} style={cell}>
            <ProductCard card={card} beside={beside} />
          </Arrive>
        ))
      }
    />
  )
}

function ProductCard({ card, beside }: { card: HomeProductCard; beside: boolean }) {
  const styles = useStyles()
  const { v3 } = useTheme()
  const { isRtl } = useLocale()
  const glyph = useGlyphScale()
  const stacked = useStacked()
  // At the larger text sizes a card one to a row is still a tile, its mark
  // over its words and no chevron, so the name has the card's whole width:
  // beside the mark and a chevron, "Transparência" and "Прозрачность" broke
  // in the middle at the largest size.
  const tile = beside || stacked
  // The mark, the dot and the ▶ grow with the words, as every row's square does.
  const square = ROW_SQUARE * glyph
  const play = PLAY * glyph
  const dot = DOT * glyph
  // The card's press scale, shared with the ▶ laid over it.
  const press = useRef(new RNAnimated.Value(1)).current
  // With reduce motion on a held card dims instead of shrinking, and the ▶
  // over it has to be told: it is outside the face, so the face's dim misses it.
  const reduceMotion = useReduceMotion()
  const [held, setHeld] = useState(false)
  return (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${card.name}. ${card.line}`}
        onPress={card.onPress}
        scaleTo={PRESS_SCALE_CARD}
        pressScale={press}
        onPressIn={() => setHeld(true)}
        onPressOut={() => setHeld(false)}
        touchStyle={styles.grow}
        style={[styles.card, tile ? styles.tile : styles.row]}
      >
        <View style={tile ? styles.markTile : null}>
          <ProductMark tone={card.tone} mark={card.mark} size={square} />
          {/*
            Where a badge sits on an avatar, edged in the card's own ground so
            it reads as laid over the mark, in the streak's tangerine — the
            colour the streak page's strip rings today's unwatched video in.
          */}
          {card.dot ? (
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: v3.hues.tangerine,
                  bottom: -dot / 4,
                  end: -dot / 4,
                  height: dot,
                  width: dot,
                },
              ]}
            />
          ) : null}
        </View>
        <View
          style={[
            styles.words,
            !tile && styles.wordsRow,
            // As a row, room at its end for the ▶ laid over it, and the row's gap before it.
            !tile && card.play ? { paddingEnd: play + v3.space[12] } : null,
          ]}
        >
          <Text
            style={[styles.name, isRtl ? styles.rtl : styles.ltr]}
            maxFontSizeMultiplier={PRODUCT_TEXT_SCALE.rowTitle}
          >
            {card.name}
          </Text>
          {/* Balanced, as a product row's line is: "Start with 250 / tokens" left a word alone. */}
          <Text
            style={[styles.line, isRtl ? styles.rtl : styles.ltr, BALANCED]}
            maxFontSizeMultiplier={PRODUCT_TEXT_SCALE.text}
            textBreakStrategy="balanced"
            lineBreakStrategyIOS="push-out"
          >
            {card.line}
          </Text>
        </View>
        {tile || card.play ? null : (
          <Feather
            name={isRtl ? 'chevron-left' : 'chevron-right'}
            size={Math.round(v3.icon.md * glyph)}
            color={v3.colors.muted}
          />
        )}
      </PressableScale>
      {card.play ? (
        /*
          The card's whole box, scaled by the card's own press value: the face
          fills the same box, so both shrink about the same centre and the ▶
          keeps its place on the corner. A real view with its transform from
          the first render, for the Fabric reason in `PressableScale`.
        */
        <RNAnimated.View
          collapsable={false}
          style={[
            styles.over,
            { transform: [{ scale: press }] },
            reduceMotion && held ? styles.dimmed : null,
          ]}
        >
          <View style={[styles.playSpot, tile ? styles.playCorner : styles.playEnd]}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={card.play.label}
              onPress={card.play.onPress}
              scaleTo={PRESS_SCALE_GLYPH}
              hitSlop={4}
            >
              <View style={[styles.play, { height: play, width: play }]}>
                {/* Nudged a point forward: a triangle's weight sits behind its middle. */}
                <Feather
                  name="play"
                  size={Math.round(v3.icon.md * glyph)}
                  color={v3.colors.pillText}
                  style={styles.playGlyph}
                />
              </View>
            </PressableScale>
          </View>
        </RNAnimated.View>
      ) : null}
    </>
  )
}

/**
 * A card rising into place, `STAGGER` after the one before it, on the
 * spring a thing settling home uses — no bounce on a card a thumb is about
 * to reach for. Started from an effect once the view exists: a spring
 * started before its view did froze part-way on the web build once (see the
 * hourly gift).
 *
 * Once it has landed the animated style is dropped, so React's own props say
 * where the card is. Left on, the card kept the style's first frame —
 * opacity 0 — in React's copy, and on iOS coming back to Home from a product
 * page re-committed that copy: the four cards went blank and left their
 * room behind.
 */
function Arrive({
  index,
  style,
  children,
}: {
  index: number
  style: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const reduceMotion = useReduceMotion()
  const progress = useSharedValue(reduceMotion ? 1 : 0)
  const [landed, setLanded] = useState(reduceMotion)

  useEffect(() => {
    progress.set(
      unlessReduced(reduceMotion, 1, (to) =>
        withDelay(
          index * STAGGER,
          withSpring(to, SPRING.settle, (finished) => {
            if (finished) runOnJS(setLanded)(true)
          }),
        ),
      ),
    )
  }, [index, progress, reduceMotion])

  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(progress.get(), 1),
    transform: [{ translateY: (1 - progress.get()) * RISE }],
  }))

  return <Animated.View style={landed ? style : [style, animated]}>{children}</Animated.View>
}

const useStyles = makeStyles(({ v3 }) => ({
  grow: { flexGrow: 1 },
  card: {
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.tile,
    padding: v3.space[CARD_INSET],
  },
  tile: { flexGrow: 1, gap: v3.space[10] },
  row: { alignItems: 'center', flexDirection: 'row', flexGrow: 1, gap: v3.space[12] },
  // The mark's box, for the dot laid over its corner: as a tile, only as wide as the mark.
  markTile: { alignSelf: 'flex-start' },
  dot: {
    borderColor: v3.colors.surface,
    borderRadius: v3.radius.pill,
    borderWidth: 2,
    position: 'absolute',
  },
  // Over the card, never inside it: it takes touches only on the ▶ itself.
  over: { bottom: 0, end: 0, pointerEvents: 'box-none', position: 'absolute', start: 0, top: 0 },
  playSpot: { pointerEvents: 'box-none', position: 'absolute' },
  // As a tile, in the top corner level with the mark, which is the ▶'s height.
  playCorner: { end: v3.space[CARD_INSET], top: v3.space[CARD_INSET] },
  // As a row, at its end where the chevron would be, centred top to bottom.
  playEnd: { bottom: 0, end: v3.space[CARD_INSET], justifyContent: 'center', top: 0 },
  play: {
    alignItems: 'center',
    backgroundColor: v3.colors.pill,
    borderRadius: v3.radius.pill,
    justifyContent: 'center',
  },
  playGlyph: { transform: [{ translateX: 1 }] },
  dimmed: { opacity: PRESS_DIM },
  words: { gap: v3.space[2], minWidth: 0 },
  wordsRow: { flex: 1 },
  name: { ...v3.type.button, color: v3.colors.fg },
  line: { ...v3.type.caption, color: v3.colors.muted },
  // The paragraph's direction is the layout's: "Copilot" has no Arabic
  // letters, so the web build's `dir="auto"` read it left to right and
  // pinned it to the left in Arabic.
  rtl: { writingDirection: 'rtl' },
  ltr: { writingDirection: 'ltr' },
}))
