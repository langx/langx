import {
  OFFICIAL_WRITABLE,
  isOfficialHandle,
  type BillingPeriodType,
  DEFAULT_NOTIFICATION_PREFS,
  ERROR_CODES,
  ageFromBirthDate,
  PLAN_LIMITS,
  GENDER_CHANGE_COOLDOWN_DAYS,
  GENDER_CHANGE_COOLDOWN_MS,
  type SetGenderInput,
  type GuestProfileInput,
  TIMEZONE_UPDATE_COOLDOWN_MS,
  effectivePlanTier,
  isOnlineAt,
  findCosmetic,
  wornFrameTone,
  languageCapAllows,
  MINIMUM_AGE,
  meetsMinimumAge,
  NOTIFICATION_TYPES,
  newHandleSchema,
  HANDLE_CHANGE_COOLDOWN_DAYS,
  HANDLE_CHANGE_COOLDOWN_MS,
  type ChangeHandleInput,
  resolveNotificationPrefs,
  toGeoPoint,
  type FollowState,
  type GeoPoint,
  type LocationInput,
  type Equipped,
  type NotificationPrefs,
  type NotificationPrefsInput,
  type NotificationType,
  type StoredNotificationPrefs,
  type OnboardingProfileInput,
  type PlanTier,
  type StoredPaidPlanTier,
  type StoredPlanTier,
  type UpdateProfileInput,
  type DefaultAvatar,
  shortDisplayName,
} from '@langx/shared'
import { MongoServerError, type Db, type ObjectId, type UpdateFilter } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { nearestCity } from '../cities/cities'
import { effectiveTier } from './entitlement'
import { languagePausePaths } from './languagePause'
import { hiddenModePaths, type HiddenModeChoices } from './hiddenMode'
import { nameTokens } from './nameTokens'
import { ApiError } from '../../lib/ApiError'
import { hidesOnlineStatus } from './presenceVisibility'
import { assertOwnObject } from '../../lib/assertOwnBucket'
import { markReservationClaimed, reservationVerdict } from '../handles/handleReservations'
import type { PendingDeletionFeedback } from '../account/deletionFeedback'
import type { RevenueCatClient } from '../billing/revenueCatClient'
import type { ProWelcome } from '../billing/proWelcome'
import { cameFromV1 } from '../handles/legacyPrecreate'
import { isUserSuppressed } from '../notifications/suppressions'
import { restoreByHash } from '../handles/legacyRestore'
import { refreshEntitlementIfHeld } from '../billing/refresh'
import { applyLoggedGrant } from '../billing/webhook'
import { isSuspended } from '../moderation/suspension'
import { attachReferral, readSignUpReferrer } from '../referrals/referrals'
import { grantSignupBonus } from '../tokens/signupBonus'
import { assignDefaultAvatar, defaultAvatarRevFor, onGenderChange } from './defaultAvatar'
import { streakDaysInZone } from '../tokens/streak'

/**
 * One appeal against a suspension, and what became of it.
 *
 * `decidedAt` is what takes an appeal out of the queue, and what lets the
 * next one be sent. Answering with `lift` removes the whole suspension and
 * needs nothing; `keep` and `shorten` leave the appeal where it was, so
 * without a stamp a refused appeal is indistinguishable from an unread one.
 */
export interface SuspensionAppeal {
  at: Date
  text: string
  decidedAt?: Date
  decidedBy?: string
  /** What whoever decided wrote back, shown to the person and mailed to them. */
  reply?: string
}

