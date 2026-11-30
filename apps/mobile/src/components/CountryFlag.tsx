import { countryFlag } from '@langx/shared'
import { Text } from 'react-native'
import { useDisplayNames } from '../i18n/displayNames'

/**
 * A country's flag beside a name, so a chat row says where someone is without
 * opening their profile.
 *
 * Labelled with the country's name in the reader's language: a screen reader
 * otherwise spells a flag out as its two regional letters, or skips it.
 */
export function CountryFlag({ code, size }: { code: string; size: number }) {
  const names = useDisplayNames()
  return (
    <Text style={{ fontSize: size }} accessibilityLabel={names.country(code)}>
      {countryFlag(code)}
    </Text>
  )
}
