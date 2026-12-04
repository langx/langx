# Release runbook — shipping v2 over the v1 listings

v2 is an **update to the published LangX listings**, not a new app. That single
fact drives everything below. Get it wrong and the store treats v2 as a
different app: a second icon on people's devices, zero reviews, no install
base.

## Before anything else: can we still sign the Android build?

**This gates the entire Android release and nothing else can proceed without
it.** Check Play Console → Test and release → App Integrity → Play app signing.

**The original keystore was found.** v1's release key (dated 10 January 2024) is held by the owner outside every repository, with a second copy in a
backup. It was never committed — `*.keystore` is gitignored — and signing was
done by hand rather than in CI, so the password is not in `gradle.properties`,
`build.gradle` or any workflow. Only the owner has it.

**And the password works.** Confirmed 27 August 2026 by listing the keystore:
one entry, alias `key0`, a 2048-bit RSA key issued 10 January 2024 to New
Chapter Technology LLC and valid until January 2049, SHA-256
`17:D3:A5:F3:…:15:64:9D:A0`. So the best case below is the actual case, and the
two recovery paths are recorded only because losing the password later would
put us back on one of them.

| State                                       | What it means                                                                                                                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **We hold the keystore and its password**   | **This is where we are.** Import it with `eas credentials` and submit normally.                                                                                                               |
| **Play App Signing enabled, password lost** | Still recoverable. Generate a new keystore, export `upload_certificate.pem`, and request an upload key reset in Play Console. Google keeps the app signing key, so nothing changes for users. |
| **Disabled, and the password is lost**      | The Android listing cannot be updated. There is no workaround.                                                                                                                                |

Back the keystore up somewhere that is not a working directory before touching
anything else. Losing it is the one failure in this document with no recovery
path.

Two things about the reset path, both of which affect the schedule: the request
must come from the **Account Owner** (or an account with release + App Signing
permission), and the new key takes **several days** to activate. Put those days
in the plan before promising a date.

## Store identity — do not "clean these up"

Four values in `apps/mobile/app.config.ts` are load-bearing. They look like
leftovers. They are not.

| Value                    | Must stay                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ios.bundleIdentifier`   | `tech.newchapter.languageXchange`                                                                                                                  |
| `android.package`        | `tech.newchapter.languageXchange`                                                                                                                  |
| App Store Connect app id | `6474187141` (wired into `eas.json` submit)                                                                                                        |
| Apple Team ID            | `8F63M4JH8P`                                                                                                                                       |
| `scheme`                 | **Both** schemes. v1 registered `tech.newchapter.languagexchange` (lowercase x). Ship only `langx` and every deep link already in the wild breaks. |
| App links                | `https://app.langx.io`, `autoVerify` — carried from v1's AndroidManifest. Declaring them is half the job; see the next section                     |

`versionCode` and `buildNumber` must both start **above 119**, the published
v1 version. EAS owns them (`appVersionSource: "remote"`) and hands one out per
build; the version name is a separate thing, see _Shipping runs on expo.dev_ below.

## The API has to be deployed, and it has to be deployed early

Everything below this line assumes the v2 API answers on a public URL. For a
long time nothing did: `api.langx.io` pointed at v1's Appwrite host, and the
repo had no deploy configuration at all. That single gap blocked the
RevenueCat webhook, which cannot be configured without a URL to point at.

`Dockerfile` and `fly.toml` at the repo root are the deploy; `docs/self-host.md`
has the commands and the Cloudflare caveat. Since 3 September 2026
`api.langx.io` resolves to the Fly app `langx-api` and `app.langx.io` serves
the web build; the temporary `api2.langx.io` / `app2.langx.io` names used
while v1 still owned those hosts were removed the same day. That repoint
happened **before** the checklist in **Retiring the v1 API** at the end of
this runbook was worked through, so its remaining items are now about
repairing the callers it lists, not about when to move the name.

**Web deploys are checked, and the edge no longer caches the HTML.** On
5 September 2026 `app.langx.io` served a cached `index.html` pointing at the
previous build's fingerprinted bundle — gone with the new deployment — so the
page was a blank splash with a 404 in the console while the deploy had
reported success. Two things changed the same day. The zone's "Cache
websites" rule now covers `langx.io` alone (it had a one-day edge TTL that
overrode Pages' `max-age=0` on `app.langx.io`); Pages needs no zone rule, and
`public/_headers` already marks the fingerprinted assets immutable. And every web
deploy now ends with `scripts/verify-web-deploy.mjs --built`, which fetches
the live index on the custom domain and checks that the scripts it loads are
the ones in the `dist/` it just uploaded, then fetches each of them. If it
ever fails again, purge the host (Caching → Configuration → Purge → Custom →
Hostname `app.langx.io`) and check the cache rules.

**The `--built` flag is passed by `deploy-web.yml`, not by the `deploy:web`
script**, and the reason has nothing to do with deploys: `runtimeVersion` is a
fingerprint and `@expo/fingerprint` hashes `packageJson:scripts`, so a flag on
a line in `apps/mobile/package.json` changes the runtime version and cuts every
installed app off from over-the-air updates. It did, on 20 September 2026. A
deploy run by hand therefore answers the weaker question below; the strict one
runs in CI, which is where web deploys have happened since 5 September.

`pnpm verify:web` runs it on its own, without `--built`, and answers the
weaker question: does the live index load every script it references. That is
the one to reach for when the site looks wrong and you have no fresh build —
the comparison is only meaningful seconds after an upload, and run against a
stale `dist/` it would blame the edge for your checkout.

The cluster, the Fly app, its secrets, the certificate, `TRUSTED_ORIGINS` and
`EDGE_SECRET` are all in place — `api.langx.io` answers through Cloudflare's
proxy and `/health` reports the database up. The **Country** bullet in
`docs/architecture.md` says what the edge secret is for and why the proxy has
to stay on.

**This is ordered before the EAS build on purpose.** `EXPO_PUBLIC_API_URL` is
compiled into the client bundle, so the host has to exist and be final before
the build that goes to the stores. Build first and deploy after, and the
binary in review is pointing at `http://localhost:4000` — which passes every
local test and fails on every real device. Setting that variable on the
`production` profile in `eas.json`, and in the EAS `production` environment
for update jobs, is the checklist item this deadline exists for; it is listed
with the other prerequisites below.

Once the host answers, the webhook is a five-minute dashboard task:

- [x] RevenueCat → project LangX (`94ab2b94`) → Integrations → Webhooks →
      `https://api.langx.io/webhooks/revenuecat`, with an "Authorization header
      value" you choose. Done 3 Sept 2026, both Production and Sandbox
- [x] The identical string in `REVENUECAT_WEBHOOK_AUTH_HEADER`, plus
      `REVENUECAT_SECRET_API_KEY`. RevenueCat does not sign webhooks
      cryptographically, so that literal-string comparison is the whole
      defense; left unset the route refuses every request rather than
      trusting one. The project had **no** secret key until then — the only
      key on it was the Test Store's public SDK key, which is not the same
      thing and cannot grant anything
- [x] Confirmed without waiting for a store purchase: a promotional grant to a
      throwaway subscriber produced a webhook within a second and the API
      answered 200. RevenueCat's own event list showed nothing for it — that
      list is not evidence, the API's logs are. A Test Store purchase is still
      worth doing for the _purchase_ path, which this does not exercise

Without the webhook the app still sells subscriptions — the paywall calls
`POST /billing/refresh` after a purchase and on restore. What is missed is
every renewal and cancellation that happens outside the app, which is most of
them after the first month.

### Which database production actually uses

dev and prod are **not two clusters — they are two database names inside one
cluster**, and the cluster is the one called `dev`. Checked 28 August 2026:

| Where              | `MONGODB_DB`   | Against                                 |
| ------------------ | -------------- | --------------------------------------- |
| Local `.env`       | `langx_dev`    | the Atlas cluster named `dev`           |
| `fly.toml` `[env]` | `langx`        | whatever the `MONGODB_URI` secret holds |
| Tests              | `langx_*_test` | `mongodb-memory-server`, never Atlas    |

So **production is `langx`, and it is serving**: `langx-api.fly.dev/health`
answers `{"status":"ok","db":"up"}`. `client.db(dbName)` in
`apps/api/src/db/client.ts` is the entire separation — one connection string,
one Atlas user, two names.

Two consequences, neither of which is visible from the app:

- The credentials in `.env` are a **single Atlas user reaching both
  databases**. Anything that can read the dev database can
  read and drop the production one, and a script run with the wrong
  `MONGODB_DB` writes to real users. `scripts/seed-test-users.ts` takes a
  `--db` flag for exactly this reason — it is a guard, not a convenience.
- Both share one cluster's storage and connection limit, so a migration ETL
  run from a laptop competes with production traffic.

- [x] Verified against the deploy rather than against this file, on
      28 August 2026: `fly config env -a langx-api` reports `MONGODB_DB=langx`,
      and `fly secrets list` holds only `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
      `MONGODB_URI`, `RESEND_API_KEY`, `EMAIL_FROM` and `TRUSTED_ORIGINS` — no
      `MONGODB_DB` secret, so nothing overrides `[env]` in `fly.toml`.
      Production is `langx`, confirmed from the deploy and not from this file
- [ ] Decide whether production keeps living in a cluster named `dev`. A
      separate cluster — or at minimum a second Atlas user restricted to
      `langx` — is what stops a local mistake reaching real users. It costs one
      `fly secrets set MONGODB_URI` and a restart, so do it **before** the
      migration ETLs load 3,479 real profiles in, not after

## Deep links only work once the domain answers

`app.langx.io` is claimed in two places — `associatedDomains` on iOS,
`autoVerify` intent filter on Android — and **both platforms verify the claim
by fetching a file from the domain**. Until that fetch succeeds, every
`https://app.langx.io/...` link opens the browser. Nothing errors, nothing logs.

The files are checked in at `apps/mobile/public/.well-known/`, which Expo
copies verbatim to the root of the web export, so hosting the web build hosts
them. Three things about how they are served are not optional:

- **HTTPS, no redirect.** Both platforms follow zero redirects. A host that
  bounces `app.langx.io` to `www.` or appends a trailing slash fails
  verification while looking fine in a browser.
- **`apple-app-site-association` has no extension and must come back as
  `application/json`.** A static host that guesses `application/octet-stream`
  is the usual cause of "it works on Android but not iOS".
- **No authentication, no geo-blocking.** Apple fetches through its own CDN,
  Google from its own servers; neither carries a user's session.

Verify after deploying, before submitting:

```bash
curl -sI https://app.langx.io/.well-known/apple-app-site-association   # 200, application/json, no 30x
curl -s  https://app.langx.io/.well-known/assetlinks.json | jq .
```

Apple's CDN caches the AASA for up to 24 hours, so fix it _before_ the build
goes out for review, not after.

### Android needs both fingerprints, and v1 tells us which

`ANDROID_CERT_SHA256` in `packages/shared/src/appIdentity.ts` holds two:

| Fingerprint     | What it is                                                             |
| --------------- | ---------------------------------------------------------------------- |
| `17:D3:…:9D:A0` | v1's release key — alias `key0`, issued 10 January 2024, valid to 2049 |
| `A6:55:…:CD:0E` | Google's app signing key, from Play App Signing                        |