export interface Profile {
  _id: string
  /**
   * Up to `PINNED_BADGES_MAX` earned badge ids the owner chose to wear on
   * their profile, in their order. Written by `pinBadges`, which checks each
   * is earned; badges only accumulate, so a pin stays true once made.
   */
  pinnedBadgeIds?: string[]
  /**
   * A browsing session with no account behind it.
   *
   * The row exists because `discoverProfiles` needs a viewer document — it
   * reads the viewer's languages, tier, location and blocks to build the whole
   * mutual-fit match — and for no other reason. It is **not** an analytics
   * record: it can say a guest existed and which languages they picked, and
   * cannot say where in welcome → languages → discover → sign-up they stopped,
   * which is the only question worth asking about a funnel. That is PostHog's
   * job when it lands.
   */
  guest?: true
  /**
   * One of the accounts LangX speaks from — see `OFFICIAL_HANDLES`. Created at
   * boot by `ensureOfficialAccounts`, never by a form.
   *
   * The flag is what every guard reads, not the handle: comparing handles
   * would put the string 'langx' in a dozen call sites, and an account that
   * was renamed would silently stop being official.
   */
  official?: true
  /**
   * A moderator. Set only by `scripts/grant-admin.ts`, never by a form —
   * `updateProfileSchema` is a closed object and no route `$set`s a
   * client-supplied shape onto a profile, so there is no path from a request
   * body to this field.
   *
   * Read by `requireAuth`, which folds it into the projection it already makes
   * for the suspension check. It reaches its owner through `GET /profiles/me`,
   * which sends the stored document, and nobody else: `toPublicProfile` and
   * `getSharedProfile` are both allow-lists, so a field added here is private
   * until somebody names it.
   */
  admin?: true
  /**
   * A moderator: a member picked to work the report queue, with less power
   * than `admin` and every decision reviewed — see `routes/moderator.ts`.
   * Written only by the operator panel's grant route, never by a form, for
   * `admin`'s reasons. Unlike `admin` it is public: `toPublicProfile` names it,
   * because the MOD chip is how members know who is moderating them.
   */
  moderator?: { since: Date; by: string }
  handle: string
  /**
   * The handle this account held before its last change — see
   * `changeHandle`. Absent for everybody who never changed it.
   *
   * It is kept rather than released for two reasons, and the second is the
   * load-bearing one. Links live longer than names: a v1 profile URL, a QR
   * code printed on something, a card somebody screenshotted, all carry
   * `@langx_6430`, and `findProfileByHandleOrId` resolves through this field
   * so none of them break. And a released name is a name a stranger can take,
   * which turns every one of those links into somebody else's profile. There
   * is no index that can express "unique across two different fields", so the
   * paths that write a handle read this one first — see `isHandleAvailable`.
   *
   * One slot, not a history: the next change overwrites it, and the name
   * before that is released. With a change a week that is the honest limit —
   * a list would let one account hold fifty names a year — and the slot is
   * still enough for the week in which an old link is most likely to be
   * followed.
   */
  previousHandle?: string
  /**
   * When `handle` was last changed, which is what `changeHandle`'s cooldown is
   * measured from. Absent on every profile that has never changed it — onboarding
   * does not write it, and neither did the v1 one-shot claim this replaced — and
   * that absence is what makes the first change free without a migration.
   */
  handleChangedAt?: Date
  displayName: string
  /**
   * `displayName` cut into the words it can be searched by — derived, never
   * sent by a client. See `nameTokens`, and `searchHandles` for what reads it.
   *
   * Optional only because a profile written before this existed has none until
   * `scripts/backfill-name-tokens.ts` has run over it; every write since sets
   * it, and a name that changes without this changing is a search box that
   * answers with the old one.
   */
  nameTokens?: string[]
  avatarUrl?: string
  /**
   * The drawn face worn while there is no `avatarUrl` — see
   * `defaultAvatar.ts`. Written at creation and by the backfill; absent on a
   * profile neither reached, which then wears `hashFallback`'s face.
   */
  defaultAvatar?: DefaultAvatar
  bio?: string
  /** Free text, `PRONOUNS_MAX_LENGTH` at most. Absent until somebody fills it in. */
  pronouns?: string
  birthDate: string
  gender: 'female' | 'male' | 'other' | 'undisclosed'
  /**
   * When `gender` was last changed, which is what `setGender`'s cooldown is
   * measured from. Absent on every profile that has never changed it —
   * onboarding does not write it — and that absence is what makes the first
   * change free without a migration.
   */
  genderChangedAt?: Date
  country?: string
  /**
   * Worked out from `location`, never sent by a client — there is no longer
   * anywhere to type one. `cityId` is what the discovery filter matches on;
   * the name and country are denormalised beside it so drawing a profile does
   * not need a second lookup.
   *
   * All three go when the location does: somebody who withdrew their location
   * did not leave the city it was worked out from behind.
   */
  cityId?: string
  cityName?: string
  cityCountryCode?: string
  timezone?: string
  timezoneUpdatedAt?: Date
  /**
   * When the hourly gift was last opened. The claim is one conditional update
   * on this field, so two devices cannot both open the same hour's gift.
   */
  lastGiftAt?: Date
  /**
   * Where the user roughly is, opt-in, and **already coarsened** — every write
   * goes through `toGeoPoint`, which rounds to about a kilometre before this
   * field ever exists. There is no precise copy anywhere; see `location.ts`.
   *
   * Its presence is the consent record. Nothing else tracks whether location
   * sharing is on, because a second flag could disagree with the data, and the
   * disagreement that matters — flag off, coordinates still stored — is the
   * one nobody would notice.
   *
   * Never leaves the server except as a bucketed distance, and never appears
   * in `toPublicProfile`.
   */
  location?: GeoPoint
  /** When the point above was last refreshed. Shown to its owner so "share my location" is not a thing they turned on once and forgot. */
  locationUpdatedAt?: Date
  nativeLanguages: { code: string }[]
  learning: { code: string; level: string; priority: number }[]
  /**
   * Codes from either list above that were added while this account's Pro
   * was a gift. Written only by `updateProfile`; absent on everybody who never
   * added a language during one. See `modules/profiles/languagePause.ts`.
   */
  giftLanguages?: string[]
  /**
   * Those of `giftLanguages` that do not count for matching on the plan held
   * now — stored so discovery can ask it of every candidate in the query.
   * Absent while there are none. See `modules/profiles/languagePause.ts`.
   */
  pausedLanguages?: string[]
  interests: string[]
  settings: {
    discoverable: boolean
    /**
     * Whether this profile appears in the Boosted strip on Discover.
     *
     * **Absent means on**, which is the whole reason it is optional. The flag
     * is written only when somebody flips the toggle, so a first-time
     * subscriber is boosted the moment the entitlement lands and nothing on
     * the billing side has to write a default — and an explicit `false`
     * survives a lapse and a re-subscribe, because a billing event never
     * silently changes a setting a person chose.
     *
     * Read against the tier on every request (`boostedProfiles`), so it is
     * stored without a write-time guard: `true` here on a free account buys
     * nothing.
     */
    boosted?: boolean
    /** A native language code, or absent for "the first native language". See `translateTargetFor`. */
    translateTo?: string
    /**
     * Three shapes at once: today's `{push, email}` per kind, the bare boolean
     * per kind written while the channel axis was gone, and the single boolean
     * v1 wrote. `notificationsAllowed` reads all three; nothing else should
     * read this field directly.
     */
    notifications: StoredNotificationPrefs | NotificationPrefs | boolean
  }
  privacy: {
    incognito: boolean
    hideOnlineStatus?: boolean
    activityMapVisible?: boolean
    weekChartVisible?: boolean
    hideCity?: boolean
    /** Nobody calls this account and it calls nobody. See `updateProfileSchema`. */
    refuseCalls?: boolean
    /** Nobody new can start a conversation with this account. See `updateProfileSchema`. */
    refuseNewChats?: boolean
    /**
     * The switch over the four above. Absent on every profile from before it
     * existed — read it through `effectiveHiddenMode`, never directly.
     */
    hiddenMode?: boolean
    /** What the four were while the switch is off. Only `hiddenModePaths` writes it. */
    hiddenModeChoices?: HiddenModeChoices
  }
  entitlement: {
    /** May still be the retired `pro_plus` — read it through `effectivePlanTier`. */
    tier: StoredPlanTier
    expiresAt?: Date
    willRenew?: boolean
    store?: string
    /**
     * Whether this is being paid for yet — `trial` while the free week runs.
     *
     * Absent on every entitlement written before 10 September 2026 and on
     * every promotional grant, and absence means "not known" rather than
     * "normal": a nudge about a trial ending must fire on a positive answer
     * only, or it goes to subscribers.
     */
    periodType?: BillingPeriodType
    updatedAt: Date
  }
  /**
   * What was held before the account dropped to free, and when.
   *
   * Written only on the fall, and never cleared by a later upgrade — so a
   * churn nudge can ask "did this person lose something, and how long ago"
   * without the answer being erased by the resubscription it is trying to
   * cause. `entitlement.updatedAt` cannot answer it: a plain
   * `/billing/refresh` moves that.
   */
  churnedFrom?: { tier: StoredPlanTier; at: Date }
  /**
   * A "You're Pro now" screen still waiting to be seen. Written on the edge
   * into Pro (`modules/billing/proWelcome.ts`) and cleared by the app's
   * acknowledgement of this exact `at`, so one welcome is shown once, on
   * whichever device gets there first.
   */
  proWelcome?: ProWelcome
  /**
   * When the one-off "Fluent and Polyglot are now Pro" welcome was written by
   * `scripts/merge-pro-tiers.ts`. A latch, not a display field: `proWelcome` is
   * cleared on acknowledgement, and without this a re-run would show it again.
   */
  proMergeWelcomedAt?: Date
  /**
   * The streak milestones (in days) already given a gift of Pro for — see
   * `queueStreakGifts`. Only a shortcut: the `proGifts` row's key is what
   * makes each one once in a lifetime.
   */
  proGiftStreaks?: number[]
  /**
   * The Pro Week, for the app that shows it: when it began, when the Pro it
   * gave ends, whether the second week was earned, and whether the recap has
   * been seen. Absent on every account that never had one — everybody, while
   * `flags.proWeek` is off. The `proGifts` rows are the record; this is what
   * the owner's own profile carries so every screen can read it without a
   * second request. Written only by `modules/billing/proWeek.ts`.
   */
  proWeek?: { startedAt: Date; endsAt?: Date; extended?: true; recapSeenAt?: Date }
  /**
   * `echoCaptures` is optional where the other three are not: it arrived after
   * every existing profile was written, and `consumeQuota` reads the array
   * through `$ifNull` rather than a migration filling it in.
   */
  quota: {
    initiations: Date[]
    translations: Date[]
    media: Date[]
    /** Optional for `echoCaptures`' reason; added on 17 October 2026. */
    translationFairUse?: Date[]
    echoCaptures?: Date[]
    echoNewCards?: Date[]
    echoVoices?: Date[]
    chatVoices?: Date[]
    transcripts?: Date[]
    /** Optional for `echoCaptures`' reason; added with Copilot. */
    copilot?: Date[]
  }
  /**
   * When this account was last told it had run out — a rolling window, kept
   * by `consumeQuota` and counted by the operator panel.
   *
   * Separate from `quota` because it is the opposite measurement: those
   * arrays are what somebody *used*, this is what they were refused. Absent
   * on everybody who has never hit a limit, which is most people.
   */
  quotaRefusals?: Date[]
  /**
   * Which limit each of those refusals was, kept beside them for the operator
   * panel and for the plans nudge, which counts only the limits a plan lifts.
   * A second array rather than a changed element type so whatever reads
   * `quotaRefusals` — and an API instance from before this field — keeps
   * working untouched. Same window, pruned by the same write. A refusal
   * with no entry here predates the field and reads as "unknown".
   */
  quotaRefusalKinds?: { at: Date; kind: string }[]
  /**
   * The newcomer hellos this account has made: who to, and when. Read and
   * written only by `chat/newcomerHello.ts`, in one conditional write that is
   * both the daily ceiling and the once-per-recipient rule.
   *
   * Not an array under `quota`, because its elements carry a recipient as
   * well as a time — the once-per-recipient half needs it. Pruned to
   * `NEWCOMER_HELLO_RULES.newForDays` on every write: a recipient that much
   * older is no longer new, so nothing earlier can matter, and the array never
   * holds more than a week of the ceiling. Absent on everybody who never made
   * one, which is everybody while the switch is off.
   */
  newcomerHellos?: { to: string; at: Date }[]
  photos?: { url: string; createdAt: Date }[]
  /**
   * Where a `promotions.email: true` on this profile came from, when it was
   * not the person tapping the switch — today only `scripts/adopt-v1-consent.ts`
   * writes it, recording that the consent was given at v1's sign-up. Absent on
   * everybody who answered for themselves, which is the majority it should
   * stay. Read by nothing; it exists so the question has an answer later.
   */
  promotionsConsent?: { source: string; at: Date }
  /**
   * The person agreed to the Copilot consent sheet: which version of it, and
   * when. Its presence on the current `COPILOT_RULES.consentVersion` is the
   * only thing that lets their text reach the model; withdrawing removes it.
   * Written only by `modules/copilot/consent.ts`, from the person's own tap.
   * On the profile so the export carries it and the purge removes it.
   */
  copilotConsent?: { version: number; at: Date }
  streak: {
    current: number
    longest: number
    /**
     * The last day the streak was credited, by *anything* — a message, a
     * correction, a recording, or simply opening the app.
     */
    lastQualifiedDay: string | null
    /**
     * The last day a **meaningful action** happened, which is a narrower thing
     * and the one the milestone bonus is paid for. Absent on profiles written
     * before check-ins existed; the reader treats that as "unknown", never as
     * "never".
     */
    lastActionDay?: string | null
  }
  /** Banked streak freezes; one is spent automatically to bridge a single missed day. */
  streakFreezes?: number
  /** All-time token spent. Earned token lives in `tokenAggregates` and is never decremented. */
  tokenSpent?: number
  /** Cosmetic ids owned (see `COSMETICS`). */
  cosmetics?: string[]
  /**
   * Which of them is worn. Ownership is a set; this is the choice, and without
   * it a second frame is a purchase that changes nothing.
   */
  equipped?: Equipped
  /**
   * When a welcome pack was handed over, keyed by the tier it was for.
   *
   * `pro_plus` is Polyglot's pack from before the single plan. Neither key is
   * migrated: either one means the pack has been given, and rewriting them
   * would hand an ex-Polyglot the pack and two freezes again. The ex-Fluent
   * difference is `scripts/merge-pro-tiers.ts`'s to give.
   */
  welcomePackAt?: Partial<Record<'pro' | 'pro_plus', Date>>
  /**
   * The last calendar month (`YYYY-MM`, UTC) whose `proMonthly` tokens were
   * paid. Only a filter for the pass, so it skips the people it has done:
   * the ledger's unique index on the month is what pays a month once.
   */
  proMonthlyTokensMonth?: string
  /** Set when token earning is suspended pending review (report/block). Clears by unsetting. */
  tokenFrozenAt?: Date
  stats: {
    lastActiveAt: Date
    messagesSent: number
    /**
     * First messages from people, and how many of them this account answered
     * — at all, and within a day. Discovery's responsiveness term and the
     * "usually replies within a day" line read them; nothing shows a number.
     *
     * Written on every deploy since 18 October 2026, whatever the flag says, so
     * the sample exists by the time somebody turns it on. Absent on everyone
     * before that and read as zero, which the prior turns into "no evidence"
     * rather than "never answers". Only conversations opened after the counter
     * existed count on either side (`Conversation.firstReplyAt` says which),
     * so an old thread answered today cannot push answered past received.
     */
    openersReceived?: number
    openersAnswered?: number
    openersAnsweredWithinDay?: number
    /**
     * The build this account was last seen on, from the pair every client
     * already sends (headers on REST, `auth` on the socket) — validated in
     * `clientBuildOf` before it is stored, because a client says whatever it
     * likes.
     *
     * Here rather than on `devices` because `devices` holds only the accounts
     * that registered for push, and "how many people are still on the old
     * build" is a question about everybody. Absent until the next connection
     * after this shipped.
     */
    appVersion?: string
    appPlatform?: 'ios' | 'android' | 'web'
    /**
     * Which badges this account has already been *told* about.
     *
     * Not a second copy of the badges — those stay derived, and this cannot
     * disagree with them about anything, because it grants nothing. It is a
     * notification log: the badge round-up needs to know what is new, and
     * "new" is unanswerable from a set that is recomputed from scratch every
     * time it is asked for.
     *
     * On the profile rather than in `notificationLedger` because that
     * collection expires its rows after thirty days, which is right for "we
     * already nudged them today" and wrong for "they have had this badge since
     * March" — an expiring row would re-announce every badge every month.
     *
     * Bounded by the badge catalogue, and absent on every account that
     * predates it: `runBadgeRoundUpPass` treats a missing list as "everything
     * they have now is already known", so nobody is congratulated on a
     * two-year-old streak the day this ships.
     */
    notifiedBadgeIds?: string[]
    /**
     * Tonight's badge news, left for the digest to collect an hour later.
     *
     * The round-up cannot simply be recomputed at the digest's hour: it works
     * by diffing what is earned against `notifiedBadgeIds` and then writing
     * the new list, so by 19:00 the difference it found at 18:00 is gone.
     * Rather than move that pass or make the digest do badge arithmetic, the
     * pass leaves what it found here and the digest reads it.
     *
     * `day` is the reader's local day, so a stale row from last week cannot
     * be mistaken for tonight's. `pushed` is why the section is sometimes a
     * passenger: a badge that already buzzed a phone is not a reason to send
     * a mail, only something to mention in one that is going anyway.
     */
    digestBadges?: {
      day: string
      count: number
      label: string | null
      pushed: boolean
      /**
       * Which badges, so the digest can ask whether the bell already showed
       * them. Absent on a row written before that check existed, which reads
       * as "cannot tell" rather than "seen" — one evening of the old
       * behaviour, not a silence nobody asked for.
       */
      ids?: string[]
    }
  }
  /**
   * Who invited this account, if anybody. Written once by `attachReferral`
   * during onboarding and never again — there is no endpoint that can set or
   * change it.
   *
   * A pointer, not a counter, so it cannot drift; the relationship itself
   * lives in `referrals`, keyed by this user. It is duplicated here for one
   * reason: `awardForSend` runs on every message in the app and needs a free
   * way to answer "is this person even referred". It already reads the
   * sender's profile, so for the overwhelming majority — invited by nobody —
   * the referral check costs a property access on a document already in
   * memory.
   *
   * Deliberately absent from `toPublicProfile` and `getSharedProfile`.
   */
  referredBy?: string
  /**
   * Set once, when a v1 account was restored onto this one, and read by the
   * welcome-back screen — which is the only reason it is persisted at all.
   * `restoreByHash` already computes every number here for its return value;
   * that return value reaches whichever request happened to trigger the
   * restore, and a restore triggered by clicking an email link on a laptop has
   * no way of telling the phone what it found.
   *
   * `acknowledgedAt` is what stops the screen appearing twice.
   *
   * Deliberately absent from `toPublicProfile`: it is nobody else's business
   * what this account was given for coming back.
   *
   * The *fact* that it came from v1 is no longer private — that is the Early
   * Adopter badge, and its owner wears it by choice. The distinction is the
   * point and survives here: a badge says "I was there", and these four
   * numbers say what somebody's v1 wallet was worth. Read the cohort from
   * `user.precreatedFromV1`, never from this field — see `cameFromV1`, and
   * `docs/decisions.md`.
   */
  restoredFromV1?: {
    at: Date
    tokensCredited: number
    frozenStreak: number
    conversationsImported: number
    /** Lifetime tier handed out through RevenueCat for a top-percentile v1 balance; `null` for everyone else. */
    lifetimeGranted?: StoredPaidPlanTier | null
    acknowledgedAt?: Date
  }
  /**
   * Set when a report was reviewed by a person and the account was suspended.
   *
   * `until` is the whole of the state: "suspended" is `until > now`, computed
   * on every check, so an expiry needs no cron and no sweep. A permanent
   * suspension stores `SUSPENSION_FOREVER`, which is why one comparison and
   * one Mongo filter serve both — `permanent` is kept beside it only so the
   * app can say the word instead of printing the year 9999.
   *
   * A second decision overwrites the first rather than appending: what is in
   * force is one thing, and the review page shows what that is before asking.
   *
   * Never leaves the server. `toPublicProfile` names its fields, so there is
   * nothing to remove there; other people learn only `accountStatus`.
   */
  suspension?: {
    at: Date
    until: Date
    permanent: boolean
    reason: string
    reportId?: ObjectId
    /** The moderator who decided it, when the decision came from the panel. */
    by?: string
    /**
     * Set when `by` is a moderator rather than an operator, with the reason
     * they were made to write. Both are what the operator reviewing it reads.
     */
    byModerator?: true
    note?: string
    /** The latest appeal, answered or waiting. */
    appeal?: SuspensionAppeal
    /**
     * Appeals used on this suspension, the current one included. Absent on
     * rows written before a second appeal existed, where `appeal` being there
     * means one was used — `appealsUsed` reads both.
     */
    appealCount?: number
    /** The appeals before the current one, oldest first, each with its answer. */
    pastAppeals?: SuspensionAppeal[]
  }
  deletedAt?: Date
  /** "Why are you leaving?", held until the purge — see `deletionFeedback.ts`. */
  deletionFeedback?: PendingDeletionFeedback
  createdAt: Date
  updatedAt: Date
}

