import { SettingsScreenV3 } from '../../../src/screens/SettingsScreenV3'

/**
 * Settings, as categories.
 *
 * One row per category with a line saying what is in it, each opening its own
 * page — the shape `me.tsx` has — instead of the one scroll that used to hold
 * thirty-four rows under nine kickers. Above them, a search over every row's
 * localized title and body: while there is a query, the categories give way
 * to the matching rows, each captioned with the category it lives in and
 * opening that page — so "incognito" lands on Privacy with the toggle in
 * view. Sign out stays at the foot, outside any category: it is the one thing
 * somebody comes here to do in a hurry.
 */
export default function SettingsRoute() {
  return <SettingsScreenV3 />
}
