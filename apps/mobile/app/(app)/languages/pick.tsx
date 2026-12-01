import { LanguagePickScreenV3 } from '../../../src/screens/settings/LanguagePickScreenV3'

/**
 * Pick one language: the language this row becomes, or the one being added.
 *
 * A pushed screen rather than a pane on the list, and the pop is what confirms
 * it — one visit is one language is one request. The alternative was a mode
 * variable on the list saying which row was being edited, which is the state
 * machine this screen exists to delete. It also gives a hundred and eighty
 * languages the full height they need with a keyboard up, which the 320pt pane
 * never had.
 *
 * No `max`: whether there is room was decided before this screen opened, and
 * a replacement does not change the count at all. The chips that are dimmed
 * here are the ones on the *other* list, with the reason written after the
 * name — which the old screen never passed, so a language that could not be
 * picked simply looked broken.
 */
export default function PickLanguageScreenRoute() {
  return <LanguagePickScreenV3 />
}
