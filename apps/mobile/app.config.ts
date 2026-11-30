// Imported from dedicated subpaths, not the package root: app.config.ts is
// evaluated by Expo's config loader under plain Node ESM resolution (not
// Metro's bundler resolution), which requires explicit file extensions on
// relative imports. `@langx/shared`'s barrel file re-exports several modules
// without them (fine for Metro/tsc's Bundler resolution, not for Node's
// native loader). These two modules have no imports of their own, which is
// why they are the ones this loader can resolve — keep it that way.
import {
  ANDROID_PACKAGE,
  APPLE_TEAM_ID,
  APP_LINK_HOST,
  IOS_APP_GROUP,
  IOS_BUNDLE_ID,
} from '@langx/shared/appIdentity'
import { APP_SCHEMES } from '@langx/shared/appScheme'
import type { ExpoConfig } from 'expo/config'
// The one place the version is written is the root package.json; `pnpm
// release` bumps it and tags the commit, and everything else reads it. The
// import attribute is what lets Expo's config loader read JSON whichever way
// it evaluates this file.
import { version } from '../../package.json' with { type: 'json' }

/**
 * v2 ships as an **update to the existing store listings**, not a new app.
 * Three things below are load-bearing for that and must not be "cleaned up":
 *
 *  1. `bundleIdentifier` / `package` are byte-identical to v1
 *     (`langx-angular` 0.15.0). Change either one and the store treats this as
 *     a different app: second icon on device, zero reviews, lost install base.
 *  2. Both URL schemes are declared (`APP_SCHEMES`, shared with the API's
 *     Better Auth `trustedOrigins` so OAuth redirects back into the app are
 *     trusted). v1 registered `tech.newchapter.languagexchange` (lowercase
 *     x); the abandoned Expo rewrite declared only `langx`. Ship only `langx`
 *     and every deep link already in the wild breaks.
 *  3. `app.langx.io` app links are carried over from v1's AndroidManifest.
 *     Declaring them is only half of it — both platforms verify the claim
 *     against a file on the domain, so these entries do nothing until
 *     `apps/mobile/public/.well-known/` is actually served from that host.
 *
 * The build number and Android versionCode are deliberately absent: `eas.json`
 * sets `appVersionSource: "remote"`, so EAS owns them and hands one out per
 * build. They were declared here until 3 September 2026, which silently broke
 * every `production` build — `autoIncrement` cannot write back into a dynamic
 * config, so the build failed before it started. The remote counter has to
 * stay above the published 119.
 */
// Existing EAS project, carried over from the abandoned rewrite.
const EAS_PROJECT_ID = 'c331c0a6-b2fc-4664-a9a3-c04d1fb2c115'

/**
 * `NSPhotoLibraryUsageDescription`, written by both expo-image-picker and
 * expo-media-library. Each plugin writes its own default when given nothing,
 * and which of the two runs last is not something to depend on — so both are
 * handed this one sentence.
 */
const PHOTOS_PERMISSION =
  'LangX uses your photo library so you can share photos and videos in chat.'

/**
 * The Maps SDK key the location bubble's map needs on Android (iOS draws with
 * Apple Maps, which takes none). An EAS environment variable, never a file in
 * this repo — and although it is not a secret in the strict sense (it is in
 * every APK, and what protects it is the package-and-certificate restriction
 * on Google's side), a public repo is not where it goes.
 *
 * Unset, the build carries no key and `extra.googleMapsAndroid` says so, and
 * the bubble keeps its card: the SDK throws the moment a map view starts
 * without a key. Both halves are in the fingerprint, which is what makes that
 * flag trustworthy — and is also why the value has to be the same on the
 * builder and on the runner that publishes updates (`release-runbook.md`).
 */
const GOOGLE_MAPS_ANDROID_API_KEY = process.env.GOOGLE_MAPS_ANDROID_API_KEY || undefined

