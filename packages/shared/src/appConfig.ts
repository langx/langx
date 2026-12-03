import { z } from 'zod'

/**
 * Server-controlled configuration the client reads at launch and on resume.
 *
 * This is the answer to three problems that would otherwise each need their own
 * mechanism: taking the app down for maintenance, refusing to serve a client
 * too old for the current API, and turning a misbehaving feature off without a
 * release. All three are "the server needs to tell the client something now",
 * so they share one document and one endpoint.
 */
export const maintenanceSchema = z.object({
  enabled: z.boolean(),
  /** Shown verbatim to the user. Keep it specific — "back at 14:00 UTC" beats "we'll be back soon". */
  message: z.string(),
  /** ISO timestamp the work is expected to end; the client can show a countdown. */
  until: z.string().nullable(),
})
export type Maintenance = z.infer<typeof maintenanceSchema>

/**
 * The oldest client version each platform may run.
 *
 * Needed because OTA updates are not instant: someone who has not opened the
 * app in a month is still on an old bundle, and a server change that assumes
 * a newer client would break for them silently. Raising this turns that into
 * an explicit "update to continue" screen.
 */
export const minVersionSchema = z.object({
  ios: z.string(),
  android: z.string(),
  web: z.string(),
})
/** Named for its first use; `latestVersion` is the same shape and shares it. */
export type MinVersion = z.infer<typeof minVersionSchema>