Both come from what v1 serves at
`https://app.langx.io/.well-known/assetlinks.json` today, which is the file
every shipped Play install has been verifying against — so this is not a guess
about how Play is configured, it is the configuration itself, read back out.
Two fingerprints means Play App Signing is enabled: Google re-signs the bundle
and store installs present its certificate, while internal-testing APKs,
side-loads and `eas build --local` still present the release key. Ship one of
them and half the installs fail verification.

`assetlinks.json` lists the same two values and a test fails if the file and
the constant ever disagree.

- [ ] Confirm the second value against **Play Console → Test and release → App
      integrity → App signing key certificate** before submitting. It should
      match; if Play shows something else, Play wins and both go in the list.

v2 replaces this file when the web build deploys, so getting it wrong is a
regression against links that work today, not a new feature that fails.

`eas credentials --platform android` prints the fingerprint of the keystore
EAS holds for this project, which is the upload key. It needs no password.

Nothing here is secret. Android serves these fingerprints from every device
that has the app installed, which is why they belong in a public repo.

## Push needs credentials in three places

The pipeline is complete in code — a token is registered, a message send fans
out to the recipient's devices, a nudge goes out at 20:00 local, a tapped
notification opens the conversation — and all three credentials it needs are
in EAS: the APNs key, the FCM v1 service account, and `GOOGLE_SERVICES_JSON`
as a file variable on every environment (`app.config.ts` only sets
`googleServicesFile` when that variable is present, so a build without it
succeeds and simply never receives a remote notification). Missing or wrong,
any one of them looks identical from the app: nothing arrives, nothing errors.

The Firebase project must use the same package name,
`tech.newchapter.languageXchange`. A mismatch registers tokens that Expo
accepts and FCM silently drops.

Verify with a real device before submitting — a simulator cannot receive
remote notifications at all:

```bash
curl -X POST https://exp.host/--/api/v2/push/send \
  -H 'content-type: application/json' \
  -d '{"to":"ExponentPushToken[…]","title":"test","body":"hello"}'
```

A `DeviceNotRegistered` ticket in the reply means the credentials are wrong,
not the token. The API prunes tokens that come back with it, so a
misconfigured send also quietly empties the devices collection — fix the
credentials before running the streak reminder against real users.

## Email needs a verified sender and a secret that is never rotated

Push reaches a phone once Apple and Google are configured. Notification email
reaches an inbox once three things are true. Two of them are: `langx.io` is a
verified sending domain in Resend (its DKIM record and the `send.` subdomain's
MX are live in Cloudflare DNS), and `EMAIL_UNSUBSCRIBE_SECRET` is set on Fly.
**That secret must never be rotated.** It signs the unsubscribe link in every
notification email ever sent, and those links live in inboxes for years —
rotating it breaks all of them at once, which is the legal way out of the
mail. Unset, the app falls back to `BETTER_AUTH_SECRET` and inherits exactly
that problem.

- [x] **`EMAIL_FROM` points at the verified domain**: `LangX <hi@langx.io>`,
      set on the `langx-api` machine on 10 September 2026. It was
      `no-reply@langx.io` until then, and the address changed on Resend's
      deliverability guidance: a no-reply sender is read as a spam signal by
      some filters, and it discards the replies that tell a provider the mail
      is wanted. `hi@` is already the support mailbox (`SUPPORT_EMAIL`), so a
      reply to a verification or notification mail now reaches the same inbox
      as a bug report. `EMAIL_REPLY_TO` is redundant once the From address
      takes replies and is unset in production. The `onboarding@resend.dev`
      default in `env.ts` is only what a bare self-host sends from.

Read one before anybody else does: leave `RESEND_API_KEY` unset locally and the
sender prints each message to the log instead, headers included.

### Sending a campaign

The only notification that is not automatic, and the only one that can annoy
several thousand people at once. The script **queues** it; the API sends it,
a few hundred the first day and a few thousand by the fifth
(`CAMPAIGN_WARMUP_PER_DAY`, inside `CAMPAIGN_SEND_WINDOW_UTC`). Not for any
quota: a domain that goes from twenty mails a day to four thousand in an hour
is throttled by the mailbox providers, and the verification links pay for it
too. The bodies live in `apps/api/campaigns/`, with a README of the commands.

```bash
# Counts and prints; queues nothing.
pnpm --filter @langx/api exec tsx --env-file=../../.env --env-file=../../.env.prod \
  scripts/send-campaign.ts \
  --campaign 2026-09-launch --subject "LangX v2 is here" \
  --html-file campaigns/v1-launch.html --text-file campaigns/v1-launch.txt \
  --source v1

# Same command, plus --confirm. Then:
scripts/send-campaign.ts --status
scripts/send-campaign.ts --pause  --campaign 2026-09-launch   # stops the next tick
scripts/send-campaign.ts --resume --campaign 2026-09-launch
```

- The dry run is not optional in practice: it prints the recipient count,
  every reason somebody was left out, and five masked addresses — a count
  that surprises you is the cheapest bug report available.
- `--source` is the consent decision: `consented` (the profile says yes),
  `v1` (plus pre-created v1 rows that never said no), `all` (plus every
  verified address), `v1deleted` (the addresses v1's deleted accounts left in
  `v1DeletedContacts`). `--exclude-returned` leaves out anybody who has since
  onboarded — for the "still waiting for you" follow-ups.
- Both bodies must contain `{{unsubscribeUrl}}`; the script refuses otherwise.
  `{{firstName}}` and `{{email}}` are optional and filled per person.
- Nobody inside `MARKETING_MIN_GAP_DAYS` of their last piece of marketing is
  sent to today; the tick asks again tomorrow. `--ignore-cap` overrides.
- A crash, a redeploy or a second machine cannot mail anybody twice —
  recipients are claimed in `emailCampaigns` before each batch, and the
  unique index enforces it.
- Send one to yourself first: `--source consented` with a throwaway campaign
  id against a database where only your own profile has promotions on.
- Watch Resend's dashboard afterwards. A complaint rate above 0.1% means
  `--pause` and work out why before resuming.

## Shipping runs on expo.dev

Builds and store submissions are EAS jobs, defined in
`apps/mobile/.eas/workflows/`. GitHub Actions tests, publishes the OTA update,
deploys the web and turns a version tag into a Release page (see below). The
workflows that ship something, and what each costs:

| Workflow         | Where          | Trigger                  | Cost                               |
| ---------------- | -------------- | ------------------------ | ---------------------------------- |
| `deploy-ota.yml` | GitHub Actions | every merge to `main`    | nothing — an OTA update, no build  |
| `deploy-web.yml` | GitHub Actions | every merge to `main`    | nothing — a static export to Pages |
| `release.yml`    | expo.dev       | by hand, pick a platform | one build, then `eas submit`       |

The OTA ran on expo.dev as `update.yml` until 19 September 2026, when the EAS
subscription was cancelled: the free plan allows 60 EAS Workflows minutes a
month and the preceding 30 days held 228 merges that would have spent them. It
publishes from a runner here now, which costs nothing because this repository
is public, and `eas update` spends no workflow minutes — an update is billed as
monthly active users, bandwidth and storage. Builds still run on expo.dev, on
the free plan's 15 per platform per month, low priority, with a 45-minute
timeout rather than two hours.

`deploy-ota.yml` and `deploy-web.yml` watch nearly the same paths on purpose: a
merge that changes the app reaches installed phones and `app.langx.io` from
the same commit, and neither waits for the other. **Nearly**, and the gap has
a direction: `deploy-web.yml` also fires on `pnpm-lock.yaml`, which
`deploy-ota.yml` does not watch. A dependency bump that touches only the lockfile
— every Dependabot catalog bump — therefore reaches the browser and not the
phones, and the two run different versions of that package until the next
merge that does touch `apps/mobile/**`. Harmless for a patch release, but it
means the web is where such a bump is first observable, and the only place to
check it. Until 5 September 2026 the web
half was `pnpm deploy:web` from a laptop and lagged the phones by however
long nobody remembered it. The GitHub workflow reuses that same script, so
the hand-run path still exists and still ends with the live-host check;
the secrets it needs are named in the workflow file.

**The version number is `major.minor` and lives in the root `package.json`.**
`app.config.ts` imports it, so the binaries and the web build carry whatever
is there. To name a release:

```bash
pnpm release minor        # 2.0 -> 2.1: bumps, commits "Release 2.1", tags v2.1
git push -u origin <branch>   # the release commit goes through a PR like any other
git push origin v2.1          # once it is on main; the tag creates the GitHub Release
```

The tag's only effect is on GitHub: `github-release.yml` checks it against
`package.json` and writes a Release, with notes from `release-notes.mjs`.
It builds nothing. A new number reaches the stores with the next `release.yml`
run on expo.dev, and the web with the merge of the release commit itself,
since `deploy-web.yml` runs on it; installed apps keep showing the binary's
own number until a store build ships.

**The Release's notes start with the store's own.** `scripts/release-notes.mjs`
takes the English block out of `docs/store/listing.md` — the one written for
this version, in a person's words — and prints the merged pull requests under
it, grouped into the app, the server, Echo's content, and a folded section for
docs, CI and dependency bumps. Preview it against any tag before pushing one:

```bash
pnpm release:notes v2.6
```

The summary is the only part with an order of operations attached: the file has
to say **this** version's number in the prose under _What's new (release
notes)_, or the block is left out rather than printed as this release's when it
is the last one's. So the store copy is written before the tag is pushed, which
is where it already sat in the round — the tag goes last anyway. A release
whose notes open straight into `### The app` is that check having fired, and
the fix is to write the copy and edit the Release by hand; retagging is not
worth it.

**There is one channel, `production`, and merging to `main` publishes to it.**
A JS-only change reaches every installed app on its next launch without a
build and without asking anyone. That is the whole release process for a JS
change, so what merges is what ships: there is no staging channel left to
catch a mistake, and `release.yml` is the only thing that still needs a
decision. Only a native change — a new module, a permission, an SDK bump, an
icon — needs a build.

Which is why a native-module version bump is never only a dependency bump.
`runtimeVersion` is a fingerprint and `@expo/fingerprint` hashes the source
directory of every autolinked module, so changing one changes the runtime
version, and every later JS-only merge then publishes to a runtime version no
released binary has: `deploy-ota.yml` keeps going green while reaching nobody.
**Every open Dependabot pull request against a `react-native*` package is
deferred for this reason**, and they are deliberately left open rather than
closed so the versions stay visible. There were five by the evening of
7 September 2026 — safe-area-context, reanimated, worklets, screens and
purchases — and the weekly run adds more. Do not merge them one at a time.
`.github/dependabot.yml` keeps the whole Expo/RN family out of the grouped pull
request precisely so each one lands where it can be seen.

They come off the list together, and not by reading the list:
`bundledNativeModules.json` is the authority for what SDK 57 wants, so after
this store round run `npx expo install --check` and take what it asks for, with
a build behind it. A bump nobody asked for is one nobody has to take —
`react-native-purchases` is the exception worth naming, since Expo does not
bundle it and only the fingerprint argument applies.