function isDuplicateKeyError(error: unknown, indexName: string): boolean {
  return (
    error instanceof MongoServerError && error.code === 11000 && !!error.message.includes(indexName)
  )
}

/**
 * Onboarding. The one hard gate: `meetsMinimumAge` runs here, server-side,
 * before anything is written — not at Better Auth sign-up, because Google/
 * Apple accounts never pass through a form that could have collected
 * `birthDate` there. See age.ts.
 *
 * `country` arrives from the caller rather than from `input`: the route reads
 * it off the connection, and the body is only consulted when the edge could
 * not say. See `countryFromRequest`.
 */
export async function createProfile(
  db: Db,
  userId: string,
  legacyEmailHash: string | null,
  input: OnboardingProfileInput,
  storagePublicBaseUrl?: string,
  /** Carries the v1 loyalty gift when this form finishes a deferred restore. */
  billing?: RevenueCatClient,
  /** Two-letter code the edge read off the connection, when it could. */
  connectionCountry?: string,
): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)

  const existing = await profiles.findOne({ _id: userId })
  if (existing) {
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'Profile already exists')
  }

  if (!meetsMinimumAge(input.birthDate)) {
    throw new ApiError(ERROR_CODES.UNDERAGE, `You must be ${MINIMUM_AGE} or older to use LangX`)
  }

  /**
   * Onboarding starts on the free tier — a purchase made before this form is
   * read back from RevenueCat only once the profile is written, below. So the
   * cap here is simply the free row, and there is no stored profile to
   * grandfather against.
   */
  assertLanguageCap(
    'learningLanguages',
    input.learning.length,
    0,
    PLAN_LIMITS.free.maxLearningLanguages,
  )
  assertLanguageCap(
    'nativeLanguages',
    input.nativeLanguages.length,
    0,
    PLAN_LIMITS.free.maxNativeLanguages,
  )

  let claimingOwnLegacyHandle = false
  if (legacyEmailHash) {
    const verdict = await reservationVerdict(db, input.handle, legacyEmailHash)
    if (verdict === 'reserved_for_other') {
      throw new ApiError(ERROR_CODES.HANDLE_RESERVED, `@${input.handle} is reserved`)
    }
    claimingOwnLegacyHandle = verdict === 'mine'
  }

  /*
   * The floor and the reserved list, checked here rather than in the schema.
   *
   * A handle is a public address now — `/<handle>` — so a new one must be at
   * least `HANDLE_MIN_LENGTH` and must not be a route name. But v1 handles
   * were written under neither rule, and somebody taking back a handle *that
   * is reserved for them* is not making a new claim. Only this function can
   * tell those two apart, which is why `onboardingProfileSchema` stays
   * permissive and the rule lives here.
   */
  if (!claimingOwnLegacyHandle) {
    const claim = newHandleSchema.safeParse(input.handle)
    if (!claim.success) {
      throw new ApiError(
        ERROR_CODES.VALIDATION_FAILED,
        claim.error.issues[0]?.message ?? 'That username cannot be used',
      )
    }
  }

  /*
   * A consent given at v1's sign-up, written into the only place this app
   * reads consent from.
   *
   * `promotions.email` is otherwise never inferred — `DEFAULT_NOTIFICATION_PREFS`
   * keeps it off and no stored shape may imply it — and that rule is not being
   * loosened here. What changes is that a returning v1 account carries an
   * answer somebody actually gave, on a form this project no longer runs, and
   * the profile is where it has to live for `send-campaign.ts` to see it. Its
   * owner sees the same switch in Settings, on, from the first day, and one
   * tap withdraws it: a consent recorded where the person it belongs to can
   * read it, which is the whole difference between this and a list kept
   * elsewhere. `scripts/adopt-v1-consent.ts` does the same for accounts whose
   * profile already exists; `promotionsConsent` records which of the two.
   *
   * Push stays off. v1 had no promotional push and nobody agreed to one.
   */
  const fromV1 = await cameFromV1(db, userId)
  /*
   * Unless they already said no. A v1 owner who pressed the unsubscribe link
   * in a campaign before ever onboarding had no profile to record it on, so
   * the refusal lives on the suppression list — and seeding the consent here
   * would quietly undo it the day they came back.
   */
  const consentsFromV1 = fromV1 && !(await isUserSuppressed(db, userId))

  const now = new Date()
  const profile: Profile = {
    _id: userId,
    handle: input.handle,
    displayName: input.displayName,
    nameTokens: nameTokens(input.displayName),
    birthDate: input.birthDate,
    gender: input.gender,
    nativeLanguages: input.nativeLanguages,
    learning: input.learning,
    interests: input.interests ?? [],
    settings: {
      discoverable: true,
      notifications: consentsFromV1
        ? { ...DEFAULT_NOTIFICATION_PREFS, promotions: { push: false, email: true } }
        : DEFAULT_NOTIFICATION_PREFS,
    },
    privacy: {
      incognito: false,
      hideOnlineStatus: false,
      activityMapVisible: true,
      weekChartVisible: true,
    },
    entitlement: { tier: 'free', updatedAt: now },
    quota: { initiations: [], translations: [], media: [], echoCaptures: [] },
    streak: { current: 0, longest: 0, lastQualifiedDay: null },
    stats: { lastActiveAt: now, messagesSent: 0 },
    createdAt: now,
    updatedAt: now,
  }
  if (consentsFromV1) profile.promotionsConsent = { source: 'v1', at: now }
  if (input.bio !== undefined) profile.bio = input.bio
  // The connection wins. Somebody's own answer is the fallback, for the cases
  // the edge cannot resolve — Tor, an unrouted range, a request that did not
  // come through Cloudflare at all.
  const country = connectionCountry ?? input.country
  if (country !== undefined) profile.country = country
  if (input.timezone !== undefined) {
    profile.timezone = input.timezone
    profile.timezoneUpdatedAt = now
  }

  // The v1 restore used to live here, in a second copy of the same logic.
  // It now runs from `legacyRestore.ts` the moment the email is verified — by
  // any route — so a returning user never sees this form at all. What remains
  // here is the path for someone whose v1 record was too incomplete to build a
  // profile from: they fill in the gaps, and the restore completes afterwards.

  if (input.avatarUrl) {
    // Onboarding never calls `confirm`, so this is the only thing standing
    // between the form and a profile picture hosted anywhere at all.
    assertOwnObject(storagePublicBaseUrl, input.avatarUrl, `avatars/${userId}/`, 'Avatar')
    profile.avatarUrl = input.avatarUrl
  }

  // A name that is somebody's `previousHandle` is still theirs — no index can
  // say so across two fields, so onboarding asks the same question `changeHandle`
  // does before it writes.
  await assertNotSomeonesOldHandle(db, input.handle, userId)

  try {
    await profiles.insertOne(profile)
  } catch (error) {
    if (isDuplicateKeyError(error, 'handle_unique')) {
      throw new ApiError(ERROR_CODES.HANDLE_TAKEN, `@${input.handle} is already taken`)
    }
    throw error
  }

  // After the insert, not before it: the throws above are the ones that used to
  // spend a reservation on a profile that was never written.
  if (claimingOwnLegacyHandle) await markReservationClaimed(db, input.handle, userId)

  // Idempotent on the ledger's unique index, so it does not matter that the
  // restore below may reach for it again.
  await grantSignupBonus(db, userId, now)

  /*
   * The drawn face, stored now so it is the same face from the first screen
   * on. Wrapped like the referral below: the profile is written, and a
   * failure here only means the hash face stands in until the backfill.
   */
  try {
    const avatar = await assignDefaultAvatar(db, userId)
    if (avatar) profile.defaultAvatar = avatar
  } catch (error) {
    console.error('[avatar] assign failed', { userId, error })
  }

  /*
   * Who invited them, if anybody said so. Wrapped the way `auth.ts` wraps the
   * legacy restore, and for the same reason: the account is real and the
   * profile is already written, so a failure here must not fail onboarding.
   * `attachReferral` is silent about every *expected* failure by itself; this
   * catch is for the unexpected ones.
   *
   * Nothing is paid here. See `settleReferral` — the award waits until this
   * person has written to somebody.
   *
   * What the form sends wins, matching `resolveReferrer` on the device: a code
   * typed here is a more deliberate answer than a link opened earlier. Only
   * when it sends none is the invite the account was created with used — the
   * case where onboarding runs in a different browser from the one that held
   * the device flag. Either way it is the same single `attachReferral` call,
   * so a stored handle meets every check a typed one does.
   *
   * An emptied field is an answer too, and it wins over the stored invite for
   * the same reason a typed code does.
   */
  try {
    const referrer = input.referredByHandle
      ? { handle: input.referredByHandle, source: input.referredBySource ?? 'manual' }
      : input.referralDeclined
        ? null
        : await readSignUpReferrer(db, userId)
    if (referrer) await attachReferral(db, userId, referrer.handle, referrer.source)
  } catch (error) {
    console.error('[referral] attach failed', { userId, error })
  }

  /*
   * A purchase made before this form was finished. The paywall can come first,
   * and its webhook then lands while there is no profile: every write it makes
   * matches nothing, and the profile above is created free over a subscription
   * somebody is already on. Asking RevenueCat once, here, is the only moment
   * both exist. After the referral, so a paid purchase still reaches the
   * referrer through `applyEntitlement`'s edge.
   *
   * When RevenueCat cannot answer — no key, an outage, or a record that has
   * not caught up with its own webhook — the webhook's own log decides, as
   * the webhook itself would have.
   *
   * Swallowed like the rest: the profile is written, and the next webhook or
   * `/billing/refresh` writes the same answer.
   */
  try {
    const reconciled =
      (billing && (await refreshEntitlementIfHeld(db, billing, userId).catch(() => false))) ||
      (await applyLoggedGrant(db, userId, new Date()))
    if (reconciled) {
      // Re-read whole: the write also leaves the Pro welcome and the pack.
      const fresh = await profiles.findOne({ _id: userId })
      if (fresh) Object.assign(profile, fresh)
    }
  } catch (error) {
    console.error('[billing] entitlement after onboarding failed', { userId, error })
  }

  // Finishes a restore that could not run at verification time because the v1
  // record was missing something this form has just supplied. A no-op for
  // everyone else, and idempotent if it somehow already ran.
  if (legacyEmailHash) {
    await restoreByHash(db, userId, legacyEmailHash, billing)
    const restored = await profiles.findOne({ _id: userId })
    if (restored) return restored
  }

  return profile
}