export const appConfigSchema = z.object({
  maintenance: maintenanceSchema,
  minVersion: minVersionSchema,
  /**
   * The newest build published to each platform's store.
   *
   * Deliberately not `minVersion`. That one stops an old client dead; this one
   * only offers — raising it puts a dismissible banner in front of everyone
   * still on something older, and does nothing else.
   *
   * Store versions, not over-the-air ones. An OTA update does not change the
   * version an installed binary reports, so a client that has taken one still
   * compares as the version it was installed at; the app tells people about a
   * downloaded OTA update itself, and this field is only ever about the trip
   * to the store.
   */
  latestVersion: minVersionSchema,
  /**
   * Kill switches for individual features. A provider outage should be one
   * database write, not a deploy.
   */
  flags: z.object({
    translationEnabled: z.boolean(),
    discoveryEnabled: z.boolean(),
    signupsEnabled: z.boolean(),
    /**
     * Calling, for everybody at once. The switch to reach for when the relay
     * is down or being abused: off, no call can be started and no client
     * draws a button. Calls already running are left to finish.
     */
    callsEnabled: z.boolean(),
    /**
     * Whether an email sign-up, sign-in or reset request must carry a
     * Turnstile token. The one flag that starts off, because it is not a kill
     * switch but the second stage of a rollout: until every installed build
     * sends a token, refusing a request without one would lock out everybody
     * on 2.9 and older. Off, a token that *is* sent is still checked. See
     * `docs/decisions.md` → _Turnstile on the password forms_.
     */
    captchaRequired: z.boolean(),
    /**
     * Copilot, for everybody at once. Starts **off**, like `captchaRequired`
     * and for a stronger reason: it is not a kill switch but a consent the
     * operator gives for the whole service — that the privacy policy and both
     * store forms name the AI provider, and that a spend limit is set where
     * the key lives. A key alone never turns Copilot on; this does, and only
     * with a key beside it (`copilotService` below). See `docs/decisions.md`
     * → _Copilot ships dark, behind two switches and a consent_.
     */
    copilotEnabled: z.boolean(),
    /**
     * The streak repair push, "Pick your streak back up". Starts off, like
     * `captchaRequired`, and for a different reason: it reaches people the
     * old repair push never did — anyone with the streak push on, whatever
     * their mail says — so whether it goes out is a consent decision, made by
     * switching this on rather than by a merge. Off, nobody gets a repair
     * push at all; the repair mail is not affected. See
     * `modules/notifications/streakRepair.ts`.
     */
    streakRepairPush: z.boolean(),
    /**
     * Reply-first discovery: the default list leaves out people you already
     * talk to, sorts profiles idle past `DISCOVERY_DORMANT_DAYS` after active
     * ones, and weighs how often somebody answers a first message; the "New
     * on LangX" strip and the "usually replies within a day" line come with
     * it. Off, `/discovery` orders exactly as it did and `/discovery/new` is
     * empty. Starts off, like `captchaRequired`, because it is a rollout
     * stage — see `docs/decisions.md` → _Discovery puts the people who answer
     * first, behind a switch_.
     */
    discoveryReplyFirst: z.boolean(),
    /**
     * A correction somebody receives becomes an Echo card for them without a
     * tap. Starts off until the app ships the "Saved to your Echo · Undo"
     * toast and the setting that go with it — see `docs/decisions.md` → _A
     * correction you receive is kept in Echo by itself, behind a switch_.
     */
    echoFromCorrections: z.boolean(),
    /**
     * The reminder two days before a free trial turns into a charge — a
     * billing notice, so no switch gates it (`modules/billing/trialEnding.ts`).
     * Starts off because it is new mail and push to people who never had it,
     * and because on, it also retires the promotional "free week ends" nudge
     * for everybody in a trial. Off, both behave exactly as before.
     */
    trialEndingReminder: z.boolean(),
    /**
     * The promotional nudges stop vanishing: a nudge already said this period
     * no longer holds the evening's slot, the one-day windows wait out the
     * week's gap, the money nudges outrank idle tokens, and the likes batch
     * keeps to a local hour (`promotions.ts`, `social.ts`). Nobody new
     * becomes eligible — consent, the gap and waking hours still decide — but
     * more of what consenting people qualify for reaches them, so it starts
     * off and is switched on as a decision rather than by a merge.
     */
    nudgeNoSilentDrops: z.boolean(),
    /**
     * "Give a week, get a week": each invitee who becomes a real user earns
     * the inviter a week of Pro and gives the invitee one, in place of a month
     * for every three. Starts off because it gives away the thing the app
     * sells, which is a decision made by switching this on rather than by a
     * merge. Off, referrals reward exactly as they did. An activation is
     * judged by the rule in force when it happens and keeps it — see
     * `docs/decisions.md` → _Give a week, get a week, behind a switch_.
     */
    giveAWeek: z.boolean(),
    /**
     * The Pro Week: seven days of Pro for every new adult account whose app
     * declares it can show them, through the gift path, and a second week for
     * a seven-day streak inside it. Starts off, like `captchaRequired`, and
     * for a stronger reason: it gives away the thing the app sells, which is
     * a money decision, made by switching this on rather than by a merge.
     * Off, a new account starts free and the end of onboarding is exactly
     * what it was. Weeks already given run to their end whatever this says.
     * See `docs/decisions.md` → _The Pro Week: a week of Pro at sign-up,
     * behind a switch_.
     */
    proWeek: z.boolean(),
    /**
     * The newcomer hello: the first message somebody sends to an account in
     * its first `NEWCOMER_HELLO_RULES.newForDays` does not count against
     * their new chats, at most `perSenderPer24h` a day. Off, every first
     * message counts exactly as it did. Starts off
     * because what is free is Behic's to decide, and a switch is how he
     * decides it — see `docs/decisions.md` → _A hello to a newcomer is free,
     * behind a switch_.
     */
    newcomerHello: z.boolean(),
    /**
     * The promotional nudges about the plans — "running into the free
     * limits" and "your plan ended a week ago" — open the paywall with a
     * source of their own (`PROMOTION_PAYWALL_SOURCES`), by mail and by push,
     * instead of Settings → Subscription and Discover. Nobody new is told
     * anything and nothing is sent at another time; only where the tap lands
     * changes. Starts off because it is promotion, and promotion moves when
     * Behic switches it rather than when a pull request merges.
     */
    promoPaywallLinks: z.boolean(),
    /**
     * The Black Friday sale's one nudge, by mail and by push
     * (`BLACK_FRIDAY_SALE`). Free accounts only, once each, through the same
     * evening pass, consent and weekly gap as every other promotion. The
     * prices themselves are not switched here: they are the store's, and a
     * RevenueCat Targeting rule decides when the sale offering is shown. This
     * only decides whether people are told about it. Starts off; Behic turns
     * it on once the stores are set up, and it stops on its own at
     * `BLACK_FRIDAY_SALE.endsAt` whatever it says.
     */
    blackFridaySale: z.boolean(),
    /**
     * Giving a sticker pack to a chat partner (`stickerGift.ts`). Starts
     * off, like `captchaRequired`, and for a stronger reason: it spends
     * tokens on another person's account, which Terms §7 said could not
     * happen ("not transferable") until its "Gifts between users" paragraph
     * went live on 21 October 2026. Behic switches this on — a merge never
     * does. Off, the endpoint refuses with `disabled` and no client draws
     * the button. Gifts already given stay given whatever this says.
     */
    stickerGifts: z.boolean(),
    /**
     * "Add to WhatsApp" on a sticker pack's page, for the packs the build
     * carries a WhatsApp export of (`WHATSAPP_PACKS` in the mobile app).
     * Starts off because it puts LangX art in another company's app under our
     * name — a publishing decision, made by switching this on rather than by a
     * merge. It also needs a binary that has `modules/whatsapp-stickers`; on
     * an older one, and on the web, the button never draws whatever this
     * says. Packs already added to WhatsApp stay there.
     */
    whatsappStickers: z.boolean(),
    /**
     * "Add to Telegram" on a sticker pack's page, for the packs with a public
     * Telegram set (`TELEGRAM_PACKS` in the mobile app). Only a link to the
     * set, so it needs no native module and draws on the web too. Starts off
     * for the same reason as `whatsappStickers`: pointing people at our art in
     * another company's app is a publishing decision, made by switching this
     * on rather than by a merge.
     */
    telegramStickers: z.boolean(),
    /**
     * Venus's daily streak story: the first time today's streak counts, a
     * full-screen video of Venus for that day opens once, and the streak
     * flame plays it again until midnight (`lib/venusStory.ts`). Starts off
     * because the videos are not in the bucket yet — and with the flag on and
     * no file, nothing is drawn — and because a full-screen video opening by
     * itself is a product decision, made by switching this on rather than by
     * a merge.
     */
    venusStories: z.boolean(),
    /**
     * Venus's day videos, posted by the API to LangX's own Instagram,
     * Facebook Page, YouTube channel and TikTok at the times of the approved
     * calendar (`modules/social`). Starts off because it publishes under our
     * name on four platforms — a decision made by switching this on rather
     * than by a merge — and off is the kill switch: no row is claimed while
     * it is, whatever is approved. Nothing reaches a client; it rides here
     * because this is where every switch lives. See
     * `docs/social-autoposting.md`.
     */
    socialAutopost: z.boolean(),
    /**
     * What paying for Pro brings beyond the plan: `TOKEN_RULES.proMonthly`
     * tokens each calendar month, and one week of Pro a month to give a chat
     * partner (`proPartnerGift.ts`). Only for a plan bought in a store and
     * past its free week. Starts off because the first breaks the published
     * promise that tokens cannot be bought, and the website, the GitBook docs
     * and the Terms must say otherwise before it goes on — Behic switches it,
     * a merge never does. Off, no month is paid, the gift endpoint refuses
     * with `disabled`, and no client draws either. What was given stays given.
     */
    proPerks: z.boolean(),
  }),
  updatedAt: z.string(),
})
export type AppConfig = z.infer<typeof appConfigSchema>