An update job builds the bundle on EAS from a fresh checkout, and
`EXPO_PUBLIC_*` values are inlined at that moment. `eas.json`'s `env` blocks
belong to _build_ profiles and an update job never reads them, so
`deploy-ota.yml` passes `--environment production` and the value lives in the
EAS `production` environment. Without it the bundle falls back to
`http://localhost:4000` and every install loses the API on its next launch.

Two repository secrets carry what the runner cannot fetch: `EXPO_TOKEN`, which
authenticates the CLI, and `GOOGLE_SERVICES_JSON`, whose **contents** are
written to a file before the publish. The second is there because
`runtimeVersion` is a fingerprint: `app.config.ts` sets `googleServicesFile`
only when that variable names a real file, and on EAS it is a secret _file_
variable that `--environment production` cannot read off a builder. Whether it
actually moves the hash was never measured — the check needs a worktree with
`apps/mobile` installed — so it is supplied rather than gambled on.

`GOOGLE_MAPS_ANDROID_API_KEY`, the key behind the map in a location bubble,
**was** measured, and it moves the hash — on both platforms, since the whole
config is hashed — and a different value moves it again. So it lives in exactly
one place, the EAS `production` environment, with **Sensitive** visibility and
not Secret: `deploy-ota.yml`'s `--environment production` reads Plain text and
Sensitive variables and cannot read Secret ones, and a runner that computes the
config without the key publishes to a runtime version no build has. It is not a
secret in the first place — it ships inside every APK, and what protects it is
the restriction on Google's side. The app reads its presence through
`extra.googleMapsAndroid`; a build without it shows the card and no map.

- [ ] **Google Maps key for Android.** Google Cloud (the Firebase project is
      fine) → enable _Maps SDK for Android_ → create an API key restricted to
      that one API and to Android apps: package
      `tech.newchapter.languageXchange` with the SHA-1 of **both** certificates
      in _Android needs both fingerprints_ above — the app signing key, which is
      what signs every install from Play, and the upload key, which signs an
      internal build. Then
      `eas env:create --environment production --name GOOGLE_MAPS_ANDROID_API_KEY --visibility sensitive`.
      Create it **before** the build that ships `expo-maps`: added later, it
      changes the runtime version and that build stops receiving updates. After
      the build, the first OTA's runtime version (`eas update:list`) should
      match the build's (`eas build:list`) — if it does not, the runner is not
      seeing the variable.

- [x] **The GitHub repo is linked**: the merge of #1157 and #1158 on
      5 September 2026 each started the OTA with trigger `refs/heads/main@…`
      and no hand on it, back when it was `update.yml` on expo.dev. It is
      `deploy-ota.yml` here now; a manual run is the **Run workflow** button,
      or `gh workflow run deploy-ota.yml`.
- [x] **iOS credentials.** Proven on 7 September 2026: `release.yml` with
      `platform=ios` built 2.0 (137) and its submit step delivered it to App
      Store Connect (app 6474187141) with no hand on it, so the distribution
      certificate, the provisioning profile and the App Store Connect API key
      are all in EAS. Review itself still happens in App Store Connect.
- [x] **Play submit — `ACTIVITY_RECOGNITION` in the bundle.** The service
      account `eas-submit@langx-48eb0.iam.gserviceaccount.com` is _not_ the
      problem: on 7 September 2026 it was already a Play Console user with
      "Release to production" on the app. Every failed submit — 5 September and
      the `release.yml` run of 7 September — died in `fastlane supply` on
      `You must let us know whether your app includes any health features`, and
      uploading the same bundle (2.0, version code 136) by hand showed the same
      error on the release page. Re-saving App content → Health apps did not
      clear it, and the release page then said why: "Your app uses the
      android.permission.ACTIVITY_RECOGNITION permission and must meet Health
      apps policy requirements." The permission is expo-sensors', declared for
      `Pedometer`, and it reached the bundle at manifest-merge time — `useShake`
      only ever reads the accelerometer, which needs no permission. A
      declaration cannot win an argument with the manifest, so the manifest
      changed: the permission is in `blockedPermissions` in `app.config.ts`,
      verified gone from `processReleaseMainManifest`'s merged output. That is a
      native change — bundle 136 still contained the permission, so it needed a
      new Android build with a new version code, not an OTA. **Done on
      7 September 2026:** `release.yml` with `platform=android` built 2.0 (137)
      off the merge of #1184 and its submit step reported SUCCESS, the first one
      that has. Nothing about the credentials or the declaration changed between
      the failing run and this one; the only difference was the missing
      permission. iOS 2.0 (138) went out in the same round.

What is already in EAS: the Android application identifier with the real
upload keystore (alias `key0`, the v1 key Play trusts), the FCM V1 service
account and the APNs key for push, and `GOOGLE_SERVICES_JSON` /
`GOOGLE_SERVICES_PLIST` as file variables on every environment.

## The next iOS build needs portal work before it will sign

**Four things changed under the app's identity on 22–23 September 2026**, and
each of them fails at the _signing_ step with a message about an entitlement
rather than about the feature that added it.

1. **CarPlay.** The app declares `com.apple.developer.carplay-communication`.
   Apple granted it for the App ID on 21 September, but an entitlement is
   granted to the _identifier_ and carried by the _profile_ — every profile
   minted before that date lacks it.
2. **Siri.** `com.apple.developer.siri` is new, and the capability has to be
   switched on for the App ID as well.
3. **Communication Notifications.** It is what lets a message push be
   announced by Siri in the car. Switched on for the App ID on 23 September;
   build 175 shipped without it (both Apple sessions had expired), 176 with.
4. **A second App ID.** The Intents extension is its own target and its own
   bundle — `tech.newchapter.languageXchange.intent` — and it needs the App
   Group on it, which `eas-cli` cannot patch. That is the manual portal pass
   recorded in [`plans/phase-1-mac-handoff.md`](plans/phase-1-mac-handoff.md),
   the same one the watch targets needed. The Keychain access group needs
   none: it is derived from the team prefix.

So the first build of 2.7, local or cloud, needs the portal visited and its
iOS credentials regenerated. See
[`plans/phase-3-carplay.md`](plans/phase-3-carplay.md).

`UIBackgroundModes` held `audio` for builds 172–173, for a car that spoke
messages itself; from 174 Siri read them and the key went away. It came back
in 2.9 for a different reason: calls (`plugins/withCalls.js` adds `voip` and
`audio`), and this time it stays — see the next section.

## A background mode needs a feature the reviewer can reach

**2.9 (build 190) was rejected on 10 October 2026 for three things at once,**
all of them about calls, reviewed on an iPad Air:

- **2.5.4, `audio`:** the app declares `audio` in `UIBackgroundModes` and the
  reviewer found nothing that needs persistent audio.
- **2.5.4, `voip`:** the same for `voip` — no VoIP service found.
- **5, CallKit in China:** China's MIIT asked for CallKit to be off on the
  China App Store, and China is a listed territory.

Neither mode is a leftover. `voip` lets a PushKit push wake the app to ring a
call; `audio` keeps the call's sound going when the screen locks or another
app comes to the front, and without it iOS suspends the app and the call goes
silent. Nothing else plays in the background — expo-audio is configured with
`enableBackgroundPlayback: false` in `app.config.ts`, and expo-video has no
background option set. So removing either key would break calls, and the fix
is to let the reviewer see what they are for. China is already handled:
`CallCenter.swift` checks the storefront and the region and never starts
PushKit there, so CallKit is never reached.

The reviewer could not see any of it. A call needs two accounts that have
already exchanged messages (`MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES`); the note
in App Store Connect offered one demo account and a recording made on
Android, and the two-account thread planned in
[`store/2.9-app-review-notes.md`](store/2.9-app-review-notes.md) had never
been written — and could not have been as planned, because the second
account it names is not one the team can sign in to. Apple's own next step for both 2.5.4 items is
explicit: reply with **a screen recording on a physical device**, going to the
Home Screen while the mode is in use, and put the recording in the Notes field
for every later submission.

What answers it:

1. **An iPhone screen recording**: a call in progress, the Home Screen, the
   device locked, the call still audible and the green call indicator showing.
   A simulator cannot show this, and an Android recording does not answer an
   iOS background-mode question.
2. **The note names both modes and China.** The App Review notes have a
   paragraph on `voip` and `audio` (added in App Store Connect on 10 October);
   the China behaviour was already in them.
3. **The demo thread exists**, so the reviewer can reach a call at all — the
   checklist in the review-notes file, checked in the database, not assumed.
4. **Reply, then resubmit.** The reply goes in App Review's message thread on
   the rejected submission, with the recording and a line confirming CallKit
   is off in China; then _Resubmit to App Review_. No new build is needed —
   the binary was not the problem.

On 10 October 2026 steps 2 and 4 were done — the reply covered all three
items and pointed at the Android recording — and 2.9 went back into the queue.
Steps 1 and 3 were still open.

**It worked, and uncovered the next rule.** The reply cleared all three items;
the same submission came back on 10 October under **2.1(a)**: _a CarPlay app
that provides VoIP calling must support CallKit and the SiriKit intent
`INStartCallIntent`._ CarPlay messaging had passed in 2.7 and 2.8 with the
three messaging intents; adding calls is what made the app a CarPlay VoIP app
and brought the fourth intent with it. #1764 added it
(`targets/intents/CallingHandler.swift`): Siri's "Call Maria on LangX"
resolves the person against the conversation directory, leaves
`/chat/<id>?call=audio|video` in the App Group and opens the app, which places
the call through the thread's own gate. Build 191 went back to review on
11 October.

Play rejected the same round under _Auto App Quality Guidelines: Message
functionality — the app is not able to receive incoming messages._ The
Android Auto code had not changed since 2.8; a reviewer whose demo account
nobody writes to has no incoming message to see. The Sign-in details
instructions are the fix: tell them to write to @langx, whose assistant answers.

**So, for any build that adds a car or call surface:** check Apple's CarPlay
guide and Google's Auto quality list for what the new capability brings with
it, and make sure the demo account can _receive_ what the reviewer is meant to
test — a reviewer cannot write to themselves.

**The rule that follows:** any build that adds a `UIBackgroundModes` entry, a
CallKit/PushKit capability or anything else App Review checks against
behaviour ships with a review note that says where the behaviour is and how to
reach it with the demo accounts — and with those accounts already in the state
the note describes.

## A new Xcode major is a new review risk

**2.6 was rejected for crashing on launch — Guideline 2.1(a) — and the cause
was the SDK, not the code.** Written down on 21 September 2026, the day it
happened, because every part of it is invisible from a normal day's work.

Xcode updated to 27.0 on the evening of 20 September. 2.5 had been built the
day before with Xcode 26 and passed review. Every 2.6 binary was built with
Xcode 27, and an app built against the iOS 27 SDK **must** adopt the UIScene
life cycle: without a `UIApplicationSceneManifest` UIKit traps at launch in
`_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption` with `SIGTRAP`,
which from the outside is an app that opens and closes again. Apple reviewed on
an iPad and said so; it had nothing to do with iPads, and `supportsTablet` has
been on since the first commit. Every iOS 27 device does the same — checked
afterwards on an iPhone simulator running 27, which crashed before the fix and
launches after it, exactly as the iPad did.

