import { AppLanguageScreenV3 } from '../../src/screens/settings/AppLanguageScreenV3'

/**
 * The app language, on its own screen.
 *
 * Nine rows stacked inside Settings made the list read as nine settings rather
 * than one with nine values, and pushed everything after it below the fold.
 * A screen rather than a modal because that is what this app already does with
 * settings-adjacent lists (`blocked`, `starred`), and because it earns a real
 * URL on the web build.
 *
 * Still a device preference, not an account one — a shared tablet should not
 * change language when somebody else signs in. See `I18nProvider`.
 */
export default function AppLanguageScreenRoute() {
  return <AppLanguageScreenV3 />
}
