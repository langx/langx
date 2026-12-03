import { CountryFromLocationV3 } from './CountryFromLocationV3'

/**
 * Where you are, and the one way to change it.
 *
 * The country is read off the connection when the profile is created, because
 * a country somebody typed makes discovery's country filter meaningless. That
 * is right almost always and wrong in the cases people actually notice — a
 * VPN, a border town, the week after moving — so the device gets a say: grant
 * location permission once and the OS's own answer replaces it. No coordinates
 * are sent; the reverse geocoding happens on the phone and only the two-letter
 * code leaves it.
 *
 * On the web there is no `reverseGeocodeAsync` at all, so the link is not
 * drawn and the value stays as the connection read it.
 *
 * Drawn as v3's read-only field: the value in a `fill` pill with where it came
 * from beside it, and the correction as a plain blue link underneath rather
 * than a button — it is the second action on a screen whose one yellow is
 * Save, and most people never need it.
 */
export function CountryFromLocation({ country }: { country: string | undefined }) {
  return <CountryFromLocationV3 country={country} />
}