/**
 * The one field the generated-avatar route needs, and nothing else.
 *
 * A projected read rather than `getProfile`, because this runs on an
 * unauthenticated route for every face on every screen: the less it loads, the
 * less there is to leak by accident.
 */
export async function getProfileGender(db: Db, userId: string): Promise<Profile['gender'] | null> {
  const row = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOne({ _id: userId }, { projection: { gender: 1 } })
  return row?.gender ?? null
}

export async function getProfile(db: Db, userId: string): Promise<Profile | null> {
  return db.collection<Profile>(COLLECTIONS.profiles).findOne({ _id: userId })
}

/**
 * `learning`/`nativeLanguages` can each arrive alone in a partial update —
 * the shared zod schema only cross-checks overlap when both are present in
 * the same request (see profile.ts), so when just one changes this checks it
 * against whichever the request didn't touch, read from the stored profile.
 */
/**
 * The device's answer to "which country are you in", from a location fix it
 * reverse-geocoded. Overwrites whatever the connection said at sign-up.
 *
 * A separate function from `updateProfile` because it is a separate decision:
 * `country` is deliberately not in `UpdateProfileInput`, and the only way to
 * change it is to prove a position to the operating system.
 */
export async function setCountryFromLocation(
  db: Db,
  userId: string,
  country: string,
): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const updated = await profiles.findOneAndUpdate(
    { _id: userId },
    { $set: { country, updatedAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!updated) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  return updated
}

/**
 * Sets `gender`, at most once every `GENDER_CHANGE_COOLDOWN_DAYS`.
 *
 * `gender` is not in `updateProfileSchema` and will not be: it decides whose
 * discovery results you turn up in, and a field like that is not one you retype
 * between two searches. This is the one way to write it, and the cooldown —
 * not a lock — is what keeps that true. Half a year per move makes filter
 * hopping pointless while still letting somebody whose gender actually changed
 * say so, which the old write-once rule did not: their only remedy was to
 * delete the account.
 *
 * The first change is free, because onboarding never writes `genderChangedAt`.
 * That is also why there is no migration: every profile that predates this
 * field reads as one that has never been changed, which is exactly what it is.
 *
 * The condition lives in the filter rather than in a preceding read, for the
 * reason every other guard in this codebase does: two taps that race would
 * both pass a check-then-write, and the second would overwrite the first.
 * Note there is no `gender: 'undisclosed'` branch in the `$or` — with one,
 * `female → undisclosed → male` would spend a single move instead of two.
 */
export async function setGender(
  db: Db,
  userId: string,
  gender: SetGenderInput['gender'],
): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const now = new Date()
  const cutoff = new Date(now.getTime() - GENDER_CHANGE_COOLDOWN_MS)
  const updated = await profiles.findOneAndUpdate(
    {
      _id: userId,
      $or: [{ genderChangedAt: { $exists: false } }, { genderChangedAt: { $lte: cutoff } }],
    },
    { $set: { gender, genderChangedAt: now, updatedAt: now } },
    { returnDocument: 'after' },
  )
  if (updated) {
    // An assigned face follows the gender into its pool; a picked one stays.
    // After the gender is saved and never able to undo it: if the face does
    // not move, the person keeps the old pool's face until they pick one,
    // which is a cosmetic slip, and a 500 here would report a change that
    // went through as one that failed.
    try {
      const avatar = await onGenderChange(db, userId, gender)
      if (avatar) updated.defaultAvatar = avatar
    } catch (error) {
      console.error('[avatar] gender move failed', { userId, error })
    }
    return updated
  }

  // The filter matched nothing, which is two different situations. Separating
  // them costs one read on a path that only runs when the write already
  // failed, and the difference matters: one is a client bug, the other is a
  // screen that should have known the field was on cooldown before it asked.
  const existing = await profiles.findOne({ _id: userId })
  if (!existing) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  throw new ApiError(
    ERROR_CODES.GENDER_CHANGE_TOO_SOON,
    `Gender can only be changed once every ${String(GENDER_CHANGE_COOLDOWN_DAYS)} days`,
    // `retryAt` the same way the timezone cooldown reports it — the client
    // draws a date, and a date it had to compute from a duration would be a
    // second copy of this rule.
    existing.genderChangedAt
      ? {
          retryAt: new Date(
            new Date(existing.genderChangedAt).getTime() + GENDER_CHANGE_COOLDOWN_MS,
          ).toISOString(),
        }
      : undefined,
  )
}

/** One entry per language code, in the order they arrived. */
function withoutDuplicateCodes<T extends { code: string }>(entries: T[]): T[] {
  const seen = new Set<string>()
  return entries.filter((entry) => {
    if (seen.has(entry.code)) return false
    seen.add(entry.code)
    return true
  })
}

/**
 * Refuses a write that would put somebody further over their tier's language
 * limit than they already are.
 *
 * The rule itself — grandfathering included, and why — lives on
 * `languageCapAllows` in `packages/shared`, because the app has to reach the
 * same verdict before it offers the control. This is only the refusal.
 */
function assertLanguageCap(
  limit: 'learningLanguages' | 'nativeLanguages',
  next: number,
  was: number,
  max: number,
): void {
  if (languageCapAllows(next, was, max)) return
  throw new ApiError(ERROR_CODES.UPGRADE_REQUIRED, `Your plan allows ${max}`, { limit, max })
}

