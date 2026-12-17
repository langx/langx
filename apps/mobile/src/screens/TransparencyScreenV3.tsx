import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black'
import type Feather from '@expo/vector-icons/Feather'
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  type PublicLanguageCount,
  type PublicStats,
} from '@langx/shared'
import { useFonts } from 'expo-font'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Platform, Text, View, type StyleProp, type TextStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { usePublicStats } from '../api/publicStats'
import { useIsPro } from '../api/queries'
import { BarList, type BarListRow } from '../components/charts/BarList'
import { Columns } from '../components/charts/Columns'
import { LoadFailed } from '../components/LoadFailed'
import { ExternalLinkCard } from '../components/product/ExternalLinkCard'
import { FeatureCard } from '../components/product/FeatureCard'
import { ProductFaq } from '../components/product/ProductFaq'
import {
  BALANCED,
  ProductGroup,
  ProductRow,
  RowSquare,
  useStacked,
} from '../components/product/ProductGroup'
import { ProductHero } from '../components/product/ProductHero'
import { ProductScreen } from '../components/product/ProductScreen'
import { ProductSection } from '../components/product/ProductSection'
import { useWordFit } from '../components/product/WidestWord'
import { WordFitText } from '../components/product/WordFitText'
import type { ProductTone } from '../components/product/tone'
import { Button } from '../components/ui/Button'
import { CountUp } from '../components/ui/CountUp'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Skeleton } from '../components/ui/Skeleton'
import { useAppConfig } from '../hooks/useAppConfig'
import { usePullToRefresh } from '../hooks/usePullToRefresh'
import { useReduceMotion } from '../hooks/useReduceMotion'
import { useScreenInteractive } from '../hooks/useScreenInteractive'
import { useDisplayNames, useLocale, useT, type MessageKey } from '../i18n'
import { authClient } from '../lib/auth-client'
import { REPO_URL, type ExternalLink } from '../lib/externalLinks'
import { shouldGateGuest } from '../lib/guestGate'
import { queryFailed } from '../lib/listState'
import { openExternal } from '../lib/openExternal'
import { openPaywall } from '../lib/paywall'
import { PRODUCT_TEXT_SCALE } from '../lib/productPage'
import { requireAccount } from '../lib/requireAccount'
import { openStoreReview } from '../lib/storeListing'
import { DISPLAY_FONT, makeStyles, useTheme } from '../lib/theme'
import {
  COUNTED_EVERY_MINUTES,
  countedAgo,
  formatCount,
  insightLink,
  linksFor,
  linkTitle,
  metricsIn,
  carriedSince,
  projectToday,
  seriesOf,
  seriesTotal,
  SUPPORT_LINKS,
  TAKE_PART_LINKS,
  TRANSPARENCY_METRICS,
  totalsStep,
  transparencyQuestions,
  type TransparencyMetric,
} from '../lib/transparency'

type Glyph = keyof typeof Feather.glyphMap

/** Transparency's colour in the product family: a green, for "open". */
const TONE = 'mint' satisfies ProductTone

/** Where the paywall returns to. */
const HERE = '/(app)/transparency'

/**
 * How far a total grows with the reader's text size. Beside another total,
 * no further than its half of the phone holds (`TOTALS_TITLE_CHARS`); on its
 * own row, as far as the product's name does. Either way no further than the
 * widest of the four fits its tile (`Totals`).
 */
const NUMERAL_SCALE = { beside: 1.2, stacked: PRODUCT_TEXT_SCALE.name } as const

/** The 30-day chart's bar area: tall enough that one quiet day still reads beside a busy one. */
const CHART_HEIGHT = 96

const SEGMENT_KEYS: Record<TransparencyMetric, MessageKey> = {
  members: 'transparency.page.dayMembers',
  messages: 'transparency.page.dayMessages',
  calls: 'transparency.page.dayCalls',
  corrections: 'transparency.page.dayCorrections',
}

const SUM_KEYS: Record<TransparencyMetric, MessageKey> = {
  members: 'transparency.page.sumMembers',
  messages: 'transparency.page.sumMessages',
  calls: 'transparency.page.sumCalls',
  corrections: 'transparency.page.sumCorrections',
}