`plugins/withSceneLifecycle.js` is the fix, and it is ours because Expo 57
ships `ExpoAppSceneDelegate` without wiring it up — neither `expo@57.0.24` nor
`expo-template-bare-minimum@57.0.26` generates the manifest.

**The rule that follows, and it is cheap:** when Xcode changes major version,
before submitting anything, build **Release** for a simulator on the **new**
OS and launch it. Not the dev client, not Debug against Metro — those start
React Native from the app delegate and never exercise what the store binary
does. It is one build and one launch:

```bash
xcodebuild -workspace ios/LangX.xcworkspace -scheme LangX -configuration Release \
  -destination 'platform=iOS Simulator,id=<a device on the new OS>' build
xcrun simctl install <id> <path>/LangX.app && xcrun simctl launch <id> tech.newchapter.languageXchange
```

If the app disappears, the reason is in the device log rather than in any
crash dialog:

```bash
xcrun simctl spawn <id> log show --last 5m --predicate 'process == "LangX"' --style compact | tail -40
```

**And the second rule, from the same night:** the binary that goes to the
store comes from `eas build`, not from a local Xcode build submitted by hand.
2.6's builds 167 and 169 exist nowhere in EAS, so the one App Review crashed
on cannot be reproduced from a recorded commit. A local build is for looking
at; a submitted build is a record.

## Actions that succeed silently

`src/lib/alert.ts` and `AlertHost` give the app a dialog that works in the
browser as well as on a device, and the destructive paths already ask before
they act. The other half is missing: an action that _succeeds_ says nothing.

Sign out is the clearest case. `apps/mobile/app/(app)/me.tsx` unregisters the
push token, ends the session and replaces the route — three things — and all
the user sees is the sign-in screen appearing. On web that reads as a page that
navigated by itself, not as a session that ended.

**The decision, made once so it is not remade per screen: something that
worked gets a toast, something that failed gets an alert.** A failure carries
detail and is worth interrupting for — missing it because you looked away for
four seconds is the outcome `alert.ts` exists to prevent. A success has nothing
to decide, and putting an OK button under it asks for a tap that means nothing.
`src/lib/toast.ts` is the second queue that follows from it, drawn by
`ToastHost` as a self-dismissing banner rather than a `Modal`, so it never
takes the screen's touches while it is up.

- [x] Ask before signing out, so a mis-tap on the profile screen is not an
      instant session loss
- [x] Acknowledge after it: "Signed out — your session has ended." The banner
      outlives the `router.replace` underneath it because `ToastHost` is
      mounted at the root layout rather than inside the navigator — the same
      reason the delete-account confirmation survives signing itself out
- [x] Give the same treatment to the other actions that return to a screen with
      no word about what happened: profile saved, photo uploaded, report sent,
      user blocked and unblocked, account deleted. Reporting was the worst of
      them — the picker closed onto an identical screen, so nothing
      distinguished a sent report from a cancelled one

Nothing here blocks the build, and all of it is visible in the first minute of
use. It belongs before the rollout widens, not in the first patch after it.

## Design pass — the app does not look like LangX yet

The app side of this is done. `apps/mobile/app.config.ts` wires the icon, the
splash (light and dark) and the Pro alternate icon; `src/lib/theme/tokens.ts`
holds the v3 palette in both colour schemes behind `ThemeProvider`; Nunito is
loaded through `expo-font`; the tab bar draws Feather glyphs; and
`components/ui/Button.tsx` and `FormField.tsx` carry no stray hex. What is
left is the site and the store assets. The emoji that remain are data (country
flags, message reactions) or copy (the ✦ Pro marker and the strings in the
i18n catalogues), not icons.

This sits before **Release** rather than in it on purpose: the icon and the
screenshots are part of the submission, not part of the rollout.

Two constraints still apply. `docs/token-messaging-brief.md` rules out coin,
chain and wallet iconography — that is an App Review question (3.1.5(b)), not
a stylistic one. And `packages/shared/src/cosmetics.ts` sells `frame.gold` as
a rank, so gold has to read as something bought rather than as the product.

- [ ] Bring the site onto the same identity, one source per surface:
      `tokens.ts` for the app, `_themes.scss` and `_variables.scss` for the
      site. The site's `define-color` mixin emits the `-rgb` and `-contrast`
      variants that components composite against; replacing it with flat hex
      breaks `Button`, `Tag` and `Waves`. Radius and the first six spacing
      steps already match across the two, and should stay matched
- [x] Profile screens show account age ("Registered 3 months ago", the unit
      widening from days to months to years as the account gets older) and a
      Verified Email badge. The DTO is `PublicProfile` in
      `apps/api/src/modules/profiles/profiles.ts`, mirrored by
      `PublicProfileDto` in `apps/mobile/src/api/types.ts` — **not**
      `packages/shared`, which holds the schemas and now the wording in
      `accountAge.ts`. `emailVerified` lives in Better Auth's `user`
      collection, so it crosses the id boundary and goes through
      `lib/authId.ts`. One thing to know before reading the badge as a signal:
      it is true for **every** profile today, because onboarding is gated on
      `requireVerifiedEmail`, and a pre-created v1 row is verified from the start
      itself, so nothing can currently produce an unverified profile. It is
      read from `user` rather than assumed, so that an email-change flow later
      does not turn it into a badge that lies
- [ ] Restyle the screens and the pages. `website/src/lib/data/*.ts` is
      hand-synced content and does not move, and neither does the
      toast-and-alert behaviour decided above — only the appearance changes
- [ ] The brand colour also lives outside CSS: the meta tags in
      `website/src/app.html`, `website/static/favicons/*`, the inline fills
      in `Logo.svelte`, and the feature screenshots under
      `website/static/images/features/`, which still show v1's UI
- [ ] Re-shoot the store screenshots in the new identity. `branding/` is now a
      repo to work in and most of this is done there: `BRAND.md` is the v3
      identity written down, `brand/` carries the icons and splash
      badges this app ships, and `2.x/` holds a full uploadable set — eight
      shots at each of the four slots App Store Connect takes an upload for, in
      all eight languages, plus the feature graphics. What is still open is
      that the screen inside each shot is rendered from the site's phone
      components rather than captured from a build. Replacing them shot for
      shot needs the app signed in against a local replica set; the
      composition does not change when they are

### Getting the screenshots into App Store Connect

Since 3.0 the set fills **five slots** — iPhone 6.9", 6.3" and 5.5", iPad 13"
and Apple Watch — and Media Manager derives the rest from them; they read
"Using 6.9" Display" and so on. Eight languages across five slots is 40 drags
through the browser, so there is a script instead:

```bash
node apps/mobile/scripts/collect-store-screenshots.mjs
cd apps/mobile && fastlane deliver --skip_binary_upload --skip_metadata
```

The first command lays `branding/3.x/<locale>/ios/<slot>/` out the way
`deliver` expects — one flat folder per App Store locale, device inferred from
each image's own dimensions, order taken from the filename. Since 3.0 that
folder is the output of `node tools/store-shots/run.mjs --out ../store-shots-3.0`,
copied across without its working files
(`rsync -a --exclude .work ../store-shots-3.0/ ../branding/3.x/`):
iPhone 6.9", 6.3" (1206 × 2622, which Apple's required sizes now name) and
5.5", and iPad 13". The Apple Watch shots still come from `branding/2.x`,
because the pipeline draws none and `deliver` clears every set of a locale it
uploads to. `collect-play-screenshots.mjs` reads the same `3.x` folder for
Play. Its output is generated and gitignored; the images live in `branding`.

`deliver` authenticates with an **App Store Connect API key** (`.p8`), not an
Apple ID, so there is no password and no 2FA prompt:
`APP_STORE_CONNECT_API_KEY_KEY_ID`, `_ISSUER_ID` and `_KEY_FILEPATH`. EAS
already holds a key for this app; either export the same one or make a second
in App Store Connect → Users and Access → Integrations.

Two things the script cannot do. **A localization has to exist before its
screenshots can go up** — App Store Connect requires a description and keywords
per language, and `docs/store/listing.md` only carries English. And screenshots
are keyed off **language, not country**: a listing is shown to whoever reads
the store in that language, wherever they are.

## One plan: Pro

On 28 September 2026 Fluent and Polyglot became one plan, **Pro**, with
Polyglot's contents at Fluent's price (`decisions.md` → _One plan: Pro_). The
code is one PR; the stores and RevenueCat are these steps, none of which needs
an app version. The app reads every price from the store.

**Prices.** Pro is Fluent's price in every storefront, so no Fluent product
changed price on 28 September. The yearly rule of 24 September (12 × a `.99`
month + 0.11) held until 21 October 2026; since then **the yearly price ends in
`9.99`, rounded down**: wherever the yearly stood at 83.99 or 95.99 (and 71.99
on Play) it was lowered to the `…9.99` below it (`decisions.md` → _The yearly
price ends in 9.99_). The paywall's per-month figure is still the truncated
division (`perMonthPrice.ts`), so it no longer ends in `.99` there: $79.99 reads
$6.66 a month. The monthly prices did not move.

| Storefront         | Monthly | Yearly (per month on the paywall) |
| ------------------ | ------- | --------------------------------- |
| US                 | $9.99   | $79.99 ($6.66)                    |
| Euro               | €10.99  | €89.99 (€7.49)                    |
| UK                 | £9.99   | £79.99 (£6.66)                    |
| Canada / Australia | 13.99   | 119.99 (9.99)                     |
| Türkiye            | ₺214.99 | ₺1,799.99 (₺149.99)               |

The yearly card says "N months free", computed as `floor(12 − yearly ÷
monthly)` from the store's own prices (`planSaving.ts` → `yearlyFreeMonths`);
every storefront above is 3.4–3.99, so every one reads "3 months free". Below
one month it falls back to "Save N%". The 24 September price script's guard
"refuse a Polyglot price at or below Fluent's" becomes "Polyglot = Fluent" for
this round.

**The cut of 21 October 2026**, on the yearly product only (`langx_fluent_yearly`
in both stores, the web slot's own product on the web):

- **App Store**, from 23 October 2026: USD 83.99 → 79.99 in 80 storefronts and
  95.99 → 89.99 in 28; EUR 95.99 → 89.99 in 24 and 83.99 → 79.99 in
  Montenegro; GBP 83.99 → 79.99. Every other currency already ended in `9.99`
  or has no `x9.99` point near it on Apple's ladder (CAD/AUD 119.99, TRY
  1,799.99, NZD 179.99, JPY, INR, CHF and the rest) and is unchanged.
- **Google Play**, live on 21 October 2026: the same mapping in 110 regions, plus EUR
  71.99 → 69.99 in eight West and Central African EUR regions. The "other
  regions" fallback is USD 79.99 / EUR 89.99. Existing subscribers keep their
  old price.
- **Web (RevenueCat Billing)**: web prices cannot be edited, so
  `langx_pro_yearly_v2` ($79.99, one-week trial) replaces `langx_pro_yearly`
  ($83.99) in the `default` offering's web slot. (The 28 September checklist
  below names the $83.99 web product `langx_fluent_yearly_v3`; check the slot
  in RevenueCat before relying on either name.)