export const DEFAULT_APP_CONFIG: Omit<AppConfig, 'updatedAt'> = {
  maintenance: { enabled: false, message: '', until: null },
  // Deliberately permissive by default: a fresh or self-hosted instance must
  // never lock out its own clients because nobody set this yet.
  minVersion: { ios: '0.0.0', android: '0.0.0', web: '0.0.0' },
  // Quiet for the same reason `minVersion` is permissive: nobody is behind a
  // version nobody has published, so a deployment that never sets this never
  // nags anyone.
  latestVersion: { ios: '0.0.0', android: '0.0.0', web: '0.0.0' },
  flags: {
    translationEnabled: true,
    discoveryEnabled: true,
    signupsEnabled: true,
    callsEnabled: true,
    captchaRequired: false,
    copilotEnabled: false,
    streakRepairPush: false,
    discoveryReplyFirst: false,
    echoFromCorrections: false,
    trialEndingReminder: false,
    nudgeNoSilentDrops: false,
    giveAWeek: false,
    proWeek: false,
    newcomerHello: false,
    promoPaywallLinks: false,
    blackFridaySale: false,
    stickerGifts: false,
    whatsappStickers: false,
    telegramStickers: false,
    venusStories: false,
    socialAutopost: false,
    proPerks: false,
  },
}

