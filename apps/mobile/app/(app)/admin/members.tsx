import { ADMIN_MEMBER_SEGMENTS, type AdminMemberSegment } from '@langx/shared'
import { router, useLocalSearchParams } from 'expo-router'
import { FlatList, View } from 'react-native'
import { useAdminMembers, type AdminMemberDto } from '../../../src/api/queries'
import { AdminGate } from '../../../src/components/AdminGate'
import { AdminRowV3, AdminScreenV3, AdminSliceV3 } from '../../../src/components/admin/AdminKitV3'
import { EmptyNoteV3 } from '../../../src/components/ui/EmptyStateV3'
import { Skeleton } from '../../../src/components/ui/Skeleton'
import { useScreenInteractive } from '../../../src/hooks/useScreenInteractive'
import { ADMIN } from '../../../src/lib/adminStrings'
import { makeStyles } from '../../../src/lib/theme'

/**
 * The people behind one number in the dashboard's money row, newest first.
 *
 * `?segment=` names the tile. A link from before segments says `?tier=pro`,
 * which falls through to the Pro list it always meant.
 *
 * Paged: the money lists fit on one page today, but Free and All are every
 * member, so the next page loads as the end of the list comes into view.
 */
export default function AdminMembersScreen() {
  useScreenInteractive()
  const styles = useStyles()
  const params = useLocalSearchParams<{ segment?: string }>()
  const segment = toSegment(params.segment)
  const members = useAdminMembers(segment)
  const items = members.data?.pages.flatMap((page) => page.items) ?? []
  const byJoining = segment === 'free' || segment === 'all'

  return (
    <AdminGate>
      <AdminScreenV3 title={ADMIN.members.titles[segment]} back="/(app)/admin" scroll={false}>
        {members.isPending ? (
          <View style={styles.loading}>
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.userId}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<EmptyNoteV3 icon="star" title={ADMIN.members.empty} body="" />}
            onEndReached={() => {
              if (members.hasNextPage && !members.isFetchingNextPage) void members.fetchNextPage()
            }}
            ListFooterComponent={
              members.isFetchingNextPage ? (
                <View style={styles.loading}>
                  <Skeleton height={64} />
                </View>
              ) : null
            }
            renderItem={({ item, index }) => (
              <AdminSliceV3 index={index} count={items.length}>
                <AdminRowV3
                  title={`${item.displayName} @${item.handle}`}
                  subtitle={byJoining ? joiningLine(item) : moneyLine(item)}
                  value={(byJoining ? item.country : storeLabel(item.store)) ?? undefined}
                  mark={{ id: item.userId, label: item.displayName, avatarUrl: item.avatarUrl }}
                  onPress={() =>
                    router.push(`/(app)/admin/users?q=${encodeURIComponent(item.handle)}`)
                  }
                />
              </AdminSliceV3>
            )}
          />
        )}
      </AdminScreenV3>
    </AdminGate>
  )
}

function toSegment(value: string | undefined): AdminMemberSegment {
  return (ADMIN_MEMBER_SEGMENTS as readonly string[]).includes(value ?? '')
    ? (value as AdminMemberSegment)
    : 'pro'
}

function storeLabel(store: string | null): string | null {
  if (!store) return null
  return ADMIN.members.stores[store] ?? store
}

const day = (iso: string) => iso.slice(0, 10)

/** "joined 2026-12-01 · seen 2026-12-16" — who arrived, and whether they stayed. */
function joiningLine(row: AdminMemberDto): string {
  const parts = [`${ADMIN.members.joined} ${day(row.joinedAt)}`]
  if (row.lastActiveAt) parts.push(`${ADMIN.members.seen} ${day(row.lastActiveAt)}`)
  return parts.join(' · ')
}

/**
 * "Monthly · first paid 2026-11-27 · 1 charge · next charge 2026-12-27" — the
 * subscription's story, from the store events where there are any and from
 * the entitlement for the rest.
 */
function moneyLine(row: AdminMemberDto): string {
  const billing = row.billing
  if (!billing) return giftLine(row)

  const parts: string[] = []
  if (billing.plan) parts.push(ADMIN.members.plans[billing.plan])
  if (billing.firstChargeAt) {
    parts.push(`${ADMIN.members.firstPaid} ${day(billing.firstChargeAt)}`)
    if (billing.lastChargeAt && billing.charges > 1) {
      parts.push(`${ADMIN.members.lastPaid} ${day(billing.lastChargeAt)}`)
    }
    parts.push(ADMIN.members.charges(billing.charges))
  } else if (!billing.transferred && row.periodType !== 'trial') {
    parts.push(ADMIN.members.noCharge)
  }
  if (billing.transferred) parts.push(ADMIN.members.transferred)
  if (row.periodType === 'trial') parts.push(ADMIN.members.trial)
  if (row.periodType === 'intro') parts.push(ADMIN.members.intro)

  if (!row.expiresAt) parts.push(ADMIN.members.forever)
  else if (row.willRenew) parts.push(`${ADMIN.members.nextCharge} ${day(row.expiresAt)}`)
  else parts.push(`${ADMIN.members.autoRenewOff} ${day(row.expiresAt)}`)
  return parts.join(' · ')
}

/** "since 2026-09-01 · ends 2026-10-01 · gift" — a grant has no store history to tell. */
function giftLine(row: AdminMemberDto): string {
  const parts = [`${ADMIN.members.since} ${day(row.since)}`]
  if (row.expiresAt) {
    const verb = row.willRenew ? ADMIN.members.renews : ADMIN.members.ends
    parts.push(`${verb} ${day(row.expiresAt)}`)
  } else {
    parts.push(ADMIN.members.forever)
  }
  if (row.periodType === 'trial') parts.push(ADMIN.members.trial)
  if (row.gift) parts.push(ADMIN.members.gift)
  return parts.join(' · ')
}

const useStyles = makeStyles(({ v3 }) => ({
  loading: { gap: v3.space[12] },
  list: { flex: 1 },
  listContent: { paddingBottom: v3.space[32] },
}))