/**
 * Changes the username, once every `HANDLE_CHANGE_COOLDOWN_DAYS`.
 *
 * This used to be a one-shot for accounts that came back from v1 carrying a
 * generated name, and the reasoning that made it a one-shot has not gone
 * anywhere — a handle is a public address, and moving off one breaks every
 * link already shared. The cooldown is what keeps that true for everybody now:
 * a week per move makes a handle nobody's plaything while letting a person
 * fix the name they typed at sign-up. The rule is in `packages/shared`, where
 * the app reads it too.
 *
 * Still the same claim onboarding makes, through the same machinery, and that
 * is on purpose rather than for tidiness: a v1 reservation belongs to whoever
 * the email hash says, and only somebody taking a name reserved for *them* is
 * let past the reserved list — which is exactly how a person who onboarded
 * under a made-up name takes their real v1 handle back. Skipping the question
 * here would make this route the way around it.
 *
 * Asking it and answering it are two steps, though. `reservationVerdict` only
 * reads; `markReservationClaimed` runs after the update below has succeeded.
 * The other order is what this route shipped with, and it meant a change
 * refused for a running cooldown still spent the reservation — so the user's
 * own v1 name came free for the next person to ask.
 *
 * The write is one conditional update, the same shape as `setGender`'s: the
 * cooldown sits in the filter, so two taps that race cannot both pass a
 * check-then-write, and `handle_unique` answers the other race — two accounts
 * reaching for the same free name — with a duplicate key rather than a lost
 * write. The old name goes into `previousHandle`, replacing whatever was there.
 */
export async function changeHandle(
  db: Db,
  userId: string,
  legacyEmailHash: string | null,
  input: ChangeHandleInput,
): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const profile = await profiles.findOne({ _id: userId })
  if (!profile) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')

  const handle = input.handle
  if (handle === profile.handle) {
    // Refused rather than answered "done". Writing `handleChangedAt` here
    // would start the cooldown on a change that changes nothing.
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, `@${handle} is already your username`)
  }

  let claimingOwnLegacyHandle = false
  if (legacyEmailHash) {
    const verdict = await reservationVerdict(db, handle, legacyEmailHash)
    if (verdict === 'reserved_for_other') {
      throw new ApiError(ERROR_CODES.HANDLE_RESERVED, `@${handle} is reserved`)
    }
    claimingOwnLegacyHandle = verdict === 'mine'
  }

  // The same split `createProfile` makes, from the same two schemas: what may
  // be *created* is narrower than what may be *read*, and taking back a name
  // reserved for you is not a creation.
  if (!claimingOwnLegacyHandle) {
    const claim = newHandleSchema.safeParse(handle)
    if (!claim.success) {
      throw new ApiError(
        ERROR_CODES.VALIDATION_FAILED,
        claim.error.issues[0]?.message ?? 'That username cannot be used',
      )
    }
  }

  await assertNotSomeonesOldHandle(db, handle, userId)

  const now = new Date()
  const cutoff = new Date(now.getTime() - HANDLE_CHANGE_COOLDOWN_MS)
  let updated: Profile | null
  try {
    updated = await profiles.findOneAndUpdate(
      {
        _id: userId,
        handle: profile.handle,
        $or: [{ handleChangedAt: { $exists: false } }, { handleChangedAt: { $lte: cutoff } }],
      },
      { $set: { handle, previousHandle: profile.handle, handleChangedAt: now, updatedAt: now } },
      { returnDocument: 'after' },
    )
  } catch (error) {
    if (isDuplicateKeyError(error, 'handle_unique')) {
      throw new ApiError(ERROR_CODES.HANDLE_TAKEN, `@${handle} is already taken`)
    }
    throw error
  }
  if (updated) {
    // Only now. Everything above this line can refuse, and a reservation spent
    // on a refused change is one nobody can spend again — see
    // `markReservationClaimed`.
    if (claimingOwnLegacyHandle) await markReservationClaimed(db, handle, userId)
    return updated
  }

  // The filter missed: the cooldown is running, or another request for this
  // same account got there first and started it. One read tells the client
  // when, the way `setGender` does — a date it had to compute from a duration
  // would be a second copy of the rule.
  const existing = await profiles.findOne({ _id: userId })
  if (!existing) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  throw new ApiError(
    ERROR_CODES.HANDLE_CHANGE_TOO_SOON,
    `Username can only be changed once every ${String(HANDLE_CHANGE_COOLDOWN_DAYS)} days`,
    existing.handleChangedAt
      ? {
          retryAt: new Date(
            new Date(existing.handleChangedAt).getTime() + HANDLE_CHANGE_COOLDOWN_MS,
          ).toISOString(),
        }
      : undefined,
  )
}

/**
 * Refuses a name somebody else is still reachable at.
 *
 * A read rather than an index, and not for want of trying: Mongo can make
 * `handle` unique and it can make `previousHandle` unique, and there is no way
 * to say that a value may not appear in one while it appears in the other. So
 * both paths that write a handle ask, and the window between the ask and the
 * write stays open — about as wide as `isHandleAvailable`'s.
 *
 * Your own old name is not somebody else's: `userId` is excluded so that
 * changing back to the name you left last week is allowed, which is the one
 * change a person is most likely to want after a rename they regret.
 */
async function assertNotSomeonesOldHandle(db: Db, handle: string, userId: string): Promise<void> {
  const held = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOne({ previousHandle: handle, _id: { $ne: userId } }, { projection: { _id: 1 } })
  if (held) throw new ApiError(ERROR_CODES.HANDLE_TAKEN, `@${handle} is already taken`)
}

/**
 * The profile a guest browses with: two languages and nothing else.
 *
 * Written by its own function rather than through `createProfile`, and the
 * differences are all deliberate. No signup bonus — a guest has not signed up,
 * and paying one here would pay it twice when they do. `discoverable: false`,
 * so a guest can never appear in somebody else's discovery. And a synthetic
 * handle: `handle_unique` is not sparse, so the row needs one, and
 * `guest:<userId>` can never collide with a real username because
 * `HANDLE_PATTERN` allows no colon and caps length at twenty. Which also means
 * no route and no `/<handle>` link can ever resolve to it.
 */
export async function createGuestProfile(
  db: Db,
  userId: string,
  input: GuestProfileInput,
  connectionCountry?: string,
): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const existing = await profiles.findOne({ _id: userId })
  if (existing) return existing

  const now = new Date()
  const profile: Profile = {
    _id: userId,
    guest: true,
    handle: `guest:${userId}`,
    displayName: '',
    nameTokens: [],
    // Never rendered and never compared: a guest has no profile of their own
    // and cannot be looked at. It is here because the type requires it, and a
    // date rather than an empty string so nothing downstream has to guard.
    birthDate: '1900-01-01',
    gender: 'undisclosed',
    nativeLanguages: input.nativeLanguages,
    learning: input.learning,
    interests: [],
    settings: { discoverable: false, notifications: DEFAULT_NOTIFICATION_PREFS },
    privacy: {
      incognito: false,
      hideOnlineStatus: false,
      activityMapVisible: false,
      weekChartVisible: false,
    },
    entitlement: { tier: 'free', updatedAt: now },
    quota: { initiations: [], translations: [], media: [], echoCaptures: [] },
    streak: { current: 0, longest: 0, lastQualifiedDay: null },
    stats: { lastActiveAt: now, messagesSent: 0 },
    createdAt: now,
    updatedAt: now,
  }
  if (connectionCountry) profile.country = connectionCountry

  await profiles.insertOne(profile)
  return profile
}