- A lower yearly can only raise "N months free", never lower it. Where the
  monthly is above the storefront's usual one it now reads **4 months free**:
  USD 89.99 against $11.99 (on Play: Albania, Belarus, Moldova, North
  Macedonia, Uganda) and EUR 69.99 against €8.99 (the eight West and Central
  African regions). Everywhere else it still reads 3.

**Checked on 28 November 2026** against RevenueCat, Play Console, Stripe and
the production database. App Store Connect was not open to the check, so its
row stays unticked rather than being assumed: its products show _Approved_ in
RevenueCat, but whether the monthly introductory offer and the "LangX Pro"
names are live has to be read in App Store Connect itself.

- [ ] **App Store:** a one-week free introductory offer on
      `langx_fluent_monthly` (all storefronts; the yearly one has had seven days
      since 4 September). Polyglot products lowered to Fluent's price, starting
      the next day at the earliest; if nobody holds one, remove them from sale
      (removing stops an existing subscriber's renewal, so only then).
      Display name and description "LangX Pro" in all eight languages — IAP
      review, no app version
- [x] **Play:** a `free-trial` offer on the Fluent monthly (7 days, new
      customers who never subscribed); Polyglot lowered and its old price
      cohort migrated (`migratePrices`, no consent needed) or deactivated if
      nobody holds it; name and benefit list. Net = gross ÷ (1 + VAT).
      Seen 28 November 2026: all four subscriptions are named "LangX Pro",
      `langx_fluent_monthly` carries an active `free-trial` offer in 175
      regions (since 28 September), and the Polyglot monthly has no offer.
      The Polyglot base-plan prices were not re-read
- [x] **Web (RevenueCat Billing):** done with new products rather than edits.
      The `default` offering's web slots hold `langx_pro_monthly` ($9.99,
      created 29 September) and `langx_pro_yearly_v2` ($79.99, 21 October),
      both with a 1-week trial for customers who "have never made any
      purchase". The web app has **no** subscription-change rules left (seen
      28 November 2026), which is right for one plan. The Fluent and Polyglot
      web products still exist, outside the offering
- [x] **Offering:** `default` stays; `$rc_*` are the Fluent products on both
      stores and the Pro products on the web. `pro_plus_*` stay in place, at
      the same price now, for apps released before the single plan; current
      code does not list them
- [x] After the API is live on **both** Fly machines (an old machine's
      refresh could still write `pro_plus`), run
      `apps/api/scripts/merge-pro-tiers.ts` dry, then `--apply`, and repeat
      until it reports zero. On 28 November 2026 production `profiles` held
      no `pro_plus` row: 52 profiles above free, every one `pro` (31 gift, 8
      promotional, 5 `rc_billing`, 4 Play, 4 App Store)
- [x] Sibling repos the same day: website plans/FAQ/legal, GitBook, and
      token.langx.io's "cannot unlock Fluent or Polyglot" lines. On
      28 November 2026 the only plan mentions left are the website terms'
      sentence saying Pro replaced Fluent and Polyglot, and an AMA post quoted
      as it was; "Polyglot" elsewhere is a frame title and a sticker pack

**Old apps.** Apps up to 2.8 unlock features off their own profile's tier and
call `pro` Fluent. The API therefore answers every own-profile route with
`pro_plus` for any paid tier (`toOwnProfileWire`), so an old app shows a Pro
subscriber everything unlocked. Remove that — and raise `minVersion` past the
old builds — once `stats.appVersion` shows no build older than the first one
carrying the single-plan JS.

## The paywall sells the trial and the saving

Both yearly subscriptions carry a **seven-day free trial** — an introductory
offer, free, one week, all 175 storefronts, no end date — configured in App
Store Connect on 4 September 2026. For a few hours nothing in the app said so:
the yearly button read `Yearly — ₺1.099,99` and stopped there, which threw the
whole offer away, and the website had been promising it all along
(`website/src/lib/data/plans.ts`, "Fluent and Polyglot are monthly or yearly,
with a free trial") — a live claim with nothing behind it.

It was not a copy problem. `PurchaseOffer` carried `id`, `tier`, `priceString`
and `period`, and `getOffers` built it out of `pkg.product.priceString` alone;
RevenueCat hands the introductory offer over on the same object and it was
dropped on the floor, so the screen could not have rendered a trial even if the
words had existed.

The second omission was the saving. A year costs meaningfully less than twelve
months bought one at a time, and the paywall says by how much:

|                | Monthly ×12 | Yearly  | Saving |
| -------------- | ----------- | ------- | ------ |
| Fluent (USD)   | $119.88     | $83.99  | 30%    |
| Polyglot (USD) | $203.88     | $131.99 | 35%    |

Those are the prices from 25 September 2026 (App Store) and 24 September 2026
(Google Play); see _The prices of 24 September 2026_ below for every
storefront.

- [x] **The trial leads.** `app/(app)/paywall.tsx` draws it below the price and
      above the button, because someone weighing a year of anything wants to
      know they can leave first
- [x] The introductory offer travels on `PurchaseOffer` as `freeTrialDays`.
      `introPrice` describes any introductory offer, so the **zero price** is
      what separates a free trial from a discounted first period we do not
      sell; a month reads as 30 days rather than earning a message per unit in
      eight languages. It renders per package, not per tier — a trial can exist
      on one and not the other
- [x] **The saving is computed from the store's own numbers, per storefront,
      and "40%" appears nowhere in the bundle.** `yearlySavingPercent` in
      `src/lib/planSaving.ts` divides the yearly price by twelve monthly ones,
      both from the same offering and therefore the same currency, and refuses
      anything under 5% — below that it is a rounding artefact of two price
      points, not a discount anyone chose. Yearly prices are set one storefront
      at a time (see below), and a literal would have become a false price claim
      the next time one moved
- [x] Both strings go through `src/i18n/messages/en.ts`, `freeTrial` as a
      plural, translated into all eight locales
- [x] The terms are stated in full beside the offer: `paywall.trialTerms`
      reads "7 days free, then $83.99 a year", built from the store's own
      price string and a per-period phrase, in all eight catalogues. Guideline
      3.1.2 wants the trial's own terms beside the offer, not only in the
      footer's renewal sentence
- [ ] Seen in a browser, not yet on a device. On 5 September 2026 the web
      build with the fake store (`EXPO_PUBLIC_REVENUECAT_FAKE_STORE=1`) drew
      "7 days free, then TEST $39.99 a year · Save 33%" above the yearly
      button — `tools/ext-lab/check-glyphs-and-trial.mjs` is the script that
      looked. `src/lib/planSaving.test.ts` and the types cover the numbers.
      Check the native paywall in the next build

### 3.0: the monthly plan has the free week too

Decided 20 October 2026: from 3.0 the monthly subscription carries the same
one-week free trial as the yearly one. The app needs no switch for it — the
paywall reads the trial per package from the store, so the monthly card starts
saying "1 week free" on the day the store starts offering it, and not before.
Until the consoles below are done, nothing claims a monthly trial.

- [ ] **App Store Connect:** an introductory offer — Free, 1 week, all
      storefronts, no end date — on the monthly Pro subscription, in the same
      group as the yearly one. Apple allows one introductory offer per
      subscription group per Apple ID, so somebody who had the yearly free
      week is not eligible for the monthly one; `ineligibleForTrial` asks
      StoreKit per product and the paywall then says "Subscribe"
- [x] **Play Console:** a free-trial offer on the monthly base plan that
      mirrors the yearly one — 1 week free, eligibility "new customers who
      never had a subscription". Play only returns the offer to somebody
      eligible, and the app reads the trial off the option `purchasePackage`
      buys (`defaultOption`), so no tag is needed. Already there before this
      decision: `free-trial` on `langx_fluent_monthly`, active since
      28 September 2026
- [x] **RevenueCat Web Billing:** a 1-week trial on the monthly web product,
      with the same eligibility as the yearly one. Web products cannot always
      be edited after creation; if this one cannot, create a new monthly
      product with the trial and put it in the offering's monthly slot.
      `langx_pro_monthly` has it (seen 28 November 2026), and RevenueCat
      lists monthly trials that started and converted in November
- [ ] Check on a device: an account that never subscribed sees "1 week free"
      on both cards and the dated timeline under each; an account that had the
      trial sees no trial wording on either

### The yearly price is chosen backwards from the monthly one

**Superseded on 21 October 2026 for USD, EUR and GBP**: the yearly price there
now ends in `9.99`, rounded down ($83.99 → $79.99, which reads $6.66 a month);
see _One plan: Pro_ above. The rule below still describes the storefronts that
kept their price, and why the division is truncated.

The paywall leads a yearly plan with what it costs a month, so that figure is
the number people read, and it has to end in `.99` like every other price on
the screen. Pick the monthly figure first, then work back:

    $6.99 a month  →  $6.99 × 12 = $83.88  →  the .99 above it, $83.99

A year is `12 × month + 0.11`, which ends in `.99` as well, so the trial line
("7 days free, then **$83.99** a year") carries a clean number too. The
division only survives if it is **truncated**: `83.99 ÷ 12 = 6.99917`, and the
stores' own per-month strings round that to `$7.00`. So the app does the
division itself — `perMonthPriceString`in`src/lib/perMonthPrice.ts`, which
copies the yearly string's format and falls back to the store's text when it
cannot read it. Rounding cannot be priced around: above about 100 units Apple
sells only `.99`endings, and no`.99`yearly rounds to a`.99` month.

Until 24 September 2026 the rule was the rounding one (`$59.90 → $4.99`), with
the app printing the store's `pricePerMonthString`. It could not reach `.99`
above $100, which is where Polyglot's yearly price now sits.

### The prices of 24 September 2026

US: Fluent **$9.99** a month or **$83.99** a year ($6.99, 30% off); Polyglot
**$16.99** or **$131.99** ($10.99, 35% off). Every other storefront follows from
four rules, applied by script rather than by hand:

- **The monthly price moves by the US ratio** (×9.99/6.99, ×16.99/12.99) from
  what that storefront charged before, so a deliberately lower price stays
  lower: Türkiye is ₺214,99 / ₺329,99, not the converted dollar figure.
- **It lands on the storefront's own price ending** — `.99` where the currency
  has one, otherwise its own convention (CHF 9, ¥1,570, R$70,90).
- **The yearly price divides into a clean month**: `.99` where the ladder
  allows it (152 of 175 App Store territories), otherwise a round local figure.
- **The saving stays near the US one**: within 6 points of 30% (Fluent) and
  35% (Polyglot), and a year always costs less than twelve months.

Before this, Türkiye's yearly prices cost _more_ than twelve monthly ones
(₺2.999,99 against ₺149,99 a month): the 7 September recalculation reset the
TRY yearlies to the converted dollar price and left the hand-lowered monthlies
alone. `yearlySavingPercent` hid the saving line, correctly, and the paywall
showed ₺250,00 a month on the yearly plan under ₺149,99 on the monthly one.

Per store:

- **App Store** — all 175 territories × 4 products, scheduled from
  25 September 2026 through the App Store Connect API (a price change on an
  approved subscription needs a start date, and the earliest is tomorrow).
  Existing subscribers keep their price where it went up.
- **Google Play** — all 173 regions × 4 base plans, live on 24 September 2026
  through the Play Developer API (service account `langx-play-pricing`,
  permission _Manage store presence_), regions version `2025/03`. Where the
  App Store sells the same currency, Play's gross price is the App Store's.
  Play's field is **net of tax with two decimals**, so 19 VAT regions land one
  minor unit off (Germany €10.98, UK £9.98); the net is chosen so the miss is
  always below the target. Regions the console lists without a VAT rate keep
  their own previous level, moved by the same ratio. Existing subscribers keep
  their legacy price.
- **Web (RevenueCat Billing)** — USD only, and web prices cannot be edited, so
  there are four new products: `langx_fluent_monthly_v2` ($9.99),
  `langx_fluent_yearly_v3` ($83.99), `langx_polyglot_monthly_v2` ($16.99),
  `langx_polyglot_yearly_v3` ($131.99), with the same trial, entitlements and
  change paths as the ones they replace.

`src/lib/planSaving.test.ts` asserts the US yearly price's ending (`9.99` since
21 October) and its per-month figure, so a dashboard edit that breaks the rule
fails a test rather than shipping.

