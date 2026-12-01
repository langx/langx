import Feather from '@expo/vector-icons/Feather'
import { useState, useSyncExternalStore } from 'react'
import { Pressable } from 'react-native'
import { useHandleSearch } from '../api/queries'
import { useDebounced } from '../hooks/useDebounced'
import { useT } from '../i18n'
import { openProfile } from '../lib/navigation'
import { makeStyles, useTheme } from '../lib/theme'
import { IconButton } from './ui/IconButton'
import { PeopleSearchFieldV3, PeopleSearchResultsV3 } from './PeopleSearchV3'

type SearchHost = '/(app)/(tabs)/discover' | '/(app)/(tabs)/chats'

interface PeopleSearchProps {
  /** Where a tapped result should come back to. */
  from: SearchHost
  /** Told when search opens or closes, so the host can swap its list for the results. */
  onSearchingChange?: (searching: boolean) => void
}

/*
 * The term lives outside React, shared by the field and the results.
 *
 * The two used to be one component, with the results floated absolutely
 * under the field so the title row would not gain a third column. They were
 * visible and could not be tapped: the list extended far outside its
 * parents' frames, which iOS does not hit-test into, and on web the host's
 * own FlatList — still mounted with no data — sat behind it taking the
 * pointer. So the results now render where the host's list was, in normal
 * flow, and the field just has to tell them what was typed. A module-level
 * store is the same shape `useTips` and `useOnboardingDraft` use, and needs no
 * provider around two tab roots.
 */
let term = ''
const listeners = new Set<() => void>()

function setTerm(next: string): void {
  term = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function useTerm(): string {
  return useSyncExternalStore(
    subscribe,
    () => term,
    () => term,
  )
}

/**
 * Find somebody by name or username, wherever you already are.
 *
 * The field half. It sits in the host's title row and owns whether search is
 * open; `PeopleSearchResults` is the other half and goes where the host's
 * list was. Free on every plan, and always was: the endpoint behind it is
 * `requireAuth` with no tier check. Somebody who already knows who they are
 * looking for is not browsing.
 */
export function PeopleSearch({ onSearchingChange }: PeopleSearchProps) {
  const t = useT()
  const styles = useStyles()
  const { colors } = useTheme()
  const [searching, setSearching] = useState(false)
  const current = useTerm()

  function open(next: boolean): void {
    setSearching(next)
    if (!next) setTerm('')
    onSearchingChange?.(next)
  }

  if (!searching) {
    return (
      <IconButton
        icon="search"
        accessibilityLabel={t('discover.searchHandles')}
        onPress={() => open(true)}
        hitSlop={8}
      />
    )
  }

  if (!searching) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('discover.searchHandles')}
        onPress={() => open(true)}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
        hitSlop={8}
      >
        <Feather name="search" size={26} color={colors.text} />
      </Pressable>
    )
  }

  return <OpenFieldV3 value={current} onClose={() => open(false)} />
}

/**
 * The v3 field, with the search's spinner inside it rather than over the
 * results, where each request pushed the rows down by its height and pulled
 * them back up when it answered.
 *
 * The same query as `PeopleSearchResults`, on the same debounced term, so it
 * shares that request rather than making one of its own; it only reads
 * whether the request is out.
 */
function OpenFieldV3({ value, onClose }: { value: string; onClose: () => void }) {
  const search = useHandleSearch(useDebounced(value))
  return (
    <PeopleSearchFieldV3
      value={value}
      onChangeText={setTerm}
      onClose={onClose}
      fetching={search.isFetching}
    />
  )
}

/**
 * The results, rendered by the host in place of its own list while search is
 * open. In normal flow, so every row is inside its parents' frames and a tap
 * lands on it — and `keyboardShouldPersistTaps`, or the first tap with the
 * keyboard up would only dismiss the keyboard.
 */
export function PeopleSearchResults({ from }: { from: SearchHost }) {
  const current = useTerm()
  // The input renders the term and the query follows the settled value, so
  // typing stays responsive and "behic" is one request rather than five.
  const search = useHandleSearch(useDebounced(current))
  const items = search.data?.items ?? []
  /* Only once a real search has settled: "no matches" under two letters
     would be answering a question nobody finished asking. */
  const none = Boolean(search.data) && items.length === 0 && !search.isFetching

  return (
    <PeopleSearchResultsV3
      items={items}
      none={none}
      onOpen={(handle) => openProfile(handle, from)}
    />
  )
}

const useStyles = makeStyles(() => ({
  toggle: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  pressed: { opacity: 0.7 },
}))