export async function updateProfile(
  db: Db,
  userId: string,
  input: UpdateProfileInput,
): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const current = await profiles.findOne({ _id: userId })
  if (!current) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')

  /*
   * A list of languages is a set, and only this function can make it one.
   *
   * The schema counts entries and cannot compare them, so a body naming the
   * same language twice was stored twice — which a client bug did: the
   * languages screen applied one tap to its cache and then applied it again to
   * that same cache on the way to the wire. The rows came back as two, and
   * removing either removed both, since a row is a language and a language is
   * filtered by its code.
   *
   * Dropped rather than refused, and on the way through every update rather
   * than on the way in: refusing would leave anybody already carrying a
   * duplicate unable to edit their languages at all, while this heals them on
   * the first write that carries the list — which the screen sends whole, so
   * it is the first edit either way. The first occurrence is the one kept —
   * in the learning list that is also the one with the lower priority, which
   * is the one its owner arranged.
   */
  const nextNative = withoutDuplicateCodes(input.nativeLanguages ?? current.nativeLanguages)
  const nextLearning = withoutDuplicateCodes(input.learning ?? current.learning)
  const nativeCodes = new Set(nextNative.map((l) => l.code))
  if (nextLearning.some((l) => nativeCodes.has(l.code))) {
    throw new ApiError(
      ERROR_CODES.VALIDATION_FAILED,
      'A learning language cannot also be listed as native',
    )
  }

  /**
   * The per-tier language cap, here rather than in the schema for the same
   * reason the overlap check is: a route schema is registered at boot and has
   * neither the stored profile nor the viewer's tier.
   */
  const tier = effectiveTier(current)
  assertLanguageCap(
    'learningLanguages',
    nextLearning.length,
    current.learning.length,
    PLAN_LIMITS[tier].maxLearningLanguages,
  )
  assertLanguageCap(
    'nativeLanguages',
    nextNative.length,
    current.nativeLanguages.length,
    PLAN_LIMITS[tier].maxNativeLanguages,
  )

  /*
   * Which languages were added during a gift, and which of them are paused —
   * in the same write as the lists they describe, so discovery never reads a
   * list and a pause that disagree. Only when a list was sent: a request about
   * a bio leaves both markers as they are.
   */
  const languagePause =
    input.nativeLanguages !== undefined || input.learning !== undefined
      ? languagePausePaths(current, { nativeLanguages: nextNative, learning: nextLearning }, tier)
      : { set: {}, unset: {} }

  // zod's `.partial()` types every field as `T | undefined`, but an absent
  // key and a key explicitly set to `undefined` mean different things to
  // Mongo's `$set` (and to exactOptionalPropertyTypes) — filter before
  // merging so untouched fields stay untouched rather than being nulled out.
  const definedUpdates = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  )

  /*
   * You may only wear what you own, and only in the slot it belongs to.
   *
   * Checked here rather than in the schema because the schema cannot see the
   * profile: `equipped.frame` is a valid string either way, and the thing that
   * makes it valid or not is a field on the document being updated. An
   * explicit `null` clears a slot, which is how "wear nothing" is expressed.
   */
  if (input.equipped) {
    const owned = current.cosmetics ?? []
    for (const [kind, id] of Object.entries(input.equipped)) {
      if (id === null || id === undefined) continue
      const cosmetic = findCosmetic(id)
      if (!cosmetic || cosmetic.kind !== kind || !owned.includes(id)) {
        throw new ApiError(ERROR_CODES.VALIDATION_FAILED, `You do not own ${id}`)
      }
    }
  }

  /**
   * `privacy` is written key by key, not as a sub-document.
   *
   * `$set: { privacy: {...} }` replaces the whole thing, so a request naming
   * one flag silently clears the other. That was latent while `privacy` had a
   * single field and is a live bug the moment it has two: a client toggling
   * incognito would turn the caller's online status back on without asking.
   * `settings` above is safe only because both its keys are always sent
   * together; this one is not.
   */
  const { privacy, settings, equipped, ...rest } = definedUpdates as {
    privacy?: Record<string, boolean>
    settings?: {
      discoverable?: boolean
      boosted?: boolean
      translateTo?: string | null
      notifications?: NotificationPrefsInput
    }
    equipped?: Record<string, string | null>
  }
  const privacyPaths = Object.fromEntries(
    Object.entries(privacy ?? {}).map(([key, value]) => [`privacy.${key}`, value]),
  )

  /**
   * `settings` is written the same way, and for a sharper version of the same
   * reason: its `notifications` used to be one boolean that a screen always
   * sent whole, and is now two switches for each of four kinds. `$set:
   * { settings }` from a screen toggling one of them would wipe the other
   * seven.
   *
   * The dotted path stops one kind below the switch, though — at the kind, not
   * at the channel. `settings.notifications.messages.email` is a path *into* a
   * sub-document, and on the many profiles where `messages` is still a bare
   * boolean there is no sub-document to enter: Mongo refuses the write
   * outright rather than replacing the boolean. So each touched kind is
   * resolved first and written whole, which is also what migrates it — one
   * kind at a time, on the first switch its owner touches, with
   * `notificationsAllowed` covering the ones nobody ever does.
   */
  const settingsPaths: Record<string, unknown> = {}
  const settingsUnset: Record<string, ''> = {}
  if (settings?.discoverable !== undefined)
    settingsPaths['settings.discoverable'] = settings.discoverable
  /*
   * No tier guard on the way in, deliberately — `incognito` has none either.
   * The strip re-reads the entitlement on every request, so `true` written by
   * a free account buys nothing, and refusing the write would instead mean a
   * subscriber who lapsed and came back could not change a setting they own.
   */
  if (settings?.boosted !== undefined) settingsPaths['settings.boosted'] = settings.boosted
  /*
   * The translation target has to be one of the person's *native* languages
   * — the schema cannot see the profile, so the check is here, against the
   * list as it will be after this same request. `null` removes the key
   * rather than storing one, so the default (`translateTargetFor`) applies.
   */
  if (settings?.translateTo !== undefined) {
    if (settings.translateTo === null) {
      settingsUnset['settings.translateTo'] = ''
    } else {
      const natives = (input.nativeLanguages ?? current.nativeLanguages).map((l) => l.code)
      if (!natives.includes(settings.translateTo)) {
        throw new ApiError(
          ERROR_CODES.VALIDATION_FAILED,
          'Translation target must be one of your native languages',
        )
      }
      settingsPaths['settings.translateTo'] = settings.translateTo
    }
  } else if (input.nativeLanguages) {
    /*
     * A native language removed by this same request may be the one
     * translations were going to.
     *
     * `translateTargetFor` already falls back when it reads a target that is
     * no longer native, so nothing breaks today — but the stored value is a
     * statement about a profile that no longer holds, and it would come back
     * the moment that language did. Removed rather than repointed: the default
     * is the first native language, and which of several to prefer is the
     * reader's decision to make, not a guess to make on their behalf.
     *
     * In the `else` of the explicit branch, not beside it: a request that
     * changes the native list *and* names a new target must not have that
     * target unset out from under it.
     */
    const stored = current.settings?.translateTo
    if (stored && !input.nativeLanguages.some((l) => l.code === stored)) {
      settingsUnset['settings.translateTo'] = ''
    }
  }
  if (settings?.notifications) {
    const resolved = resolveNotificationPrefs(current.settings?.notifications)
    for (const [type, channels] of Object.entries(settings.notifications)) {
      settingsPaths[`settings.notifications.${type}`] = {
        ...resolved[type as NotificationType],
        ...channels,
      }
    }
  }

  /*
   * `equipped` too, and it needs an `$unset` as well: the two slots are set
   * independently, so writing the object whole would clear a title when
   * somebody changes their frame. `null` is how the client says "wear
   * nothing", and it has to remove the key rather than store a null — every
   * reader checks for a *missing* slot.
   */
  const equippedPaths: Record<string, string> = {}
  const equippedUnset: Record<string, ''> = {}
  for (const [kind, id] of Object.entries(equipped ?? {})) {
    if (id === null) equippedUnset[`equipped.${kind}`] = ''
    else equippedPaths[`equipped.${kind}`] = id
  }

  const now = new Date()
  let timezoneUpdatedAt: Date | null = null

  // The streak runs on the user's local day, which makes an unrestricted
  // timezone field a "repair my broken streak" button. Rate-limited rather
  // than frozen: real travel still works, farming a second local day inside
  // one UTC day does not. A no-op write (same zone) is never blocked.
  if (input.timezone !== undefined && input.timezone !== current.timezone) {
    const last = current.timezoneUpdatedAt
    if (last && now.getTime() - new Date(last).getTime() < TIMEZONE_UPDATE_COOLDOWN_MS) {
      throw new ApiError(
        ERROR_CODES.RATE_LIMITED,
        'Timezone was changed recently; try again later',
        {
          retryAt: new Date(new Date(last).getTime() + TIMEZONE_UPDATE_COOLDOWN_MS).toISOString(),
        },
      )
    }
    timezoneUpdatedAt = now

    // Its own write, guarded on the values it was computed from: a message
    // crediting the streak between the read above and this would otherwise be
    // overwritten with a key derived from the day before it.
    const moved = streakDaysInZone(current, input.timezone, now)
    if (moved) {
      await profiles.updateOne(
        {
          _id: userId,
          'streak.lastQualifiedDay': current.streak.lastQualifiedDay,
          'streak.lastActionDay': current.streak.lastActionDay ?? null,
        },
        {
          $set: {
            'streak.lastQualifiedDay': moved.lastQualifiedDay,
            'streak.lastActionDay': moved.lastActionDay,
          },
        },
      )
    }
  }

  const result = await profiles.findOneAndUpdate(
    { _id: userId },
    {
      $set: {
        ...rest,
        // The lists as the checks above read them, not as they arrived.
        ...(input.nativeLanguages !== undefined ? { nativeLanguages: nextNative } : {}),
        ...(input.learning !== undefined ? { learning: nextLearning } : {}),
        /*
         * Derived, and derived here rather than anywhere else: `nameTokens` is
         * what the search box matches a name against, so it has to move in the
         * same write as the name it came from. A second write would leave a
         * window where searching someone's new name finds nothing and their
         * old one still finds them.
         */
        ...(input.displayName !== undefined ? { nameTokens: nameTokens(input.displayName) } : {}),
        ...privacyPaths,
        ...settingsPaths,
        // Last of the three, so the switch's rule wins where a request disagrees.
        ...hiddenModePaths(current, { privacy, discoverable: settings?.discoverable }),
        ...equippedPaths,
        ...(timezoneUpdatedAt ? { timezoneUpdatedAt } : {}),
        ...languagePause.set,
        updatedAt: now,
      },
      ...(Object.keys(equippedUnset).length +
        Object.keys(settingsUnset).length +
        Object.keys(languagePause.unset).length >
      0
        ? { $unset: { ...equippedUnset, ...settingsUnset, ...languagePause.unset } }
        : {}),
    },
    { returnDocument: 'after' },
  )
  if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  return result
}

/**
 * Separate from `updateProfile` deliberately — `avatarUrl` isn't in
 * `updateProfileSchema` at all, it's only ever set through the upload-url →
 * upload → confirm sequence (routes/media.ts), which is what lets the route
 * verify the URL actually points into our own bucket before trusting it.
 */
/**
 * Stores where the user is, coarsened.
 *
 * A plain `$set` rather than part of `PATCH /profiles/me`, and not in
 * `updateProfileSchema`, on purpose: this is the one field written by a
 * background capture rather than by a form the user is looking at, and folding
 * it into the general profile update would have meant every location refresh
 * ran the timezone cooldown, the language cross-check and the whole merge —
 * and, worse, that a client could park coordinates in a request whose visible
 * subject was something else entirely.
 */
/**
 * Turns the email half of one kind — or of all four — off, for somebody who
 * clicked the footer of a message rather than opening the app.
 *
 * A repository function rather than a call to `updateProfile`, because there
 * is no session here: an unsubscribe link is followed by a mail client, or by
 * a person who left months ago and cannot sign in. The token is the authority.
 *
 * Push is deliberately untouched. Somebody stopping email said nothing about
 * their phone, and silencing that too would be answering a question they were
 * not asked.
 */
export async function setEmailNotifications(
  db: Db,
  userId: string,
  scope: NotificationType | 'all',
  enabled: boolean,
): Promise<boolean> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const current = await profiles.findOne({ _id: userId }, { projection: { settings: 1 } })
  if (!current) return false

  const resolved = resolveNotificationPrefs(current.settings?.notifications)
  const kinds = scope === 'all' ? NOTIFICATION_TYPES : [scope]
  const paths: Record<string, unknown> = {}
  // Whole per kind, for the reason `updateProfile` gives: the path one level
  // deeper cannot enter the bare boolean older profiles still carry.
  for (const type of kinds)
    paths[`settings.notifications.${type}`] = { ...resolved[type], email: enabled }

  await profiles.updateOne({ _id: userId }, { $set: paths })
  return true
}