## Black Friday 2026

40% off the first month or first year of Pro, until the end of 31 December
(Toronto). Why it is shaped this way: `decisions.md` → _A sale is an offering,
and the app only reads it_. The app half shipped as an OTA; everything below is
console work, and nothing in the repo can see whether it was done.

Prices: half of nothing is written by hand. Each first-period price is the
largest `.99` price point at or under 60% of that storefront's full price —
$5.99 for $9.99, $47.99 for $79.99. The percentage in the mail, the push and
the broadcast is `BLACK_FRIDAY_SALE.percent` and must match.

### Open

- [x] **App Store, new subscribers** (done 3 December): on the monthly and
      the yearly product the free one-week introductory offer now ends on
      4 December, and a paid introductory offer runs 4 December → 1 January in
      all 175 territories — monthly _Pay as you go, 1 month_, yearly _Pay up
      front, 1 year_. Written through the iris API and read back with paging.
      Where the largest `.99` point under 60% would be more than 43% off, the
      next point up was taken instead (euro monthly: €6.59, not €5.99)
- [ ] **App Store, trial from 1 January:** Apple refuses a third
      introductory offer per territory while the trial and the sale offer are
      both current or future (409 _Create new introductory offer is not
      allowed for given territory_). After 4 December, once the old trial has
      ended, add the one-week free trial on both products in every territory,
      starting 2027-01-01 with no end date. Until then the trial does not come
      back by itself
- [x] **App Store, lapsed subscribers:** promotional offers `bf2026_monthly`
      and `bf2026_yearly`, same shapes and prices. RevenueCat must hold the
      In-App Purchase Key, or `getPromotionalOffer` returns nothing and the
      purchase fails rather than charging full price
- [x] **Play:** an offer `bf-2026` on the `monthly` and `yearly` base plans —
      eligibility _Developer determined_, one phase, one period, 40% off — tagged
      `rc-ignore-offer`
- [x] **Web (RevenueCat Billing):** `langx_pro_monthly_bf26` ($9.99) and
      `langx_pro_yearly_bf26` ($79.99), the `pro` entitlement, **no trial**, an
      introductory price of one period at $5.99 / $47.99, eligibility _Didn't
      have this subscription yet_
- [x] **Offering `black_friday_2026`:** `$rc_monthly` and `$rc_annual`, the
      usual native products and the two web products above. Metadata:

  ```json
  {
    "campaign": "bf2026",
    "endsOn": "2026-12-31",
    "iosPromoOffers": { "$rc_monthly": "bf2026_monthly", "$rc_annual": "bf2026_yearly" },
    "playOfferId": "bf-2026"
  }
  ```

- [ ] **Sandbox, before the rule goes live:** an iOS account that never
      subscribed (introductory price), one that had the trial (promotional
      offer), a Play licence tester, and a web sandbox purchase. Each shows
      the first-period price on the card, the "then …" line, and lands Pro
      after `/billing/refresh`
- [x] **Targeting rule:** offering `black_friday_2026`, live until
      `2027-01-01 04:59 UTC`. The audience is _Platform is not empty_, not
      _All customers_: RevenueCat will not save a rule for all customers,
      because that is what the default offering is for. It went live on
      3 December, before the sandbox checks, because the App Store charges the
      sale price from 4 December local time and the paywall must not show the
      full price meanwhile
- [ ] **Announce:** `flags.blackFridaySale` on in the panel (mail and push, once
      per free account, at 20:00 local), and the broadcast:

  ```bash
  cd apps/api && pnpm exec tsx --env-file=../../.env --env-file=../../.env.prod \
    scripts/send-announcement.ts --id black-friday-2026 \
    --body announcements/black-friday-2026 --local-hour 19 --audience free
  ```

  Send it to yourself from the panel, then re-run with `--confirm`.

### Close, 1 January

The Targeting rule ends by itself. By hand:

- [ ] Play: deactivate the two `bf-2026` offers
- [ ] `flags.blackFridaySale` off (the nudge stops at `endsAt` anyway)
- [ ] App Store: the free trial is back on both products (it only is if it
      was added after 4 December — see _Open_)

## Calling is off until it is given a relay

The API half of calling deploys dormant: with no relay configured,
`GET /app-config` answers `callService: false` and nothing draws a call button.
Turning it on is configuration, in this order, and each step is something only
the account owner can do. `docs/self-host.md` → _Calls_ has the detail.

- [x] **A TURN key** — done 5 October 2026; browsers have been able to call
      since. Cloudflare dashboard → Realtime → TURN → create a key,
      and set its two values on `langx-api` (first command below). The restart
      is automatic, and from that moment browsers can call browsers. Add a
      usage alert: the first terabyte a month is free, and relayed video is a
      few hundred megabytes an hour.
- [x] **An APNs auth key** — done 5 October 2026, with the team's existing
      push key (it is team-scoped, so the `.voip` topic is covered). For
      ringing an iPhone whose app is closed. Apple
      Developer → Keys → a key with _Apple Push Notifications service_, set
      with the second command. Only useful once a build with the native call
      module is in the stores; until then no iPhone registers a PushKit token
      and this key rings nobody.
- [ ] **The native half ships with a store round**, never over the air: the
      media engine and the system call screens are native code, so they change
      the build fingerprint. That round carries its own store paperwork —
      Play's declarations for the foreground-service types `phoneCall`,
      `microphone` and `camera` and for `USE_FULL_SCREEN_INTENT` (allowed for
      calling apps), and App Review notes with two demo accounts on a thread
      that is already unlocked, since a reviewer cannot exchange five messages
      with themselves (2.9 was rejected under 2.5.4 for lacking exactly
      that — see _A background mode needs a feature the reviewer can
      reach_). Do the Play declarations with that bundle, not before:
      Play asks for them against a bundle that holds the permissions, and a
      submission sent while another is in review restarts the review.
- [x] **Check whether the app is offered in mainland China** — it is (checked
      5 October 2026). Apple does not accept CallKit there, so an iPhone on the
      Chinese storefront never starts PushKit and registers as one that may not
      use the system call screen; it is rung by an ordinary notification
      instead (`modules/calls/ios/CallCenter.swift`).

```bash
fly secrets set -a langx-api \
  CLOUDFLARE_TURN_KEY_ID=… \
  CLOUDFLARE_TURN_KEY_API_TOKEN=…

# The key's content on one line, newlines written as \n — the convention
# APPLE_PRIVATE_KEY already uses.
fly secrets set -a langx-api \
  APNS_KEY_ID=… \
  APNS_PRIVATE_KEY="$(awk 'NF { printf "%s\\n", $0 }' AuthKey_XXXXXXXXXX.p8)"
```

The switch for turning calling off again without touching a secret is
`scripts/maintenance.ts flag callsEnabled false`.

## Prerequisites that are business process, not code

None of these can be done from this repo, and Faz 7's subscription work cannot
be tested against a real store until they are. What _can_ be tested without
them — the paywall, the webhook handler, entitlement and reconciliation, as one
flow — is in [`billing-testing.md`](billing-testing.md); it does not replace the
Test Store purchase below, it only stops that purchase being the first time any
of it runs together.

The five store rows below, and the RevenueCat keys row further down, were
ticked on 28 November 2026 from what they
produce rather than from the consoles: RevenueCat shows the App Store products
_Approved_ and the Play products _Published_, and production holds Pro profiles
whose entitlement came from `app_store` and `play_store`. A store sale that
reaches a profile needs every one of them in place.

- [x] Paid apps agreement accepted (Apple + Google)
- [x] Bank and tax details submitted
- [x] Subscription group + products created in App Store Connect. **Both
      tiers in one group, Polyglot ranked above Fluent.** (History: since the
      single plan all four products are one price and Fluent's are sold as
      Pro — see _One plan: Pro_ below.) That ranking is the
      whole upgrade mechanism on iOS: the paywall calls the same
      `purchasePackage` for an upgrade as for a first purchase, and StoreKit
      swaps the subscription and refunds Fluent's unused time only because
      the group says Polyglot is the higher level. Two groups, or the ranks
      reversed, and a Fluent subscriber ends up paying for both
- [x] Subscription products created in Play Console — Fluent and Polyglot as
      **two subscription products**, monthly and yearly as base plans of
      each. The paywall passes Play the product being left and
      `CHARGE_PRORATED_PRICE`, so the upgrade charges the difference for the
      rest of the period; that needs the Fluent product id to be what
      RevenueCat reports in `activeSubscriptions`, which it is by default
- [x] RevenueCat project connected to both, API keys issued. The webhook is a
      separate step and needs the API deployed first — see above
- [x] Google OAuth client created and `GOOGLE_CLIENT_ID` /
      `GOOGLE_CLIENT_SECRET` set on Fly. Authorized redirect URIs are the
      API's callback, one per environment —
      `https://api.langx.io/api/auth/callback/google` and
      `http://localhost:4000/api/auth/callback/google`. There is no third one
      for a phone: Google refuses a private LAN address, so a development build
      on a real device can only sign in against the deployed API
- [x] Sign in with Apple: Services ID, key (.p8) and the four `APPLE_*`
      variables set — done 5 September 2026. **Apple requires this if any other
      social login ships**, so it gates the iOS release rather than merely
      improving it. Until both are set the sign-in screen simply does not draw
      the buttons. The Services ID is `service.tech.newchapter.languageXchange`
      (not the `.web` name this file once guessed at) and the key is
      `M7MCS4U5P6`; the 2023 key `BL68Y48XG7` was revoked, so any v1/Appwrite
      Apple sign-in still relying on it is now broken by design