/**
 * Which OAuth providers this deployment can actually complete a sign-in with.
 *
 * Not stored with the rest of the config and not editable at runtime: it is
 * decided by which credentials the process was started with. It rides along on
 * this response because the client needs it at exactly the moment it already
 * asks for the config — before anyone has signed in — and a second endpoint
 * for two booleans would be a second round trip on the launch path.
 *
 * The point is that a button which cannot work should not be drawn. Without
 * this the sign-in screen offers Google and Apple on every self-hosted
 * instance, and both fail with a provider error after the browser has already
 * opened.
 */
export const authProvidersSchema = z.object({
  google: z.boolean(),
  apple: z.boolean(),
  facebook: z.boolean(),
  discord: z.boolean(),
})
export type AuthProviders = z.infer<typeof authProvidersSchema>

/** What `GET /app-config` returns: the config plus what it means for *this* caller. */
export const appConfigResponseSchema = appConfigSchema.extend({
  flags: appConfigSchema.shape.flags.extend({
    /**
     * Always true, and no longer a switch. The redesign is the only look the
     * app has; builds from before that read this once per launch and draw
     * the old tabs and screens when it is missing or false, so the API keeps
     * saying yes until `minVersion` has moved past them.
     */
    v3Home: z.literal(true),
  }),
  /** True when the calling client is older than its platform's minimum. */
  updateRequired: z.boolean(),
  /**
   * True when a newer build than the caller's exists for its platform.
   *
   * Advisory only — `updateRequired` is the one that blocks. Both are true at
   * once whenever the minimum has been raised, and the gate wins: the client
   * never gets far enough to draw a banner behind a screen it cannot leave.
   */
  updateAvailable: z.boolean(),
  authProviders: authProvidersSchema,
  /**
   * Whether this deployment can read an Echo card aloud — decided by whether
   * the process was started with `TTS_URL`, for the reason `authProviders`
   * rides here: a button that cannot work should not be drawn, and a
   * self-hosted instance without the voice service should not offer it.
   */
  voiceService: z.boolean(),
  /**
   * Whether this deployment can write a voice note out as text — for
   * `voiceService`'s reason, and from the same `TTS_URL`, because Whisper runs
   * in the voice service. The two are the same answer today; they are two
   * fields so the app asks the question it means.
   */
  transcriptService: z.boolean(),
  /**
   * Whether a call can be placed here at all — a relay is configured and
   * `flags.callsEnabled` is on. One answer rather than two for the client to
   * combine, for `voiceService`'s reason: a button that cannot work should
   * not be drawn, and the app does not need to know which half said no.
   */
  callService: z.boolean(),
  /**
   * Whether Copilot answers here at all — a model key is configured **and**
   * `flags.copilotEnabled` is on. One answer for `callService`'s reason.
   *
   * Read as `=== true` on the client, so an API that predates the field reads
   * as off. Whether *this person* may use it — age, consent, today's
   * allowance — is `GET /copilot`'s answer, not this one.
   */
  copilotService: z.boolean(),
})
export type AppConfigResponse = z.infer<typeof appConfigResponseSchema>

