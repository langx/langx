import { TranslateLanguageScreenV3 } from '../../src/screens/settings/TranslateLanguageScreenV3'

/**
 * Which of your native languages a translated message is shown in.
 *
 * Only the native ones are offered — translating into a language you are
 * learning would defeat the purpose — and only the ones with a written form.
 * The first is the default, which is what almost everyone wants; the screen
 * exists for the bilingual, who read one of their languages faster than the
 * other. An account setting, so it follows the person to every device.
 */
export default function TranslateLanguageRoute() {
  return <TranslateLanguageScreenV3 />
}
