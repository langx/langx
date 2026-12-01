import { Image } from 'expo-image'
import { Pressable, Text, View } from 'react-native'
import { useLinkPreview } from '../api/queries'
import { openExternal } from '../lib/openExternal'
import { makeStyles } from '../lib/theme'

interface LinkPreviewCardProps {
  url: string
  /** The bubble's long press — see `LinkedText` for why a child has to carry it. */
  onLongPress?: () => void
}

/**
 * What a linked page says about itself, under the message that links it.
 *
 * Draws nothing until there is something to draw, and nothing at all when the
 * page had no card to give — no skeleton, because most sentences with a link
 * in them read perfectly well without one, and a grey box that sometimes
 * turns into nothing would be the worse message of the two.
 *
 * The picture is our copy in the bucket, never the page's own address, so
 * scrolling past this tells no stranger's server who is reading.
 */
export function LinkPreviewCard({ url, onLongPress }: LinkPreviewCardProps) {
  const styles = useStylesV3()
  const { data: preview } = useLinkPreview(url)
  if (!preview) return null

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={preview.title}
      onPress={() => {
        void openExternal(preview.url)
      }}
      {...(onLongPress ? { onLongPress } : {})}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {preview.image ? (
        <Image
          source={{ uri: preview.image }}
          style={styles.image}
          contentFit="cover"
          transition={150}
          accessible={false}
        />
      ) : null}
      <View style={styles.body}>
        <Text style={styles.site} numberOfLines={1}>
          {preview.siteName}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {preview.title}
        </Text>
        {preview.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {preview.description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  )
}

/**
 * The card's look. No board draws it: the ground inside the bubble's fill,
 * with v3's type and the icon square's corner — the bubble's own
 * corner less its padding.
 */
const useStylesV3 = makeStyles(({ v3 }) => ({
  card: {
    backgroundColor: v3.colors.bg,
    borderRadius: v3.radius.icon,
    marginTop: v3.space[10],
    maxWidth: '100%',
    overflow: 'hidden',
    width: 260,
  },
  pressed: { opacity: 0.85 },
  image: { aspectRatio: 1.91, backgroundColor: v3.colors.surface, width: '100%' },
  body: { gap: v3.space[2], paddingHorizontal: v3.space[12], paddingVertical: v3.space[10] },
  site: { ...v3.type.label, color: v3.colors.muted },
  title: { ...v3.type.callout, color: v3.colors.fg, fontWeight: '700' },
  description: { ...v3.type.caption, color: v3.colors.muted },
}))
