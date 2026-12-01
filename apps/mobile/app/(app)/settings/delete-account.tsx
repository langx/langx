import { DeleteAccountScreenV3 } from '../../../src/screens/settings/DeleteAccountScreenV3'

/**
 * The front door to deleting an account, which used to be one tap behind a
 * plain two-button dialog that posted `{ confirm: 'DELETE' }` — a literal in
 * client code that nobody ever typed.
 *
 * A screen rather than a dialog because `AlertHost` renders buttons and no
 * text field, and because this is not a question you answer in passing.
 * `link-device.tsx` is the precedent: the same shape, for the same reason —
 * something irreversible needs a page, not a popup.
 *
 * Two steps, not one. Typing your own handle proves it is you at the keyboard;
 * the emailed link proves it is you at the mailbox. A borrowed unlocked phone
 * gets through neither, and a mis-tap gets through the first.
 *
 * **The link starts the existing 30-day grace period rather than wiping
 * anything**, so `DeletionBanner`, "Keep it" and the purge scheduler all still
 * apply and the promise in `docs/legal/promise-change.md` stays true.
 *
 * In front of both, one optional question: why. A step of its own rather than
 * more rows above the handle, so the page that ends an account stays exactly
 * the page it was. Nothing has to be picked to continue, and "Skip" sits right
 * under "Continue" — an answer given to get past a form is worth less than
 * none.
 */
export default function DeleteAccountScreenRoute() {
  return <DeleteAccountScreenV3 />
}