/**
 * One alternate home-screen icon, exported from the v3 master art. iOS takes
 * the full-bleed 1024 square; Android takes the material and the arcs as two
 * adaptive layers (the arcs inside the 66dp safe zone) plus the shared
 * monochrome arcs for themed icons. `backgroundColor` is the material's own
 * ground, for the moment before the background layer is drawn.
 *
 * expo-alternate-app-icons 8 also accepts an iOS `{ light, dark, tinted }`
 * per alternate. Only two of the masters have drawn dark and tinted versions,
 * so the alternates ship light only and iOS darkens them itself.
 */
function layeredIcon(name: string, file: string, ground: string) {
  return {
    name,
    ios: `./assets/icons/${file}.png`,
    android: {
      foregroundImage: `./assets/icons/android/${file}-foreground.png`,
      backgroundImage: `./assets/icons/android/${file}-background.png`,
      backgroundColor: ground,
      monochromeImage: './assets/icons/android/monochrome.png',
    },
  }
}

const config: ExpoConfig = {
  name: 'LangX',
  slug: 'langx',
  // The project lives in the `langx` org. Without this, a personal token —
  // EXPO_TOKEN in .env, what the CLI uses non-interactively — is refused as
  // "owner does not match the logged in user" even though it is an org owner.
  owner: 'langx',
  version,
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  scheme: [...APP_SCHEMES],

  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: true,
    /*
     * Named here, not only in `eas.json`, because `@bacons/apple-targets`
     * needs it to sign the widget and the notification service extension when
     * the project is generated. It is not a secret — it is in every app's
     * receipt — and the repository is public by design.
     */
    appleTeamId: APPLE_TEAM_ID,
    /*
     * The primary icon in iOS 18's three appearances. `light` is the top-level
     * `icon`, unchanged. `dark` has a transparent ground on purpose — iOS draws
     * its own dark gradient behind it — and the ink arc turns yellow so the
     * mark still reads as two colours; `tinted` is one opaque greyscale layer
     * the system tints. All three share the light icon's arcs, exported from
     * the same master, so the mark does not jump when the appearance changes.
     */
    icon: {
      light: './assets/icons/default.png',
      dark: './assets/icons/default-dark.png',
      tinted: './assets/icons/default-tinted.png',
    },
    /*
     * The one container the app, the widgets and the notification service
     * extension share. The targets mirror this array rather than declaring
     * their own, so there is one list; the two Swift files that name the group
     * as a string are called out where `IOS_APP_GROUP` is defined.
     */
    entitlements: {
      'com.apple.security.application-groups': [IOS_APP_GROUP],
    },
    // The app encrypts nothing of its own; it only speaks HTTPS through the
    // system stack, which Apple's export rules exempt. Answering that here
    // answers it once — without it every upload sits in App Store Connect as
    // "Missing Compliance" and TestFlight will not hand the build to anyone.
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      /*
       Without this key `ActivityAuthorizationInfo().areActivitiesEnabled` is
       false on every device and `Activity.request` throws, with nothing
       anywhere naming the plist as the cause — the countdown for an agreed
       call simply never appears. See `modules/live-activity`.
      */
      NSSupportsLiveActivities: true,
    },
    // Adds the Sign in with Apple entitlement. Without it the native sheet
    // opens and then fails with no identity token, which reads like a bug in
    // the app rather than a missing capability.
    usesAppleSignIn: true,
    // `webcredentials` is not about links: it is what lets iCloud Keychain
    // treat a password saved on app.langx.io and one saved in the app as the
    // same credential, so signing in on the phone offers the password the
    // person already has. Both halves are declared in the AASA file.
    associatedDomains: [`applinks:${APP_LINK_HOST}`, `webcredentials:${APP_LINK_HOST}`],
  },

  android: {
    package: ANDROID_PACKAGE,
    /*
     * The primary icon as real adaptive layers. Without them Expo used the
     * whole square as the foreground, and launchers cropped into it. The arcs
     * sit inside the central 66dp safe zone, the material is its own layer,
     * and `monochromeImage` is the arcs alone for Android 13+ themed icons.
     * Every alternate below is built the same way (`layeredIcon`).
     */
    adaptiveIcon: {
      foregroundImage: './assets/icons/android/default-foreground.png',
      backgroundImage: './assets/icons/android/default-background.png',
      backgroundColor: '#ffc409',
      monochromeImage: './assets/icons/android/monochrome.png',
    },
    /**
     * Android 13+'s predictive back: the system previews where back leads
     * before the gesture commits. `react-native-screens` drives the stack's
     * animation from it. Off by default because a screen that intercepts back
     * itself would misbehave — none here does; the only custom handling is
     * `Modal`'s own `onRequestClose`.
     */
    predictiveBackGestureEnabled: true,
    /**
     * FCM's Android client config. Only set when the file is actually there:
     * naming a file that does not exist fails the prebuild, and this repo is
     * public so the file is not committed. Without it the app builds and runs
     * and simply never receives a remote notification on Android — which is
     * the state it is in until someone points this at a real file.
     */
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
    ...(GOOGLE_MAPS_ANDROID_API_KEY
      ? { config: { googleMaps: { apiKey: GOOGLE_MAPS_ANDROID_API_KEY } } }
      : {}),
    /**
     * expo-image-picker declares `READ_EXTERNAL_STORAGE` (up to API 32) and
     * Play's photo-and-video policy counts that as broad gallery access: the
     * first production upload was refused with "developers requesting access
     * to the photo and video permissions are required to tell Google Play
     * about the core functionality of their app". Picking a photo does not
     * need it — Android 13+ never asked for it, and below that the picker is
     * the system photo picker or the documents UI, both of which hand back a
     * URI the app can read without any permission. `pickImageAsset` knows not
     * to request it. `WRITE_EXTERNAL_STORAGE` stays: the camera on Android 9
     * and below cannot save its capture without it, and the policy does not
     * cover it.
     */
    /*
     * `ACTIVITY_RECOGNITION` comes from expo-sensors' own manifest, which
     * declares it once for the whole module because `Pedometer` — the step
     * counter — cannot read its sensor without it. The only sensor this app
     * touches is the accelerometer, in `useShake`, and that one is unrestricted
     * on every Android version. So the permission was never requested at
     * runtime and was never needed; it arrived at manifest-merge time and sat
     * in the bundle.
     *
     * Play reads it as a health signal. Bundle 136 was refused with "Your app
     * uses the android.permission.ACTIVITY_RECOGNITION permission and must meet
     * Health apps policy requirements", which is also what made every submit
     * die in `fastlane supply` on the health declaration: the declaration said
     * "no health features" while the manifest said otherwise, and Play believes
     * the manifest. Removing it is the fix Google's own message asks for; the
     * alternative is claiming a health feature the app does not have.
     */
    /*
     * `READ_MEDIA_VISUAL_USER_SELECTED` is expo-media-library's, declared in its
     * own manifest for the "selected photos" access that reading the gallery
     * needs on Android 14. This app only ever *adds* to the gallery — the
     * viewer's save button — and on Android 11+ that needs no permission at
     * all. It is the same policy as `READ_EXTERNAL_STORAGE` above: a photo
     * permission the app never requests is still one Play asks about.
     */
    /*
     * `READ_MEDIA_IMAGES` is expo-screen-capture's, declared for Android 13
     * only: there, noticing a screenshot means watching the gallery for a new
     * image. Same policy again, and a gallery-reading permission to tell the
     * sender of a view-once photo about a screenshot is the wrong trade.
     * Blocking the screenshot does not need it — `FLAG_SECURE` takes no
     * permission — and from Android 14 noticing one goes through
     * `DETECT_SCREEN_CAPTURE`, which is not a photo permission. So on 13 and
     * below the screenshot comes out black and the sender is not told.
     */
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.ACTIVITY_RECOGNITION',
      'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
      'android.permission.READ_MEDIA_IMAGES',
    ],
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: APP_LINK_HOST }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },

  web: {
    bundler: 'metro',
    output: 'static',
    /*
     * No `favicon` here, on purpose. Expo builds the ICO from it itself, and
     * the file it wrote declared a transparency mask in every frame and then
     * left the mask out: Chrome shrugs, Firefox calls the image corrupt and
     * draws no icon at all. `public/favicon.ico` is built by hand instead —
     * PNG frames, which have no mask to get wrong — and a `favicon.ico` in
     * `public/` is exactly what makes the export skip generating its own.
     * The page links the PNG; see the root layout.
     */
  },

  /**
   * Over-the-air updates. JS and assets reach users in minutes without a store
   * review, which is the difference between fixing a crash today and fixing it
   * next week. Native changes — a new module, a new permission, an SDK bump —
   * still require a build and a submission.
   *
   * `fallbackToCacheTimeout: 0` means launch never blocks on the network: the
   * app starts on the bundle it already has and picks up a new one in the
   * background, applied on the next launch. Blocking would trade a crash for a
   * spinner on a bad connection.
   */
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    fallbackToCacheTimeout: 0,
  },

  /**
   * An update is only offered to a build with the same runtime version, which
   * is what stops a JS bundle expecting a native module the installed binary
   * does not have.
   *
   * `fingerprint` hashes the native layer itself — the native dependencies,
   * the config plugins, everything `expo prebuild` would produce — so the
   * version changes exactly when the binary would have had to change. The
   * `sdkVersion` policy this replaces was one number for a whole SDK release:
   * adding a native module inside SDK 57 left the runtime at
   * `exposdk:57.0.0`, so the update was still offered to a store build that
   * could not run it. That is the guard that lets every merge to `main`
   * publish straight to `production` (`decisions.md`); with one number per SDK
   * it was not a guard at all. A mismatched phone now simply sees no update
   * and keeps the bundle it shipped with.
   *
   * The cost is that a build made under the old policy — 2.0.0 (121), the
   * first store release — has runtime `exposdk:57.0.0` and will never match a
   * fingerprint. It cannot be reached over the air; the next build can.
   *
   * `expo-video`, added for video attachments, is the first native module to
   * arrive under the new policy and the first thing it protects.
   */
  runtimeVersion: { policy: 'fingerprint' },

  /**
   * The brand mark, from `branding/brand/icon/`. There was no `icon` at all
   * before this, which is to say every build shipped Expo's default.
   */
  icon: './assets/icons/default.png',

  plugins: [
    'expo-router',
    /*
     * The Apple targets — the widgets and the notification service extension —
     * live in `targets/`, outside `ios/`, which is the whole reason for this
     * plugin: `expo prebuild --clean` regenerates the Xcode project and would
     * delete anything wired in by hand. Each target's own settings are in its
     * `expo-target.config.js`.
     */
    '@bacons/apple-targets',
    /*
     * The Wear OS app, which needs the same trick for the same reason:
     * `android/` is generated and not committed, so the module lives in
     * `apps/mobile/wear/` and this copies it in. See `plugins/withWearApp.js`.
     */
    './plugins/withWearApp',
    /*
     * The App Intents and the Siri phrases, which have to be compiled into
     * the **app** target rather than an extension — a rule with no build
     * error behind it, only a shortcut nobody can say out loud. `ios/` is
     * generated, so this copies `apps/mobile/app-intents/` in and adds it to
     * the target. See `plugins/withAppIntents.js`.
     */
    './plugins/withAppIntents',
    /*
     * Answering by voice, which is the other half of the car: the Siri
     * capability, the Keychain group the Intents extension reads the session
     * cookie from, and the app's claim on the three messaging intents. The
     * handler itself is a target — `targets/intents/`. See
     * `plugins/withSiriMessaging.js`.
     */
    './plugins/withSiriMessaging',
    /*
     * CarPlay, which is a second scene of the app rather than an extension:
     * Swift in the app target, an entitlement Apple granted per App ID, and a
     * scene role added to the manifest the plugin below writes.
     *
     * **Listed before that plugin although it runs after it.** Expo composes
     * mods by wrapping: each `withInfoPlist` calls the one registered before
     * it and then acts, so the *last* plugin listed is the *first* to touch
     * the file. Registered the other way round, this one looks for a scene
     * manifest that does not exist yet — which it says, loudly, rather than
     * writing a car-only manifest and leaving the phone to launch into
     * nothing. See `plugins/withCarPlay.js`.
     */
    './plugins/withCarPlay',
    /*
     * The UIScene life cycle, which iOS 27 stopped treating as optional: an
     * app built against its SDK without a scene manifest traps at launch.
     * This is what App Review saw on 21 September — 2.1(a), crashed on
     * launch — and Expo 57 ships the scene delegate without wiring it up.
     * See `plugins/withSceneLifecycle.js`.
     */
    './plugins/withSceneLifecycle',
    /*
     * `fontScale` in the main activity's `configChanges`. Without it, changing
     * the system font size recreated the activity and dropped the reader back
     * on Discover. See `plugins/withFontScaleConfigChange.js`.
     */
    './plugins/withFontScaleConfigChange',
    /*
     * Takes out of the Android build what the WebRTC module declares and calls
     * do not use — a screen-sharing foreground service Play would ask about.
     * See `plugins/withCalls.js`.
     */
    './plugins/withCalls',
    /*
     * `whatsapp` in `LSApplicationQueriesSchemes`, so the sticker pack page
     * can tell whether to offer "Add to WhatsApp". The module itself is
     * `modules/whatsapp-stickers`. See `plugins/withWhatsAppStickers.js`.
     */
    './plugins/withWhatsAppStickers',
    /*
     * The Android half of the same feature, and it needs no targets: an
     * Android widget is drawn by the app's own JavaScript in a headless task,
     * so the views live in `widgets/` as TSX and the plugin only has to write
     * the manifest entries that let Android find them. The names below are the
     * contract with `widgets/CompanionWidget.tsx` — change one and change both.
     *
     * `label` is the app's own name and nothing else, which is what the iOS
     * widgets do with `configurationDisplayName`. It is not a translatable
     * string — it is a proper noun — and without it Android shows the picker
     * the raw widget id, "LangXStreak". `description` is left out for the
     * opposite reason: it *would* be a sentence, and the generator that would
     * translate one into eight languages does not exist yet. The two widgets
     * are told apart by their drawings until it does.
     */
    [
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'LangXStreak',
            label: 'LangX',
            minWidth: '110dp',
            minHeight: '110dp',
            targetCellWidth: 2,
            targetCellHeight: 2,
            resizeMode: 'none',
            /*
             * Android's only equivalent of the WidgetKit timeline the iOS
             * widget uses to dim the streak after local midnight. There is no
             * way to ask for one entry at a known moment, so this asks to be
             * redrawn periodically instead; 30 minutes is the platform
             * minimum, and the OS batches these and will not wake a sleeping
             * phone for one. It costs a headless render from local storage —
             * no network, no session, nothing that could move a streak.
             */
            updatePeriodMillis: 1800000,
          },
          {
            name: 'LangXSummary',
            label: 'LangX',
            minWidth: '250dp',
            minHeight: '110dp',
            targetCellWidth: 4,
            targetCellHeight: 2,
            resizeMode: 'none',
            updatePeriodMillis: 1800000,
          },
          /*
           * The activity map. Four cells wide like the summary and three tall
           * rather than two: seven rows of squares need the height, and a map
           * squeezed into 110dp is a bar code.
           */
          {
            name: 'LangXActivity',
            label: 'LangX',
            minWidth: '250dp',
            minHeight: '160dp',
            targetCellWidth: 4,
            targetCellHeight: 3,
            resizeMode: 'none',
            updatePeriodMillis: 1800000,
          },
        ],
      },
    ],
    /*
     * Four that carry a config plugin but take no configuration: they only
     * need naming so `prebuild` runs them. Listed because `expo-doctor`
     * reports their absence, and because `runtimeVersion` is a fingerprint —
     * a plugin that should be in the native build and is not makes every
     * fingerprint computed here disagree with the one a build machine
     * computes from the same source.
     */
    'expo-font',
    'expo-image',
    'expo-secure-store',
    'expo-task-manager',
    /*
     * The `remote-notification` background mode, without which iOS never
     * wakes the app for the silent push that clears notifications read on
     * another device (`src/lib/traySyncTask.ts`). It was applied without
     * options before this, so this adds the mode and changes nothing else.
     */
    ['expo-notifications', { enableBackgroundRemoteNotifications: true }],
    /*
     * The static splash the OS draws before any JS exists: the brand yellow
     * and nothing else, or the app's dark ground in dark mode (a full yellow
     * screen at night was a glare). It is the first frame of the launch
     * film (`AppSplash`, `assets/splash/intro.mp4`), so the film starts on it
     * without a cut — the opening is one piece rather than a logo that gives
     * way to another opening. `LAUNCH` in `AppSplash.tsx` holds both hexes.
     *
     * The image is a transparent square, not left out: Android 12+ draws the
     * splash through the platform SplashScreen API, which puts the launcher
     * icon in the middle when no image is given — the mark on its squircle,
     * which is exactly what this splash no longer shows.
     */
    [
      'expo-splash-screen',
      {
        image: './assets/splash/blank.png',
        imageWidth: 160,
        resizeMode: 'contain',
        backgroundColor: '#ffc409',
        dark: { image: './assets/splash/blank.png', backgroundColor: '#1c1f24' },
      },
    ],
    /**
     * The alternate home-screen icons: eight free, counting the default, and
     * nine with Pro. Which are Pro is `PRO_ICONS` in `src/lib/appIcon.ts`, not
     * this list. Native only and **native only in the strong sense**:
     * switching icons is an OS call, it cannot travel in an over-the-air
     * update, and neither the web build nor Expo Go has anywhere to put it.
     * The settings row hides itself where `isSupported` is false. Adding one
     * here is a native change that an existing install only sees after a store
     * build. `appIcon.test.ts` checks this list against `APP_ICONS`.
     *
     * `pro` and `newYear` have left the picker but keep their entries, in the
     * old single-layer form, for one more release. A phone set to one keeps
     * it; an alias removed from under it would drop the app back to the
     * default icon with a system notice nobody asked for. Remove both, with
     * their PNGs, in the release after 3.0.
     */
    [
      'expo-alternate-app-icons',
      [
        layeredIcon('dark', 'dark', '#14161b'),
        layeredIcon('split', 'split', '#14161b'),
        layeredIcon('contrast', 'contrast', '#000000'),
        layeredIcon('paperCut', 'paper-cut', '#f7c62f'),
        layeredIcon('feltStitch', 'felt-stitch', '#2f6e66'),
        layeredIcon('wovenReed', 'woven-reed', '#a87a3a'),
        layeredIcon('linocut', 'linocut', '#c8361f'),
        layeredIcon('iznikTile', 'iznik-tile', '#f6f2e8'),
        layeredIcon('lacquerGold', 'lacquer-gold', '#160f0e'),
        layeredIcon('stainedGlass', 'stained-glass', '#15161a'),
        layeredIcon('nightHoop', 'night-hoop', '#0b1126'),
        layeredIcon('indigoDye', 'indigo-dye', '#1b2d66'),
        layeredIcon('marquetry', 'marquetry', '#6e4527'),
        layeredIcon('mosaic', 'mosaic', '#9c7400'),
        layeredIcon('origamiFold', 'origami-fold', '#f6f6f3'),
        layeredIcon('enamelPin', 'enamel-pin', '#12332d'),
        {
          name: 'pro',
          ios: './assets/icons/pro.png',
          android: {
            foregroundImage: './assets/icons/pro.png',
            backgroundColor: '#7a5af8',
          },
        },
        {
          name: 'newYear',
          ios: './assets/icons/new-year.png',
          android: {
            foregroundImage: './assets/icons/new-year.png',
            backgroundColor: '#ffc409',
          },
        },
      ],
    ],
    // The birth-date picker's native module. Config-plugin only — there is
    // nothing to configure, but without the entry the module is not linked
    // into a build.
    '@react-native-community/datetimepicker',
    /*
     * The system share sheet for a file — a share *card* goes out as its PNG
     * rather than as a link, because Instagram only offers Story / Post for an
     * image (`ShareCardSheet.tsx`). Its config plugin exists to add a share
     * *extension* — receiving things shared into the app — and does nothing
     * unless `ios.enabled` / `android.enabled` is set, which they are not:
     * that is a target with its own bundle id and app group, and nothing here
     * wants it. Listed anyway, for the same fingerprint reason as the three
     * above.
     */
    'expo-sharing',
    /*
     * The map above a shared location (`LocationMapPreview`). No options: the
     * plugin's only job is adding location permissions for the map's "my
     * location" dot, which this map never shows — `expo-location` already owns
     * that permission and its sentence. Named for the same fingerprint reason
     * as `expo-font` and the others that take no options. The Android key is
     * `android.config`, further up.
     */
    'expo-maps',
    /*
     * The chat camera (`(app)/snap.tsx`) and the scanner behind the scan icon
     * on the Me tab (`(app)/scan.tsx`). `NSCameraUsageDescription` was already
     * written by expo-image-picker; this plugin writes it again with a
     * sentence that names both jobs the camera has. `recordAudioAndroid:
     * false` although the chat camera records video with sound: `RECORD_AUDIO`
     * is already declared by expo-audio, and a second line here would be a
     * second declaration of a permission it owns. The microphone's sentence is
     * expo-audio's too, further down.
     */
    [
      'expo-camera',
      {
        cameraPermission:
          'LangX uses your camera for video calls, to take photos and videos to send, and to scan a sign-in or profile code.',
        recordAudioAndroid: false,
      },
    ],
    // Microphone access is only ever requested when the user taps record, but
    // the string has to be declared here or iOS terminates the app the first
    // time it is asked for.
    //
    // `enableBackgroundPlayback` defaults to **true**, which is where
    // `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_MEDIA_PLAYBACK` came from,
    // along with a `mediaPlayback` media-session service and iOS's `audio`
    // background mode. Nothing here plays audio in the background: the only
    // playback is a voice message in an open chat (`MediaBubble`), and the
    // recorder never keeps running once the app is away. Play treats the
    // permission as a declarable one — version 121 sat overdue on App content →
    // Foreground service permissions because of it — and a declaration would
    // have claimed a feature the app does not have. Turning it off removes the
    // permissions and the service rather than blocking the permission and
    // leaving a service that could never legally start.
    /*
     * Video playback. No options: background playback and picture-in-picture
     * both stay off, because a clip in a thread needs neither and each of them
     * adds a background mode the store forms then have to account for.
     */
    'expo-video',
    [
      'expo-audio',
      {
        microphonePermission:
          'LangX uses the microphone for calls, voice messages and videos with sound.',
        enableBackgroundPlayback: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: PHOTOS_PERMISSION,
        /*
         * Worded, not defaulted. Without this key the plugin still writes
         * `NSCameraUsageDescription` — its own generic "Allow $(PRODUCT_NAME)
         * to access your camera" — so the camera already worked in shipped
         * builds; what it did not have was a sentence saying what for.
         *
         * Android needs nothing here: `CAMERA` comes from expo-image-picker's
         * own manifest, and the plugin only ever *blocks* it, when this is
         * explicitly `false`.
         */
        cameraPermission:
          'LangX uses your camera for video calls, to take photos and videos to send, and to scan a sign-in or profile code.',
      },
    ],
    /*
     * Saving a photo or video from the viewer to the phone's gallery, and
     * nothing else: `saveMediaToDevice` asks for write-only access. On iOS
     * that is the add-only prompt, worded by `savePhotosPermission`.
     *
     * `granularPermissions: []` keeps `READ_MEDIA_IMAGES`/`_VIDEO`/`_AUDIO`
     * out of the Android manifest — the plugin adds all three by default, and
     * they are exactly the broad gallery access Play's photo-and-video policy
     * is about (see `blockedPermissions`). Inserting into MediaStore needs
     * none of them on Android 11+, and below that `WRITE_EXTERNAL_STORAGE`
     * is what it checks. The plugin also sets `requestLegacyExternalStorage`,
     * which only changes anything on Android 10 and cannot be switched off.
     */
    [
      'expo-media-library',
      {
        photosPermission: PHOTOS_PERMISSION,
        savePhotosPermission: 'LangX saves the photos and videos you choose to your library.',
        isAccessMediaLocationEnabled: false,
        granularPermissions: [],
      },
    ],
    /*
     * Write-only, deliberately. iOS 17 split calendar access in two, and this
     * app only ever *adds* an agreed meeting — it never reads what else is in
     * somebody's day. Asking for full access would be asking for a schedule
     * to do a job that needs a single write, and Apple reviews the sentence.
     */
    [
      'expo-calendar',
      {
        // `writeOnlyAccess` is what picks iOS 17's narrower prompt
        // (`NSCalendarsWriteOnlyAccessUsageDescription`) over full access.
        // The other string is the pre-17 key, which is still read on older
        // devices, so both say the same thing.
        writeOnlyAccess: true,
        writeOnlyCalendarPermission:
          'LangX adds a language exchange session to your calendar once you and your partner have both agreed on a time.',
        calendarPermission:
          'LangX adds a language exchange session to your calendar once you and your partner have both agreed on a time.',
      },
    ],
    // Requested from the four places a person can ask for it — the Settings
    // switch, the location guide's own button, Discover's Nearby chip and the
    // profile's country picker — and never on a timer. Only ever "when in
    // use": there is no background permission here, and adding one would
    // change what both stores' privacy forms have to say.
    // The string is what iOS shows in the prompt, so it names the feature
    // rather than the permission. It used to open "LangX uses your approximate
    // location", which described the reading rather than the request: the
    // dialog it appears in is the one offering Precise, and `location.ts` now
    // asks for a fix finer than the kilometre grid because a coarser one
    // rounds into the wrong cell. The promise that mattered was never about
    // what we ask for — it is that the precise value is discarded before
    // anything stores it — so that is what the sentence says now.
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'LangX uses your location so you can find language partners near you. It is rounded to about a kilometre before it is saved, so your exact position is never stored and nobody is shown more than a rough distance.',
        isAndroidBackgroundLocationEnabled: false,
        isIosBackgroundLocationEnabled: false,
      },
    ],
    /*
     * R8. The Expo template generates
     * `minifyEnabled findProperty('android.enableMinifyInReleaseBuilds') ?: false`,
     * so a release build ships unoptimised unless this plugin writes the
     * property — which is why 2.0.0 (121) reads **App optimisation: Low,
     * obfuscation 2 %** in Play Console, against a February 2027 deadline.
     * `shrinkResources` is only legal with minification on, hence both
     * together.
     *
     * The cost is that R8 renames what it cannot see being used, and
     * everything reached by reflection is invisible to it. Debug builds never
     * run R8, so nothing here shows up until a release build is exercised on a
     * device; a missing keep rule surfaces as a crash in one screen, not a
     * build failure. Anything that breaks gets a rule in
     * `android/proguard-rules.pro` — which `expo prebuild` regenerates, so it
     * belongs in this plugin's `extraProguardRules`, not in the generated file.
     */
    [
      'expo-build-properties',
      {
        android: {
          enableProguardInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          /*
           * WebRTC's Java side is reached from C++ through JNI, by name, which
           * R8 cannot see — so it would rename or drop classes the native
           * library then fails to find, at the first call rather than at
           * build time. LiveKit's build moves WebRTC under `livekit.org.webrtc`,
           * and its JNI registration under `livekit.org.jni_zero`: without the
           * second rule `JniInit` is stripped and the release app dies loading
           * the library, on launch, before any call (found on 2.9's first
           * release build).
           */
          extraProguardRules: [
            '-keep class livekit.org.webrtc.** { *; }',
            '-keep class livekit.org.jni_zero.** { *; }',
            '-keep class com.oney.WebRTCModule.** { *; }',
            /*
             * `expo-task-manager` starts the app for a background task through
             * a loader it finds by name in the manifest and builds by
             * reflection. R8 dropped it, so `getAppLoader()` came back null
             * and every push to a closed Android phone crashed in
             * `TaskService.executeTask` — the largest crash in 3.2's vitals.
             * expo-modules-core 57.0.25 marks it `@DoNotStrip`; until the
             * SDK is bumped past that, this rule does the same.
             */
            '-keep class expo.modules.adapters.react.apploader.RNHeadlessAppLoader { *; }',
          ].join('\n'),
        },
      },
    ],
  ],

  experiments: {
    typedRoutes: true,
  },

  extra: {
    eas: { projectId: EAS_PROJECT_ID },
    // Read by `LocationMapPreview`: `android.config` is stripped from the
    // config the app can see, so the key's presence is passed on as a flag.
    googleMapsAndroid: Boolean(GOOGLE_MAPS_ANDROID_API_KEY),
  },
}

export default config