- [ ] `APPLE_DOMAIN_ASSOCIATION` — **not required in practice, as of
      5 September 2026.** This entry used to say Apple refuses to save the
      Services ID's return URL until it can fetch
      `/.well-known/apple-developer-domain-association.txt` from `api.langx.io`.
      That did not happen: the return URL saved with the variable unset and the
      path 404ing, and `appleid.apple.com/auth/authorize` accepts the pair
      (a deliberately wrong `redirect_uri` is refused with "Invalid web
      redirect", so the check is real). Left unticked rather than deleted
      because Apple may enforce it again; the route still exists to serve it
- [x] `ascAppId` (6474187141) and `appleTeamId` (8F63M4JH8P) in `eas.json`
- [x] `EXPO_PUBLIC_API_URL` set on the `production` build profile in
      `eas.json` **and** in the EAS `production` environment, both pointing at
      `https://api.langx.io`. The first covers builds, the second covers
      update jobs, which do not read `eas.json`. `development` still points at
      localhost, which a development build rewrites to the dev server's
      address at runtime; a released build has no dev server and would ship
      pointing at the phone itself, which is what this item existed to
      prevent
- [x] `EXPO_PUBLIC_REVENUECAT_*` keys set. `react-native-purchases` is wired
      into the paywall through `lib/purchases.ts`; without a key
      `isPurchasesAvailable()` is false and the screen says purchase is not
      yet enabled — deliberately, rather than shipping a button that cannot
      work. Setting `EXPO_PUBLIC_REVENUECAT_TEST_STORE_KEY` alone is enough to
      exercise the whole paywall before the store products exist
- [x] **Translation is configured on production** as of 5 September 2026.
      The provider (`apps/api/src/translation/`), the per-tier quotas and the
      cache shipped in Faz 6 but ran against no credentials for two days —
      every Translate tap answered "Could not translate". What it took: a
      billing account on the Google account that owns project `langx-48eb0`
      (it had none; the first attempt stalled because the billing account
      was created for Canada while the only payments profile is the US
      company one — the country has to match), _Cloud Translation API_
      enabled, service account `langx-translate` with **Cloud Translation
      API User** only, one JSON key, and the two secrets
      `GOOGLE_TRANSLATE_PROJECT_ID` / `GOOGLE_TRANSLATE_SERVICE_ACCOUNT_JSON`
      set on `langx-api` with `fly secrets set` (the key's _content_, not a
      path; the restart is automatic). The key file lives outside every
      checkout; the repo is public. Verified
      by translating a Turkish sentence through the provider with that key.
      Billing note: the first 500 000 characters a month are free, then $20
      per million; the 20/300/1000 daily quotas and the 30-day cache bound
      the spend
- [x] **Buying on the web is built**, as of 5 September 2026:
      `@revenuecat/purchases-js` is a dependency, `lib/webBilling.web.ts` is
      the browser store behind `purchases.ts`, and the paywall, the restore
      control and Settings' _Manage subscription_ row all work in a browser.
      Nothing on the server changed — the webhook, `subscriptions` and
      `/billing/refresh` were already store-agnostic. It is switched off for
      want of a key until the next web deploy; the items below are the rest of it
- [x] RevenueCat → project LangX (`94ab2b94`) → **Web → RevenueCat Billing**.
      Stripe (`newchapter.tech`, `acct_1O1p6JFsZedeNj7H`) connected by Behic on
      5 September 2026 and the configuration created the same day:
      `appae15d832dc`, USD default, billing address collected only when
      required
- [x] Create the web products at the same prices as the App Store and Play
      products they mirror, and add them to the **`default` offering** under
      exactly the package identifiers in `packages/shared/src/billing.ts` →
      `PACKAGES`: `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. The
      `pro_plus_*` packages stay in the offering for apps released before the
      single plan and are not in `PACKAGES` any more. A package the dashboard offers and
      `PACKAGES` does not know is skipped by `getWebBillingOffers` — visibly,
      rather than sold at the wrong price under the wrong tier. A package
      `PACKAGES` knows that the web offering lacks simply does not appear in a
      browser, which is the honest answer if `$rc_lifetime` turns out to have
      no Web Billing equivalent
- [x] Attach the same entitlements the native products grant: `pro`, and
      **both** `pro_plus` and `pro` for the two Polyglot products. Both ids mean
      Pro now; `getEntitlement` keeps whichever ends last
- [x] Set the checkout's terms URL to `https://langx.io/terms-conditions`,
      under _Billing → Terms consent_. It feeds an optional "agree before
      paying" checkbox that is left **off**; the footer link a customer
      actually sees is the one the client passes per purchase. There is no
      privacy-policy field on this screen
- [x] Copy the Web Billing app's public key — it starts `rcb_` — into
      `EXPO_PUBLIC_REVENUECAT_WEB_KEY` in `apps/mobile/.env`, the file Expo
      reads. Done 5 September 2026, and **deployed on 6 September 2026**: the
      value is inlined at build time, and the bundle `app.langx.io` serves now
      carries it, so web purchasing is live. A rebuild on a machine without
      that `.env` line would silently switch it off again
- [ ] Two currency gaps, both worth knowing before launch. RevenueCat Billing
      offers EUR, JPY, GBP, AUD, CAD, BRL, KRW, CNY, MXN, SEK, PLN, MYR, PHP,
      CHF and SAR — and **no TRY**, so a Turkish customer buying on the web is
      charged in USD at their card's rate while the same person on the App
      Store pays the hand-set lira price. A currency can be added to a product
      later, so this is a wait rather than a rebuild. Second, `$rc_lifetime`
      has no web product: it only ever existed on the Test Store, and the
      loyalty gift is a promotional grant rather than a purchase
- [x] **Automatic tax is on**, as of 5 September 2026: provider Stripe Tax,
      tax code `txcd_10103000` (_Software as a service — personal use_), which
      is what LangX is — individuals subscribing for themselves. Stripe charges
      its own fee per calculation. The code is a tax classification rather than
      a technical setting, so it is worth an accountant's eye before the first
      real sale; the other candidates on the list are `txcd_10000000` (General
      — Electronically Supplied Services) and `txcd_10103001` (SaaS, business
      use)
- [ ] **Stripe Tax has its own setup, on Stripe's side**, and the RevenueCat
      switch does not do it. Stripe Tax only collects where a registration
      exists, and on 28 November 2026 the account (`acct_1O1p6JFsZedeNj7H`)
      still had **none**, so nothing is added to any web price. Only the web is
      ours to tax: Apple and Google sell as merchant of record and charge and
      remit the tax in every storefront, Canada included. Stripe tracks
      transactions and flags potential obligations under _Tax → Locations_;
      on 28 November 2026 every live web charge had been declined by the
      card's bank, so no sale had yet counted towards any threshold

**Canada first — decided 28 November 2026.** A registration in Stripe records
one the tax authority has already granted; it does not create it. The order
therefore matters, and the first step is not in Stripe at all:

- [ ] **Ask the accountant which regime applies.** The simplified GST/HST
      regime is for non-residents that do not carry on business in Canada.
      New Chapter Technology LLC is a Wyoming company, but it is managed from
      Toronto, and where a company is managed is one of the things that decides
      residence — so it may need the normal GST/HST regime instead. Under the
      simplified one, registration becomes mandatory once taxable sales to
      Canadian consumers exceed, or are expected to exceed, 30,000 CAD in
      twelve months
- [ ] Register with the CRA under that regime. For the simplified one, Stripe
      can file the application: _Tax → Locations → Collect and file → Canada →
      Register for me_. The CRA sets the effective date
- [ ] The provinces are separate registrations, not covered by GST/HST and not
      available through Stripe: Québec's QST (the specified regime for a
      remote digital seller, 30,000 CAD), and British Columbia, Saskatchewan
      and Manitoba's own sales taxes. Decide with the same accountant whether
      any of them applies yet
- [x] **Before** the Stripe registration goes in, the web paywall must say that
      tax may be added. With the price shown tax-exclusive (below), a
      Canadian buyer who sees $9.99 pays $9.99 plus 5–15% depending on the
      province. Done 1 December 2026 as a closing sentence of
      `paywall.legalWeb`, in all eight catalogues — the line only the web
      build shows (the stores already quote their own final price)
- [ ] Add the registration in Stripe (_Tax → Registrations_, country Canada,
      type `simplified` or `standard`, plus a `province_standard` per
      province registered) with the CRA's effective date — never earlier. Tax
      charged before the effective date was not chargeable and has to be
      refunded or paid over. Then confirm with an invoice preview for a
      Canadian address that `taxability_reason` is no longer
      `not_collecting`