export async function setLocation(db: Db, userId: string, input: LocationInput): Promise<Profile> {
  const now = new Date()
  const point = toGeoPoint(input)

  /*
   * The city is worked out here rather than asked for. It used to be a text
   * field in two forms, which meant it was blank for most people, stale for
   * the rest, and never shown anywhere — while the coordinate that could
   * answer the same question exactly was already being stored for distance.
   *
   * `null` is a real answer: the sea, or anywhere further than
   * `CITY_MATCH_MAX_METRES` from a city on the list. Written as an `$unset` so
   * a stale city cannot outlive the coordinate that produced it.
   */
  const city = await nearestCity(db, point.coordinates)
  const always = { location: point, locationUpdatedAt: now, updatedAt: now }
  /*
   * A matched city also settles the country, and it outranks whatever was
   * there — including the edge header.
   *
   * The header says where the *connection* came from, which a VPN, a border
   * town or a plane makes wrong; this is a device fix the user chose to share,
   * reverse geocoded against our own city table. When the two disagree, this
   * is the one that is about the person rather than about the route their
   * packets took.
   *
   * Only ever on a match. `null` means the sea or somewhere far from any city
   * on the list, and "we could not tell" must not be allowed to erase an
   * answer we already had — which is why `country` is absent from the `$unset`
   * branch that clears the city fields.
   *
   * One operator or the other, never both on the same field: Mongo refuses an
   * update that `$set`s and `$unset`s the same path.
   */
  const update: UpdateFilter<Profile> = city
    ? {
        $set: {
          ...always,
          cityId: city._id,
          cityName: city.name,
          cityCountryCode: city.countryCode,
          country: city.countryCode,
        },
      }
    : { $set: always, $unset: { cityId: '', cityName: '', cityCountryCode: '' } }

  const result = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOneAndUpdate({ _id: userId }, update, { returnDocument: 'after' })
  if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  return result
}

/**
 * Withdraws it. `$unset`, not a null or a flag — the field's absence is what
 * keeps the profile out of the 2dsphere index, and therefore out of everyone
 * else's nearby results. Anything short of removing it would leave the user
 * findable after they asked not to be.
 */
export async function clearLocation(db: Db, userId: string): Promise<Profile> {
  const result = await db.collection<Profile>(COLLECTIONS.profiles).findOneAndUpdate(
    { _id: userId },
    {
      // The city goes with it. It was only ever a reading of this coordinate,
      // and leaving it would name the place of somebody who withdrew the
      // location that named it.
      $unset: {
        location: '',
        locationUpdatedAt: '',
        cityId: '',
        cityName: '',
        cityCountryCode: '',
      },
      $set: { updatedAt: new Date() },
    },
    { returnDocument: 'after' },
  )
  if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  return result
}