/**
 * The Transparency page (plan item 8): what LangX is made of and how many
 * people use it, open to guests and accounts alike.
 *
 * It reads `GET /public/stats` and nothing else (`usePublicStats`), so it
 * can show only what the public endpoint already publishes — never anything
 * of the operator panel's, which `transparencyScreen.test.ts` holds it to.
 * Each number is named for exactly what the server counts: "Post
 * corrections" because a correction made in a chat is counted as a message,
 * and "On a streak" because a streak is only reset once it is three days
 * stale. There is no corrections-against-messages ratio: with chat
 * corrections inside the messages, any such figure would understate the
 * teaching and overstate the talking.
 *
 * When the numbers cannot be had, one `LoadFailed` stands where they would
 * be and the rest of the page stays: the code, the rules and the questions
 * are true whether or not the server answered.
 */
export function TransparencyScreenV3() {
  useScreenInteractive()
  const t = useT()
  const isPro = useIsPro()
  const { data: session } = authClient.useSession()
  const guest = shouldGateGuest(session?.user)
  const stats = usePublicStats({ live: true })
  const { refreshing, onRefresh } = usePullToRefresh(stats.refetch)
  const data = stats.data
  const failed = !data && queryFailed(stats)

  const contribute = linksFor(['kitchen.contributing'])[0]
  const security = linksFor(['legal.security'])[0]
  const insight = insightLink()

  const goPro = () => {
    if (!requireAccount(session?.user, { action: 'other' })) return
    openPaywall(undefined, HERE, 'transparency')
  }

  const numbers = failed
    ? [
        // Under the section's own title, so "could not load this" says what
        // "this" is: the numbers, and nothing else on the page.
        <ProductSection key="numbers" title={t('transparency.page.numbersTitle')}>
          <LoadFailed onRetry={() => void stats.refetch()} />
        </ProductSection>,
      ]
    : [
        <ProductSection
          key="numbers"
          title={t('transparency.page.numbersTitle')}
          intro={t('transparency.page.numbersIntro', { count: COUNTED_EVERY_MINUTES })}
        >
          <Totals stats={data} />
        </ProductSection>,
        data ? <Days key="days" stats={data} /> : <ChartSkeleton key="days" />,
        data ? <Languages key="languages" stats={data} /> : null,
        data ? <Streaks key="streaks" stats={data} guest={guest} /> : null,
      ]

  return (
    <ProductScreen onRefresh={onRefresh} refreshing={refreshing}>
      <ProductHero
        key="hero"
        tone={TONE}
        mark="transparency"
        title={t('transparency.page.title')}
        body={t('transparency.page.tagline')}
        facts={[
          t('transparency.page.factOpenSource'),
          t('transparency.page.factOpenNumbers'),
          t('transparency.page.factTotals'),
        ]}
        {...(data ? { note: countedAgo(data.generatedAt, t) } : {})}
      />

      <ProductSection
        key="open"
        title={t('transparency.page.openTitle')}
        intro={t('transparency.page.openIntro')}
      >
        <ProductGroup>
          <LinkRow icon="code" title={t('transparency.page.readCode')} url={REPO_URL} />
          {contribute ? (
            <LinkRow
              icon="git-pull-request"
              title={t('transparency.page.contribute')}
              url={contribute.url}
            />
          ) : null}
          {linksFor(TAKE_PART_LINKS).map((link) => (
            <TableRow key={link.url} link={link} />
          ))}
        </ProductGroup>
      </ProductSection>

      {numbers}

      <ProductSection key="trust" title={t('transparency.page.trustTitle')}>
        <ProductGroup>
          <FeatureCard
            tone={TONE}
            icon="eye"
            title={t('transparency.page.auditTitle')}
            body={t('transparency.page.auditBody')}
          />
          {guest ? (
            <FeatureCard
              tone={TONE}
              icon="download"
              title={t('transparency.page.dataTitle')}
              body={t('transparency.page.dataBody', { count: ACCOUNT_DELETION_GRACE_DAYS })}
            />
          ) : (
            // Through to where both are: Settings › Account.
            <FeatureCard
              tone={TONE}
              icon="download"
              title={t('transparency.page.dataTitle')}
              body={t('transparency.page.dataBody', { count: ACCOUNT_DELETION_GRACE_DAYS })}
              onPress={() => router.push('/(app)/settings/account')}
            />
          )}
          <FeatureCard
            tone={TONE}
            icon="shield"
            title={t('transparency.page.boundedTitle')}
            body={t('transparency.page.boundedBody')}
          />
          <FeatureCard
            tone={TONE}
            icon="alert-triangle"
            title={t('transparency.page.securityTitle')}
            body={t('transparency.page.securityBody')}
          />
          {security ? (
            <LinkRow icon="lock" title={t('transparency.page.securityLink')} url={security.url} />
          ) : null}
        </ProductGroup>
      </ProductSection>

      <ProductSection key="support" title={t('transparency.page.supportTitle')}>
        <ProductGroup>
          {/*
            The rating first: it costs nobody anything, so it is the one
            thing in the section every reader can do. Nowhere to send a
            browser, so not on the web, as Settings › About › Rate LangX is
            not.
          */}
          {Platform.OS === 'web' ? null : <RateRow />}
          {/*
            Then Pro: it is what pays for the servers. A call to support,
            with no counts beside it — how many pay is on the private side of
            `docs/insight.md`'s line.
          */}
          {isPro ? (
            <FeatureCard
              tone={TONE}
              icon="star"
              title={t('transparency.page.proTitleMember')}
              body={t('transparency.page.proBodyMember')}
            />
          ) : (
            <FeatureCard
              tone={TONE}
              icon="star"
              title={t('transparency.page.proTitle')}
              body={t('transparency.page.proBody')}
              onPress={goPro}
            />
          )}
          {linksFor(SUPPORT_LINKS).map((link) => (
            <TableRow key={link.url} link={link} />
          ))}
        </ProductGroup>
      </ProductSection>

      <ProductFaq key="faq" items={transparencyQuestions(t)} />

      {insight ? (
        <ExternalLinkCard
          key="link"
          tone={TONE}
          mark="transparency"
          title={t('transparency.page.linkTitle')}
          url={insight.url}
        />
      ) : null}
    </ProductScreen>
  )
}

