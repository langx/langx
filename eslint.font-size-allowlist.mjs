/**
 * Every screen and component that still types a `fontSize` in place — the
 * files that had one when the literal-`fontSize` rule in
 * `eslint.config.mjs` arrived, on 17 October 2026.
 *
 * **This list only shrinks.** A file leaves it in the PR that moves it onto
 * the v3 type ramp (`theme.v3.type`), and nothing new is added: a new file
 * starts on the ramp. When it is empty, delete it and the `ignores` line
 * that reads it. `apps/mobile/src/lib/fontSizeAllowlist.test.ts` fails while
 * a listed file no longer types a size, so a migrated file cannot stay here
 * unguarded.
 *
 * Plain paths from the repository root. The config escapes them before
 * handing them to the matcher, because `[id].tsx` is a character class to a
 * glob and would quietly stop matching the file it names.
 */
export default [
  'apps/mobile/app/(app)/(tabs)/discover.tsx',
  'apps/mobile/app/(app)/(tabs)/feed.tsx',
  'apps/mobile/app/(app)/chat-camera.tsx',
  'apps/mobile/app/(app)/echo/session.tsx',
  'apps/mobile/app/(app)/recap.tsx',
  'apps/mobile/app/[username].tsx',
  'apps/mobile/src/components/AttachmentPreview.tsx',
  'apps/mobile/src/components/BirthDateField.tsx',
  'apps/mobile/src/components/BirthDateField.web.tsx',
  'apps/mobile/src/components/BoostedProfiles.tsx',
  'apps/mobile/src/components/LanguageColumns.tsx',
  'apps/mobile/src/components/LikeButton.tsx',
  'apps/mobile/src/components/MessageBubble.tsx',
  'apps/mobile/src/components/MessageInteractive.tsx',
  'apps/mobile/src/components/MessageMenuHost.tsx',
  'apps/mobile/src/components/NotificationPriming.tsx',
  'apps/mobile/src/components/PresenceLine.tsx',
  'apps/mobile/src/components/ProMark.tsx',
  'apps/mobile/src/components/ReactionPicker.tsx',
  'apps/mobile/src/components/SwipeableRow.tsx',
  'apps/mobile/src/components/recap/RecapSlides.tsx',
  'apps/mobile/src/components/recap/RecapStory.tsx',
  'apps/mobile/src/components/ui/Avatar.tsx',
  'apps/mobile/src/components/ui/Chip.tsx',
  'apps/mobile/src/components/ui/ScreenHeader.tsx',
]