**How a taxed price is shown — decided 28 November 2026: by currency.** This is
Stripe's _Include tax in prices: Automatic_ (`tax_behavior:
inferred_by_currency`), already the setting: tax is **added on top** in USD and
CAD, the way prices are quoted in North America, and **included** in every other
currency, which EU and UK consumer law expects. The web sells in USD only, so
until a product gains another currency every taxed web sale is tax-on-top. A
EUR or GBP price added later (see the currency item above) comes out
tax-inclusive by itself; no setting changes.

- [x] Stripe's **account-level preset product tax code** matches what
      RevenueCat sends per charge, `txcd_10103000` (SaaS, personal use).
      Aligned on 5 September 2026 and read back on 28 November 2026. It
      matters because Stripe's obligation monitoring reads the preset, so a
      mismatch would make the threshold alerts less accurate than they look
- [x] The two remaining checkout settings, both under _Web → LangX (RevenueCat
      Billing) → Billing_, set on 5 September 2026. **Renewal emails**: the
      "upcoming yearly renewal" notice is on, which is what several
      jurisdictions expect for an annual subscription; the other two stay off
      because neither applies — our free trial is seven days, not the "longer
      than 1 month" those cover, and there are no introductory offers.
      **Invoice footer**: "LangX is operated by New Chapter Technology LLC,
      Wyoming, USA." The registered name in the Wyoming Articles of
      Organization is _New Chapter Technology Limited Liability Company_; the
      footer uses the everyday short form
- [x] **Retired with the single plan — delete the Fluent ↔ Polyglot rules.**
      Gone: the web app had no subscription-change rules on 28 November 2026.
      What follows is kept as the record of what was set up.
      **Define the upgrade paths, or the web cannot upgrade at all.** A web
      subscriber changes plan in RevenueCat's portal — the paywall's "Change
      plan" button opens it — and the portal only offers a move between two
      products when a path is defined: RevenueCat → Product Catalog →
      Products → **Subscription changes → Edit**, per source product. Needed:
      each Fluent web product may upgrade to both Polyglot web products, and
      each Polyglot product may downgrade to both Fluent ones. An upgrade
      takes effect at once, charges the new price in full and refunds the
      unused part of the old plan; a downgrade waits for the cycle to end and
      refunds nothing. Checked against RevenueCat's docs on 6 September 2026;
      whether the paths are set is only visible in the dashboard
- [ ] Buy once on `app.langx.io` with a real card, then check `subscriptions`
      for the event (`store: "rc_billing"`), the tier on the profile, and that
      Settings' _Manage subscription_ row opens RevenueCat's portal. The Test
      Store has no portal, so that row is the one thing a `test_` key cannot
      rehearse — `docs/billing-testing.md` → _The web checkout, without Stripe_
      covers everything it can. Deliberately not done on 28 November 2026.
      Real customers had started web trials by then, but every live charge
      was declined by the card's bank (`insufficient_funds`, `do_not_honor`),
      so no successful web payment has yet exercised this path end to end

## Migration cutover

Storage first. Steps 2 and 3 copy media into our bucket and write its public
URL into the staged records, so `STORAGE_*` has to be final — not just set —
before either runs.

- [x] Bucket created and verified on 2 September 2026: Backblaze B2
      `langx-media`, `allPublic`, region `eu-central-003`, in the same account
      as v1's `langxapp` (Appwrite's encrypted store, 8,236 objects — leave it
      alone, the ETL reads it through Appwrite). One CORS rule for
      `app.langx.io` and the local Expo origins. The key is scoped to this
      bucket only. Presign → PUT → public GET → delete → 404 passed from the
      local `.env`. `docs/self-host.md` → Storage has the commands.
      **Production only**: local development uses the separate
      `langx-media-dev` bucket (same region, localhost-only CORS, its own
      key), which is what `.env` points at — so nothing tested on a laptop
      can land next to migrated user media
      All six `STORAGE_*` secrets, `STORAGE_PUBLIC_BASE_URL` included, are set on
      `langx-api`, and the profile ETL has already written media URLs into
      production's staged records — so the public base URL is decided and
      permanent. See the self-host doc for why it cannot change now.

**Steps 1–6 ran against production before the Appwrite shutdown.** Verified
on 6 September 2026 from what they left behind, with
`scripts/inspect-migration-state.ts` (read-only): 3,418 handle reservations,
3,164 staged profiles (272 with copied avatars), 182,016 staged messages,
3,955 `user` rows against 35 live profiles, and not one `learning.level`
outside the four-tier scale in either collection. So the reservation,
profile, message and level ETLs and the precreate step are done, the
attachments are out of Appwrite Storage, and the powered-off v1 server is
not needed again for any of them. What each step was, for a re-run:

1. Reservation ETL: `tsx scripts/migrate-appwrite.ts --apply`.
2. Profile ETL: `tsx scripts/migrate-profiles.ts --apply` (needs `STORAGE_*`
   for the media step).
3. Message ETL: `tsx scripts/migrate-messages.ts --apply`. It stages v1's
   chat history _and copies the attachments out of Appwrite Storage_, which
   are encrypted at rest and readable only through Appwrite's own API — the
   one step that could never have run after the shutdown.
4. All three are idempotent. The profile ETL skips anything a v2 user has
   already restored; the message ETL skips attachments it has already copied
   and rooms already imported into a live conversation.
5. Level conversion: `tsx scripts/migrate-levels.ts --apply`, after the
   profile ETL, rewriting `learning[].level` from CEFR to the four-tier scale.
6. Precreate: `tsx --env-file=../../.env --env-file=../../.env.prod scripts/precreate-v1-users.ts --apply`,
   a verified, passwordless `user` row for every v1 Auth account — see
   `docs/decisions.md` → _Every v1 account has a v2 `user` row_. Also needed
   the live Appwrite, as the only source of the plaintext emails.
7. Verify a returning user's handle claim end to end before opening the gates.
8. Verify chat history too: restore two accounts that talked to each other in
   v1 and confirm the thread arrives with its photos and voice notes. A
   conversation is only imported once **both** sides are back, so testing with
   one account proves nothing.

## Release

**Both stores release to 100% of users, every time.** There is no stage to
widen, on either platform.

- **Play:** `eas submit` sends the bundle to the **internal testing** track
  (`track: internal`, `releaseStatus: completed`), where the Early Adopters
  list can install it within minutes, before any review. Going live is
  Play Console → Internal testing → **Promote release → Production**, which
  sends that same bundle to review and then to everyone, with no rollout
  stage. It cannot be a second `eas submit`: Play refuses a version code it
  has already been given.
- **iOS:** the version page's **Phased Release for App Store Automatic
  Updates** must read _Release update to all users immediately_. This is the
  one that needs an eye: it is a per-version radio in App Store Connect, not a
  repo setting, so it is checked when the version is prepared rather than
  configured once.

What a stage would have bought is written below, and is bought instead by
watching after the fact.

- Watch crash-free sessions. The `minSdk` bump means some v1 devices will stop
  receiving updates — check the install base's OS distribution first so that is
  a decision, not a surprise.

## The 16 KB page size requirement

Android's deadline was **31 May 2026 — already passed**. Expo SDK 57 / RN 0.86
handle this, but any third-party native library that has not been rebuilt for
16 KB pages will fail on newer devices. Verify with a real device or emulator
image configured for 16 KB. A full release has no stage to catch it, so it has
to be checked on a device before the submission rather than after.

## Location changes both privacy forms

Nearby (then Polyglot, now Pro) added the app's first location permission, so two answers that
were "no" had to become "yes". **Both consoles were read back box by box on
20 September 2026 and already carry every answer below**, so this section is now
a record rather than a task; the sentence that used to stand here, calling two
live answers false, was itself out of date. The box-by-box version is
[`store/privacy-forms-checklist.md`](store/privacy-forms-checklist.md), which
notes which answers were verified and the one that deliberately reads "no".
Open it next to the Console rather than trusting either page:

- [ ] Play Data Safety → **Location → Approximate location**: collected, not
      shared, optional, purpose "App functionality". **Precise location stays
      unchecked** — the client asks the OS for its lowest accuracy and the
      server rounds to ~1 km before storing, so there is no precise data to
      declare
- [ ] Apple App Privacy → **Location → Coarse Location**, linked to the user,
      purpose "App Functionality". Precise Location stays unchecked
- [ ] The privacy policy has to describe it: what is stored, that it is
      optional, that it is rounded, and that other users see only a bucketed
      distance. `docs/store/privacy-data-safety.md` is the source text
- [ ] Play → **Target audience and content**: tick **16–17** and **18 and
      over**, nothing younger. The minimum age went from 18 to 16 in September
      2026 and the declaration still says 18+ until somebody changes it. The
      content rating (Teen / Apple 13+) does not need resubmitting

The permission itself is **when-in-use only** and declared in
`app.config.ts`. Nothing here needs a background-location declaration, and
adding one later would reopen both forms and, on Android, require a separate
Play review.

## Content that must ship with the release

See `docs/legal/promise-change.md`. In short: the homepage's "free forever"
claim, the token's retirement, the Terms, the privacy policy, and both store
listings all need updating, and the release notes must tell returning users to
sign up again to claim their username. Their old passwords could not be
migrated; without that line, the first thing a returning user meets is a login
that rejects them.

## Retiring the v1 API (`langx/api`) — after the rollout, not before

`langx/api` is v1's Express + Appwrite API that answered on `api.langx.io`.
Nothing has been committed to it since June 2024 and `REPO_MAP.md` files it
under archive, so it reads as dead. It was not: it served production traffic
for three callers. **On 3 September 2026 `api.langx.io` was repointed at v2
before this list was worked through.** Two of the callers have since been
moved to v2's `/public/newsletter` and `/public/leaderboard/token` (#1080),
but as of the same day `api.langx.io` sends no `Access-Control-Allow-Origin`
for `langx.io` or `token.langx.io` — only `app.langx.io` is in
`TRUSTED_ORIGINS` — so in a browser both still fail until that is fixed. The
v0.15 install base has no replacement for `/api/update`. The list still
stands — as repair work, not as a schedule for the repoint.

| Caller                                                                        | Endpoint                                      |
| ----------------------------------------------------------------------------- | --------------------------------------------- |
| v0.15 on the stores (`langx-angular`, `src/environments/environment.prod.ts`) | `https://api.langx.io/` — all of v1           |
| `website/src/lib/components/molecules/NewsletterForm.svelte`                  | `/api/mail` — the newsletter form on langx.io |
| `token-website/js/leaderboard-token.js`                                       | `/api/leaderboard/token`                      |

It also answered `/api/update`, driven by `ANDROID_VERSION`,
`ANDROID_MAINTENANCE`, `IOS_*` and `WEB_*` in its `.env` (env only — a version
bump needed no commit). That endpoint was the **only channel that could tell a
v1 install to update or that the service is down**, and v1 installs are exactly
the users this release exists to migrate. Its fourth flag,
`COPILOT_MAINTENANCE`, had no caller left in `copilot/` and blocked nothing.

Archiving the GitHub repo does not stop the deploy — archiving is a read-only
flag — but it does declare dead a service the shipped app still depends on and
leaves nobody able to push a fix to it. Do these first, in order:

- [x] Move the newsletter form off `/api/mail`. Done 3 September 2026:
      `POST /public/newsletter` in `apps/api/src/routes/public.ts`
      (langx/langx#1080) puts the address on the Resend audience named by
      `RESEND_AUDIENCE_ID` — already a Fly secret — and answers v1's
      `{ status: 'ok' }` so the form did not have to change shape. The form
      posts there on `website`'s `main` (langx/website#132, deployed) and on
      `redesign/v3-mobile-language`, which had branched off before the fix.
      v1's SendGrid list is not migrated; the addresses on it stay there
- [x] Point `token-website`'s leaderboard at v2. Done the same day:
      `GET /public/leaderboard/token` (langx/langx#1080) serves the all-time
      top ten as `{ period, entries: [{ rank, handle, displayName, tokens }] }`
      — no `userId`, `streak` or viewer fields, so the open internet sees
      less than a guest in the app does — and `js/leaderboard-token.js`
      reads that shape (langx/token-website#21, deployed). The board is empty
      until the migration ETL loads all-time aggregates into production
- [x] Ship the CORS change (`fix/public-cors`, merged 3 September 2026).
      Until it deployed **both pages were broken in a browser**: the API
      answered `/public/*` without `Access-Control-Allow-Origin` for
      `langx.io` or `token.langx.io`, since `TRUSTED_ORIGINS` names only the
      web build. curl saw a 200; the page saw "No 'Access-Control-Allow-Origin'
      header is present" and an empty board (checked on token.langx.io the
      same day). After any deploy that touches CORS, verify with the command
      under this list — the header, not the status
- [x] Every v2 client takes its version and maintenance flags from
      `GET /app-config` and `middleware/maintenance.ts`: `AppGate` renders the
      maintenance and update-required screens from that response, and
      `routes/appConfig.test.ts` covers both the route and the gate
- [x] ~~Let the v0.15 install base drain far enough that losing `/api/update`
      strands nobody~~ — overtaken. The repoint on 3 September 2026 took
      `/api/update` down with it, so a v0.15 install can no longer be told to
      update or that the service is down; the store listings and a forced
      minimum version in the stores are the only levers left. The
      install-base numbers under **Release** still decide `minSdk`
- [ ] ~~Only then repoint `api.langx.io`~~ (done 3 September 2026), then stop
      the v1 deploy and archive the repo

The check that would have caught the CORS gap on deploy day — the status code
says nothing, only the header does:

```bash
curl -sI -H 'Origin: https://token.langx.io' https://api.langx.io/public/leaderboard/token | grep -i access-control-allow-origin   # must print *
```

`/api/update` stopped answering with the repoint. Nothing in v2 replaces it
for a v1 client — `/app-config` speaks to v2 installs only — which is why the
migration campaign, not this endpoint, is now what reaches the user who never
updates.

One unknown to resolve before pulling it down — where it actually runs.
`netlify.toml` says Netlify (with `npm run start` as the build command) while
`README.md` documents `pm2` on a VM. Find the live one before assuming a
disabled Netlify site is the whole shutdown.