/**
 * The store's rating and review, asked for (decision 21 of plan #2067).
 *
 * The listing's review form, not the OS's in-app sheet (`useReviewPrompt`):
 * the OS rations that sheet and may show nothing, and a button somebody
 * presses on purpose has to lead somewhere every time. iOS opens the App
 * Store on its write-review form; Android opens the Play listing, where the
 * stars are (`openStoreReview`).
 *
 * The stores bound the words. Apple allows a lasting link to the review form
 * but never a reward for a review, and Google Play forbids leading questions
 * around a review prompt — "Do you like the app?", "Would you rate us 5
 * stars?". So the words ask only for a rating and a few words, warmly, with
 * nothing offered in return, and the five stars on the button say the rest.
 * The stars are inside the button, not above it, so that a finger that goes
 * for them presses it rather than landing on a picture.
 */
function RateRow() {
  const t = useT()
  const styles = useStyles()
  const { v3 } = useTheme()
  return (
    <FeatureCard
      tone={TONE}
      icon="edit-3"
      title={t('transparency.page.rateTitle')}
      body={t('transparency.page.rateBody')}
    >
      <Button
        variant="ink"
        size="small"
        label={t('transparency.page.rateAction')}
        icon={<FiveStars color={v3.colors.pillText} />}
        maxFontSizeMultiplier={PRODUCT_TEXT_SCALE.text}
        onPress={() => void openStoreReview()}
        style={styles.rate}
      />
    </FeatureCard>
  )
}

/** Feather's star, filled: the outline Pro wears, solid. */
const STAR =
  'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z'

/**
 * Five filled stars at the small button's glyph size. They do not grow with
 * the reader's text size, as the button's own glyph does not: at the largest
 * sizes the label needs the pill's width more than the stars do.
 */
function FiveStars({ color }: { color: string }) {
  const styles = useStyles()
  const { v3 } = useTheme()
  const size = v3.icon.sm
  return (
    <View
      style={styles.stars}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[0, 1, 2, 3, 4].map((index) => (
        <Svg key={index} width={size} height={size} viewBox="0 0 24 24">
          <Path d={STAR} fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      ))}
    </View>
  )
}

