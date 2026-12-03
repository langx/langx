import { NotDuringOnboarding } from '../../../src/components/NotDuringOnboarding'
import { LanguagesScreenV3 } from '../../../src/screens/settings/LanguagesScreenV3'

/**
 * Your languages, on their own screen, saving on every tap.
 *
 * It was a block inside Edit profile: two lists, one "Edit" link, a sheet
 * asking which list, and a 320pt picker pane that opened underneath with a
 * debounced autosave behind it. Three things were wrong with that, and only
 * the third was a bug.
 *
 * The first is that a free account could not change the one language it is
 * allowed. At the cap the picker dimmed every unpicked chip, so the only path
 * was to deselect the language you had — which the autosave refused to save,
 * because a profile with no native language is not a profile — and then find
 * the new one. Leaving in between showed an empty list that had never been
 * stored. Here a language is a row, and tapping it *replaces* it: one request,
 * the same length, no moment in between where the profile is invalid.
 *
 * The second is that the debounce was the only thing serialising the writes,
 * and it cost every edit made in the last 600 ms before leaving the screen.
 * `useEditLanguages` keeps the serialisation and drops the wait.
 *
 * The third is that this screen holds no state of its own. `useMe` is the
 * list; the optimistic cache moves it under the finger and puts it back if the
 * server refuses. Nothing is lost by leaving, whichever way you leave.
 *
 * Save, at the bottom, is that way out rather than the thing that writes —
 * every tap has already been written by the time it is pressed. It is there
 * because a screen of controls with no button at the end reads as unfinished,
 * and because the way back to a profile should not be only the arrow in the
 * corner. It goes exactly where that arrow goes.
 */
export default function LanguagesScreenRoute() {
  return (
    <NotDuringOnboarding>
      <LanguagesScreenV3 />
    </NotDuringOnboarding>
  )
}