/** Header the client sends so the server can decide `updateRequired`. */
export const APP_VERSION_HEADER = 'x-app-version'
export const APP_PLATFORM_HEADER = 'x-app-platform'
/**
 * The socket's copy of the same pair, as `auth` keys — `INBOX_KINDS_AUTH_KEY`'s
 * reason: a WebSocket handshake takes no custom headers from a browser or from
 * React Native, so `socket.handshake.headers` never carried them and the
 * build behind a connection was never recorded.
 */
export const APP_VERSION_AUTH_KEY = 'appVersion'
export const APP_PLATFORM_AUTH_KEY = 'appPlatform'

/** `1`, `1.2` and `1.2.3` are all accepted; anything else is not a version. */
const VERSION_PATTERN = /^\d+(\.\d+){0,2}$/

export function isVersion(value: string): boolean {
  return VERSION_PATTERN.test(value.trim())
}

/** Numeric, segment by segment — so `2.10.0` is correctly newer than `2.9.0`. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .split('.')
      .slice(0, 3)
      .map((part) => {
        const n = Number.parseInt(part, 10)
        return Number.isFinite(n) ? n : 0
      })

  const left = parse(a)
  const right = parse(b)
  for (let i = 0; i < 3; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

/**
 * A missing **or unparseable** version is never behind anything. Parsing junk
 * as `0.0.0` would compare below every target and lock the user out — which is
 * exactly backwards, since a header we cannot read is our problem, not theirs.
 * Being wrong permissively is the only safe direction here, and a test caught
 * this doing the opposite.
 */
function isOlderThan(clientVersion: string | undefined, target: string): boolean {
  if (!clientVersion || !isVersion(clientVersion)) return false
  if (!isVersion(target)) return false
  return compareVersions(clientVersion, target) < 0
}

/** Whether this client is too old to be served. */
export function isUpdateRequired(clientVersion: string | undefined, minimum: string): boolean {
  return isOlderThan(clientVersion, minimum)
}

/**
 * Whether something newer than this client has been published.
 *
 * The same comparison `isUpdateRequired` makes, against a different number and
 * with a different consequence — kept apart because the two are set
 * independently and read at opposite ends of the same response.
 */
export function isUpdateAvailable(clientVersion: string | undefined, latest: string): boolean {
  return isOlderThan(clientVersion, latest)
}

/**
 * The entry a client on `platform` should be compared against.
 *
 * Anything that is not `ios` or `android` falls to `web`, which is what an
 * absent or unrecognised platform header should mean: the web build is the
 * one you can be running without having installed anything.
 */
export function versionForPlatform(versions: MinVersion, platform: string | undefined): string {
  return platform === 'ios'
    ? versions.ios
    : platform === 'android'
      ? versions.android
      : versions.web
}

/**
 * The same versions with one platform's entry replaced.
 *
 * A switch rather than `{ ...versions, [platform]: version }`, because the
 * panel's route reaches this with a platform that arrived on a request, and a
 * property name computed from remote input is CodeQL's
 * `js/remote-property-injection`. Nothing is exploitable through the shape it
 * flagged — the schema narrows `platform` to one of three literals before the
 * handler runs, and a computed key in an object literal sets an own property
 * rather than a prototype — but "safe because validation upstream is correct"
 * is a property worth not having to keep true. The switch cannot write a key
 * that is not one of these three however the value got here.
 *
 * Exhaustive, so a fourth platform added to `minVersionSchema` fails to
 * compile here rather than silently never being settable.
 *
 * `scripts/maintenance.ts` still does this inline, which is fine: its platform
 * comes from `process.argv`, not from a request.
 */
export function withPlatformVersion(
  versions: MinVersion,
  platform: keyof MinVersion,
  version: string,
): MinVersion {
  switch (platform) {
    case 'ios':
      return { ...versions, ios: version }
    case 'android':
      return { ...versions, android: version }
    case 'web':
      return { ...versions, web: version }
  }
}