/**
 * A row that leaves the app, named and nothing more. No address under it:
 * the page prints no hostname but the one its link card ends on.
 */
function LinkRow({ icon, title, url }: { icon: Glyph; title: string; url: string }) {
  const t = useT()
  return (
    <ProductRow
      leading={<RowSquare tone={TONE} icon={icon} />}
      title={title}
      external
      accessibilityHint={t('productPage.opensInBrowser')}
      onPress={() => void openExternal(url)}
    />
  )
}

/** A row of `externalLinks.ts`, with the glyph and the words Our Kitchen gives it. */
function TableRow({ link }: { link: ExternalLink }) {
  const t = useT()
  return <LinkRow icon={link.icon as Glyph} title={linkTitle(link, t)} url={link.url} />
}

/**
 * The totals, two to a row — one to a row at the larger text sizes —
 * each counted up to its number, which is written in full in the reader's
 * own way (`formatCount`). Until the answer arrives each tile has its words
 * and a placeholder where its number will be. Five of them, so languages,
 * the one that is not a count of activity, sits alone on the last row.
 *
 * Calls are left out of an answer that did not count them (see `metricsIn`)
 * rather than shown as a placeholder that never fills.
 *
 * The four that count activity carry on between counts at the last week's
 * average pace (`carriedSince`), rolling up as they go and past UTC
 * midnight, where today's column stops; the next count puts the real number
 * back. Languages is not a pace and stands still.
 */
