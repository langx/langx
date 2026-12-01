import { type SettingsSectionId } from '../../lib/settingsRegistry'
import { SettingsSectionPageV3 } from './v3/SettingsSectionPageV3'

/**
 * One category of settings, on its own page: the header, then every row the
 * registry lists for it, in order. The six route files under
 * `app/(app)/settings/` are each one line of this.
 */
export function SettingsSectionPage({ id }: { id: SettingsSectionId }) {
  return <SettingsSectionPageV3 id={id} />
}