export async function setAvatarUrl(db: Db, userId: string, avatarUrl: string): Promise<Profile> {
  const result = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOneAndUpdate(
      { _id: userId },
      { $set: { avatarUrl, updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
  if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  return result
}

/**
 * Takes the avatar off a profile, for an operator removing one that breaks the
 * community guidelines. Returns the URL that was there, or null when there was
 * none, so the caller can delete the file as well.
 *
 * `returnDocument: 'before'` because the URL is the point: the account purge
 * finds an avatar's file through `avatarUrl`, so once the field is gone the
 * file is only reachable through what this returns.
 */
export async function removeAvatar(db: Db, userId: string): Promise<string | null> {
  const before = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOneAndUpdate(
      { _id: userId, avatarUrl: { $exists: true } },
      { $unset: { avatarUrl: '' }, $set: { updatedAt: new Date() } },
      { returnDocument: 'before', projection: { avatarUrl: 1 } },
    )
  return before?.avatarUrl ?? null
}

export interface PublicProfile {
  _id: string
  handle: string
  displayName: string
  avatarUrl?: string
  /** Names the drawn face when there is no `avatarUrl`; see `defaultAvatarRevFor`. */
  defaultAvatarRev?: string
  photos: { url: string }[]
  bio?: string
  pronouns?: string
  /**
   * Absent on an official account, which has a placeholder birth date rather
   * than one somebody gave. Publishing an age derived from it would be a
   * number the app made up.
   */
  age?: number
  gender: Profile['gender']
  country?: string
  city?: string
  /** For a proposed meeting's second clock. Withheld with the city. */
  timezone?: string
  nativeLanguages: { code: string }[]
  learning: { code: string; level: string; priority: number }[]
  interests: string[]
  streak: { current: number; longest: number }
  tier: PlanTier
  cosmetics: string[]
  equipped?: Equipped
  isOnline: boolean
  /**
   * Absent when the profile hides its online status. Sending a fresh
   * timestamp alongside `isOnline: false` would let any client recompute the
   * truth in one subtraction, which makes the setting theatre.
   */
  lastActiveAt?: Date
  /** Account creation, shown as an age — `formatAccountAge` does the wording. */
  createdAt: Date
  /**
   * The conversation the viewer already has with this person, when there is
   * one. Per-viewer, like `follow`, and computed by the route for the same
   * reason: the profile screen otherwise offers a "send a message" box that
   * cannot work — `startConversation` refuses a second conversation — and the
   * way through is a link to the one that exists.
   */
  conversationId?: string
  /**
   * Better Auth's flag, not one of ours: it lives on `user`, so it reaches
   * here through {@link isEmailVerified} rather than off the profile document.
   */
  emailVerified: boolean
  /**
   * Nested rather than three flat fields, so "built by naming fields rather
   * than deleting them" stays legible one line at a time.
   */
  follow: FollowState
  /** Draws the tick beside the display name. See `Profile.official`. */
  official?: true
  /** Draws the MOD chip beside the name. See `Profile.moderator`. */
  moderator?: true
  /**
   * Whether this account takes messages. Absent for a person, who always does;
   * present and `false` on a channel, which the chat screen reads to draw no
   * composer. Sent rather than derived client-side so the app never has to
   * know which handle is which.
   */
  acceptsMessages?: boolean
  /**
   * Whether this account can be called. Absent for almost everybody, who can;
   * present and `false` for somebody who switched calls off and for an
   * official account, which has nobody to pick up. The chat header reads it
   * to draw no call button, for `acceptsMessages`'s reason: a button the
   * server will refuse should not be offered.
   *
   * It says nothing about whether *this viewer* may call them — that is the
   * consent gate, which is per thread and travels as `mediaLockedFor`.
   */
  acceptsCalls?: false
  /**
   * Present, and false, when this account has `privacy.refuseNewChats` on.
   *
   * About the account, not this viewer, like `acceptsCalls`: somebody who
   * already talks to them has `conversationId` too, and the profile screen
   * reads that first. `startConversation` is the rule; this keeps a "send a
   * message" button from promising what it will refuse.
   */
  acceptsNewChats?: false
  /**
   * Present, and true, when a first message from this viewer to this person
   * would be a newcomer hello now — it would not count against the viewer's
   * new chats. Per viewer, like `conversationId`, and set by the route.
   * Absent while `flags.newcomerHello` is off, on Pro, and whenever the hello
   * would count. A hint for the "say hello" screen; `startConversation`
   * decides again when the message is sent.
   */
  freeHello?: true
  /**
   * Whether this account is still an account.
   *
   * `suspended` and `deleted` are states somebody arriving from an old
   * conversation or a link has to be told about — "Profile not found" is a
   * lie that reads as a bug. This is the **whole** of that disclosure: not
   * when a suspension ends, not why, not that an appeal exists. Those belong
   * to the person it is about, and `GET /me/suspension` is where they get
   * them.
   *
   * `deleted` wins over `suspended`: a deleted account is on its way out
   * whatever else was true of it, and only one word fits on a tag.
   */
  accountStatus: 'active' | 'suspended' | 'deleted'
}

/**
 * What one user is allowed to see of another. Built by naming fields rather
 * than deleting them from the stored document: a field added to `Profile`
 * later — a new quota bucket, an internal flag — is then private by default
 * instead of leaking the first time someone forgets to add it to a blocklist.
 *
 * `birthDate` becomes an age, deliberately, and this is now the field that
 * matters most: the day and month are collected (for birthdays) and must never
 * leave the account that owns them. Only `GET /profiles/me` sees the date.
 *
 * `location` is absent for the same reason and more strongly: coordinates
 * never reach another user in any form. What nearby discovery returns is a
 * bucketed distance computed on the server, never a point.
 */
export function toPublicProfile(
  profile: Profile,
  emailVerified: boolean,
  /**
   * Computed by the route, like `emailVerified` and for the same reason: this
   * function is pure and synchronous, and making it async to fetch two counts
   * would put a database round trip inside a field allow-list.
   *
   * Required rather than defaulted, so no call site can quietly ship
   * `{ followers: 0 }` for a profile with a thousand.
   */
  follow: FollowState,
  now: Date = new Date(),
  /** Set when the viewer and this person already have a thread. */
  conversationId?: string,
  /**
   * Who is asking. Only the profile's owner gets the whole `displayName`;
   * everybody else, absent included, gets `shortDisplayName` of it.
   */
  viewerId?: string,
): PublicProfile {
  const lastActiveAt = profile.stats?.lastActiveAt ?? profile.createdAt
  const hidden = hidesOnlineStatus(profile)
  const result: PublicProfile = {
    _id: profile._id,
    handle: profile.handle,
    displayName:
      viewerId === profile._id
        ? (profile.displayName ?? profile.handle)
        : shortDisplayName(profile.displayName ?? profile.handle),
    photos: (profile.photos ?? []).map((p) => ({ url: p.url })),
    gender: profile.gender,
    nativeLanguages: profile.nativeLanguages ?? [],
    learning: profile.learning ?? [],
    interests: profile.interests ?? [],
    streak: { current: profile.streak?.current ?? 0, longest: profile.streak?.longest ?? 0 },
    // `effectivePlanTier`, not the raw stored tier: a lapsed subscription
    // whose EXPIRATION webhook is late or lost would otherwise keep showing
    // everyone else a PRO badge the server already refuses to honour.
    tier: effectivePlanTier(profile.entitlement?.tier ?? 'free', profile.entitlement?.expiresAt),
    cosmetics: profile.cosmetics ?? [],
    ...(profile.equipped ? { equipped: profile.equipped } : {}),
    isOnline: hidden ? false : isOnlineAt(lastActiveAt, now),
    createdAt: profile.createdAt,
    emailVerified,
    follow,
    // Derived, never copied: `suspension` and `deletedAt` themselves are not
    // named here, so neither leaves.
    accountStatus: profile.deletedAt
      ? 'deleted'
      : isSuspended(profile, now)
        ? 'suspended'
        : 'active',
  }
  if (profile.official) {
    result.official = true
    // From the handle rather than from `modules/official`, which imports this
    // file — the shared config is the one both can read without a cycle.
    result.acceptsMessages = isOfficialHandle(profile.handle)
      ? OFFICIAL_WRITABLE[profile.handle]
      : true
  } else result.age = ageFromBirthDate(profile.birthDate, now)
  if (profile.moderator) result.moderator = true
  // Spelled out here rather than read from `modules/calls`, which imports
  // `modules/official`, which imports this file. `assertCallAllowed` is the
  // rule; this is the hint that keeps a button from promising otherwise.
  if (profile.official || profile.guest || profile.privacy?.refuseCalls === true) {
    result.acceptsCalls = false
  }
  if (profile.privacy?.refuseNewChats === true) result.acceptsNewChats = false
  if (!hidden) result.lastActiveAt = new Date(lastActiveAt)
  if (profile.avatarUrl !== undefined) result.avatarUrl = profile.avatarUrl
  const defaultAvatarRev = defaultAvatarRevFor(profile)
  if (defaultAvatarRev) result.defaultAvatarRev = defaultAvatarRev
  if (profile.bio !== undefined) result.bio = profile.bio
  if (profile.pronouns) result.pronouns = profile.pronouns
  if (profile.country !== undefined) result.country = profile.country
  // Behind its own switch, unlike `country`. The country is coarse and was
  // half-declared anyway; the city is neither, and nobody typed it.
  if (profile.cityName !== undefined && profile.privacy?.hideCity !== true) {
    result.city = profile.cityName
  }
  /*
   * Behind the same switch as the city, and for the same reason.
   *
   * A timezone is roughly a longitude: coarser than a city, finer than a
   * country for anywhere that spans several. "Hide my city" already means
   * "do not place me more precisely than my country", so this belongs under
   * it rather than under a second switch nobody would find — and the switch's
   * own copy says so, because widening what an existing setting covers
   * without telling anyone is not a thing to do quietly.
   *
   * It is here so a proposed meeting can be drawn in both clocks. Without it
   * the card can only show the reader their own, which is the arithmetic but
   * not the courtesy.
   */
  if (profile.timezone !== undefined && profile.privacy?.hideCity !== true) {
    result.timezone = profile.timezone
  }
  if (conversationId !== undefined) result.conversationId = conversationId
  return result
}

/**
 * The person on the other side of a conversation, as much of them as a row in
 * the chat list draws: a face, a name, the official mark, the online dot.
 *
 * It exists so the list can carry its own names. Every client that showed the
 * list — the chats tab, the iOS directory, the watch — used to ask
 * `/profiles/:id` once per row, which is thirteen reads a head and records a
 * profile view on every partner each time; twenty threads made an app open
 * several hundred operations. The rules are `toPublicProfile`'s, applied to
 * fewer fields: the dot obeys `hideOnlineStatus`, and a deleted or suspended
 * account says so instead of vanishing.
 */
export interface ConversationPartner {
  _id: string
  handle: string
  displayName: string
  avatarUrl?: string
  /** The drawn face when there is no `avatarUrl`; see `defaultAvatarRevFor`. */
  defaultAvatarRev?: string
  isOnline: boolean
  official?: true
  accountStatus: 'active' | 'suspended' | 'deleted'
  /**
   * The worn frame's tone (`wornFrameTone`), as the leaderboards send it.
   * The profile has always shown the frame to anyone who can open it, and
   * blocked partners never reach this list, so a row shows nothing new.
   */
  frame?: string
  /**
   * ISO country code, so the row can show where they are without opening the
   * profile. `toPublicProfile` sends it to anyone, with no switch of its own.
   */
  country?: string
}

export function toConversationPartner(
  profile: Profile,
  now: Date = new Date(),
): ConversationPartner {
  const lastActiveAt = profile.stats?.lastActiveAt ?? profile.createdAt
  const partner: ConversationPartner = {
    _id: profile._id,
    handle: profile.handle,
    displayName: shortDisplayName(profile.displayName ?? profile.handle),
    isOnline: hidesOnlineStatus(profile) ? false : isOnlineAt(lastActiveAt, now),
    accountStatus: profile.deletedAt
      ? 'deleted'
      : isSuspended(profile, now)
        ? 'suspended'
        : 'active',
  }
  if (profile.avatarUrl !== undefined) partner.avatarUrl = profile.avatarUrl
  const defaultAvatarRev = defaultAvatarRevFor(profile)
  if (defaultAvatarRev) partner.defaultAvatarRev = defaultAvatarRev
  if (profile.official) partner.official = true
  // Not on an account that is gone or suspended: its row says so, and a
  // frame beside "Account deleted" would read as somebody still there.
  const frame =
    partner.accountStatus === 'active'
      ? wornFrameTone(profile.equipped, profile.cosmetics ?? [])
      : undefined
  if (frame) partner.frame = frame
  // The frame's reasoning: beside "Account deleted" it would describe nobody.
  if (partner.accountStatus === 'active' && profile.country !== undefined) {
    partner.country = profile.country
  }
  return partner
}

/** One read for every partner on a page of the chat list. */
export async function conversationPartners(
  db: Db,
  userIds: string[],
  now: Date = new Date(),
): Promise<Map<string, ConversationPartner>> {
  if (userIds.length === 0) return new Map()
  const profiles = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .find(
      { _id: { $in: [...new Set(userIds)] } },
      {
        projection: {
          handle: 1,
          displayName: 1,
          avatarUrl: 1,
          // `defaultAvatarRevFor` reads these two; neither leaves on its own.
          defaultAvatar: 1,
          gender: 1,
          official: 1,
          privacy: 1,
          createdAt: 1,
          'stats.lastActiveAt': 1,
          deletedAt: 1,
          suspension: 1,
          cosmetics: 1,
          equipped: 1,
          country: 1,
        },
      },
    )
    .toArray()
  return new Map(profiles.map((profile) => [profile._id, toConversationPartner(profile, now)]))
}

/**
 * Looks up by `@handle` or by user id — the two things a deep link can carry.
 *
 * `previousHandle` is in the `$or` because an account that took a new name
 * left its old one on every link already out there. Resolving it costs one
 * more branch of an indexed query and is the whole reason the old name is kept
 * rather than released; see `changeHandle`.
 *
 * `includeDeleted` is for the one caller that has to answer for an account in
 * its thirty-day grace: the profile route, which shows it tagged as deleted so
 * that somebody arriving from an old conversation is told what happened
 * instead of getting "Profile not found". Every other caller keeps the filter.
 * A purged account has no document at all, so "deleted" here always means
 * "inside the grace period".
 */
export async function findProfileByHandleOrId(
  db: Db,
  handleOrId: string,
  options: { includeDeleted?: boolean } = {},
): Promise<Profile | null> {
  const key = handleOrId.startsWith('@') ? handleOrId.slice(1) : handleOrId
  return db.collection<Profile>(COLLECTIONS.profiles).findOne({
    $or: [{ _id: key }, { handle: key }, { previousHandle: key }],
    ...(options.includeDeleted ? {} : { deletedAt: { $exists: false } }),
  })
}

/**
 * Adds a photo to the gallery, capped at this account's `maxPhotos`.
 *
 * The cap is enforced in the update's own filter rather than by reading the
 * array first: two uploads finishing at once would otherwise both see room and
 * both append. Same reasoning as the quota decrement — let the write decide.
 *
 * The *number* does take a read, because the allowance is a plan ladder and
 * the tier lives on the document. That read is only for the ceiling, not for
 * the count — the count is still the filter's, which is what keeps the two
 * concurrent uploads honest.
 */
export async function addPhoto(db: Db, userId: string, url: string): Promise<Profile> {
  const owner = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOne({ _id: userId }, { projection: { entitlement: 1 } })
  if (!owner) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  // `effectiveTier`, like every other guard: a lapsed subscription whose
  // expiry webhook was late must not still buy the larger gallery.
  const max = PLAN_LIMITS[effectiveTier(owner)].maxPhotos
  const result = await db.collection<Profile>(COLLECTIONS.profiles).findOneAndUpdate(
    {
      _id: userId,
      $expr: { $lt: [{ $size: { $ifNull: ['$photos', []] } }, max] },
    },
    { $push: { photos: { url, createdAt: new Date() } }, $set: { updatedAt: new Date() } },
    { returnDocument: 'after' },
  )

  // The profile exists — it was read a moment ago — so the only way the write
  // matched nothing is the cap.
  if (!result) {
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, `You can have at most ${max} photos`)
  }
  return result
}

/**
 * Puts the gallery in the order given, which must name every photo once.
 *
 * Only the order is the client's to say: each entry keeps its own `createdAt`,
 * and a list that adds, drops or repeats a URL is refused rather than taken as
 * an add or a remove by the back door — those have their own routes, and the
 * add is the one that checks the cap.
 *
 * The write is filtered on the array it was computed from. A photo added or
 * removed between the read and the write — a second device, or the upload
 * queue on this one finishing mid-drag — makes it match nothing, and the
 * person is told to try again instead of having that change silently undone.
 */
export async function reorderPhotos(db: Db, userId: string, urls: string[]): Promise<Profile> {
  const profiles = db.collection<Profile>(COLLECTIONS.profiles)
  const current = await profiles.findOne({ _id: userId }, { projection: { photos: 1 } })
  if (!current) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')

  const photos = current.photos ?? []
  const byUrl = new Map(photos.map((photo) => [photo.url, photo]))
  const reordered = urls.flatMap((url) => {
    const photo = byUrl.get(url)
    byUrl.delete(url)
    return photo ? [photo] : []
  })
  if (reordered.length !== photos.length || urls.length !== photos.length) {
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'The order must name every photo once')
  }

  const result = await profiles.findOneAndUpdate(
    { _id: userId, photos },
    { $set: { photos: reordered, updatedAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!result) {
    throw new ApiError(ERROR_CODES.VALIDATION_FAILED, 'The gallery changed; try again')
  }
  return result
}

export async function removePhoto(db: Db, userId: string, url: string): Promise<Profile> {
  const result = await db
    .collection<Profile>(COLLECTIONS.profiles)
    .findOneAndUpdate(
      { _id: userId },
      { $pull: { photos: { url } }, $set: { updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
  if (!result) throw new ApiError(ERROR_CODES.NOT_FOUND, 'Profile not found')
  return result
}