function Totals({ stats }: { stats: PublicStats | undefined }) {
  const totals = stats?.totals
  const carried = useCarried(stats)
  const t = useT()
  const { locale } = useLocale()
  const reduce = useReduceMotion()
  const stacked = useStacked()
  const styles = useStyles()
  const { v3 } = useTheme()
  const [black] = useFonts({ Nunito_900Black })

  const tiles = [
    {
      key: 'members',
      label: 'members',
      hint: 'membersHint',
      value: plus(totals?.members, carried.members),
    },
    {
      key: 'messages',
      label: 'messages',
      hint: 'messagesHint',
      value: plus(totals?.messages, carried.messages),
    },
    ...(totals && totals.calls === undefined
      ? []
      : [
          {
            key: 'calls',
            label: 'calls',
            hint: 'callsHint',
            value: plus(totals?.calls, carried.calls),
          },
        ]),
    {
      key: 'corrections',
      label: 'corrections',
      hint: 'correctionsHint',
      value: plus(totals?.corrections, carried.corrections),
    },
    { key: 'languages', label: 'languages', hint: 'languagesHint', value: totals?.languages },
  ].map((tile) => ({
    key: tile.key,
    label: t(`transparency.page.${tile.label}` as MessageKey),
    hint: t(`transparency.page.${tile.hint}` as MessageKey),
    value: tile.value,
    shown: tile.value === undefined ? '' : formatCount(tile.value, locale),
  }))

  const step = v3.type[totalsStep(tiles.map((tile) => tile.shown))]
  // Title is Nunito Black, which a screen loads for itself; until it has,
  // the ExtraBold every screen has stands in, as the hero's name does.
  const numeral = [step, styles.numeral, !black && step === v3.type.title && styles.fallback]
  const rows = stacked
    ? tiles.map((tile) => [tile])
    : tiles.flatMap((_, index) => (index % 2 === 0 ? [tiles.slice(index, index + 2)] : []))
  // The caps were set by counting characters on a 375pt phone, and a digit
  // is not a character's width in every face nor a tile that width on every
  // phone: on a 320pt one, "49,756" outgrew its half at 1.2× and was cut
  // short. So the four are measured too, and stop where the widest fills
  // its tile — all four at one size, as they are drawn.
  const fit = useWordFit(stacked ? NUMERAL_SCALE.stacked : NUMERAL_SCALE.beside)
  const shown = tiles.map((tile) => tile.shown).filter(Boolean)

  return (
    <View style={styles.grid}>
      {shown.length > 0 ? (
        <WidestTotal shown={shown} style={numeral} onWidth={fit.setWidest} />
      ) : null}
      {rows.map((row) => (
        <View key={row.map((tile) => tile.key).join()} style={styles.gridRow}>
          {row.map((tile) => (
            <View
              key={tile.key}
              style={styles.tile}
              accessible
              accessibilityLabel={
                tile.value === undefined
                  ? tile.label
                  : t('transparency.page.totalA11y', {
                      label: tile.label,
                      amount: tile.shown,
                      hint: tile.hint,
                    })
              }
            >
              {tile.value === undefined ? (
                <Skeleton width="60%" height={step.lineHeight} />
              ) : (
                <CountUp
                  value={tile.value}
                  locale={locale}
                  reduce={reduce}
                  style={numeral}
                  maxFontSizeMultiplier={fit.scale}
                  // Every tile in a layout is one width, so any one says it.
                  onLayout={(event) => fit.setLine(event.nativeEvent.layout.width)}
                />
              )}
              <WordFitText style={styles.tileLabel} cap={PRODUCT_TEXT_SCALE.rowTitle}>
                {tile.label}
              </WordFitText>
              <WordFitText style={[styles.tileHint, BALANCED]} cap={PRODUCT_TEXT_SCALE.text}>
                {tile.hint}
              </WordFitText>
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

/**
 * The totals once more, at the default size, unseen and out of the layout,
 * one to a line, so the box round them is as wide as the widest. Not
 * `WidestWord`, which splits at spaces: French and Russian group a number's
 * digits with one ("49 850"), and it is one word to the eye.
 */
function WidestTotal({
  shown,
  style,
  onWidth,
}: {
  shown: readonly string[]
  style: StyleProp<TextStyle>
  onWidth: (width: number) => void
}) {
  const styles = useStyles()
  return (
    <View
      style={styles.measure}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => onWidth(event.nativeEvent.layout.width)}
    >
      {shown.map((text, index) => (
        <Text key={index} style={style} allowFontScaling={false} numberOfLines={1}>
          {text}
        </Text>
      ))}
    </View>
  )
}

/**
 * The last thirty days of one series at a time — new members, messages, or
 * post corrections — with the window's sum written over the columns, since
 * a column chart says the shape and only a number says how many.
 *
 * At the larger text sizes all of them, one under another, and no switch: a
 * quarter of a phone holds one letter of each label there, and a choice that
 * reads "M… M… C… C…" is not one anybody can make.
 */
function Days({ stats }: { stats: PublicStats }) {
  const t = useT()
  const stacked = useStacked()
  const metrics = metricsIn(stats.daily)
  // Messages first: the series with the most in it, so the chart opens on a
  // shape rather than on a row of quiet days.
  const [metric, setMetric] = useState<TransparencyMetric>('messages')
  const last = metrics[metrics.length - 1]

  return (
    <ProductSection title={t('transparency.page.daysTitle', { count: stats.days })}>
      {stacked
        ? metrics.map((each) => (
            <DayChart key={each} stats={stats} metric={each} caption={each === last} />
          ))
        : [
            <SegmentedControl
              key="pick"
              options={metrics.map((value) => ({
                value,
                label: t(SEGMENT_KEYS[value]),
              }))}
              selected={[metric]}
              onToggle={setMetric}
              accessibilityLabel={t('transparency.page.daysPick')}
            />,
            <DayChart key="chart" stats={stats} metric={metric} caption />,
          ]}
    </ProductSection>
  )
}

/** One series' card: its sum, its thirty columns, and — once a page — how to read them. */
function DayChart({
  stats,
  metric,
  caption,
}: {
  stats: PublicStats
  metric: TransparencyMetric
  caption: boolean
}) {
  const t = useT()
  const { locale } = useLocale()
  const styles = useStyles()
  const { v3 } = useTheme()

  // Today's column and the sum carry on from the last count between counts;
  // the next count replaces the carry with the real number.
  const today = stats.daily[stats.daily.length - 1]
  const projected = useProjectedToday(stats, metric)
  const carried = projected - (today?.[metric] ?? 0)
  const points = seriesOf(stats.daily, metric).map((point, index, all) =>
    index === all.length - 1 ? { ...point, value: projected } : point,
  )
  const sum = seriesTotal(stats.daily, metric) + carried
  const sumText = t(SUM_KEYS[metric], { count: sum, amount: formatCount(sum, locale) })

  return (
    <View style={styles.card}>
      <WordFitText
        style={styles.sum}
        cap={PRODUCT_TEXT_SCALE.rowTitle}
        // The chart below says this and more; heard once is enough.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {sumText}
      </WordFitText>
      <Columns
        points={points}
        color={v3.hues[TONE]}
        height={CHART_HEIGHT}
        live
        accessibilityLabel={t('transparency.page.chartA11y', {
          count: stats.days,
          total: sumText,
        })}
      />
      {caption ? (
        <WordFitText style={styles.caption} cap={PRODUCT_TEXT_SCALE.text}>
          {t('transparency.page.daysCaption')}
        </WordFitText>
      ) : null}
    </View>
  )
}

/** How often the carried number is worked out again: the busiest series moves about once in tens of seconds. */
const PROJECT_TICK_MS = 1000

/**
 * `projectToday`, worked out again every tick. The state is the whole number,
 * so React skips the render on a tick where it did not move.
 */
function useProjectedToday(stats: PublicStats, metric: TransparencyMetric): number {
  const [value, setValue] = useState(() => projectToday(stats.daily, metric, stats.generatedAt))
  useEffect(() => {
    const tick = () => setValue(projectToday(stats.daily, metric, stats.generatedAt))
    tick()
    const id = setInterval(tick, PROJECT_TICK_MS)
    return () => clearInterval(id)
  }, [stats.daily, stats.generatedAt, metric])
  return value
}

/** A total and its carry, or nothing while the total is on its way. */
function plus(total: number | undefined, carried: number): number | undefined {
  return total === undefined ? undefined : total + carried
}

const NOTHING_CARRIED: Record<TransparencyMetric, number> = {
  members: 0,
  messages: 0,
  calls: 0,
  corrections: 0,
}

/**
 * `carriedSince` for every series at once, worked out again every tick, for
 * the totals. A tick on which nothing moved hands back the same object, so
 * React skips the render.
 */
function useCarried(stats: PublicStats | undefined): Record<TransparencyMetric, number> {
  const [carried, setCarried] = useState(NOTHING_CARRIED)
  useEffect(() => {
    if (!stats) {
      setCarried(NOTHING_CARRIED)
      return
    }
    const tick = () => {
      const now = new Date()
      setCarried((before) => {
        const next = { ...NOTHING_CARRIED }
        for (const metric of metricsIn(stats.daily)) {
          next[metric] = carriedSince(stats.daily, metric, stats.generatedAt, now)
        }
        return TRANSPARENCY_METRICS.every((metric) => next[metric] === before[metric])
          ? before
          : next
      })
    }
    tick()
    const id = setInterval(tick, PROJECT_TICK_MS)
    return () => clearInterval(id)
  }, [stats])
  return carried
}

/** Where the chart and the lists will be, while the numbers are on their way. */
function ChartSkeleton() {
  const styles = useStyles()
  const { v3 } = useTheme()
  return (
    <View style={styles.card}>
      <Skeleton width="40%" height={v3.type.button.lineHeight} />
      <Skeleton width="100%" height={CHART_HEIGHT} />
    </View>
  )
}

/**
 * The most-learned and most-spoken languages, named in the reader's language
 * from their codes — the English names the endpoint also sends are for the
 * English web page.
 */
function Languages({ stats }: { stats: PublicStats }) {
  const t = useT()
  const { locale } = useLocale()
  const names = useDisplayNames()
  const styles = useStyles()
  const { v3 } = useTheme()

  const rows = (list: readonly PublicLanguageCount[]): BarListRow[] =>
    list.map((item) => ({ key: item.code, label: names.language(item.code), value: item.count }))
  const lists = [
    { key: 'learning', title: t('transparency.page.learning'), rows: rows(stats.learning) },
    { key: 'native', title: t('transparency.page.native'), rows: rows(stats.native) },
  ]

  return (
    <ProductSection title={t('transparency.page.languagesTitle')}>
      {lists.map((list, index) => (
        <View key={list.key} style={styles.card}>
          <WordFitText
            style={styles.cardTitle}
            accessibilityRole="header"
            cap={PRODUCT_TEXT_SCALE.rowTitle}
          >
            {list.title}
          </WordFitText>
          <BarList
            rows={list.rows}
            // Two hues, so the two lists are never read as one ranking.
            color={index === 0 ? v3.hues[TONE] : v3.hues.sky}
            empty={t('transparency.page.noLanguages')}
            format={(value) => formatCount(value, locale)}
            rowLabel={(row, shown) =>
              t('transparency.page.languageRow', {
                count: row.value,
                language: row.label,
                amount: shown,
              })
            }
          />
        </View>
      ))}
    </ProductSection>
  )
}

/**
 * The longest streak of anyone with an account now, and how many streaks are
 * alive. Through to the reader's own streak for an account; a guest has none.
 * Then Venus, whose page is open to everybody: her line follows
 * `flags.venusStories`, as her own page's words do, so with the videos off it
 * says they are coming rather than that they are there.
 */
function Streaks({ stats, guest }: { stats: PublicStats; guest: boolean }) {
  const t = useT()
  const { locale } = useLocale()
  const videos = useAppConfig().data?.flags.venusStories === true
  const { longest, active } = stats.streaks

  return (
    <ProductSection title={t('transparency.page.streaksTitle')}>
      <ProductGroup>
        <ProductRow
          leading={<RowSquare tone={TONE} icon="trending-up" />}
          title={t('transparency.page.longest')}
          body={t('transparency.page.longestBody')}
          value={t('transparency.page.longestValue', {
            count: longest,
            amount: formatCount(longest, locale),
          })}
        />
        <ProductRow
          leading={<RowSquare tone={TONE} icon="zap" />}
          title={t('transparency.page.active')}
          body={t('transparency.page.activeBody')}
          value={t('transparency.page.activeValue', {
            count: active,
            amount: formatCount(active, locale),
          })}
        />
        {guest ? null : (
          <ProductRow
            leading={<RowSquare tone={TONE} icon="calendar" />}
            title={t('streak.title')}
            onPress={() => router.push('/(app)/streak')}
          />
        )}
        <ProductRow
          leading={<RowSquare tone={TONE} icon="film" />}
          title={t('venus.strip.title')}
          body={t(videos ? 'transparency.page.venusBody' : 'transparency.page.venusBodySoon')}
          onPress={() => router.push('/(app)/venus')}
        />
      </ProductGroup>
    </ProductSection>
  )
}

const useStyles = makeStyles(({ v3 }) => ({
  grid: { gap: v3.space[8] },
  // Held in a box of no height that clips, as `WidestWord` is, so it never
  // makes the page longer on the web; its width is the widest line's.
  measure: {
    alignItems: 'flex-start',
    height: 0,
    opacity: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
    start: 0,
    top: 0,
  },
  gridRow: { flexDirection: 'row', gap: v3.space[8] },
  tile: {
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.tile,
    flex: 1,
    gap: v3.space[2],
    minWidth: 0,
    padding: v3.space[14],
  },
  numeral: { color: v3.colors.fg, fontVariant: ['tabular-nums'] },
  fallback: { fontFamily: DISPLAY_FONT },
  tileLabel: { ...v3.type.button, color: v3.colors.fg, marginTop: v3.space[4] },
  tileHint: { ...v3.type.caption, color: v3.colors.muted },
  card: {
    backgroundColor: v3.colors.surface,
    borderRadius: v3.radius.tile,
    gap: v3.space[12],
    padding: v3.space[14],
  },
  cardTitle: { ...v3.type.button, color: v3.colors.fg },
  sum: { ...v3.type.button, color: v3.colors.fg },
  caption: { ...v3.type.caption, color: v3.colors.muted },
  // Hugging its words under the row's line, as an in-row pill does, not
  // spanning the column as a form's button would.
  rate: { alignSelf: 'flex-start', marginTop: v3.space[8], width: 'auto' },
  stars: { flexDirection: 'row', gap: v3.space[2] },
}))
