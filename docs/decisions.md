# Decision log

What was built, in what order, and every place implementation contradicted the
plan. The design itself is in [`architecture.md`](./architecture.md).

Each note exists because someone later will look at the code and wonder why it
is shaped that way. Several of them record a plan that turned out to be wrong.

## Phases

| #   | Output                                                                                                                             | Done when                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Play signing key check · monorepo, `shared`, TS/lint/CI, Atlas, `ensureIndexes()`, `/health`, `.env.example`, BSD-3 + CONTRIBUTING | **Done** — `pnpm dev` brings up API + iOS + web together                                                                                                                                                                                                         |
| 1   | Better Auth (server + Expo client + `apiFetch`) — email/password + Google + Apple                                                  | **Done**, verified end to end in a real browser: sign-up → email link → session → sign-out → sign-in. Google/Apple not tested with real credentials                                                                                                              |
| 2   | The ETL's **reservation step** + `profiles` + onboarding + username claim + avatar upload                                          | **Done** — 14 API tests; ETL dry run against real Appwrite data (3479 profiles → 3401 reservation candidates)                                                                                                                                                    |
| 3   | Discovery aggregation + list + free filters                                                                                        | **Done** — 20 tests; `explain('executionStats')` confirms IXSCAN, no COLLSCAN. Distance/city deliberately deferred (see note)                                                                                                                                    |
| 4   | Starting a conversation: `POST /conversations` — no match gate, quota decrement + `pairKey` lock                                   | **Done** — 11 tests: 10 concurrent first-message attempts on free → exactly 5 succeed; 10/10 on Pro; a second conversation for the same pair is refused with `CONVERSATION_EXISTS`                                                                               |
| 5   | Chat: Socket.io over phase 4's conversations + history + read/typing + corrections                                                 | **Done** — 15 tests (5 REST + 10 real Socket.io connections): message delivery between two live WebSockets measured **under 1s**; history survives a disconnect                                                                                                  |
| 6   | Translation service + cache + daily counters                                                                                       | **Done** — 11 tests: second request for the same text is served from cache, free tier hits `QUOTA_EXCEEDED` after 20, cache hits cost no quota                                                                                                                   |
| 7   | RevenueCat + paywall + webhook + entitlement + quota + Pro filters                                                                 | **Done, three tiers** (17 tests). Client SDK, purchase and restore are wired against RevenueCat's Test Store; real-store receipts, proration and review still wait on the store prerequisites (see note)                                                         |
| 8   | Streak + token ledger + direct awards + `tokenAggregates`                                                                          | **Done** — 13 tests: 10 concurrent replays of the same message leave one ledger row; streaks advance and reset on the local day; a milestone pays once                                                                                                           |
| 9   | Daily pool + 4 leaderboards + sinks                                                                                                | **Done** — 18 tests plus live verification: the pool ran twice (once with the lock, once with the lock deleted) and total token stayed at 1054                                                                                                                   |
| 10  | `profileViews` + incognito, push, block/report, **account deletion + export**                                                      | **Server done** — 18 tests: a blocked user disappears from discovery, the chat list, the leaderboard and their profile (404, not 403) at once; a deleted account is invisible immediately, still recoverable on day 29, and gone from every collection on day 31 |
| —   | **Client screens** — onboarding, discovery, chat, leaderboard, profile, paywall, settings                                          | **Done** — the plan did not list this as a phase, but MVP items 2/3/4/5/12 all depend on it and only phase 1's auth screens existed                                                                                                                              |
| 11  | The ETL's profile + avatar + **gallery** step                                                                                      | **Code done, media step waiting on credentials** — 13 mapping tests; live dry run: 3479 documents → 3150 stageable                                                                                                                                               |
| 12  | EAS build, store identity, **API deploy**, web deploy, Sentry, `docs/self-host.md`                                                 | **What can be done from code is done** — keystore inheritance, EAS credentials and real submission need console access. The API deploy is a committed `Dockerfile` + `fly.toml`, verified by running the image; `fly launch` itself needs an account             |
| 13  | Promise update + privacy forms + staged rollout                                                                                    | **Copy written, not published** — publishing needs langx.io and console access                                                                                                                                                                                   |

## Phase 1 — the age gate moved to phase 2

The original criterion was "a 17-year-old's sign-up is refused server-side" in
phase 1. That turned out to be architecturally the wrong place: sign-up via
Google or Apple has **no `birthDate` field at all**, so a check inside Better
Auth's own `signUp` step would only ever cover the email/password path. The
right place is where the plan's own "Auth and age gate" section already said —
before `profiles` is written, in phase 2's onboarding, which is the single
choke point for all three sign-up paths.

## Phase 1 — an upstream bug

`@better-auth/mongo-adapter@1.7.1`'s transaction wrapper calls
`abortTransaction()` even when `commitTransaction()` itself failed, and that
second call throws "Cannot call abortTransaction after calling
commitTransaction". It surfaces on the **first write** to a fresh database's
`user`/`account` collections, racing Better Auth's own lazy
`ensureModelIndexes()` — MongoDB's known transient "catalog changes, please
retry", which the adapter does not retry.

Impact: the genuine first sign-up in production could have returned a 500.
`apps/api/src/auth/warmUp.ts` absorbs it at boot with a single throwaway
account, verified against a completely fresh database. Reporting it upstream is
separate work.

## Phase 1 — the `useSession()` + `Stack.Protected` trap

The root layout replaced the whole `<Stack>` with a spinner while `isPending`.
But Better Auth's `useSession()` triggers a background refetch after **every**
auth operation, not just the first load, and that flips `isPending` back to
true. The result: a screen reached by `router.replace()` (`check-email` after
sign-up) vanished during the refetch's unmount/remount and the navigator fell
back to its default route.

Caught in a live browser test. The fix is to show the spinner only before the
**first** resolution and never unmount `<Stack>` on later `isPending` flickers.

## Phase 3 — distance/city filter deliberately deferred

The plan says `$geoNear` must be the pipeline's first stage (a MongoDB
constraint). But discovery's core `$match` filters mutual language fit by
reading two separate array indexes, and both cannot be first — one invalidates
the other. Solving it properly means either combining two pipelines
(`$unionWith`, or two queries and an intersection) or demoting the language
filter when distance is on. That is a real design decision, outside phase 3's
scope, and untestable before Pro entitlement was real. The other Pro filters
are simple `$match` additions and shipped immediately.

**Resolved — see the next entry.** It shipped as a Pro+ _sort_, not a Pro
filter, and the way out of the first-stage constraint was simpler than either
option above.

## Nearby — `$geoNear` takes the match as an argument

Two stages could not both be first, so only one is: `$geoNear` accepts the
whole mutual-fit `$match` as its own `query` field and applies it internally.
Nothing is dropped and nothing is unioned.

What is really traded is **which index drives the query**. The 2dsphere index
selects the candidates and the language arrays are filtered over that
already-narrowed set, rather than the language indexes narrowing first. That is
the "demote the language filter" option, and `maxDistance` used to be what kept
the demoted set small — see the next entry for why it no longer runs on every
request, and what that costs.

Three consequences worth knowing before changing any of it:

- **Opt-in enforces itself.** A 2dsphere index holds entries only for documents
  that carry the field, so a profile with no `location` is not a candidate.
  There is no "is sharing" filter anywhere, and clearing a location is
  `$unset`, never a flag — anything less would leave someone findable after
  they asked not to be.
- **Pagination is offset, and here that is correctness rather than a
  tradeoff.** Coordinates are rounded onto a ~1 km grid before storage, so
  everyone in a cell is at _exactly_ the same distance. A keyset cursor over
  distance (`$geoNear` even offers `minDistance` for it) either repeats a whole
  cell, skips one, or never terminates. Ties are the normal case here, not the
  rare one.
- **Precision is given away twice, deliberately.** Coordinates are coarsened on
  write, and the distance is bucketed on read. The first is not enough on its
  own: a distance is a circle, and an attacker who can move reads three circles
  and intersects them into something far tighter than the grid cell. Bucketing
  makes every position in a band report the same number, which is what breaks
  that.

Sharing a location is free on every tier while sorting by it is Pro+. A
paid-only pool would have contained nobody on the day it shipped, and the
people worth finding nearby are mostly not the people paying to look.

Which is why the Nearby chip **stores** the fix on a free account too, before
it opens the paywall. It used to raise the OS dialog and discard the answer,
which quietly made the pool paid-only after all: no `location`, no row in the
2dsphere index, and so no appearance in any subscriber's list. The prompt the
person answered already names what sharing means — a rough distance, never a
point — and the Settings switch is still the way back off.

### The radius belongs to the searcher, not to the sort

Nearby shipped with a 500 km cap on every request and three chips above the
results to move it. Both are gone: the sort is an **ordering** — nearest first,
outwards, until the page is full — and `radiusKm` is an optional filter next to
age and country, "any" by default.

The cap was defended on two grounds and neither survives contact with a real
account. That a result 3,000 km away "is not nearby, it is just the nearest" is
an argument about the word: someone who opens a list sorted by distance wants
the nearest people there are, and the honest thing to do with a small pool is
to show it in order, not to stop at a line they cannot see. And a wall drawn
for them reads as an empty app — the same blank screen a user in a quiet city
got, with no way to tell "nobody near you" from "nobody at all". A border is
not a cut-off either: the next town over can be another country.

The other ground was real and is now a known cost. Unbounded, `$geoNear` walks
the index outward until the page is full, so a rare language pair can pull most
of the 2dsphere index to find twenty people — which is precisely the search
that used to come back empty. Common pairs stop within a few rings. If
discovery ever becomes the bottleneck, this is the first thing to measure, and
a wide internal ceiling (well past any radius a person would choose) is the
cheapest lever.

Two things follow for the client. `bucketDistanceKm`'s fallback past the last
edge is now the normal case rather than dead code, and `formatDistance` words
it `500+ km away` — a floor, not a measured value. And the empty state splits
in two: with a radius, "nobody within {radius} km" and a wider one to try;
without, the one thing that still narrows this list and no other — it can only
show people who turned location sharing on.

## Phase 4 — quota decrement is one atomic `findOneAndUpdate`

Count-then-write overruns the quota under concurrency; the plan predicted that.
The actual solution: the `findOneAndUpdate`'s **filter** uses `$expr` to
recompute the in-window count from the document's current state, and the
**update** prunes and conditionally appends in the same pipeline. Because the
two are one atomic operation, MongoDB's document-level write ordering resolves
the race by itself — no lock, no transaction. Verified with 10 concurrent
requests: exactly `limit` of them come back `consumed: true`.

## Phase 4 — `CONVERSATION_EXISTS` has two layers

> **Amended 18 October 2026 — see _A hello to a newcomer is free, behind a switch_ below.**

`POST /conversations` first does a cheap `pairKey` pre-check, so a client
retrying against an existing conversation is refused without spending quota,
then relies on the real unique index for the genuine race (both sides sending a
first message at the same instant). The loser of that rare race does not get
their quota slot refunded — not worth an extra round-trip on every request.

## A hello to a newcomer is free, behind a switch

**18 October 2026.** Bold move M3's newcomer hello (D12f), which Behic agreed
to on 18 October, built switched off: `flags.newcomerHello` in `appConfig`,
default false, thrown with `scripts/maintenance.ts flag newcomerHello true`.
Off, every first message counts exactly as the two entries above say. On, it
changes what they count: not every first message is one of the five new
chats.

A newcomer's first week is decided by whether anybody writes to them, and the
person most likely to write to a stranger is the one who has already spent
the day's allowance doing it. So the first message somebody sends to an
account in its first `NEWCOMER_HELLO_RULES.newForDays` (7) does not count
against their `initiationsPer24h`.

**What has to be true, all of it:**

- **Once per recipient, per sender.** The conversation's `pairKey` already
  allows one, and the claim below checks it again on its own record.
- **At most `NEWCOMER_HELLO_RULES.perSenderPer24h` (3) a rolling day.** An
  abuse ceiling, not an allowance: past it a hello to a newcomer counts like
  any other first message, so the ceiling never refuses anything by itself.
- **Adults at both ends**, by the exact birthday (`isAdult`), the rule the
  "New on LangX" strip keeps: never for a 16- or 17-year-old recipient, never
  from one. A minor's first messages count exactly as they always have.
- **Never a guest**, at either end.
- **The recipient is findable**: discoverable today, not suspended, not
  deleting, not taking only people they already talk to. Every refusal
  `startConversation` makes — a block either way, a suspension, a thread that
  exists, "only people I talk to" — is made before the hello is asked, so it
  only ever decides which bucket pays for a start that was already allowed.
- **A finite allowance.** Pro's `initiationsPer24h` is null; there is nothing
  to spare there and nothing is written.

**One conditional write, in the function that charges today.**
`profiles.newcomerHellos` holds `{ to, at }` per hello, and a single
`findOneAndUpdate` on the sender's profile appends one only if its filter
still sees room under the ceiling and no entry for this recipient — the
decrement entry above, with two conditions instead of one. The same write
prunes what is older than a newcomer can be, so the array holds at most a
week of the ceiling. No collection, no index. It lives in `startConversation`,
which is the only way a conversation starts: there is no socket path, and the
official accounts' `deliverOfficialMessage` never comes through it.

**A failed start gives the hello back**, the exact entry by recipient and
instant. That is the one thing this changes about the entry above: the
new-chat slot a lost race spends stays spent, as before, but a free hello does
not, because the ceiling is small enough that one lost is a real share of it.
What stays as it was: two starts racing to the same newcomer give the hello to
one, and the other pays a new chat and then loses the pair race — the cost
the entry above already accepts.

**The app is told, not asked.** `GET /profiles/:id` carries `freeHello: true`
when a first message from this viewer would be one, computed by the same pure
check the charge uses, and the "say hello" screen draws one line above the
composer: "New on LangX — this hello won’t count toward your new chats." A
refusal still opens the paywall, so a stale hint costs nothing but the line.
Old builds drop the field; their hello simply goes through where it would have
opened the paywall.

**The website stays true.** "5 new conversations a day" is what the free plan
gives, and with the switch on it still gives that; a sentence that calls 5 a
cap becomes inexact the day the switch is thrown, and the PR that built this
lists them. One of them is the Terms (§5 lists "starting new conversations: 5
per rolling 24 hours" as a free-plan limit), so throwing the switch is also a
decision about that sentence.

Reverting is the switch. Deleting it is the flag, `chat/newcomerHello.ts` and
its call in `startConversation`, the profile route's `freeHello` and the line
on `chat/new`; `newcomerHellos` can be unset.

## Phase 5 — one room per user, not per conversation

Each participant joins only their own `user:<id>` room; there is no "join this
conversation" handshake. A 1-1 chat has exactly two participants, both known
from the conversation document, so a `conversation:<id>` room bought nothing
and added a step the client could forget.

## Phase 5 — socket handshake auth, the same solution as `apiFetch`

A browser attaches the session cookie to the WebSocket handshake
automatically; React Native has no cookie jar, so the client passes the value
through `socket.handshake.auth.cookie` — the `auth` payload, part of the CONNECT
packet, because native cannot set custom headers on this transport. The server
accepts both.

## Phase 5 — `assertConversationAccess` is the single source of truth

Both the REST endpoints and every socket event call the same function:
participant check plus a **live** block check on every call, not just when the
conversation was created. The plan asked for this as "socket events pass
through the same guards".

## Phase 6 — quota logic generalised from phase 4, not rewritten

`consumeInitiationQuota` was written for one bucket. When translation needed
the same atomic `$expr` + pipeline pattern, the function moved to
`lib/quota.ts` as `consumeQuota(db, userId, tier, kind)`. `corrections` is
deliberately not part of that type: it is `null` on both tiers, so there is
nothing to track.

## Phase 6 — a cache hit costs no quota, a miss does

`translateText` checks the cache first and only charges quota on a **miss**. If
two concurrent requests miss on the same new text, both spend a slot and both
call the provider; the second cache write is a silent no-op via `$setOnInsert`.
Same category as phase 4's accepted double-spend race — no lock was added.

## Phase 7 — a real sandbox purchase is not yet possible, deliberately

Phase 7's own prerequisites (paid apps agreement, bank and tax details,
subscription group setup, RevenueCat account) are a business process taking
days, and none of it can be done from code. So the **entire** server side was
written and tested with real code — webhook handling, idempotency, entitlement
updates, `POST /billing/refresh` reconciliation — but the end-to-end "buy in
sandbox → Pro turns on" flow was verified with fake RevenueCat events and a
fake client.

The mobile paywall's SDK integration was deliberately not written either:
without real API keys it would be a skeleton that cannot work, which is worse
than a screen that states the offer honestly and says purchasing is not yet
enabled.

## Phase 7 — `effectiveTier()` closed a real gap in phases 3/4/6

The plan said "if `expiresAt` has passed, the guard refuses", but phases 3, 4
and 6 read `profile.entitlement.tier` directly. A subscription that had expired
without its `EXPIRATION` webhook being processed — webhook delivery is not
guaranteed — would have kept granting Pro indefinitely.
`effectiveTier(profile)` returns `'free'` when `tier === 'pro'` but `expiresAt`
has passed, and all five call sites were redirected to it.

## Phase 7 — webhook idempotency, the same pattern as phases 4 and 6

RevenueCat retries an event until it gets a 2xx. `subscriptions.eventId`'s
unique index is the single source of truth: insert first, and treat a duplicate
key as "already processed". The same "insert first, read the duplicate key as a
meaningful signal" family as phase 4's `pairKey` and phase 2's `handle_unique`.

## Phase 8 — token caps run on the UTC day; only the streak is local

`TokenRules.caps` originally said "local day". That is exploitable. A cap is a
ceiling on ledger rows, and ledger rows sit in UTC day/week/month buckets — if
the cap reset on the local day, moving the clock east would open a second cap
window **inside the same UTC day** and both awards would land in the same
leaderboard bucket. That is precisely the "farm a period twice by flying east"
exploit `periods.ts` warns about.

So: caps and `dailyActivity` are UTC, **only** the streak is local. As a second
line of defence, `updateProfile` rate-limits timezone changes to once every 7
days; writing the same zone is never blocked.

One later refinement, and it does not touch any of the above. The profile's
weekly chart used to be UTC on both counts, which meant it turned over at 17:00
in Vancouver: at eight in the evening the column drawn as "today" was already
tomorrow's letter, next to a streak tile that was still on the right day. The
chart is now the subject's own week — which seven days, from `localDayKey`, and
what is in each one, from `perLocalDay`.

`perLocalDay` is the part worth knowing about. The document is still one per
user per UTC day, `_id` and all; inside it, the same write also tallies the two
counters the chart draws against the local day the actor was living in. At most
two keys, since one UTC day covers at most two local days. Nothing above is
weakened: the caps and the pool read the whole-day counters, which stay whole,
and a timezone change re-labels future increments rather than re-opening
anything. The zone costs no query — every `recordActivity` call site already
holds the actor's profile.

Two consequences, both deliberate. `summary.week` and `summary.today` now
disagree in the evening west of UTC, because the first is the reader's day and
the second is the pool's; they are on different screens. And a document written
before `perLocalDay` existed has no split, so the read draws the part its split
does not account for under the document's own UTC day — a remainder rather than
an either/or, which is what makes a document written across the deploy come out
once and whole. It is identically zero for everything written since.

The `/viewers` week went a shorter distance, because there is less there than
the name suggests: nothing draws those per-day numbers. The screen renders one
sentence, "N people in the last week", and the day array only survives as a sum
for an API version that did not send the sentence. So its buckets stay on the
stored UTC `day` — its rows are deduped on `{viewer, viewed, day}`, and moving
that key to buy accuracy in a number nobody reads is not a trade.

What did move is the sentence's boundary. `weekWindow` now returns two cuts at
the start of the oldest day: `utcFrom`, UTC midnight of the first key, which is
what grouping by a UTC `day` needs; and `localFrom`, the instant that day
actually began where the person is, which is what a `lastViewedAt` filter
needs. `peopleInWeek` had been using the first and so began the week seven
hours early in Vancouver. The two are allowed to disagree at the oldest edge,
and a test says so, because unifying them would empty half of the oldest
bucket to fix a bucket nothing draws.

`localDayStart` in `packages/shared/src/periods.ts` is the piece that was
missing — `localDayKey` backwards. The naive `new Date(\`${key}T00:00:00Z\`)`
is the UTC day's start, and the difference is the whole bug.

## Phase 8 — ledger first, aggregates second; the order cannot be reversed

`awardTokens` does two writes: the `tokenLedger` insert, where the unique
`{userId, kind, refId}` index decides atomically and cluster-wide whether this
award has already been paid (a duplicate key is not an error, it is the answer
"yes"), and then the `$inc` on four period aggregates.

A crash between the two leaves an aggregate **under**-counted, recoverable from
the append-only ledger. Crashing in the reverse order would **pay twice** on
retry, which is not recoverable. `amount <= 0` writes nothing at all — a
message that hit its cap should leave no trace, not a row worth zero.

## Phase 8 — the award path is deliberately not swallowed

`awardForSend` runs after the message is written and does not suppress errors.
The only expected failure is a duplicate award, which `awardTokens` already answers
with a no-op; everything else means the database is unreachable, in which case
the message insert in front of it would have failed too. Catching silently
would trade a loud, recoverable error for a quiet drift in everyone's balance.

## Phase 8 — the reciprocity bonus pays both sides

There is no separate "mutual" kind in `TOKEN_KINDS`, and adding one would change
the ledger's schema. Instead the `refId` carries a `mutual:` prefix — it cannot
collide with a message id, and the unique index means it is paid once per
person per conversation. The trigger is the **transition** of `bothSpoke`, not
its state, because `bothSpoke` stays true forever once set.

## Phase 8 — `stats.lastActiveAt` was a real gap

Phase 3's discovery reads `stats.lastActiveAt` for its "online" filter and its
`active` sort, but **nothing wrote to it** after onboarding — the filter could
never match anyone. Since sending a message is already the action that
advances the streak, `awardForSend` updates it in the same pass. Not scope
creep: a precondition for the query phase 3 had already written.

## Phase 9 — a self-healing catch-up loop instead of a cron

A cron expression fires at one instant. If the process happens to be down,
restarting or mid-deploy at that instant, the day is never paid and nothing
notices. Instead the scheduler asks a question every 15 minutes: "is there a
closed day with no `jobRuns` row?" A missed window heals on the next tick, a
redeploy costs nothing, running several API instances is safe (the unique
`{job, periodKey}` decides ownership), and a process that was down all weekend
pays those days on its return.

The schedulers start in `index.ts`, not `buildApp`, so tests never have timers
running behind them.

## Phase 9 — two independent double-payment defences, both proven live

1. The `jobRuns` lock: whoever inserts the day owns it; a duplicate key means
   someone else has it.
2. Every award carries `kind: 'dailyPool'` + `refId: <day>`, so even with the
   lock bypassed entirely the ledger's unique index refuses the second payment.

Verified live: first a restart with the lock in place (no work done), then the
lock was **deleted** and the process restarted — the job ran, saw `active: 2`,
wrote `paid: 0`, and total token stayed at 1054. The lock avoids the work; the
ledger guarantees the outcome.

## Phase 9 — spending does not touch `tokenAggregates`

With a single counter, buying a 500 tokens frame would drop the buyer down every
leaderboard — engaging with the gamification would penalise you in it. So:
**earned** token (`tokenAggregates`, never decremented, what the table ranks) and
**balance** (`earned − profiles.tokenSpent`, what a purchase draws on). Spends are
recorded in the ledger with a negative amount for audit but never touch the
aggregates.

Race safety copies `consumeQuota`: one atomic `findOneAndUpdate` whose filter
re-checks affordability against the document about to be written. `earned` is
read first and passed as a literal, which is safe in exactly one direction and
that is the direction needed — it can only grow while we work, so a stale read
under-states the balance and at worst refuses a purchase the user can retry. It
can never let one through they could not afford.

## Phase 9 — the streak freeze is a real mechanic

A purchased freeze is banked on `profiles.streakFreezes`;
`recordQualifyingAction` spends one to bridge **exactly one** missed day rather
than resetting. Wider gaps are not for sale — a stockpile papering over a week
away would empty the streak of the meaning that brings people back. Banking is
capped at 2. If the streak write loses its race, the spent freeze is refunded:
it bridged nothing.

## Streaks decay, one day late

`streak.current` was only ever written forwards: `advance` credits a day, and
the reset to 1 happened lazily, on the person's _next_ action. For the person
who left, that action never came. So a 40 from March sat on a public profile
all summer, and — worse — the evening reminder's predicate was "`current >= 1`
and nothing today", which is a description of every account that ever sent one
message and stopped. Each of them was told to keep it going, every evening, in
their own language, for as long as the account existed. The per-day dedupe
ledger made that tidy rather than impossible.

Two predicates now, in `periods.ts`, and they are deliberately not the same
line:

- `streakSavable` — yesterday counted, or the day before did and a banked
  freeze can bridge the gap. This is what the push and the digest section ask.
  Inactivity disqualifies.
- `streakLapsed` — the last qualified day is three or more local days back.
  This is where `runStreakDecayPass`, on the reminder's half-hourly clock,
  resets `current` to 0. Not two days: a freeze bridges exactly one missed day,
  and the pass must not be the thing that wastes a freeze somebody paid for;
  and the streak-repair offer is still being evaluated on that day east of
  UTC+8. `longest` is history and is never touched.

The cost of the gap is one evening on which a freeze-less dead streak still
shows its old number on a profile. The leaderboard already filtered for
liveness (it says so in `streakLeaderboard.ts`); the reminder never had.

## Phase 9 — competition ranking, and not by preference

Equal token shares a rank and the next distinct score skips (1, 2, 2, 4).
Positional ranking (index + 1) would be simpler, but a user outside the page
learns their rank from `countDocuments({tokens: {$gt: mine}}) + 1`, and the two
would disagree: two people on the same score would be told different positions
depending on whether they made the page.

## Phase 9 — a deleted account vacates its rank rather than passing it on

A soft-deleted profile keeps its aggregate row (the ledger is append-only) but
does not appear in the table. It still occupies its rank position, so nobody is
promoted by someone else deleting their account.

`getLeaderboard` also reads profile fields defensively: a single document
missing `streak` — an ETL-imported row, a partially written record — could take
a global endpoint to a 500 for every user. A test caught it.

## Phase 9 — the pool under-distributes in a small population, correctly

`maxShareOfPool` is 5%, so distributing the whole pool needs at least 20 active
users; in a live test two users took 500 each from what was then a 10,000 pool.
The pool has since been halved to 5,000 — the same two users would take 250 each
now, and the headcount the cap needs is unchanged, because it is the fraction
that sets it and the fraction did not move. That is what
the first days after launch will look like. The alternative — redistributing
the remainder when the cap binds — would hand a single active user the entire
pool, which is exactly what the cap exists to prevent.

## The pool pays at 04:00 UTC, and the app stops predicting it

Two changes to the same thing, made together because either one alone is worse
than both.

**The payout moved off midnight.** A day closed at 00:00 UTC and the next
scheduler tick paid it, which meant the deposit landed at whatever minute the
process happened to be at — and computed a number about everyone at exactly the
moment the day's last messages, the cap counters and any redeploy were still
settling. `TOKEN_RULES.pool.payoutHourUtc` is 4, and `newestPayableDay` holds a
closed day back until then. The 15-minute tick stays: a cron that fires once at
04:00 and finds the process restarting never pays that day at all, which is the
failure the self-healing loop was built against in the first place.

**The projected share is gone.** The token screen drew `+84 your share so far`
from the viewer's activity score over everyone's, live, recomputed on every
read. It was the single most compelling thing on the screen and it was a
promise the payout does not make. The denominator moves all day, so the number
falls while you do nothing; worse, it ignores the eligibility `runDailyPool`
applies at day close, so an account inside `accountAgeRampUpHours` — the first
24 hours, which is exactly when someone is most likely to be watching — would
see a share climb all evening and be credited zero. `tokenSummarySchema.pool`
now carries `activeToday` (a fact about today) and `lastPayout` (a number that
already happened), and `pool.totalScore` was removed rather than left unread,
since a field nothing consumes is the drift the shared package exists to
prevent.

What replaced it is `GET /me/tokens/history`: the ledger, a day at a time, with
a per-kind breakdown, so "how much of Saturday was the pool" is answerable
after the fact instead of guessed at beforehand. That question is the one the
projection was really trying to answer.

**The trap it exposed.** `awardTokens` stamps a row's `day` from the award
instant, and the pool's instant is `dayCloseAt(D)` — midnight _after_ D. So a
pool row for Saturday has always carried `day: Sunday`, with `refId: Saturday`.
Nothing read it per-day before, so nothing noticed. Both new readers date a
share by `refId` through the shared `earnedDayOf`; grouping on the raw `day`
would have filed every share one day late, against a date the user may have
been asleep for.

## Phase 10 — blocking goes through one helper

`blockedUserIds(db, viewerId)` returns everyone the viewer must not see (both
directions) in one query, and discovery, the chat list, the leaderboard,
profile viewing and "who viewed me" all go through it. Discovery previously did
this with its own two `distinct` queries. Rewriting the two-sided `$or` at each
call site is how one of them eventually gets it half right and a blocked user
reappears somewhere.

## Phase 10 — a blocked user's profile is 404, not 403

A 403 **confirms the account exists**, which is exactly what blocking must not
do. Starting a conversation with somebody who blocked you answers the same way,
with the 404 an account that does not exist gets; only your own block is named
`BLOCKED`, since you can undo it. For the same reason `POST /reports` does not echo `xpFrozen` back: whether
someone else's earning is suspended is not the reporter's business, and telling
them turns the threshold into a game to probe.

## Phase 10 — freezing token takes three distinct reporters, not three reports

If one person could freeze anyone by reporting them three times, everyone who
politely declined a conversation would be a target.
`distinct('reporterId')` closes that.

Freezing stops the **payout** only: the message still sends and
`dailyActivity` counters still move, so a human clearing the report can
reconcile what was withheld from a history that was never interrupted. (The
first implementation used an early `return` and stopped the counters too — the
comment and the code disagreed, and a test caught it.)

## Phase 10 — two id worlds, a silent trap (`lib/authId.ts`)

Better Auth's collections store ids as **ObjectId**; our domain collections
store the **string** form, because `profiles._id` _is_ the user id and
`tokenAggregates`'s `<userId>:<period>` and `dailyActivity`'s `<userId>:<day>` keys
only work with a string `_id`.

The consequence: `deleteMany({ userId: '6a8f...' })` against `session` matches
nothing and **reports success** — a deleted account kept its live session. The
deletion test caught it exactly that way. `authId(userId)` is used at every
boundary.

## Phase 10 — deletion waits 30 days but is immediate as a product

`deletedAt` is written (every listing already filters on it) and sessions and
device tokens are destroyed at once: the account stops being usable
immediately. The data survives 30 days because an irreversible instant wipe
turns one angry tap into permanent loss — the stores require deletion to be
_possible_, not instant.

When the period expires, `purgeExpiredAccounts` removes the user from every
collection — **except messages they sent, which stay in place with their body
cleared.** Deleting them would silently rewrite a conversation the other person
is also a party to. The same reasoning applies to the export: it contains only
the user's **own** messages, because including the other party's would hand one
person a transcript of someone else's words under the banner of data rights.

## Phase 10 — three schedulers, the same shape, none a cron

The pool (15 min), account purge (1 hour) and streak reminder (30 min) all ask
"is there unfinished work?" The purge needs no lock: it is driven by
`deletedAt <= cutoff`, and a purged account no longer matches.

The reminder fires at 20:00 in the user's **local** time (20:00 UTC is 5am in
Tokyo — not a nudge, an alarm clock) and is de-duplicated by an `_id` of
`<userId>:<localDay>` in `streakReminders`. The insert failing on a duplicate
key _is_ the check; there is no read-then-write race.

## Phase 10 — a message push only goes out if the recipient is not connected

If `io.in(userRoom).fetchSockets()` is empty, the notification is sent.
Somebody with the thread open on screen does not need their phone to buzz about
the message they are watching arrive. Best-effort: a failed push never fails
the send, since the message is already durably written and already delivered
over the socket.

## Phase 10 — `GET /profiles/:handleOrId` was missing

MVP item 3 asked for profile viewing and there was no endpoint for it. Since it
is the natural place, the `profileViews` record is written there too.

`toPublicProfile` builds its result by **naming** fields rather than deleting
them: a field added to `Profile` later — a new quota bucket, an internal flag —
is then private by default instead of leaking the first time someone forgets to
add it to a blocklist. `birthDate` becomes an age, because that is what the UI
shows and the exact day is both more identifying than the product needs and
the thing a birthday feature would leak first.

## Phase 11 — the mapping was derived from live data, not from v1's source

`scripts/inspect-v1.ts` reads the real documents, because a legacy collection
keeps fields the code stopped writing and loses fields the code still writes.
What it found: `languages[]` is the only real source of language codes (the
other three arrays are denormalized name lists), `level: -1` marks a mother
tongue and learning levels run 0–3, `gender` is mostly lowercase but not always
(one "Male" per 500 documents), and `profilePic`/`otherPics` are Appwrite
**file ids**, not URLs, with 3177 files in the `user` bucket. 100% of profiles
have an avatar, 11% have a gallery.

## Phase 11 — the level mapping is deliberately conservative

v1's top level becomes B2, not C2. An inflated level produces confident
**wrong** matches. A user who really is C1 fixes it in one tap; one wrongly
labelled C2 has to notice first.

## Phase 11 — data is staged in `legacyProfiles`, not written to `profiles`

Appwrite's password hashes cannot be migrated, so every returning user signs up
again and gets a **brand new user id** — until that happens there is nothing to
key a real profile document on. The ETL writes to a staging collection keyed by
the Appwrite document id, and onboarding restores from it when the user claims
their handle, proven by the **same email hash** `handleReservations` uses.

`restoredBy` guarantees it happens once (a conditional update, so two
concurrent onboarding attempts cannot both take it), and a re-run of the ETL
skips records that have been restored — overwriting a profile someone is using
would silently revert every edit they have made since.

## Phase 11 — the streak's length migrates, its currency does not

`legacyStreak` is written to `longest`, but `lastQualifiedDay` stays null and
`current` starts at zero. Carrying the day across would hand back a live streak
nobody earned in v2.

## Phase 11 — media needs `putObject`, and fails loudly without configuration

`StorageProvider` only offered presigned URLs, which is the right shape for
user uploads (they should never pass through our server). The migration is the
opposite case: the bytes are already in this process, from Appwrite's API. With
`STORAGE_*` unset the script **errors** unless `--skip-media` is passed —
migrating 3150 profiles with no pictures and calling it a success would be the
worst outcome. A re-run skips media already copied, so a partial failure costs
only the remainder's bandwidth.

## Phases 12–13 — location must be declared "not collected"

`profiles.location` exists as a GeoJSON field with a 2dsphere index, but
nothing writes it and no query reads it — the distance filter was deferred in
phase 3. Play Data Safety and Apple's Privacy Labels should therefore say
location is **not collected**, and that line must be revisited the day the
filter is written. This is the value of deriving the form from the code: a
template would have said "profile has a location field? yes".

## Phases 12–13 — two store listing claims are now wrong, not merely stale

Voice messages and badges exist in v1 and are not in v2's first release. Left
in the listing they become a feature claim the app does not meet.

The release notes must also say "sign up with your old email and claim your
username": every v1 user has to register again, and without that line the first
thing a returning user meets is a login that rejects them.

## Phases 12–13 — Sentry has PII off and does not report 4xx

`sendDefaultPii: false`, and `beforeSend` strips the request body, cookies and
the authorization header — in an app whose entire content is private
conversations, that default is the most dangerous setting available. Only 5xx
is reported: a refused quota, a blocked user or a taken handle are the system
**working**, and alerting on them trains everyone to ignore the alerts.
`initSentry` runs before `buildApp` so startup failures are reported too.

## Client — StyleSheet instead of NativeWind

The plan named NativeWind v4, but phase 1's screens were written with
StyleSheet and its `Button`/`FormField` are in that idiom. Switching now would
mean rewriting working screens plus a babel/metro change, to buy consistency
with a decision the codebase had already departed from. `src/lib/theme/`
provides the shared vocabulary that was the actual point.

## Client — a stylesheet is a function of the theme, not a constant

Adding dark mode did not reopen the question above: NativeWind would still cost
a babel/metro change, and it was never what made dark mode hard. What made it
hard was the _shape_ of the idiom. Every screen ended in

```ts
const styles = StyleSheet.create({ title: { color: colors.text } })
```

which reads the palette at **import time**. Whatever scheme was current when the
module first evaluated is baked into that sheet for the life of the process, so
`colors` could gain a dark twin and no screen would ever show it.

`makeStyles()` takes the same object literal as a function of the theme and
returns a hook. The only change at each call site is `const styles = useStyles()`
inside the component. It caches per scheme rather than per component instance:
there are exactly two schemes, so each sheet is built at most twice and
switching costs no more than the constant lookup did. `chat/[id]` re-renders on
every socket frame and could not have afforded a per-render `StyleSheet.create`.

Two kinds of token stay direct imports, because they are scheme-independent and
because a hook cannot run early enough for them: `layout.avatar` and `radius.sm`
are used as **default parameter values** in `Avatar` and `Skeleton`.

The conversion also surfaced a naming bug that had been invisible while the app
was monochrome. `primaryText` meant "the text on `primary`" and `primary` was
near-black, so it was white — and three places had borrowed it to mean "white on
some other saturated fill". When `primary` became yellow, those three would have
rendered black on blue. They now use the palette's `text-inverse`, which flips
with the scheme because the accents do: light mode's are saturated and want
white on them, dark mode's are pastel and want black.

## Client — the palette is the website's, and yellow does not move

> **Amended 16 October 2026 — see _Client — the app's palette may leave the website's, and yellow
> still does not move_ below.**

The app's colours are `website/src/lib/scss/_themes.scss`, not a second set
invented for mobile. A plan limit rendered in the app and the same limit
rendered on langx.io are the same claim, and they should not be two different
yellows.

One token deliberately does not participate in the theme: `primary`, and the
text on it, are identical in light and dark. Everything else moves to its dark
counterpart. `primary` is the committing action — Continue, Send correction,
your own chat bubble — and a user who has learned "the yellow one sends it"
should not have to relearn that after dark. The read tick lost its lifted blue
for the same reason it existed: it had been tuned to clear a near-black bubble,
and the bubble is yellow now, so contrast comes from weight instead of hue.

Scrims are the other deliberate constant. A scrim's job is to put distance
between a sheet and what is behind it, and tinting one with the ground would
make it do least of that in exactly the scheme where sheet and ground are
already closest.

## Client — the app's palette may leave the website's, and yellow still does not move

**16 October 2026, Behic's answer to D3.** The app's colours no longer have to
be `_themes.scss`. The redesign (v3, the entry below) draws flat colour blocks,
a near-black dark ground and a colour for every exchange partner, and the
website has no counterpart for any of it. Holding the app to the site's
palette would have meant either freezing the app or redesigning the site in
step with every screen. The argument above was about one claim rendered in
two places, and that part survives untouched: a plan limit is the same number
in the app and on langx.io because both read it from `packages/shared` and the
copies `docs/repo-map.md` lists — colour was never what made it the same
claim.

**What does not move.** `primary`, the committing yellow, and the text on it
stay identical in light and dark, and yellow still appears once per screen, on
the action that commits. Those are the two anchors Behic kept. v3 holds its
blue to the same rule: `theme.v3.colors.blue` is the same value in both
schemes, so the main action that does not commit does not change colour after
dark either. The price is that the blue is a fill and not a text colour — as
text on the dark ground it falls under 4.5:1 — so text that should read as
blue uses `echoText`. `src/lib/theme/contrast.test.ts` measures every pair v3
uses, in both schemes, and asserts the anchors.

**Scrims keep the reasoning and change the value.** v3's scrim is near-black
at 55% in light and black at 70% in dark: stronger in exactly the scheme where
sheet and ground are closest, which is what the paragraph above asked of a
scrim. The current look's constant scrim is unchanged.

**The website and branding follow at the release.** The current look stays
the website's palette until the app ships v3 as 3.0, since the site describes
the app people have. `branding/BRAND.md` records v3's tokens now, marked as
shipping with 3.0; `website/DESIGN.md` and `website/src/lib/scss/_themes.scss`
change in the 3.0 release round.

## The redesign is v3: A's structure, B's look

> **Amended 18 October 2026 — see _Home leads the bar, and People holds Discover and the Feed — behind a flag_ below.**

**16 October 2026.** Behic named the redesign "v3". It ships as app version
3.0 once everything is ready, and the version bump waits for that release
round. Its brief calls it "v4", and entries above this one say "the v3 look"
or "the v3 design" for the drawings the 2.x app was built from; from here on
that is "the current look", and "v3" is the redesign. The older entries are
not rewritten.

**D3, the design language.** (a) The app's palette may leave the website's —
yes (the entry above). (b) `primary` and its text stay identical in both
schemes — kept. (c) Yellow stays once per screen — kept. (d) Flat, hairlines,
no cards and one blue — all of them may go.

**The direction.** Three product concepts were drawn on 16 October: A,
"Today", a Home tab with one next step; B, "Partners", the app organised round
exchange partners with a streak per pair; C, "Talk", three tabs and one
Talk-now button. Behic chose **A's structure with B's look**, and two ideas
from C:

- **Structure, from A.** Five tabs: Home · Chats · Echo · People · Me. Every
  launch lands on Home, with one yellow next step and today's three rings.
  Discover and Feed become one People tab (People | Posts).
- **Look, from B.** Flat colour blocks and no shadows; big Nunito type; flat
  pill buttons; ink on colour; a hue per partner, six in all; a streak per
  pair ("9 days together", and +15 for both on a day both wrote); a dark
  theme drawn as carefully as the light one.
- **From C.** A correction someone receives is saved to Echo by itself, with
  Undo. Home shows a second, smaller "Talk now" card when someone who fits is
  online.

The whole app is drawn in this direction on a private design canvas shared
with Behic, and v3's token values in `src/lib/theme/tokens.ts` are the
canvas's own.

**What it reverses, and when.** The direction overturns several recorded
rules: Discover as the first signed-in screen and today's five tabs, Me
following the public profile's order, capturing an Echo card only by a
deliberate gesture, the streak as one person's alone, and the current look
itself. None of them is amended here. Each gets its own dated entry directly
after the one it reverses, in the pull request that makes the app stop
following it — a rule is reversed when the app changes, not when a direction
is chosen, and amendments that land beside their originals keep parallel pull
requests off each other's lines.

**How it is built: additive first.** v3's tokens sit beside the current
look's as `theme.v3`, new components beside the current ones, and a screen
changes look only in the pull request that migrates it. The first of those
pull requests adds the tokens, the motion module (`src/lib/theme/motion.ts`),
a design gallery in the operator panel for dev builds, and a lint rule that
refuses a literal `fontSize` in a screen or component outside a shrinking
allowlist.

## Home leads the bar, and People holds Discover and the Feed — behind a flag

> **Amended 21 October 2026 — see _The operator panel is v3 without the flag_ below.**
> **Amended 20 October 2026 — see _The Echo tab drops its standing tint_ below.**
> **Amended 19 October 2026 — see _Chats leads with the people waiting on you — behind the same flag_ below.**
> **Amended 19 October 2026 — see _Echo leads with what is due, and the done screen says what it earned — behind the same flag_ below.**

**18 October 2026.** The first restructured surface (D4, D5, move S1), and the
first change to the app's structure rather than its look. Two rules go, and
neither had an entry of its own — they lived in `app/index.tsx`, which sent
every signed-in launch to Discover, and in the tab layout's "the five tabs,
and only the five tabs", which were Discover · Chats · Echo · Feed · Me. The
entry above named both as rules the direction overturns, so this one sits
beside it. **None of it takes effect until `flags.v3Home` is on**; with it off
the app is exactly what it was.

With the flag on:

- **Home is the first tab, and a signed-in launch lands on it.** It leads with
  one next step, chosen by the pure, tested `planHome` (`src/lib/homePlan.ts`)
  in a fixed order: a thread waiting on you, an agreed call within
  `MEETING_SOON_MINUTES`, today's streak not yet earned (by `streakSavable`,
  so a run already beyond saving sends nobody anywhere), Echo cards due, a
  hello to the first of today's people. That step owns the screen's one
  yellow button. Under it: today's three goals, the streak with its next
  reward read from `TOKEN_RULES`, the ready hourly gift, two of today's people
  with a big Say hello each, the Pro card for a free account (paywall source
  `home`, yellow only when there is no next step — D6a) and the invite. Every
  block is built from a query another screen already makes, and every block
  with nothing to do is not drawn. A guest gets the account on the yellow and
  today's people with gated hellos (rule 9).
- **The bar is Home · Chats · Echo · People · Me.** Echo is centred and set
  apart by a tint that is always on, never by size: the raised disc cannot be
  drawn by the platform's own tab bar, which the native batch moves to.
- **People is the `discover` route under a new word**, with Discover and the
  Feed as its two segments (People | Posts, `?segment=posts`). The route keeps
  its name so every link, email and push that says `/discover` still lands;
  `/feed` redirects to the Posts segment. The tab layout's rule stands —
  nothing that is not a tab is registered there — with two sets of five, each
  registering the other's odd one out without a button, so `/home` with the
  flag off goes to Discover.

**Why a flag, and why it is read once.** D4 puts restructured surfaces behind
a staged-rollout switch so nobody sees half of each. `flags.v3Home` is an
`appConfig` flag that starts off, like `captchaRequired`, and is turned on
with `scripts/maintenance.ts flag v3Home true`. The client latches the first
answer of each launch (`latchV3Home`): a bar that rearranged itself the next
time somebody came back from another app would be worse than either bar. So
that the landing and the bar agree from the first frame, the launch splash
waits for one attempt of `/app-config`, which runs beside the profile request
it already waits for; a failed or offline attempt is the flag off, and so is
one still out after 1.5 seconds (`V3_HOME_WAIT_MS`), so a slow network costs a
returning person at most that much on the splash. A build older than the flag
never reads it, and an API older than the client sends no flag, which reads as
off.

**Not yet.** The end of onboarding still lands on People, where the first-run
tour plays; under the flag the tour's Feed step finds no Feed tab and is
skipped, as any step with nothing to point at is. The streak row draws a
plain disc where `StreakFlame` could go. The screens behind the tabs keep the
current look, and the web tab title for `/discover` still says Discover.

## The operator panel is v3 without the flag

**21 October 2026.** An exception to the rule above that the redesign waits
behind `flags.v3Home`: the operator panel (`/admin`) is drawn in v3 for
everyone who can open it, with no flag and no second copy of its screens.

The flag exists so that the people the app is for never see half a redesign.
Nobody reads the panel but the operators, who are the ones finishing the
redesign, so for them the flag would hide nothing worth hiding. Gating it would
still cost a full copy of every operator screen, each kept in step with every
fix until the flag goes. The panel changed look in place instead
(`components/admin/AdminKitV3.tsx`, from the `V-Admin` board). What it does is
unchanged: every action, confirm and admin check is the one it was, and its
words are still English, in `adminStrings.ts` and nowhere else.

If a screen in the panel is ever read by someone other than an operator, this
exception no longer covers it, and that screen goes behind the flag like
everything else.

## The Echo tab drops its standing tint

**20 October 2026.** Changes one line of the entry above: under `flags.v3Home`
the Echo tab no longer sits in an always-on blue pill. On a phone that pill
read as a second selected tab — whichever tab you were on, two pills were lit.
Echo now draws like the other four: the grey pill only when it is the tab you
are on, the muted glyph otherwise. It stays centred, and its due-count badge
stays, which is what says there is something to do. With the flag off the bar
is unchanged.

## Chats leads with the people waiting on you — behind the same flag

**19 October 2026.** The second surface behind `flags.v3Home`, and the first
of Phase 5's core loop. With the flag off the Chats tab is exactly what it
was; with it on, `app/(app)/(tabs)/chats.tsx` draws
`src/screens/ChatsV3Screen.tsx` instead, so the entry above's "the screens
behind the tabs keep the current look" no longer holds for this one. Like
Home's route, the tab waits for the flag's answer rather than drawing today's
list meanwhile and swapping it; a launch through `app/index.tsx` has already
waited, so only a start straight into the tab — a web page load, a link —
sees the bare ground, for at most `V3_HOME_WAIT_MS`.

- **Waiting first.** A thread whose other person wrote last — Home's
  `waitingThreads`: not archived, and a person who can read a reply — is a
  colour block in that person's hue (`partnerHueFor`) with "Your turn", their
  last words and a Reply button. The newest is the big block and holds the
  screen's one yellow; the others reply in ink. Everyone else is a row.
- **Read off the first page only.** Pinned threads count as first-page ones,
  since every page carries them. A waiting thread further down stays a row
  with its reply arrow, as it always had: searching every loaded page would
  move it from the bottom of the list to the top the moment its page arrived,
  under a thumb that was scrolling. The first page is also what Home's next
  step reads, so the two tabs lead with the same person.
- **Today's three tabs are two places.** Unreplied is the blocks. The archive
  is a header button beside the starred messages and opens in place of the
  list, with a way back.
- **Every swipe action is a button too.** The ⋯ at a row's end and a long
  press open the same four as the drawer — pin, archive, mute, delete — and so
  does the ⋯ on a block, which does not swipe. Every target is 44pt on iOS and
  48dp on Android.
- **No pair flame.** The streak two partners share (H1 under D8) is not built,
  and a count with nothing behind it would be a claim. Its place is beside the
  name on a row, left empty.
- **A first-week coach card.** "Correct a sentence — Long-press any message,
  then Correct", with Show me opening the newest thread the other person has
  written in. Only in the account's first `FIRST_WEEK_DAYS` (`packages/shared`),
  never for a restored v1 account — the same first week as Me's checklist —
  and only while such a thread exists. It is stored as a tip, in a slot of its
  own (`chatsCoach`), so dismissing it is for good, Show me spends it too, and
  turning tips off in Settings turns it off. Its button is the first
  `tip_action`.
- **No rotating tip line.** The current look's `chats` slot teaches the
  Unreplied and Archived tabs, which this list does not have; the coach card
  is the list's one hint.
- **A guest** gets the empty list's line and Find someone, which goes to
  People, where a hello asks for the account.

The rows and blocks are memoised and given handlers that never change, keyed
by kind and id, and nothing in the list animates in or out (rule 13), so a
new message re-renders the thread it changed and opening a drawer re-renders
the two rows whose state flipped. It is the same `FlatList` on the same pages
as before. Nothing on the server changed: `unreplied`, `partner` and
`lastMessage` were already on every row.

## People's two segments in v3: a card per person, a card per post

> **Amended 20 October 2026 — see _An ask's card carries the like too_ below.**

**19 October 2026.** Phase 5's People and Posts, drawn from `V-People` and
`V-Posts`, behind the same `flags.v3Home`. Only the drawing changes: the
sort, the filters, Nearby, search, the feed's ranking and its correction box
are the screens they were, and with the flag off both segments are today's
Discover and Feed.

- **A person is a card in their partner colour**, face first, with the pair
  of languages and one Say hello that opens the new-chat screen — the same
  door Home's hello uses, so the allowance, the newcomer hello and the
  paywall on refusal are decided where they always were. No swipe and no
  age in the headline (rule 20): the card is an invitation to an exchange
  of languages, and the pair says which. Level, streak and age stay on the
  profile and in the filters.
- **"New chats left today: 3 of 5"** heads the list for an account with an
  allowance. Both numbers are `/me/quota`'s, so the total is the reader's own
  plan; Pro and gifted Pro (no `limit`) and guests see no line.
- **"New on LangX"** is the `/discovery/new` strip from _Discovery puts the
  people who answer first, behind a switch_, on For you only. The client adds
  no condition of its own: the server's empty answer — switch off, a minor,
  a guest, an older API — draws nothing. A tile says hello, as the drawing
  has it. **"Usually replies within a day"** appears only where the card
  carries `repliesWithinDay`; the drawing's "within an hour" is not built,
  because S2 defines no such line.
- **An ask and a moment are two cards.** An ask is its author's colour with
  what it asks in words ("Is this natural?"), the sentence big, its top
  correction as the current card shows it, and one Help button: the feed's
  own correction box for a correction, the post (where the recorder lives)
  for a recording. A moment is a grey card with its likes and one Comment
  button. The drawing's "Correct" on a moment is not built — _Asks are
  optional, and only asked-for help can be given_ stands, and the server
  would refuse it. Likes stay on moments and on every post's page; an ask's
  card is about help.

## An ask's card carries the like too

**20 October 2026.** Amends the entry above. Testing the v3 build, the heart
showed on some posts and not on others, and that read as a bug rather than a
rule: nothing on the card says why a question cannot be liked, and the server
takes a like on any post that is not your own. So every v3 card draws the
post's like in the same place, above its one big button; on an ask's hue the
heart takes the ink, as the card's words do. The ask is still about help —
its Help button, its counts and its top correction are unchanged, and a like
still pays and ranks nothing. The post's page already drew the like on every
post. `src/lib/postLikeEveryKind.test.ts` holds both to it.

## Echo leads with what is due, and the done screen says what it earned — behind the same flag

> **Amended 19 October 2026 — see _Echo counts and pays sessions on one day, the UTC one_ below.**

**19 October 2026.** The Echo tab and the end of a review, behind
`flags.v3Home` (Phase 5). With the flag off both are what they were. With it
on, `app/(app)/(tabs)/echo.tsx` draws `src/screens/EchoV3Screen.tsx` and
`echo/session.tsx` ends on `src/components/echo/EchoDoneV3.tsx`, so the entry
above's "the screens behind the tabs keep the current look" no longer holds
for Echo. The tab waits for the flag's answer, as Home's route does.

- **The tab.** A `HeroTile` with the due count and the screen's one yellow,
  which asks for a language exactly as the current tab does. Beside the count,
  "about M minutes": the summary's new `secondsPerCard` — the median time a
  card was on screen over the latest `ECHO_PACE_SAMPLE` answers, the median so
  that one card left on screen does not move it — times what is due. Until a
  person has answered a session's worth, the hero says how many and not how
  long. Under it, the due cards kept from chats, grouped by who wrote them
  (the summary's new `partners`, at most `ECHO_SUMMARY_PARTNERS`), each in
  that person's hue and each a review of just their cards (the queue's new
  `partner`). A group is one language, the one with most of that person's
  cards due, and opens with it: _Review asks which language_ in
  `docs/echo.md` removed the mixed deck, and a partner's lines kept in two
  languages would have brought it back. The groups show under All only: they
  are the ones with most due across every language, so beside a language
  chip they would be a partial list. Nothing due is a grey block that says
  when the next card is back; no cards at all is `EmptyStateV3`. The
  rotating tip line is not drawn; Phase 7 replaces tips with coach cards.
- **The done screen.** The tokens are the batch's `award` as the server
  answered it, and nothing is said about tokens when it paid none. "Streak
  kept · day N" only when that award carries the streak. "Session X of N
  today" is `completedEchoSessions` over a summary fetched after the batch
  landed, with N from `TOKEN_RULES.caps.echoSessionsPerDay`; a batch past the
  cap says all of today's are done instead, and a short one that completed no
  session says nothing about sessions. One more session is the yellow while a
  paid session is left today and the same deck still has cards, and opens a
  fresh one; otherwise Done is. A batch that paid gets the success haptic, and
  the confetti only when motion is allowed.

**Which day the count uses: the rolling twenty-four hours.** `settleSessions`
counts sessions as `completedEchoSessions` over the reviews of the last
twenty-four hours and keys each payment on the **local** day
(`echo:<localDay>:<n>`). The screen runs the same function over the summary's
`reviewedToday`, which is the same window, so the line always agrees with what
was paid — including where the two clocks disagree. Just after local midnight
last evening's sessions still count, and the first batch of the new day is
paid again for each of them under the new day's keys, up to the cap; the done
screen then reports that as earned, because it was. This is the inconsistency
the redesign brief asks Phase 6 to fix first. It is written down here and not
fixed.

**What old builds will see.** Nothing: two summary fields they do not read,
and a queue parameter they never send.

## Echo counts and pays sessions on one day, the UTC one

**19 October 2026.** **Amended:** _Echo leads with what is due, and the done
screen says what it earned_ above, its paragraph _Which day the count uses_.
That paragraph recorded a rolling twenty-four-hour count beside local-day
payout keys and left the gap open; rule 5 of the redesign brief says caps and
payout keys use the UTC day, with only the streak local. The two disagreed,
and rule 5 wins.

- **One day for both.** `settleSessions` counts the reviews since UTC
  midnight and keys each payment `echo:<utcDay>:<n>`. With the count and the
  key on the same day, last evening's sessions can no longer be paid again
  under the new day's keys. UTC rather than local because a local key can be
  re-earned by changing the profile's timezone. Every other payout key is UTC
  too. `user_kind_ref_unique` on the ledger is still what makes a session
  payable once; no index changes.
- **The streak stays local.** A paid session still fills today's local square
  through `recordQualifyingAction`. Somebody west of UTC whose evening crosses
  UTC midnight starts a fresh count of five then, the same as the message
  caps.
- **The done screen reads the server's count.** The summary gains
  `sessionsToday`, from the same `echoSessionsToday` that `settleSessions`
  pays by, already capped, and "Session X of N today" draws it. The summary's
  `reviewedToday` stays the rolling day the Echo tab and Home show. It never
  decided a payout, and moving it would move those two screens for no gain.
- **A session past the cap still fills the square.** It pays nothing, but a
  batch whose own rows complete a session calls `recordQualifyingAction` even
  when the UTC day's cap is spent. The cap resets at UTC midnight and the
  square at local midnight, so without this somebody west of UTC who did five
  sessions in the evening after UTC midnight could not count Echo toward the
  next local day's streak until the following UTC midnight. The rolling
  window hid that only because it paid those sessions again.
- **The count is bounded on both sides.** Reviews in `[UTC midnight, next
UTC midnight)`, so a batch stamped just before midnight that counts after
  one stamped just after cannot take the later batch's rows as its own.
- **The day it ships.** Keys already written on a local day are compared with
  UTC days from then on, once. East of UTC that can find a morning's key
  already taken and pay nothing for as many sessions as were paid under it.
  West of UTC, sessions paid under local keys in the evening before it
  shipped can be paid once more under the UTC day's keys. Either way the
  bound is one day's cap of sessions per person —
  `caps.echoSessionsPerDay × award.echoSession` tokens — once, on the day it
  ships. Avoiding it would mean a second idempotency rule beside the ledger
  key, kept forever for one day, so it is accepted instead.

**What old builds will see.** The same payout rule as everyone, because it is
the server's. A build that draws "Session X of N" from `reviewedToday` can be
off by the old gap near midnight until it updates. A summary field they do
not read.

## Buttons are flat pills in sentence case, and still press on `Animated`

**17 October 2026.** The first piece of the current look that v3 replaces,
and the one D4 swaps in place: every screen at once, in one pull request.
The current look's button was a face standing on a hard 4px shadow that the
press collapsed, with an upper-case, letter-spaced label. Both rules lived in
`ui/Button.tsx`'s comments rather than here, and both go.

- **Flat.** v3 draws no shadows (the entry above). The yellow still reads as
  the thing to press because it is the only yellow on the screen, not because
  it is the only thing standing up. The press is a 3% shrink on the motion
  module's ease-out, and under reduce motion a dim instead.
- **Sentence case, as written.** An upper-case transform is never done in
  the app's language: iOS upper-cases with no locale at all, so Turkish labels
  lost the dotted capital İ ("GIRIŞ YAP"), and Android upper-cases in the
  phone's locale, so an English label on a Turkish phone gained one ("SİGN
  İN"). Labels are now drawn exactly as the catalogue writes them.
- **Targets.** Faces of 56, 52 and 44pt, the small one 48dp on Android. The
  56pt face sits in a 60pt touch band — the footprint the old face and its
  drop took, so no stack of buttons moved. A minimum height, not a height, and
  no line limit: at the largest text sizes a long label wraps into a taller
  pill instead of truncating.
- **Variants.** `primary` is still the once-per-screen yellow. `blue` is new,
  for the main action that does not commit. `secondary` becomes the outline in
  the text colour: the old blue label is the blue the palette entry above
  keeps off text on the dark ground. `neutral` now draws the same and stays
  only as a name, so older call sites and open branches compile. `ink` is v3's
  pill. `danger` becomes a red outline with a red label — never a fill, never
  yellow — in v3's darker red, because the current look's red falls under
  4.5:1 as text on white.
- **Still `Animated`.** The welcome screen and every onboarding step render
  `Button`, and the launch path stays on React Native's `Animated` (_The row
  swipe runs on the UI thread, and Reanimated is the price_, and §7 of
  `docs/plans/onboarding-funnel-scenarios.md`). To press by the same duration, curve and scale as a Reanimated screen
  without evaluating Reanimated, the motion module's numbers moved to
  `src/lib/theme/motionValues.ts`, which imports nothing, and `motion.ts`
  re-exports them. The `collapsable={false}` wrappers stay; `PressableScale`
  says which Fabric crash they prevent.
- **`IconButton`** for every control that is only a glyph: the platform's
  minimum target however small the glyph, and a screen-reader name the type
  will not let it go without. Chats' star and Me's bell and menu moved onto it
  here; the back arrows in `ScreenHeader` and `StepProgress` change the height
  of every header, and move with the screens that own them.

## Switches, segments, bars and toasts move, and two of them on Reanimated

**18 October 2026.** The second part of the kit D4 swaps in place: `Toggle`,
`SegmentedControl`, `ProgressBar` and `ToastHost` take v3's look on every
screen at once. All four now move, and none of them did before except the
toast's way in.

- **Which engine is a question of where it is drawn.** `Toggle` and
  `ProgressBar` run on Reanimated: the switch lives in the settings and the
  filters, the bar in Echo, Me and the operator panel, none of them on the
  launch path. `SegmentedControl` stays on React Native's `Animated` with the
  native driver, because the onboarding steps draw it, and so does
  `ToastHost`, which is mounted at the root. The onboarding steps also drew a
  `ProgressBar`; `StepProgress` now draws its own bars — one per step, as v3
  does — so that importing a step does not import Reanimated. Each step is a
  new screen, so nothing in it needed to move.
- **One tick, on a change a press caused.** A switch or a segment gives a
  selection haptic when its value changes within a moment of a press on it —
  not on the press, which a screen may refuse (Nearby asks for the location
  and may open the paywall; push waits on the phone's permission), and not on
  a change nobody pressed for (filters reset, a refetch).
  `src/lib/changeHaptic.ts` holds the window and the reason.
- **The segment's pill slides, and the labels cross over with it.** Ink pill
  and white label, ink label on grey: a label that changed colour at the tap
  would be white on grey until the pill arrived, so the pill carries a white
  copy of the labels, moved against it and clipped to its shape: a label is
  white exactly where the pill covers it, mid-slide too. Where more than one
  segment is chosen (the filters' level band) each is its own pill, as drawn.
  Four segments or more set their labels a step smaller, and on iOS and
  Android a label shrinks to fit before it truncates.
- **The toast leaves the way it came**, a little quicker, before the next one
  takes its place. The swap waits on a timer of the same length rather than
  on the animation's end, for the reason the entry on root overlays gives.
- **Reduce motion** means no motion in all four: each is simply in its new
  state.
- **In the meantime.** v3's `surface` grey is a shade from the current look's
  dark ground, so on a screen that has not moved yet a segmented control's
  track nearly disappears after dark; the pill still carries the choice. The
  bar's track and the steps ahead are v3's `track`, the grey the progress
  rings use.

## Client — one socket, opened in the tab layout

The server already puts every client in a single per-user room, so a socket per
screen would multiply connections without changing delivery. Incoming messages
are written into the query cache rather than component state, so every screen
reading that data updates — including the ones not currently mounted.

## Client — `app/index.tsx` is a three-way gate

Signed out, signed in **without** a profile, and ready. The middle state is real
and common: Better Auth creates the account, but `profiles` is ours and
onboarding writes it. A 404 from `/profiles/me` is that state, not an error.

**10 September 2026 — the mailed verification link now arrives here signed
in.** The link used to point at Better Auth's own `/verify-email`, which spends
the token and, with `autoSignInAfterVerification`, sets the session cookie on
whatever made that request — from an inbox, the mail client's browser. The app
never saw it, so a brand-new account was sent back to type its password a
second time. The mail now carries `app/verify-email.tsx`, which spends the
token itself and replaces to `/`; this gate then routes it to the first
onboarding step like any other session. Same shape as `magic-link.tsx`, and
the same reasoning.

## Client — the first screen is the welcome screen, not an intro

**10 September 2026.** A signed-out launch used to open on `(auth)/intro`:
three slides of copy, played once per device, in front of a welcome screen
whose first line said what the first slide said. Two screens describing an
exchange before one was offered — on the launch that decides whether there is
a second one.

The carousel is not deleted, it is moved: Settings → "Show intro again" plays
it on demand, `(app)/intro`, exactly as before. What the other two slides said
is now two lines under the language pairs on the welcome screen, next to the
thing they describe rather than three taps in front of it. `authLandingHref`
therefore takes no argument and always answers `/(auth)/welcome`.

`FLAG_KEYS.introSeen` stays in place, written by nothing and read by nothing.
An OTA update can be rolled back, and a build that reads that flag has to find
whatever it left there rather than a flag this version cleaned up.

Measured before/after rather than as an experiment: at this volume two arms
would report a coin toss. See `docs/plans/onboarding-first-minute.md`.

## Client — the welcome screen and the wizard take v3's look without waiting for the flag

**19 October 2026.** The launch path moves to v3 behind `flags.v3Home`: the
welcome screen, the five onboarding steps, the finish screen, the
welcome-back screen and Settings' intro. Each route keeps every rule,
request and handler it had and, with the flag on, hands them to a view in
`src/components/onboarding/` instead of drawing today's screen. With the
flag off nothing changes. The order is the one above — welcome first, no
intro in front of it.

- **Nothing waits for the flag.** A signed-in launch already holds the splash
  for it (_Home leads the bar_). A signed-out launch does not, and this does
  not make it: the welcome screen is drawn under the splash before
  `/app-config` can answer, and it starts as today's. `latchV3LaunchLook`
  lets the look follow the flag while the splash still covers the screen,
  then fixes it for the launch the moment the splash goes, so nobody sees a
  screen change look in front of them and no wizard changes look halfway
  through. With motion on, the launch film (3.4 s) outlasts the flag's own
  ceiling (`V3_HOME_WAIT_MS`), so the answer is nearly always in. With
  reduce motion the splash can lift at its 0.8 s floor, and a slower answer
  means today's look on every launch-path screen until the next launch.
- **Still on `Animated`.** None of the new views imports Reanimated, directly
  or through a component. The pairs deal in and the finish screen's check
  pops on React Native's `Animated`, as they did. The finish screen's route already imports `CelebrationSheet`
  for the Pro Week's moment, which is after the wizard is over.
- **Nunito Black is the screens' own.** Adding it to the root's `useFonts`
  would hold every cold start for it, flag off included; each view asks for
  it and sets its title in ExtraBold until it lands, as Home does.
- **The minimum age is said before it is enforced.** Under the date of birth
  the rule is a plain line from the start, and becomes the error, in red,
  only once a whole date is too young — the same schema and the same 16 as
  before. Today's screen kept it hidden until then, so as not to accuse a
  half-typed year; a sentence that states the rule to everyone accuses
  nobody.
- **One yellow, on the committing action.** Welcome's "Look around first"
  stays the yellow, as it asks for nothing; the intro's Next is the blue,
  since moving a slide commits nothing; the notification prompt's Enable is
  the blue beside the finish screen's yellow. Skipping the photo is a
  full-size outline button, not a link.
- **The finish screen changes look only.** Where its button leads — the
  hello a guest came for, the Pro Week's moment, the paywall, People — is
  decided by `done.tsx` exactly as before; the view is handed the label and
  the press. Its "what happens next" names People, the tab the flag shows.

## Client — the onboarding draft lives outside React

expo-router remounts a screen when it is navigated back to, so component state
would be lost on "back", and serialising a growing draft through route params
turns the URL into a form encoding. A small store outside React matches the
real lifetime: the draft outlives any one screen and is thrown away on submit.

**7 September 2026 — the username moved ahead of the photo.** The v3 design
claims the handle right after the about-you step, and the picture and bio come
last. That changes what the draft carries: the profile exists by the time the
photo screen opens, so the avatar goes through the same upload-and-confirm the
profile editor uses and the bio is a plain `PATCH /profiles/me`. Neither rides
in the draft any more, and `furthestOnboardingStep` can now land on `handle`
(the step that submits) but never on `photo` — a profile is exactly what keeps
the gate from sending anyone back into the wizard.

## Client — `expo-notifications` must be imported lazily

Expo Go dropped remote push on Android in SDK 53, and `expo-notifications`
throws the moment it is imported in that environment. With the import at module
level, the throw took `(app)/_layout.tsx` down with it — expo-router reports
that as "Route ./(app)/_layout.tsx is missing the required default export", so
every signed-in user hit a blank error screen on Android.

The `!Device.isDevice` guard inside the hook never got a chance to run, because
the module died while loading. The import now sits inside the `useEffect`'s
try/catch, after the guards.

## Updates — two files whose bytes decide who gets an update

**10 September 2026, learned the expensive way.** `apps/mobile/app.config.ts`
imports `@langx/shared/appIdentity` and `@langx/shared/appScheme` by path, so
`@expo/fingerprint` counts both files as config sources and hashes their
**contents**. That hash is the runtime version, and EAS delivers an update only
to a binary whose runtime version matches it.

So editing either file — even adding a function the config never calls — makes
every update published afterwards invisible to every build already on a phone.
That is exactly what PR #1279 did by adding `verifyEmailUrl` to
`appIdentity.ts`: three merges' worth of updates published to a runtime version
no shipped binary had, with green CI and a successful publish each time. The
symptom is silence, which is why it is written down here rather than left to be
noticed.

The rule: **treat `appIdentity.ts` and `appScheme.ts` as frozen between native
builds.** Anything new that wants to live near them goes in a sibling file —
`emailLinks.ts` is the first — which may import them freely. Importing them
costs nothing; changing their bytes costs the release.

Two things that follow. A deliberate change to either is a change that needs a
new build, so it belongs in the release round rather than in an OTA-only PR.
And when an update seems not to arrive, compare
`eas update:list`'s `runtimeVersion` against the shipped build's
`Fingerprint` in `eas build:view` before looking anywhere else.

## Updates — OTA plus a server-side gate, chosen together

The two were designed as one thing because they answer the same question from
opposite ends: EAS Update gets new code to people quickly, and `minVersion`
handles everyone it has not reached yet. Either alone leaves a gap — OTA with
no gate means old clients silently break against a changed API, and a gate with
no OTA means the only remedy is a store round-trip.

Rejected: a self-hosted update server (correct for the project's open-source
posture, but signing, manifests and rollback are a phase of work on their own,
and EAS Update is already wired to the channels in `eas.json`), and
store-updates-only (an urgent fix would take days and could never reach people
who stop updating).

## Updates — two notices, because there are two ways to get one

An over-the-air update is already downloaded and one restart away; a store
release is a trip out of the app. Wording those as one message would have to
lie about one of them, so they are two: a toast that offers the restart, and a
dismissible banner that offers the store.

They also cannot be derived from each other. An installed binary reports the
version it was installed at whatever OTA bundle it is running, so `latestVersion`
cannot see that someone has taken an OTA fix, and the OTA check cannot see that
a new binary exists. Each notice is raised by the only mechanism that knows.

The banner exists at all because of what the gate feels like without it. A
forced-update screen is correct and it is also the worst possible first
mention of the subject; `latestVersion` moves the first mention weeks earlier,
to a point where the app still works and the answer can be "not now".

## The panel may raise the banner, and may not touch anything else

> **Amended 21 October 2026 — see _The flags are switched from the panel, and every switch is audited_ below.**

`scripts/maintenance.ts` is a script rather than an admin endpoint on purpose,
and that reasoning holds for everything in it but one field. `latestVersion`
now also has a control on the operator panel's system screen, through
`POST /admin/app-config/latest-version`.

What made it worth an exception is when it is needed rather than how often. It
is set the moment a store release goes live — a moment Apple's review queue
decides, not one anybody schedules — and the value is useless a day late,
because the whole point of the banner is to reach people weeks before
`minVersion` ever does. Requiring a machine that can reach Mongo at exactly
that moment is how the field stays at `0.0.0` and the banner never appears,
which is what it had been doing.

What makes it safe is the blast radius. `latestVersion` can show a dismissible
banner or show nothing; it cannot stop anybody using the app. `minVersion`,
`maintenance` and the flags each can, and a panel served by the API still must
not be the thing that turns the API off — so those stay where they are, and the
line is drawn at "can this refuse somebody service" rather than at "is this
config".

The check on the way in is `isVersion`, the same function the gate uses, so a
typo is a 400 rather than a fourth platform key or a string that sorts below
every build. The write is recorded in the audit log like every other panel
action: a banner nobody remembers raising is a mystery a week later.

### And, since 2.8, the minimum

`minVersion` followed it onto the panel, through
`POST /admin/app-config/min-version`, and it does block — that is its job. The
line above was drawn at "can this refuse somebody service", and this crosses
it knowingly, for the reason `latestVersion` did: it is raised the day a
breaking store release goes live, which is a release-day chore and not an
incident, and a chore that needs a machine that can reach Mongo is a chore that
gets skipped.

What keeps its blast radius bounded is one rule on the way in: the route
refuses a minimum above the platform's `latestVersion`. Without that, one typo
(`2.9` for `2.8`) sends every user of a platform to a store listing that cannot
satisfy it — and on the web, where the served bundle is already the newest,
with nowhere to go at all. With it, the worst mistake is a floor the store can
already meet, undone by typing a lower number into the same field; the panel
asks before raising and not before lowering. Maintenance and the flags, which
can stop the app for everybody whatever version they run, stay in the script.

## Maintenance — two switches on purpose

The database-backed flag is the everyday one: a single write, no redeploy. The
env variable exists for the case the database is what broke, where a
config-read-based gate cannot help. Two mechanisms is a cost, but one of them
covers precisely where the other fails.

`/health` stays open while maintenance is on. Returning 503 there would make
the deploy platform's health check fail and restart the container in a loop —
turning a planned maintenance window into an outage of a different kind.

## The version gate must fail permissive, and a test caught it failing closed

The first implementation parsed an unparseable version as `0.0.0`, which
compares below every minimum — so a malformed or truncated header would have
shown a forced-update screen to someone whose app was fine, with no way out.
`isUpdateRequired` now validates the shape first and returns false for anything
it cannot read. Being wrong in the permissive direction is the only safe way to
be wrong here.

## Client — the three MVP gaps the server had already covered

An audit against the MVP list found three items whose server side was written
and tested but had no screen: profile editing with avatar and gallery upload
(item 3), translation in chat (item 6), and managing who you have blocked
(item 10). Blocking in particular was effectively irreversible — one tap to
block, and no way back, because the profile you would unblock from is exactly
the one you can no longer reach.

The gallery had no API either. `Profile.photos` existed and the ETL populated
it, but nothing could add or remove one. `POST /me/photos` enforces
`PLAN_LIMITS.maxPhotos` inside the update's own filter rather than by reading
the array first — two uploads finishing at once would otherwise both see room
and both append. The cap is the same on both tiers on purpose: a gallery is how
someone shows they are a real person, and gating it would make free profiles
look like the throwaway accounts the product is trying to keep out.

## Client — a form that was always blank, and why

`useState(profile?.displayName ?? '')` runs on the component's _first_ render,
and hooks cannot sit behind an early return — so with the query still pending,
every field initialised to empty and stayed empty once the data arrived. The
edit screen looked correct and silently discarded the user's existing profile
on save.

Caught by looking at a screenshot rather than by a test: the screen rendered,
typechecked and had no runtime error. The fix splits loading from the form so
the form's initialisers only ever run with real data.

## Client — a chip that rendered its own colour on itself

`Chip` styled its read-only branch as a bare `Text` with a separate style
array, which quietly dropped `selected` from the text colour: a filled chip
drew muted blue text on a blue background. Only visible on a screen that
happened to use a selected chip without an `onPress`, which is why it survived
until the profile editor.

Both branches now render the same View + Text structure. Styling a `Text` as
though it were the container is what let them drift apart.

## Reversed — v1 token balances migrate after all

The original decision retired the token _and_ dropped the balances. On
2026-08-27 the owner reversed the second half: balances come across as token.

Part of the original reasoning turned out to rest on a wrong belief.
`CHECKOUT_COLLECTION` looks like a purchase log and is not one — its fields are
`distribution`, `baseAmount`, `text`, `image`, `audio`, `streak`, `badges`,
`onlineMin`, which is a daily payout broken down by activity. v1's version of
the daily token pool. There is no Stripe integration and no purchase flow; the
client only lists checkouts. So migrating balances cannot smuggle money-bought
currency into a system whose rule is that tokens are never purchasable. That rule
survives the reversal intact.

## Measuring before converting, and what it found

Whether balances _should_ migrate was the owner's call. At what ratio is an
engineering question, and it was worth measuring rather than assuming.

`scripts/inspect-v1-economy.ts` reads the live wallet and streak collections.
1403 wallets hold 6,079,895 tokens: median 20, p90 9,136, p99 37,821, max
2,277,521, with 266 at zero. A very active day in v2 is about 700 tokens.

Credited 1:1 to _earned_ token, that puts the p99 user level with roughly 54
consecutive days of maximum activity, the top account at about nine years, and
injects 608 days of the entire daily pool at once. The all-time and yearly
tables become a permanent v1 ranking.

Two ways out were put to the owner: credit the spendable **balance** instead of
earned tokens (Faz 9 already separates the two — aggregates rank, balance is
spent), or credit earned tokens but divide it down.

**Decided: earned tokens, divided by 100.** The top account starts about 32 days
ahead of a maximally active newcomer rather than nine years, which is a real
head start that can still be closed. Balance-crediting would have protected the
table completely, but it also would have meant a v1 veteran's history never
showed up in the ranking at all — and the owner wanted the economy visible, not
merely spendable.

The accepted cost is that everyone under 100 tokens converts to nothing, which
at a median of 20 is more than half of them. That is what the **welcome-back
bonus** is for: it is the thing that rewards a median user for coming back,
while the conversion recognises the people who genuinely accumulated. Since
`awardTokens` writes no row for a zero amount, those users are left with no
meaningless ledger entry either.

In code: `TOKEN_RULES.legacyTokenDivisor`, `TOKEN_RULES.welcomeBackBonus`,
`convertLegacyTokens()`, and two new ledger kinds. The divisor being config rather
than a literal matters — the right number is a judgement about two economies,
and the ledger is append-only, so a recompute stays possible.

## Three gaps an audit against the plan found

Re-reading the plan against the code surfaced three places where the
implementation and the written intent had drifted. All three were real; none
would have been found by a passing test suite, because the tests asserted what
the code did rather than what the plan said.

**A deleted account's photos stayed in the bucket.** `purgeExpiredAccounts`
removed the user from every collection and never touched storage, while
`store/privacy-data-safety.md` told the user their data was permanently
removed. Their avatar and gallery stayed publicly fetchable by URL forever.
`StorageProvider` grew `deleteObject` and `keyFromPublicUrl`; the purge now
deletes what it owns and, deliberately, only what it owns — a URL outside our
bucket is skipped rather than guessed at, and a storage failure leaves an
orphaned file rather than an account that can never be purged.

**Socket events had no rate limit.** REST is covered by `@fastify/rate-limit`,
but once the handshake is done a `message:send` is just a frame and nothing
counted them — so the one guard REST had and sockets did not was exactly the
one the plan's "socket events pass through the same guards" rule was about.
Now a per-connection token bucket, per event: sending is 20 burst at 1/second,
typing is far more generous because it fires on almost every keystroke. A
bucket rather than a fixed window, because a fixed window lets someone spend
the whole allowance at the boundary and the same again a millisecond later.
Over-limit events are refused **through the ack** — a client that gets no
answer retries, which is the opposite of what a limit is for.

**The token ledger was deleted, not anonymised.** The plan asked for it to
survive as an audit trail with the identity removed. It now does: the rows are
re-keyed to `deleted:<uuid>` generated at purge time and stored nowhere else,
so the economy still reconciles and the rows identify no one. The _aggregates_
are still deleted, which is what actually removes the account from every
leaderboard.

## Three verification criteria that had no test

The plan's verification list named them; the suite did not cover them.

- **The 24h window rolls, it does not reset.** Full at 23 hours, open again at
  25, and slots free individually rather than all at once — a calendar-day
  reset would open the whole allowance at midnight.
- **Replying spends no quota.** Twenty inbound messages and twenty replies
  leave the counter untouched. This is the product's core promise — five new
  conversations a day, unlimited talking — and it was the one thing not
  asserted anywhere.
- **Corrections are unlimited on the free tier.** Fifty in a row, and nothing
  moves, because corrections are not a tracked bucket at all.

## A v1 conversation needs both people back before it comes back

The import waits for the second participant, however long that takes, and
imports nothing when only one has returned.

It would have been far simpler to import a thread the moment one side restored.
That is also the version that republishes someone's words into an account they
never opened, on the strength of a decision made by the other person. A
conversation is jointly authored; one author cannot consent for both. So
`legacyRooms` records sit staged until both sides have a v2 account, and a
thread whose second person never comes back is simply never imported.

This makes the whole thing a per-pair event rather than a cutover ETL, which is
why there are two halves: `scripts/migrate-messages.ts` only stages, and
`importLegacyConversations` runs at each restore. Whoever returns second finds
the first already marked, so the ordering needs no bookkeeping of its own.

## The attachments are copied years before anything reads them

The ETL stages a thread's photos and voice notes into our bucket immediately,
even though most of those threads will not be eligible to import for months and
some never will be. Copying lazily at import time would be strictly cheaper.

It would also be wrong. v1's Appwrite is being switched off, and the ETL run is
the last moment those 4,874 files can be read. A lazy fetch works perfectly
until the day the source is gone, and then it fails silently for every thread
still waiting — the ones belonging to the users slowest to return, which is to
say the ones this whole exercise is for. The bytes are cheap; the second chance
does not exist.

Rooms where _neither_ participant was staged are skipped, which is where the
cost actually gets controlled: those can never satisfy the both-sides rule.

## Imported messages pay out nothing

No token, no quota, no streak. The messages were already paid for in v1, and
that payment is coming back as the converted balance the restore credits —
awarding again would mint the same work twice. It would also mean a returning
user with a 400-message thread arrives at the top of the leaderboard for
something they did in 2023.

Read state is the opposite call: v1's `seen` flag is mirrored rather than
flattened to "all read". Flattening keeps the unread badge tidy at the cost of
permanently hiding a message someone genuinely never opened.

## The analytics dashboard is private, and that decides the tool

> **Amended 16 October 2026 — see _The paywall counts every way out_ below.**
> The paywall's uncounted back-button exit, a caveat in the event list rather
> than in this entry, is closed there; nothing above changes.

v1 published its analytics. `insight.langx.io` was a self-hosted Plausible CE
instance with the dashboard shared publicly, and there is a blog post on the
website inviting people to go and look at it. That was a coherent thing to do
for a product with nothing to sell: the numbers were traffic, and showing them
cost nothing while backing up the open-source promise.

v2 sells a Pro tier, so the same dashboard now reads out conversion rate,
churn, and which channel the paying users come from. Publishing that hands
pricing and channel strategy to anyone who asks, and it does it permanently —
a share link can be switched off, but what has already been read cannot be
unread. There is a second cost that has nothing to do with competitors: a
pre-release product's absolute numbers are small, and small numbers published
next to a paywall read as a dead app to exactly the people being asked to pay.

So v2's analytics dashboard is internal. The transparency that `insight` was
carrying moves, if it moves anywhere, to a curated public stats page built from
our own data — users, languages, messages, corrections, streaks — with no
revenue, conversion or funnel on it. That is a different artefact with a
different audience, not the same dashboard with a lock removed. It moved: that
page is `insight.langx.io`, and the line between what may be on it and what
may not is [`insight.md`](insight.md).

**The consequence is the tool choice.** Open source stopped being a
requirement the moment the dashboard stopped being public: self-hosting was
what made "go and audit our numbers yourself" true, and without that claim it
buys nothing but a ClickHouse instance to keep alive. What replaces it as the
constraint is mobile. v1's Plausible was web-shaped — Ionic meant a script tag
covered everything — while v2's revenue is mobile-first and sells through the
App Store, Play and the web at the same time. The tool has to answer one
question across all three: where in install → onboarding → first conversation →
paywall people stop, per channel, joined to RevenueCat's purchase events. A
pageview counter cannot answer it in any of its self-hosted forms.

**The tool is PostHog Cloud (EU).** It is the one option that is mobile-first
and answers the channel question without a second integration: an official
React Native SDK, funnels and retention rather than pageviews, and a
server-side RevenueCat connector that puts purchase events in the same
timeline as the behaviour that led to them, so a Play subscriber and a
Stripe-on-web subscriber land in one funnel. Its free tier is 1M events a
month, which is far above anything v2 will produce before it matters.
Self-hosting PostHog was rejected outright: Kafka, ClickHouse and Redis is
the opposite of this project's one-container API, and it would be paying the
full operational cost of self-hosting for a dashboard nobody outside the
team will ever open. EU Cloud rather than US, because the users are.

**This invalidated a store claim.** `docs/store/privacy-data-safety.md` said
the app carries no third-party analytics SDK. That was true while analytics
meant our own Plausible endpoint and stops being true the day the PostHog SDK
ships in the Expo build, so the document has been rewritten ahead of the
integration: PostHog appears in both tables, and the three properties the
store answers actually depend on — no message bodies, our own user id rather
than a device id, coarse IP geolocation off — are recorded there as
declarations rather than left as configuration someone can quietly change.
Apple's privacy questionnaire and Play's Data Safety form have to be updated
_before_ that build goes out, not after, and the promise-update copy in phase
13 is where users hear about it.

**`insight.langx.io` is gone from every repository**: the script tags on the
website, the token site and the Ionic app, the `INSIGHT` environment entry
and the "Insights" row in that app's about page, the `usePlausible` hook in
the abandoned React Native attempt, and the README links. The Better Stack
status page section was removed by hand, since it lives in their dashboard
and not in any repo.

The blog post announcing the public dashboard was deleted outright rather
than rewritten. Rewriting it would have meant a public article explaining
that the numbers became commercially sensitive the moment there was
something to sell — true, and a worse thing to say out loud than saying
nothing. The transparency claim it made is not being replaced by a smaller
claim; it is being replaced by the stats page, or by nothing.

**Shipped on 3 September 2026**, with three choices the paragraphs above did
not make. The opt-out is a device flag rather than a profile field, because
the first screens are captured before there is an account, and a refusal that
only takes effect after sign-in is not one. It is stored as the refusal, not
the consent, so that the failure every device flag is designed around — an
unreadable store — lands on the default rather than on a phantom "yes". And
session replay is off: a recording of a messaging app, however masked, is a
new answer on both store forms and a cost the funnel question does not need
paid. `docs/analytics.md` has the event list; the store consequences are in
`docs/store/privacy-data-safety.md`.

**Session replay was turned on on 11 September 2026**, and the sentence above
is the one being reversed. It was right about the funnel and wrong about what
comes after it. The funnel says how many people left a screen and nothing here
could say why: `onboarding_step_completed` counts the step being finished,
`$screen` counts it being seen, and the gap between the two is the entire
question. A masked recording is the only instrument that answers it without
asking anybody anything, and the events that were added after the original
funnel — a send that failed, a push nobody taps — were the same admission a
step at a time.

"However masked" is now load-bearing, so it is written down rather than
assumed. All text is masked, not only the fields somebody types into, and so
is every image, which leaves a chat recording as a column of grey blocks:
layout, timing and where the taps went. Console logs and network telemetry are
the two ways text would get past that — a log line is whatever was logged, a
URL carries the ids the events deliberately leave on the phone — and they are
the only two options in `analytics.ts` that are the SDK's defaults inverted
rather than repeated. The masks themselves are defaults too, and they are
written out anyway: a dependency bump that changed one would change what
leaves the phone without changing a line of ours.

Two prices, both paid where this repo can see them. It is a native module, so
it moves the `runtimeVersion` fingerprint and cannot arrive over the air — the
first build carrying replay is a store build, and older installs simply see no
update. And it is iOS and Android only: the SDK skips the plugin on web, so
`app.langx.io` records nothing and `enableSessionReplay` says
`Platform.OS !== 'web'` rather than `true` so that the web build does not
warn about a module it will never have. How many sessions are recorded is a
dial in PostHog rather than a constant here, for the same reason every other
threshold is config — set locally it would win over the project's, and
recording less would mean a release.

## The paywall counts every way out

**16 October 2026.** This reverses the event list's paywall caveat — and the
comment on the screen's `dismiss()` behind it — that a hardware back on Android
was "deliberately not fought over" and left "a known and countable gap": the
back button and the iOS swipe sent no `paywall_dismissed`, so those exposures
read as a view with no dismissal. That was cheap while the only question was
whether anybody bought. The redesign's paywall work is judged by how people
leave it, and a dismissal count whose missing share differs by platform cannot
be compared between iOS and Android, nor across a change that moves people from
the X to the swipe.

`usePaywallTracking` listens to the navigator's `beforeRemove`, the one place
every exit passes through, and sends `paywall_dismissed` once, with `exit`. It
never calls `preventDefault` and never waits: the X, back and the swipe still
close the paywall in one gesture. The X and "Continue free" flag themselves
before they navigate, because the X's `router.back()` is the same `GO_BACK` as
the back button. Leaving with a plan not held on arrival — a purchase, a
restore that found one, a gift code — is a conversion and sends nothing.

`paywall_viewed` moved with it. It is sent when the page is first drawn, after
the store wait the page already had (`STORE_WAIT_MS`), so that it can say what
the store had to sell; a screen left sooner is counted on the way out. Older
builds send it on open, so views are two series either side of this build, read
by app version.

What it still cannot see is the web browser's back button, which resets the
navigator rather than dispatching an action and so raises no `beforeRemove`.
On web that exit is the old gap: a view with no dismissal.

## Discovery filters live in the URL, not a store

The filter screen is pushed on top of Discover and has to hand its result back,
which route params do without introducing a global. The reason to prefer them
outright is the web build: a filtered search survives a reload and can be
pasted to someone, for free.

The cost is that a Pro filter can reach a free account — a pasted link, or a
subscription that lapsed while the link sat in a tab. The server answers those
with 403 by design (`DISCOVERY_PRO_FILTER_KEYS`, never a silent ignore), so the
client strips them before asking. An error page is a worse answer to "here is a
link to some people" than an unfiltered list.

## "Only my gender" is resolved on the server

It would have been half the code to translate the toggle into `gender=<mine>`
in the client. But only the server is certain what the viewer's own gender is,
and a client that had not finished loading its own profile would send an
unfiltered query that looked, on screen, exactly like a filtered one.

It is inert when the viewer's own gender is `undisclosed`: "people like me"
cannot mean "people who also declined to say", and narrowing to that group
would be a worse answer than not narrowing.

**It is free.** It was paid until now, and the reasoning that kept it paid was
that it is the one filter people use for safety rather than preference — so
gating it read differently from gating a convenience. That argument is
retired rather than amended, because keeping the safety framing while making
the filter free would leave the repo saying, in writing, that safety used to
be behind the paywall.

The real objection is smaller and harder to answer. This is the only filter
that can _never_ widen a result set — it takes no value and points at nobody,
it only narrows what you already see. So the account most likely to reach for
it is one that is being shown people it did not want to be shown, and the
account most likely to hit the paywall is the one already looking at too few
people. What it learns there is that the app is empty. Selling a filter that
makes a small pool smaller is selling scarcity back to the person suffering
from it.

That leaves the paywall with a rule that is easier to explain than the one it
replaces, not harder: **a paid filter names somebody else's attribute; a free
one names only your own.** `gender` and `city` take a value and aim it at
other people. `onlyMyGender` is resolved from the caller's own profile and is
inert for anybody who has not disclosed one — there is no third party in it.

## Gender changes twice a year, not never

This reverses an earlier decision, which said gender was set once and gave a
good reason: `gender` is an input to somebody _else's_ discovery filter, and a
filter whose subjects can move between its buckets on a whim is not a filter,
it is a suggestion. That much still holds, and it is why `gender` is still
absent from `updateProfileSchema`.

What the first decision did not price is who paid for it. Somebody whose gender
actually changed after they signed up — which is a thing that happens to real
people, unlike a birth date changing — had exactly one way to correct their
profile, and it was to delete the account and start again, losing their
conversations, their streak and their handle. That is a heavy toll to collect
from a small group in order to close a hole nobody was climbing through. Nobody
was cycling genders to game discovery. There was no evidence of the abuse, and
the defence against it was absolute.

A cooldown answers the filter argument as well as a lock does. At
`GENDER_CHANGE_COOLDOWN_DAYS` — 180 — there is nothing worth doing with this
field that a bad actor could do: half a year per move makes bucket-hopping
useless while leaving a real correction easy. The rule that stayed is the one
that mattered; only its severity changed.

`birthDate` stays out of every write path, and the distinction is now the
honest one rather than an accident of symmetry: a birth date cannot change, so
there is no legitimate case to serve. A gender can.

Three details make it hold:

- **The condition is in the update's filter**, not in a read before it, for the
  reason every other guard here is: two taps that race would both pass a
  check-then-write and the second would win, which would make the cooldown
  advisory — beatable by anyone willing to tap twice quickly.
- **The first change is free**, because onboarding never writes
  `genderChangedAt`. That preserves the old "answer the question you skipped"
  path exactly, and it is also why there was no migration to write: a profile
  from before the field reads as one that has never been changed, which is what
  it is.
- **`undisclosed` is now an accepted value.** The route used to refuse it
  because it was a one-way door with nothing behind it. Now that the door opens
  both ways, refusing it would only strand people who came out and changed
  their mind. It costs a move like any other, which is what stops
  `female → undisclosed → male` from buying two changes for the price of one —
  and why there is no `gender: 'undisclosed'` branch in the update's `$or`.

The client learns about the cooldown from `genderChangedAt` on its own profile
rather than from a refusal, so the field is drawn as locked before anybody taps
it. `GENDER_CHANGE_TOO_SOON` carries a `retryAt` the way the timezone cooldown
does, and exists for the stale client and the racing tap.

## Pronouns are free text, and gender is not

> **Amended 21 October 2026 — see _v3 draws no pronouns_ below.**

`pronouns` sits in `updateProfileSchema` beside `bio`, editable as often as
anybody likes, while `gender` two paragraphs up is rate-limited. The line
between them is the same one that decides which discovery filters are free:
**nothing searches on pronouns.** They are how a person is addressed, not a
bucket they are sorted into, so none of the filter-integrity argument applies
and there is nothing to protect.

Free text rather than a set of options, which is the choice that looks lazy and
is not. Pronouns are a fact about a language before they are a fact about a
person: Turkish has one third-person pronoun for everybody, Russian and Arabic
inflect the verb instead, and English's three-option list is an English answer
to an English problem. An enum would have to be either English everywhere or
eight incompatible enums, and the field would still be wrong for the ninth
language somebody speaks. Twenty-four characters and let people write it
themselves.

It is on `sharedProfileSchema` even though `gender` is not, which looks
inconsistent from the outside. It is the same rule again: that schema is a
deliberately narrow subset for a page handed to strangers, and the one thing
you least want a stranger's page to get wrong is how to address you.

## The shop is two ladders, and its order is the rule

> **Amended 19 October 2026 — see _Owning a rung above counts as owning the one below_ below.**

The catalogue was priced as a progression from the day it grew — 1,000 to
50,000 for frames, 1,500 to 100,000 for titles — and then sold as a shelf.
Anyone with 100,000 token could buy `title.legend` and ignore the nine rungs
under it, which made the price a number rather than a distance.

Each item now needs the one below it in the same kind. Frames and titles are
two ladders, not one queue: buying a frame has never had anything to do with
owning a title.

**The total sink does not change.** All twenty items still cost about 395,000
either way. What changes is that the prestige rows cannot be reached first —
Legend is 231,500 cumulative rather than 100,000 — so the top of the shop is
evidence of a long time spent here, which is the only thing a cosmetic in this
app is for.

The gate is _own the one below_, not _own everything below_. Read against a
catalogue nobody has skipped rungs in, the two are the same rule by induction.
They differ only for the accounts that were **given** rungs, and those are the
ones the weaker rule protects: `grantWelcomePack` writes with `$addToSet` and
never comes through `purchase`, so a subscriber holding gold without silver has
to keep moving. Asking them to go back and buy the rungs under a gift would
turn a gift into a bill.

New packs start at the bottom for the same reason. They used to hand out the
2nd, 4th and 7th frames and the 2nd title, which was fine for a shelf and
incoherent for a ladder. Starting at the bottom is what collapses the two
readings of the gate into one sentence: **you buy them in order.**

Two things this made load-bearing that were not before. `COSMETICS`'s array
order is now the rule, so `cosmetics.test.ts` asserts each kind is strictly
ascending in price — otherwise the shop could ask somebody to buy the expensive
thing first while showing them a bargain they are not allowed to have. And
`previousCosmetic` is derived from the order rather than from the price, so a
repricing cannot silently reorder what has to be earned first.

The condition is checked twice, like every other guard in `purchase`: once as a
read that produces a useful message, and once inside the atomic filter, which
is the one that counts. Both cosmetic conditions live under a single
`cosmetics` key there — a second key of the same name in that object literal
would have replaced the first rather than added to it, and the one that lost
would have been the guard against paying twice for the same item.

## Owning a rung above counts as owning the one below

_19 October 2026._ The v3 store draws frames as art, and the art sheet has six
frames that sit between today's rungs by price: Washi Tape, Linocut, Indigo
Dye, Mosaic, Seal and Fret, and Marquetry. Somebody who climbed the ladder in
order owns the rung under each inserted one, so the gate above opens those for
them as it is. It does not for anybody holding rungs with gaps between them —
frames bought while the shop was still a shelf, or the older welcome packs,
which handed out Running Stitch, Origami Fold and Khokhloma without the rungs
under them. Somebody holding Woven Reed (`frame.sky`) without Running Stitch
would find Linocut, a rung under a frame they already wear, locked behind one
they never wanted.

So the gate widens by one clause: **owning the rung below, or any rung above
it, opens a rung.** `ladderOpeners` lists those ids and `purchase` puts them in
its atomic filter as `$in`, where the old rule had `$all: [previous]` — the read
and the write still ask the same question. On a catalogue nobody has skipped
rungs in, this is the old rule; it differs only for people holding something
higher, and owning something dearer is evidence enough of the climb. Nothing
above a rung costs less than the rung, so it is not a shortcut.

The Pro welcome pack keeps naming its frames by id — Papel Picado, Running
Stitch, Woven Reed and Origami Fold (`frame.slate`, `frame.bronze`,
`frame.sky`, `frame.silver`). They are no longer the first four rungs, and that
is fine under the wider gate: every rung up to and just past the pack's top is
open to a pack holder. `cosmetics.test.ts` now asserts that, rather than that
the pack is a prefix of the ladder.

## A voice note plays at half speed, rather than being recorded twice

The feature people ask for is "say it again, slowly", and the obvious build is
a second recording: the speaker records the same sentence twice and the
listener picks. That costs a field on `Media` — which is a single flat object
on messages, posts and corrections alike — a second presigned upload, a second
`assertMediaAllowed` call for the bucket check, and a ruling on whether two
files spend one unit of the media quota or two. All so somebody has to say the
same thing twice before their voice note is any use to a learner.

`expo-audio` already does it: `setPlaybackRate` is in the version we ship, and
the whole feature is a toggle in `AudioBubble`. Nothing on the server, nothing
in the schema, no new upload, and it ships over the air.

The two are not the same thing, and the cheap one is better for the common
case. A second take is a person re-articulating; half speed is the same
recording stretched. But the sentence somebody needs slowed is almost always
one they nearly caught, and for that, stretching is the right tool — and it
works on every voice note ever sent, including the 1,270 imported from v1,
rather than only on the ones somebody thought to record twice.

**Pitch correction is what makes it work at all**, and the argument that turns
it on behaves differently on each platform. iOS corrects pitch by default and
reads `'high'` as the algorithm; Android ignores the argument and preserves
pitch anyway; **web starts with it off and only enables it when `'high'` is
passed** — `AudioPlayer.web.ts` sets `preservesPitch = (quality === 'high')`.
Dropping that argument would leave two platforms fine and turn the web build,
which is the one on app2, into a growl. Nobody learns pronunciation from a
growl.

The toggle is local state, not a preference. This is per sentence, not per
person: the note you need slowed is the one you did not follow, and the next
one is usually fine.

**1.5× joined later, and half speed is still the first tap.** Half of every
exchange is somebody listening to their own language spoken by a learner —
slowly, with pauses — and for them the useful direction is faster. So the
toggle became a cycle over `PLAYBACK_RATES` (`0.5, 1, 1.5`) rather than a
second button, and it steps _down_: from normal one tap is still half speed,
the next is 1.5×, the third is back to normal. Stepping up would have put the
learner's control behind the native speaker's, and taught everybody who
already used it that a tap now speeds the sentence they could not catch. 0.5
stays at 0.5 for the reason it was chosen — a quarter loses the sentence,
two-thirds is not different enough to be worth a tap — and pitch correction
covers the fast stop the same way it covers the slow one.

## No photo until they have written to you five times. From anybody.

The failure this exists to prevent has one shape: the first thing a stranger
sends is a photograph, and the person receiving it did not agree to look at it.
Moderation cannot fix that one. A report arrives after the picture has been
seen, and being right afterwards is not the same as it not happening.

So the rule is structural rather than punitive: you can send no attachment to
somebody until they have sent you `MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES`
messages. Nothing has to be detected, nobody has to be judged, and there is no
model deciding what a photograph contains.

**Received, not exchanged.** The first version counted both people's messages
together, and that had a hole the size of the rule: send five messages to a
stranger yourself and the sixth could be a photograph. A shared total never
required the other person to take part, which is the one thing that can stand
in for their consent. Counting what _they_ sent makes the gate theirs to open,
and asymmetric on purpose — one side of a thread can be unlocked while the
other is not.

**There is no exception, and that is the feature.** Not for Pro, not for
Polyglot, not for somebody with a long history who has opened a new thread. A
paid tier attached to this rule would say the behaviour is acceptable from
customers, and it is not acceptable from anybody. It is also the only version
that survives being said in one sentence: _photos unlock once they have written
to you five times, for everyone._ Every carve-out costs a clause, and a rule
people cannot repeat is a rule that does not deter.

Five, because it is more than a greeting and fewer than a conversation. Two is
cleared by "hi" / "hi". Twenty breaks the ordinary case of sending a picture of
the menu you are asking about.

**The gate is on `POST /messages/upload-url`, not on the send.** The client
uploads straight to the bucket through a presigned URL and only then emits
`message:media`, so a check at send time refuses a message pointing at a
photograph we have already stored and can already serve. Refusing to _sign_ is
what stops the bytes. `sendMediaMessage` checks too, for a URL signed a moment
before the fifth message was deleted and for any future transport that forgets
the first check — that one is the belt, not the braces.

`messageCountBy` — the count split by sender — rides the `findOneAndUpdate`
that `recordMessage` was already issuing for `lastMessage` and `unread`, so the
counter is free. Its **absence** means something specific: the conversation
predates it. Those are the threads with the most history, so
`messagesReceivedFrom` counts them through the `conversation_sender` index
rather than reading a missing field as zero and locking a two-year-old
conversation out of sending a photo — a cost that decays to nothing as old
threads get their next message.

The client is told how many more are needed rather than just that it cannot,
and the camera is disabled rather than hidden. A control that vanishes teaches
nothing, and a rule nobody knows about deters nobody.

## Referrals — the handle is the code, and the award waits for a real message

> **Amended 20 October 2026 — see _A sticker pack can be given to a chat partner, behind a switch_ below.**
> **Amended 18 October 2026 — see _Give a week, get a week, behind a switch_ below.**

_Amended 5 September 2026: the invitee is now paid too — see the end of this
entry._

**There is no generated code.** The handle already is one: a public address at
`/<handle>`, already unique, already memorable enough to say out loud, already
the thing people share. A second identifier would be a second thing to keep
unique, a second thing to reserve, and a second thing to explain. The invite
link is the profile link plus `?invite=1`, so every link ever shared still
resolves and the failure mode when the marker is stripped is today's behaviour
rather than a 404.

**Nothing is paid for signing up.** This is the whole design. `signupBonus.ts`
used to say, correctly, that there was no farming incentive to guard against —
token cannot be bought, sold, traded, transferred or withdrawn, so a second
account earned its owner nothing. A referral award breaks exactly that: it is
the first mechanism where a throwaway account is worth something to the account
that made it. So the award does not fire on the sign-up. It fires when the
invitee has verified an email, finished onboarding, and _earned_ — a message, a
correction or a pronunciation answer. Farming it costs a real conversation with
a real person per fake account, which is the price this whole economy is built
to charge. The comment in `signupBonus.ts` has been rewritten to say so rather
than left to become quietly false.

**Two kinds, not one.** `refId` is unique per `{userId, kind, refId}`, so one
kind keyed on the invitee can pay exactly once. The alternative was a prefixed
second refId, the `mutualRefId` trick — which is right when the _same_ award is
earned for different things, and this is not that. `tokenHistory.ts` labels a
row by its kind, and one kind would show two rows both reading "Invite bonus",
one worth a thousand and one worth four, on the same day. Telling somebody
where their tokens came from is the only job that screen has.

**Both are grant kinds.** All-time only, never the week or month. The existing
argument for that list was launch week — a converted v1 balance topping the
weekly table with tokens earned in 2023 — and referrals are worse in kind
because they are _repeatable_: twenty activations in a week is twenty thousand
tokens for somebody who did not send a message, every week, indefinitely. The
week and month tables rank practising, and inviting is not practising.

**The subscription top-up does not break "tokens cannot be bought."** The claim
is that nobody can buy their own, and that survives exactly: the subscriber
receives zero, and the only account that moves is one that spent nothing.
`welcomePack.ts` stands word for word — money buys items and never token, _for
the person who paid_. What does change is that an all-time rank can now move
because somebody else paid. That is a real cost and it is accepted knowingly,
with `legacyTokenConversion` as the yardstick.

It is also gated behind the activation, which is the guard on the one path
where real money touches this economy. Without it, a stolen card on a throwaway
account is worth four thousand tokens for no human effort.

**`INITIAL_PURCHASE` and nothing else**, plus a free → paid transition edge in
`refreshEntitlement` for the webhook that never arrives.
`ENTITLEMENT_GRANT_EVENTS` also holds RENEWAL, PRODUCT_CHANGE, UNCANCELLATION
and four more; every one is a grant and none is somebody starting to pay for
the first time. Three independent things stop a renewal paying: the explicit
event check, the pre-image edge, and `refId` being the invitee. The third is
sufficient on its own — and relying on it alone would mean the _first_ renewal
after launch pays, which is harmless today only because `referrals` starts
empty. That is luck, not a property.

**`referrals._id` is the invitee**, not a field with a unique index on it.
"A person has exactly one referrer, ever" is the primary key rather than an
optimisation somebody could drop: it needs no declaration in `indexes.ts`, and
a second attach is an E11000 rather than a race two readers both win.

**Every attach failure is silent.** An unknown handle, a deleted referrer, a
self-referral, a second attempt: all write nothing and throw nothing. The
caller is `createProfile`, the account is real and the profile is written
either way, and failing a sign-up over a mistyped username punishes the wrong
person for the wrong mistake. `referredByHandle` carries `.catch(undefined)` so
even a malformed code is a 201 rather than a 400.

**The award is settled from the earning path, not a sweep.** A nightly job
would need a partial index over rows that never expire and would land the
reward hours after anything the referrer did — for a referral programme, that
is most of the value gone. `awardForSend` already holds the sender's profile as
a pre-image, so `referredBy` is a property access on a document in memory:
somebody nobody invited, which is nearly everyone, pays nothing for the check.

**Award first, latch second.** A crash between them under-records the audit row
and self-heals on the next call, because `awardTokens` answers `duplicate` and
the latch is rewritten. The reverse marks a referral paid that never was, which
nothing can recover.

**Returning v1 users cannot be attributed, and that is accepted.**
`restoreLegacyProfile` writes the profile directly and fires from
`afterEmailVerification`, where there is no request body to carry a code. The
alternative — a post-onboarding endpoint — would destroy the property
everything else rests on: attribution is written exactly once, at account
creation, and nothing can change it afterwards. No copy promises otherwise.

**Amendment, 5 September 2026 — the invitee gets a welcome.** Behic asked
whether the person who _took_ an invite gets anything, and the answer was no.
Now it is `TOKEN_RULES.referral.inviteeActivation` (750 — with the 250
sign-up bonus, an invited newcomer starts on `inviteeTotal`, 1000, which is
the figure the invite page quotes), paid once, at the same activation moment
as the referrer's award and from the same `settleReferral` call, as a
`referralWelcome` ledger row with the invitee's own id as `refId`. The gate is
unchanged, so "nothing is paid for signing up" is still literally true; what
changed is that the moment already worth 1000 to one side is now worth 750 to
the other. The invited landing page (`app/[username].tsx`, the `?invite=1`
branch) says all three numbers out loud, from `TOKEN_RULES`, so a newcomer
knows what taking the link is worth before they sign up. It is a grant kind,
so it stays off the weekly and monthly tables. A frozen referrer does not
withhold it (the activation was the invitee's own doing); a deleted referrer
ends the referral for both sides, as before.

**Amendment, 6 October 2026 — activation is a conversation, with limits.** An
invite now pays once the invitee has had a two-way conversation — both sides
have written — with someone other than the inviter, rather than on their first
earning ledger row. The signal is the invitee's own reciprocity bonus
(`mutual:<conversationId>`), whose conversation names the other side.
`awardForSend` writes that row only for a live exchange, so conversations with
an official account and history imported from v1 do not count, and the reply
that makes a conversation two-way now settles the other side's referral too —
the invitee does not have to write again for it to land. A frozen invitee is
not activated, as before.

Two more rules sit beside it. A monthly limit per inviter,
`TOKEN_RULES.referral.maxActivationsPerMonth` (10), counted per calendar month
in UTC — the same calendar `queueReferralGifts` counts its year in, so the two
agree on what a period is. Past it the invitee's welcome is still paid; the
inviter's activation award is not, and the activation does not count towards
their referral gifts of Pro. And no payout when both accounts share a network
or a device — a `session.ipAddress` or a `devices.deviceId` in common — for
either side, the subscription top-up included. Each is recorded on the
referral row as `unpaidReason` (`monthlyLimit`, `sharedNetwork`,
`sharedDevice`), because the ledger cannot represent a withheld payment on its
own. Referrals that were already activated keep what they were paid.

**Amendment, 11 October 2026 — the invite also rides on the sign-up.** The
`pendingReferrer` device flag was the only carrier, and it lives in one
browser. An email sign-up on the web whose verification link was then opened in
a phone mail app's own browser reached onboarding with an empty flag, and the
invite was silently lost. The sign-up body now carries `referredByHandle` /
`referredBySource` as well, and `rememberSignUpReferrer` writes them onto the
Better Auth `user` document as `signUpReferrer` — a field beside `terms`, for
the same reasons (it exists before any profile does, and it goes with the
account), and never an index. `createProfile` uses it only when the form sends
no code of its own, so a typed code still wins as `resolveReferrer` says, and
it goes through the same single `attachReferral` call: every check, every cap
and the one-referrer-per-invitee key apply to it unchanged. Attribution is
still written once, at onboarding; nothing reads the note after that.

Emptying the invite field is an answer as well, and the form says so with
`referralDeclined` rather than by sending nothing — sending nothing is exactly
when the note is used, so a code somebody deleted would have come straight
back. The same flag stops the device copy refilling the field on the next
launch.

What it does not cover, knowingly. **OAuth sign-ups** do not carry it: they
stay in one browser, where the flag survives. **An invite opened in an in-app
browser** (Instagram, WhatsApp) **with the sign-up done afterwards in Safari or
Chrome** is lost as before, because nothing about that invite ever reached an
account; recovering it would mean matching the two browsers to each other,
which is fingerprinting, and is not done. If the sign-up itself happened in the
in-app browser, the note covers it. The invite code field at onboarding remains
the path that always works.

## Give a week, get a week, behind a switch

_18 October 2026. Changes the referral reward recorded above — a month of Pro
for every three invitees who become real users — for activations that happen
while `flags.giveAWeek` is on. The switch starts off, and off is exactly the
rule above._

A month for three was a reward almost nobody could reach: it asks for three
friends who each sign up and each have a real conversation, in an app small
enough that one is already a lot. And the friend who took the link got tokens,
which say nothing about what Pro is. While the switch is on, every invitee who
becomes a real user earns the inviter a week of Pro and gives the invitee a
week of their own, both through the gift path every other door already uses —
a `proGifts` row, a RevenueCat promotional grant, ends stacked on whatever gift
is already running. The lengths and the cap are `PRO_GIFT_RULES.giveAWeek`.
Behic authorised building it on 18 October 2026, behind a switch he turns on.

**Activation is unchanged**, and so is everything the referral entry above
says about it: a two-way conversation with somebody other than the inviter,
verified and onboarded, never a guest or a frozen account, and no payout across
a shared network or device. The tokens are unchanged too; the week replaces the
month, not the award. Each side's week follows the rule its tokens already
follow:

| The activation                            | Inviter's week | Invitee's week |
| ----------------------------------------- | -------------- | -------------- |
| Paid normally                             | yes            | yes            |
| Inviter frozen                            | no             | yes            |
| Inviter past the monthly limit            | no             | yes            |
| Inviter's year already full               | no             | yes            |
| Shared network or device                  | no             | no             |
| Inviter deleted, or invitee not activated | no             | no             |

**The yearly cap is the key space, not a count.** `maxReferrerWeeksPerYear`
(12 weeks, proposed and waiting for Behic's word), counted per calendar year in
UTC like the month it replaces. The inviter's weeks are keyed
`referralWeek:<user>:<year>:<slot>` with slots from one to the cap, so two
activations settling at the same moment cannot both take the last week: one
wins the slot's `_id` and the other finds none. A slot does not name the
activation that took it, so the row carries `invitee`, and
`proGifts.user_invitee_unique` refuses a second week for the same activation
in any slot — which is what makes a settle that runs twice, before or after its
latch, the same week instead of the next one. The invitee's own week is
`invitedWeek:<user>`: a person is somebody's invitee once in their life.

**An activation keeps the rule it started under.** The rule is written on the
referral row (`proReward: 'week'`) before any gift it decides, and read back
from there on every later settle, so a settle that crashed under the switch and
runs again after it was turned off still finishes the week rather than
starting a month. `queueReferralGifts` leaves a `week` activation out of its
count of three for the same reason: it has had its gift. Nothing already given
is taken back. One or two activations already counted towards a month when the
switch goes on stay where they are; turning them into weeks would be giving
away Pro, which is Behic's to decide, and is not done here.

**No new gift source.** Both weeks are `source: 'referral'`. The "You're Pro
now" screen, the operator panel and every installed build already know that
source; a week has `months: 0`, so the welcome falls back to its title without
a length, as it does for the streak's week. The letter tells the two weeks
apart by `invitee` — on the friend's own row it is the friend — and has a first
line for each: `introReferralWeeks` names no number for the friend, whose
length is config of its own, and `introInvitedWeeks` tells the friend why.
The rest of the letter, the reminders and the goodbye are the ones every gift
sends (`docs/notifications.md` → _Gifts of Pro_): what was given and until
when, never an offer, so no promotions consent is asked.

**Somebody who already has Pro.** On a gift that ends, the week goes on the
end of it. On a store subscription it cannot: a promotional grant runs beside
the subscription and neither pauses nor extends the store's billing. Since 20
October 2026 the week is then skipped whenever the subscription runs past it —
see _An earned gift skips somebody already paying for Pro_ below. On a
lifetime there is nothing to add to, and the row is skipped as every gift on a
lifetime is. Either way it still takes its slot. So the invite screen promises a
subscriber or a lifetime nothing for themselves: it offers the friend's week,
and sells nothing.

**16–17.** The referral rules have no age rule: an inviter or invitee of 16 or
17 earns exactly what an adult earns, and the weeks follow them. The letter is
the gift letter that already reaches 16–17-year-olds for a streak or a code — a
record of something given, under the message switch — so the proposal for
Behic is to leave it as it is.

**The invite screen** leads with "Give a week of Pro, get a week" while the
switch is on: the deal as the title, the length on a block, and the block's
one yellow button, which is the share; the inviter's cap under it. A guest sees
the deal and a button that makes the account an invite link needs. Off, the
screen is exactly what it was.

**Not in this change.** The 7-day streak share card saying "I earned a week of
Pro by practising 7 days": the app cannot tell whether that week was actually
granted — a lifetime holder's is skipped, and `proGiftStreaks` is not on
`/profiles/me` — so it needs a field of its own first. Partner codes, the
other half of the bold move, are separate. The published copies of the rule —
the Terms (§5), the website's plans page and FAQ, the GitBook pages on free Pro
and on invites, and `docs/store/listing.md` — say three for a month, and stay
true while the switch is off; their changes are drafted to merge when it is
turned on.

## Countries are a compile-time table, like languages

`profiles.country` was a free-text two-letter field, which meant the edit form
asked people to type "GB" and nothing stopped them typing "gb" — while the
filter searched for one exact spelling. Both sides now go through
`countryCodeSchema`, which normalises case and rejects anything that is not a
real code.

The table is generated from Node's own ICU data rather than hand-written, then
filtered twice: deprecated codes are dropped by keeping only codes that are
their own canonical form, and aggregates are excluded by name. `ZZ` — ICU's
"Unknown Region" — survived the first pass and would have validated as a
country; a test now asserts it does not.

Search folds diacritics, which is not cosmetic here: the English name of the
country most of v1's users live in is spelled "Türkiye", so without folding the
single most likely search on the filter screen returns Turkmenistan and the
Turks & Caicos Islands and nothing else.

## A new account starts with tokens, and grants do not rank you

> **Amended 1 December 2026 — see _Paying for Pro brings tokens each month, and a week of Pro to give_ below.**
>
> **Amended 20 October 2026 — see _A sticker pack can be given to a chat partner, behind a switch_ below.**

A brand-new account had a balance of zero, which made the token store inert on
day one: every row priced out, nothing to try, and no way to find out the
economy is real. New accounts now start with `TOKEN_RULES.signupBonus`.

The amount is the price of a streak freeze plus change, and deliberately below
the cheapest cosmetic. The freeze is the one thing worth owning before you have
earned anything — it protects the first day you miss — and buying it is how
someone discovers the store works. A grant that bought a frame outright would
make the cheapest frame mean nothing.

There is no farming incentive to defend against: tokens cannot be bought, sold,
traded, transferred or withdrawn, so a second account earns its owner nothing
they can use on the first.

**Adding it exposed a bug that was already shipped.** `awardTokens` increments
all four period aggregates, so a one-off grant lands in this week's, this
month's and this year's buckets — the ones the leaderboard ranks. A signup
bonus would have put every new account above people who had actually talked to
someone, and the same was already true of `welcomeBack` and
`legacyTokenConversion`: on launch week, returning v1 users would have topped
the weekly table with tokens earned in 2023. That is not what the divisor
decision was weighing, which was only the all-time table.

So `TOKEN_GRANT_KINDS` credit **all-time only**. All-time is where a spendable
balance is read from, so grants stay spendable; the ranked periods stay a
record of what someone did in them. `adjustment` is deliberately not a grant —
it exists to correct a real award, so it has to land where that award did. The
ledger row still carries every period key, so a recompute can always see where
an award actually fell.

## A sticker pack can be given to a chat partner, behind a switch

**20 October 2026.** Behic asked whether store items can be gifted; the
research answered "conditional yes, sticker packs first, and the Terms change
before anything ships". This is that first step, built switched off:
`flags.stickerGifts` in `appConfig`, default false, thrown with
`scripts/maintenance.ts flag stickerGifts true`. Off, the endpoint refuses
with `disabled`, the pack page draws nothing new, and every sentence in the two
entries above stays true.

**On, one of them stops being true.** "A second account earns its owner
nothing they can use on the first" — a gift is the first path by which a
throwaway account's tokens can reach another account, as an item. What bounds
it is not the conversation threshold, which two accounts held by one person
can clear by talking to themselves, but the caps times the price:
`STICKER_GIFT_RULES.sendsPerWeek` (1) and `receivesPerMonth` (2), on packs
priced 1,000–1,500, is at most about 3,000 tokens' worth of items a month into
any one account — a few days of what an active person earns. That is the
claim the switch trades the old sentence for, and the reason the caps are
unique indexes rather than counts.

**What a gift is.** The giver buys a new copy for the recipient; nothing the
giver owns moves. A transfer would let the items a subscription hands out move
to somebody who never paid, and money would be buying things for other
people. The recipient's balance is untouched and no leaderboard moves:
spending is not ranked. The row it leaves in the thread is written by the
server, like a call's, and is refused everything a call's row is refused
(`isServerRecord`) — no reply, reaction, correction, star, pin or withdrawal;
hiding your copy and reporting stay.

**What has to be true, all of it** (`modules/tokens/stickerGifts.ts`):

- **A sticker pack with no condition** (`isGiftableCosmetic`). Frames and
  titles are ranks and are not given in this step; anything with `requires`
  describes the holder's own achievement. Streak freezes and day repairs are
  never giftable: a streak triggers Pro gifts, and another person's tokens
  protecting it would be tokens buying a piece of Pro.
- **A chat partner**, through `assertConversationAccess` — participancy and
  blocks in both directions, live — and never yourself or an official account.
- **Adults at both ends** (`isAdult`), the newcomer hello's rule. A gift is a
  known way for an adult to approach a 16- or 17-year-old.
- **Each side 50 messages and the thread three days old**
  (`stickerGiftThreadOpen`), the testimonial gate's numbers.
- **A giver account at least 14 days old**, not frozen, not suspended.
- **A recipient** not suspended, frozen or deleted, with nobody having
  reported the other in either direction, under this month's cap, and not
  sharing a network or an installation with the giver (`sharedOrigin`, the
  referral's check). All of those read to the giver as `unavailable`, never
  explained.
- **They do not own it yet** — refused before anything is charged, and again
  in the grant's filter.

**One transaction.** Two documents change — the giver's `tokenSpent` and the
recipient's `cosmetics` — so `purchase`'s single atomic update is not
available, and `repairDay`'s compensating write would leave a moment where one
person had paid for a pack the other did not have. The gift's row (whose unique
indexes hold the idempotency and both caps), the charge, the grant, the
message, the ledger line and the thread's last line commit together. The
replica set Better Auth already needs is what makes that possible.

**The Terms changed first, 21 October 2026.** §7 on langx.io now names gifts
between users as the one exception to "not transferable", and §6 says a gift
moves no tokens (langx/website#288, which also adds the sentence to langx.io's
tokens page); the GitBook token page carries it too (langx/docs#57). Two
phrases moved from the draft to match the code: "within the limits shown in
the App" became "within the limits the App sets", because the monthly receive
cap and every `unavailable` reason are never shown; and "for another user"
became "for someone you have a conversation with", because only a chat partner
can receive one. The draft in `docs/drafts/` is deleted; the Terms are the
text now. `stickerGift.honesty` already says what the new paragraph says.

Still owed before the switch goes on: the "not transferable" line on
token.langx.io (eight locales, still true of tokens as it stands), the
per-partner correction-farming cap, and the App Review note — "Gifts are
bought with earned in-app points that cannot be purchased." That note holds
only while tokens cannot be bought: nothing in Apple 3.1.1 or Google Play's
payments policy stands against it today, and if tokens or items are ever sold
for money, gifting falls under in-app purchase rules.

**21 October 2026, later.** All three are done or waiting on Behic: the
per-partner correction cap (_One person's sentences pay ten corrections a
day_), the token.langx.io line (langx/token-website#35), and the App Review
note, drafted in `docs/store/3.0-app-review-notes.md` for Behic to paste and
submit. The switch is still off; the note's checklist says what has to be true
when it goes on.

## Language levels are v1's four, not CEFR's six

`A1…C2` was replaced by Absolute beginner / Beginner / Intermediate / Fluent.

The reason is the migration rather than taste. v1 stored a number, 0–3, and
`LEVEL_TO_CEFR` squeezed it onto six bands — sending v1's top to `B2` on
purpose, with a comment admitting the compromise: an inflated level produces
confident bad matches. `C1` and `C2` were bands no migrated user could ever
occupy. Four tiers make the mapping exact, and that compromise is retired.

It is also a scale people can answer honestly. CEFR is a formal qualification
most speakers have never been assessed against, so on a self-declared field it
invites guessing; "beginner" and "fluent" do not.

The cost is a one-off conversion of stored data, `scripts/migrate-levels.ts`,
and it must run **after** the profile ETL or the ETL writes fresh CEFR values
behind it. The conversion under-claims deliberately: six bands collapse to
four, `C1` and `C2` both land on `fluent` because there is nothing above it,
and nobody is promoted by a migration they did not ask for.

`cefr.ts` became `level.ts` rather than keeping a name that would have lied
about its contents.

## A third tier, and the four things two tiers were hiding

> **Superseded — see _One plan: Pro_ at the end of this file**, and before
> that in part by _The plans are Fluent and Polyglot_ below. The
> tier identifiers are unchanged and everything about the shape of the table
> still holds. What is no longer true is the sentence after this one: the two
> tiers no longer share quotas or capability flags.

`PLAN_TIERS` is `free | pro | pro_plus`. Pro+ is a **strict superset** of Pro:
same quotas, same three capability flags, plus `nearby` and `copilot`.

Adding it was cheap for the reason the table was built that way — `PLAN_LIMITS`
is a `Record<PlanTier, PlanLimits>`, so TypeScript demanded exactly one new row
and not one `hasFeature`/`quotaLimit` caller changed. Nothing compares tiers;
there is still no `tier > 'free'` anywhere, and `isPaidTier` is a not-free
test, not an ordering. Keep it that way.

**Neither Pro+ feature exists.** `nearby` needs the `sort=nearby` branch that
`$geoNear` forces into its own pipeline, and `copilot` has no code at all. The
tier is sold anyway — that was a product call — so the paywall marks both rows
`COMING SOON` from a required `shipped` field in the copy table. A boolean
someone has to come back and flip is the only version of that promise the
compiler can hold us to.

Widening the table surfaced four bugs that two tiers had kept invisible:

- **`effectivePlanTier` never expired Pro+.** The guard read `tier !== 'pro'`
  and returned early. With two tiers that was the same test as `tier === 'free'`;
  with three it meant an expired Pro+ subscription kept its tier forever — the
  one failure the function exists to prevent, reappearing on the new tier.
- **The webhook could not tell the tiers apart.** `revenueCatEventSchema` never
  declared `entitlement_ids`, so all eight grant events wrote `tier: 'pro'`
  blindly. `PRODUCT_CHANGE` is a grant event, which made the upgrade/downgrade
  event silently downgrade every Pro+ subscriber who touched it.
- **`EXPIRATION` wrote `free` unconditionally.** An expiry says something ended,
  never what is left; a lapsed Pro+ over a still-running Pro has to land on
  `pro`. No field on the event can say that, so the handler now reconciles
  against RevenueCat and only falls back to `free` when it cannot be asked.
  The fallback swallows the error deliberately: a non-2xx would put RevenueCat
  into a retry loop over something already handled correctly.
- **`toPublicProfile` read the raw stored tier.** A subscription whose
  `EXPIRATION` was late or lost kept showing everyone else a PRO badge the
  server already refused to honour. It now goes through `effectivePlanTier`,
  the same rule every guard uses.

The client half of the entitlement flow, which had never been built, now
exists: `react-native-purchases`, offerings read for real prices, purchase and
restore, and `POST /billing/refresh` called immediately after a purchase rather
than waiting on a webhook that may be seconds late or lost.

**`Purchases.logIn(userId)` runs from the root layout, not the paywall.** The
identity has to be right before a purchase is possible, not at the moment one
is attempted: the server keys everything off `app_user_id`, so a purchase made
under an anonymous RevenueCat id is real on the store and invisible here, and
no later `logIn` moves it.

## Pro+ products grant the `pro` entitlement too

> **Superseded — see _One plan: Pro_ at the end of this file.** Fluent and
> Polyglot were merged into one plan on 28 September 2026; what follows is the
> record of the two-plan design.

Two entitlements, `pro` and `pro_plus`, and every Pro+ product is attached to
both. It falls out of the packaging — a Pro+ subscriber _is_ a Pro subscriber —
but it buys two concrete things.

A subscriber therefore almost always holds both ids at once, so something has
to pick: `ENTITLEMENT_PRECEDENCE` resolves Pro+ over Pro. That is a resolution
rule for concurrent entitlements, not the tier ordering ruled out above.

It also degrades in the right direction. Any guard that still asks only about
`pro` — and, before the client was written, the entire server did — reads a
Pro+ subscriber as Pro rather than as free. The failure mode of forgetting the
new tier somewhere is "gets less than they paid for", never "gets nothing".

The dashboard side has one wart worth knowing: **entitlement identifiers cannot
be renamed after creation.** The project was set up with `langx_pro` while the
code had always hardcoded `pro`, so `getProEntitlement` looked up a key that
never existed and nobody could have been granted Pro by a successful purchase.
Fixing it meant creating `pro` and deleting `langx_pro`, which was free only
because there were no customers yet.

Package identifiers have the mirror-image constraint: a reserved one
(`$rc_monthly`, `$rc_annual`, `$rc_lifetime`) can be used once per offering, so
Pro's three kept them and Pro+ had to take custom ones. A custom identifier
reports `packageType: 'CUSTOM'`, so the SDK can describe Pro's billing cadence
and not Pro+'s — which is why `PACKAGES` carries `period` itself instead of the
paywall reading it off the SDK for one column and guessing for the other.

## The v1 loyalty gift goes through RevenueCat, not the database

Two rungs, cut at v1's measured percentiles and handed out automatically the
moment a returning user's email is verified:

| v1 balance     | gift          | roughly |
| -------------- | ------------- | ------- |
| ≥ 37,821 (p99) | lifetime Pro+ | 14      |
| ≥ 9,136 (p90)  | lifetime Pro  | 140     |

The numbers are `LOYALTY_LIFETIME_GRANTS` in `packages/shared`, from
`inspect-v1-economy.ts`'s measurement of 1403 wallets (median 20, max 2.28M).
The median wallet holds twenty tokens, so either cut separates cleanly — nobody
lands on a rung by accident, and the thresholds can move without touching code.

**The obvious implementation is wrong.** Writing `tier: 'pro'` straight into
`profiles.entitlement` looks like the whole feature and survives about as long
as the user's next visit to the paywall: `refreshEntitlement` replaces the
stored tier with whatever RevenueCat reports, so a database-only gift is erased
by the first `/billing/refresh` — which the paywall calls after a purchase and
on "Restore purchases", and which the restore itself now calls the moment the
grant is in, so the tier is right before the welcome-back screen is even read.
Anything that grants entitlement has to go through RevenueCat, which
is what `grantLifetimeEntitlement` does (`POST .../entitlements/{id}/promotional`,
`duration: 'lifetime'` — there is no `end_time_ms` that means "never expires").
Granted there it also survives a reinstall, shows up in the dashboard, and can
be revoked.

The Pro+ rung grants **both** `pro_plus` and `pro`, mirroring how the Pro+
products are configured. Precedence resolves `pro_plus` alone correctly today,
so this is insurance: a gifted Pro+ subscriber should be indistinguishable from
a paying one, including to whatever code someone writes next that asks only
about `pro`. The leading entitlement decides the tier and is awaited alone — if
it fails there is no gift to report; the rest are best-effort.

**A failed gift must never cost someone their account.** The grant runs last,
after the profile, handle, tokens and conversations are all written, and its
failure is swallowed exactly like the conversation import's — logged, reported
as no gift, restore unaffected. That is the house rule (optional services
degrade, they do not crash) and it is the only sane direction here: a missing
gift can be granted from the dashboard in a minute, whereas a restore that
throws is somebody who cannot get their account back. `legacyLifetimeGrant.test.ts`
asserts that direction, not just the thresholds.

**It is delivered at restore time rather than by a batch script**, because the
grant needs an `app_user_id` and that is the Better Auth user id — which only
exists once someone has actually come back. A script could only ever have
reached the people who had already returned; hooking the restore covers
everyone, whenever they arrive.

The recipient is told on the welcome-back screen, which is the only place they
would ever learn of it. A gift nobody is told about is indistinguishable from
no gift.

## The API runs on Fly.io, and never scales to zero

The deploy target had been left open long enough that it blocked the
RevenueCat webhook, which needs a public URL before it can be configured at
all. Fly was chosen for the ordinary reasons — a container, a custom domain
with an automatic certificate, secrets in the platform rather than the repo.

The part that is not ordinary is `auto_stop_machines = 'off'`. Scale-to-zero
is the headline feature of every platform in this class, and it is wrong here.
Four schedulers live inside the API process and every one of them is an
interval tick, not platform cron: the token pool, the account purge, the
streak reminder, the legacy import. A suspended machine runs none of them, and
nothing wakes it, because the work is not triggered by a request — nobody
calls the API to make 20:00 arrive in a user's timezone. The failure is silent
and looks like a bug in the schedulers.

Two smaller constraints, both of which cost an afternoon to find:

`packages/shared` is inlined into the bundle by an esbuild `--alias` rather
than left external like every npm package. It ships as TypeScript source, so
externally Node resolves it to a `.ts` file and then cannot follow that file's
own extensionless imports. `node dist/index.js` had never been run before —
the documented deploy command did not work.

`pnpm deploy` runs with `--config.node-linker=hoisted`, because the default
symlink layout keeps a `.pnpm` store containing the entire workspace. The API
image shipped Expo, React Native and the Hermes compiler until it did not:
1.15 GB down to 608 MB.

Going past one machine needs a Socket.io adapter first — the rooms live in
process memory, so two instances cannot see each other's sockets. That was
written here, and the second machine went in without it anyway; _Two machines,
one socket bus_ below is what it cost and what fixed it. Everything else about
the app was already safe to run multiply — the `jobRuns` unique index means
only one instance can own a given day's pool.

## The app speaks eight languages, and English is the one that defines them

A language-exchange app whose own interface is only in English asks every user
to be fluent in the language they came here to learn. So the app reads the
device's language and words itself in it: English, Turkish, Spanish, Russian,
Arabic, French, German and Brazilian Portuguese.

Four decisions inside that are worth knowing, because each one closes a door
that the obvious alternative leaves open.

**A missing translation is a compile error, not a fallback.** Every catalogue
in `apps/mobile/src/i18n/messages` is annotated `Localized<EnMessages>`, which
derives its shape from English — so a key added to `en.ts` and to nowhere else
does not build. The usual arrangement is a per-key runtime fallback to English,
and it is the wrong one for this app in particular: a reader who is still
learning cannot tell an untranslated string from a phrase they simply do not
know yet. A partly translated locale is worse than an absent one.

**Counts are plural objects, never a number glued to a noun.** Russian splits
at 1, 2–4 and 5+ — and again at 21, 22–24, 25+; Arabic uses all six CLDR
categories. `count === 1 ? x : y` is wrong in four of the six Arabic cases, and
it is wrong silently. The engine in `packages/shared/src/i18n.ts` selects with
`Intl.PluralRules`, and lives in `shared` rather than in the app because the
API words push notifications and emails too — one implementation, or the two
disagree the first time someone has eleven of something.

**Languages, countries and dates come from the platform, not from us.** Those
two lists are ~450 entries; translating them by hand into eight locales would
be both enormous and worse than what every device already has in CLDR.
`Intl.DisplayNames` answers instead, with the English name from `@langx/shared`
as the fallback. Only the _display_ changes — the stored value is the ISO code
either way, so two people running different locales still match on the same
language. The country and language pickers search the localized names as well
as the English ones, because a picker you cannot search in your own language is
a broken feature rather than an untranslated one.

**Arabic is why the layout uses `start`/`end`.** RTL is handled by
`I18nManager.forceRTL` on native and `dir` on web — one switch, rather than a
conditional on every `flexDirection: 'row'` in the app. That only works if the
styles are written in logical properties, so `left`/`right` were replaced with
`start`/`end` throughout, and `messageMenuLayout` takes an explicit `rtl` input
rather than inferring the edge from `mine` (in RTL your own bubbles are on the
left, so the two flips cancel — a rule with a test rather than an assumption
baked into an expression).

Two things are deliberately **not** localized. The API's error bodies stay
English: they are a developer-facing log line, and every caller branches on
`code` and words its own message — a screen that shows `error.message` to a
user is a screen with a bug. And `DebugQuotaPanel` stays English because it is
a developer tool that only renders behind a debug flag.

The reader's language is a **device** preference, stored beside the theme in
`localFlags`, defaulting to the device and overridable in Settings. Not an
account setting: the phone is what has a language, and a shared tablet should
not change language when someone else signs in. The client sends it as
`Accept-Language` (so a signed-out password-reset email is written in the right
language) and registers it with each push device (so a streak reminder is, too).

## The feed's cursor split on the wrong dot

> **Amended 27 September 2026 — see _The feed is one timeline, ranked for the reader_ below.** The timeline's
> cursors are a second family, `tl<version>.…`, which neither decoder accepts
> from the other; the section cursors below are unchanged.

The `needsCorrection` tab sorts `(correctionCount, createdAt, _id)`, so its
cursor has to carry the count; the `following` tab sorts by recency and does
not. One encoding, told apart by a `<count>.` prefix — and the decoder looked
for the first `.` to find it.

An ISO timestamp has a dot of its own, before the `Z`. `indexOf('.')` found the
milliseconds every time, the countless branch was unreachable, and **every
`following` page-two request was a 400** from the day the tab shipped.
`needsCorrection` only ever worked because a leading `"3."` happens to put a dot
at index 1, ahead of the timestamp's.

Recognised by shape now (`^\d+\.`), which cannot match a timestamp whose fifth
character is `-`, so cursors already in a client's hand still decode. The two
functions moved to `lib/feedCursor.ts` on the way: they touch no `Db`, and a
cursor bug is cheapest to prove fixed where there is no database to stand up.
Nothing had tested a second page.

## The corrected post used to vanish, and the sort was not the bug

Answering a post made its card disappear. `needsCorrection` sorts
`correctionCount` **ascending**, and the mutation invalidated the whole feed —
so the refetch re-sorted the post behind every unanswered post in the
collection, in the same frame as the tap. The one visible consequence of
teaching was the evidence of it leaving the screen.

The sort stays. Putting the uncorrected ones first is what makes the queue
drain; inverting it to fix a UI glitch would trade away the product. The fix is
a cache patch (`lib/feedCache.ts`), applied to the `['feed']` prefix so both
cached tabs move together. The next natural refetch — pull-to-refresh, tab
switch, remount — still sorts it away, which is right. It just should not
happen while the user is looking at it.

## Correction counts count corrections, not awards

The lifetime figure behind the profile tile and the correction badges counted
`correction` rows in the token ledger. `awardTokens` writes no row at all when
the amount is zero, and a user under review is awarded zero — so a frozen
user's corrections sat at 0 no matter how much teaching they did.

The old comment defended counting awards: "a correction past the daily cap is
still a correction but was never paid for". There is no such cap.
`PLAN_LIMITS.correctionsPer24h` is `null` on every tier, deliberately, because
teaching is the behaviour the economy exists to reward. With the cap gone, the
freeze was the _only_ thing separating awards from acts.

So it counts the acts — `postCorrections` plus `correction` messages, on two new
indexes. For everyone whose tokens are not frozen the number is identical by
construction. A frozen user now earns correction badges again, which is the
documented intent rather than a side effect: freezing "stops the payout only",
and a badge is not a payout. Writing zero-amount ledger rows would have been the
smaller diff and the wrong one — "an award worth nothing leaves no trace" is an
invariant, and breaking it would have started counting capped-out message awards
too.

## A day that began with teaching returned a 500

`recordActivity` normalizes its post-image, so a caller always gets `partners`
as an array. `readActivity` did a plain `findOne` and did not — and `partners`
is the one counter not in the `$inc`. It only appears under `$addToSet`, which
only runs when there is a partner, and a correction has none.

A user whose first activity of the day was a correction therefore had a
document with no `partners` field at all, `countersOf` read `.length` off
`undefined`, and the entire token summary — streak, chart, tile, balance —
failed with a 500. Not a wrong number: no screen. Found by the test written for
the frozen-user count above, which is the argument for writing the test rather
than the assertion.

Both ends are fixed: `countersOf` guards the field, and `readActivity`
normalizes the way `recordActivity` already did, so a reader cannot tell which
of the two produced the document it holds.

## The feed's one visible correction needed somewhere to lead

A feed card carries exactly one correction — the oldest — because a page of
cards cannot afford to transfer a popular post's whole answer list to render
two booleans. That is right, and it left "See all 4" as a label on nothing: the
control was a `View`, and no screen had ever called
`GET /posts/:id/corrections`.

Building the screen turned up what an uncalled route had been hiding. The
handler took no viewer, so it applied **no block filter at all** — the one
place in the app where a block was one-way. It read every correction with
`.toArray()`. And it returned corrections without the post, so the screen would
have needed a second request for the sentence they are corrections _of_.

All three are fixed together, because shipping the screen is what would have
made each of them a bug in production rather than a bug on disk. The keyset
runs **ascending** — corrections are replies and replies read forwards, which is
also what makes "the top correction is the oldest" true — on a new
`post_created_id`, since `post_created` has no `_id` to make the page boundary
exact.

## A `likes` collection exists, and it is not a match gate

`collections.ts` said "no `likes`/`matches` — there's no match gate", and the
architecture's Decisions table said the same. Half of that is still true and
the other half is now literally false, so both are corrected rather than left
to be read as a promise nobody kept.

There is a `likes` collection. It is a signal on feed **content** — a post or a
correction, told apart by `targetType` — and never on a person. It opens no
channel: access is still governed purely by quota, and a like grants nothing.
`targetId` is an `ObjectId`, which quietly rules out ever liking a profile,
since profiles are keyed by string. That is the no-match-mechanic rule
expressed as a type, and it was free.

One collection with a discriminator rather than one per likeable thing, so a
third kind needs a value in an enum and no migration.

## A like pays nothing, for the same reason a reaction does not

No ledger row, no daily counter, no streak advance. A like costs one tap, and
anything that pays out for one tap is a farm — worse than a chat reaction,
because two accounts liking each other is a _reciprocal_ farm, which is the
exact shape the reciprocity bonus was designed against. The streak's condition
is a documented product rule ("send a message or write a correction"), so a
third qualifying action would rewrite `architecture.md`, not just a module.
A test pins it, next to the one that pins the same thing for reactions.

That third action has since been added — a recorded pronunciation answer — and
`architecture.md` was rewritten for it, deliberately and in the same change.
The bar this paragraph sets is unchanged: it is not "never a third action", it
is that one costs a product rule, and a like still does not clear it.

## Likes are counted, not denormalized — and must never become a sort key

> **Restated 27 September 2026 — see _The feed is one timeline, ranked for the reader_ below.** The feed now
> has a ranking, and likes are still not in it.

`posts.correctionCount` is denormalized, and its comment says why: it is the
sort key for the `needsCorrection` tab, and an index cannot sort on a count it
would have to join to find. That justification does not transfer. **Nothing
sorts by likes, and nothing may start** — the moment the feed ranks by them it
stops being a correction queue and becomes a popularity contest, which is the
thing the ascending `correctionCount` sort exists to prevent.

So they are counted, by a `$group` shaped exactly like `readCorrectionSummary`:
one row per liked target rather than one per like, so a post with four hundred
likes costs a page the same as one with two. A denormalized counter would also
have meant every like doing two writes that can diverge on a crash.

## `PUT` and `DELETE`, not a toggle: an HTTP retry must not undo a like

`reactToMessage` toggles — re-tapping the same emoji clears it — and copying
that idiom here would have been a bug. It reaches the server over a socket,
where `emitWithAck` gives the client a definite answer or a definite failure.
Over HTTP, a request whose _response_ is lost is retried, and a retried toggle
silently undoes what the first attempt applied. That is the same class of
failure the ledger's `user_kind_ref_unique` index exists to make impossible, so
it gets the same answer: an idempotent set and an idempotent clear, both
guarded by a unique index rather than by a prior read.

Both return the whole new state, so the client writes rather than increments —
which is what makes a double tap on a slow network land on the same number.

## Follower counts will be block-filtered; like counts are not

Opposite answers to the same question, on purpose.

The likers _list_ is block-filtered, because a name in a list of names is
exactly what a block has to hide. The _count_ on the card is not: filtering a
page-wide aggregate would make it viewer-dependent to conceal a number nobody
can attribute — with four hundred likers, no one can tell which name is
missing. So a card can read "12 likes" over a list of 11, and the likers screen
therefore counts its own rows rather than echoing the card.

Followers get the other answer for the same reason inverted: a follower list is
short, so an unfiltered count beside a filtered list visibly disagrees, and the
disagreement itself tells the viewer that someone they blocked is in there.

## Following is a real relationship now, and the old stand-in stays

The feed's "Following" tab shipped without a follow graph, standing in the
people you had talked to — which was honest, because that was the only
relationship this app had. Its own empty-state copy said so.

There is a `follows` collection now: one-directional, unconfirmed, granting no
access and opening no channel. It is not a match gate. All a follow decides is
what a feed tab contains.

The stand-in stays, and the tab reads the union. Removing it would empty the
tab for every existing user on the day the button shipped, and a conversation
partner is somebody you are following in every sense except the button. The
name is slightly generous as a result; an empty tab that used to have content
would have been worse.

Counts are computed, not stored, by the repo's own test: is it a sort key?
`posts.correctionCount` is denormalized because it _is_ one and an index cannot
sort on a count it would have to join to find; `tokenAggregates` is the
counter-example, with no duplicate counter in `profiles` "which would only
drift". Nothing sorts by follower count.

## Follower counts are block-filtered, and like counts are not

The same question, answered two ways on purpose.

A follower list is short. An unfiltered count beside a filtered list would read
"12 followers" over 11 rows, and that discrepancy is itself the leak: it tells
the viewer that somebody they blocked follows this person. A blocked account is
_absent_ — the same rule that makes their profile a 404 rather than a 403 — so
both the count and the list filter, and they agree.

Likers are many. Nobody can attribute a missing name among four hundred, and
filtering there would make a page-wide aggregate viewer-dependent for no gain.
So the list filters, the count does not, and the likers screen counts its own
rows rather than echoing a card that may be one higher.

## `toPublicProfile` stays pure, and the new parameter is required

It is a synchronous allow-list: "built by naming fields rather than deleting
them", so a field added to `Profile` later is private by default. Making it
async to fetch two counts would have put a database round trip inside that
allow-list.

Follow counts arrive the way `emailVerified` already does — computed by the
route, passed in. Required rather than defaulted, so no call site can quietly
ship `{ followers: 0 }` for a profile with a thousand. Exactly one existing
caller had to change, which is the point of finding out at compile time.

## The Following tab is a union, bounded at 500

It reads the follow graph _and_ the people you have talked to. Dropping the
older half would have emptied the tab for every existing user on the day the
Follow button shipped, and a conversation partner is somebody you are following
in every sense except the button.

Both halves are capped and sorted by recency before they are unioned, because
the result is an `$in` on the feed's author filter, and an `$in` is a list the
query planner has to carry. Uncapped it grew with how social somebody is —
which the conversation half already did, silently, before the follow graph
made it worse. Above the cap the tab is a _sample_ of the graph rather than all
of it: a deliberate trade against a fan-out table this does not need yet.
Follows are unioned first, so a deliberate choice outranks an incidental one
when the cap bites.

The conversation query is sorted now, which it was not. Truncating an unsorted
find would have kept whichever rows Mongo happened to return.

## Feed attachments share chat's media quota, and its ceilings

A post and a correction can carry a photo or a voice note. They are the same
shape as a chat attachment — one `mediaSchema`, one set of size limits — and
they spend the same `mediaPer24h` bucket.

The same bucket, not a second one, because it is the same abuse surface: bytes
stored and served forever. `PLAN_LIMITS.mediaPer24h` is documented as a ceiling
on abuse rather than a paywall, and a second bucket would mean a second limit
key, a second quota kind, and a free tier that is really a hundred a day
through two doors. The consequence is user-visible and belongs in the release
note: **a heavy day in chat leaves fewer attachments for the feed.**

The quota is spent only when there is an attachment, so a plain sentence still
costs nothing.

## The attachment uploads on submit, not on pick

Both composers hold the local file and upload when the message or the post is
actually sent. Uploading on pick spends a day's media quota and leaves bytes in
the bucket for something the writer then abandons.

Chat used to be the exception, on the argument that in a thread picking _is_
sending. That was wrong in a way the feed had already got right. Picking is
choosing, and the two questions somebody asks immediately afterwards — which
photo did I pick, and how do I take it back — had no answer at all: the file
went up and the message appeared, and an accident was a message to delete. A
thumbnail with a cross answers both, and it is also what makes a caption
possible, since the draft is still there to be typed into when the send
happens.

## A post still needs words

> **Bounded, 27 September 2026 — see _Asks are optional, and only asked-for
> help can be given_ below.** Words are still required with any ask and with a
> lone voice note. A moment that asks for nothing may be a photo or a video
> alone.

`body` stays required, so there is no photo-only or voice-only ask. This is the
one place where "attachments everywhere" and "the feed corrects sentences" pull
against each other, and the sentence wins: with no text there is nothing for
`corrected` to be an edit of, and the correction composer seeds itself with the
post's own words.

Loosening this later is backwards-compatible. Tightening it would not be, which
is the argument for starting here rather than the other way round.

## The signing route is keyed by user, and guarded like posting

`POST /posts/upload-url` needs a verified email, matching `POST /posts` rather
than the plain `requireAuth` on the message equivalent. A signed URL is a
capability; handing one to an account that cannot post would let it write into
our bucket for nothing, and the feed's version of "can you post here" is the
guard on posting itself.

The key is `posts/{userId}/…` rather than keyed by post, because the post does
not exist when the URL is signed — unlike a conversation. That also keeps the
deletion purge able to find a person's uploads by prefix. _(Written as intent;
the purge only began sweeping `posts/{userId}/` on 27 September 2026.)_

## The plans are Fluent and Polyglot, and three things moved

> **Superseded — see _One plan: Pro_ at the end of this file.** Fluent and
> Polyglot were merged into one plan on 28 September 2026; what follows is the
> record of the two-plan design.

> **Amended 17 October 2026 — see _Pro's translations are unlimited, under a fair-use ceiling_ below.**
> **Amended 18 October 2026 — see _Languages added during a gift pause for matching when it ends_ below.**

`pro` and `pro_plus` are what the code calls them and what RevenueCat calls
them; **Fluent** and **Polyglot** are what a person sees. The two are separate
on purpose — a RevenueCat entitlement identifier cannot be renamed after it is
created, so a display name that lives in the same string as an identifier is a
rename waiting to be impossible. `TIER_NAMES` and `TIER_BADGES` in `limits.ts`
are the only place the words appear; six screens read them, and `TierBadge`
still gets its colour from a theme token rather than a name.

Free keeps no badge. A chip reading "FREE" beside somebody's name is an insult,
which is why `TIER_BADGES.free` is `null` rather than a string.

**What moved, and why each one moved:**

- **`profileViewerIdentities` and `incognito` are Polyglot.** Polyglot was
  sold on two features that do not exist — `nearby` needs `$geoNear` in its own
  pipeline and `copilot` has no code at all — so the tier above was, in
  practice, a promise. These two exist and work, so the tier now has something
  to be. The client needed no logic change for who-viewed-you: `profileViews`
  already returns a `locked` flag the screen renders, so only the copy naming
  the tier changed.
- **Translation has a number on every tier: 20 / 300 / 1000.** "Unlimited
  translation" was the one claim in the table with a real per-request cost to a
  third party behind it, and no local engine to fall back on. A quota that is
  generous and honest beats a promise that has to be quietly rate-limited the
  first time somebody scripts it. `PRO_BENEFITS` therefore stops carrying
  `unlimitedTranslation` and carries `translationQuota`, which the paywall
  interpolates per tier — so the Fluent row says 300 and the Polyglot row says
  1000 from the same copy entry.
- **`hideOnlineStatus` left `PlanLimits` altogether.** It is `true` on every
  tier now, and a boolean that is true everywhere is not a plan limit — it is a
  privacy setting, like `activityMapVisible` beside it. Leaving it in the table
  would have kept `hasFeature` and `tierUnlocking` answering a question with no
  paid answer. It became free because the profile and the chat header started
  publishing "last seen": charging someone to hide data the app has only just
  started showing about them is not defensible, and it is the same argument
  that gave country, age and level back to the free tier.

**Both language lists are capped, on one ladder: 1 / 2 / 5.** Learning and
native use the same numbers deliberately, so it is one rule over two arrays
rather than two rules. zod cannot express a tier-dependent maximum — route
schemas are registered at boot, before any request exists — so zod holds the
ceiling (`pro_plus`'s row, so it cannot drift from the table) and the tier
check lives in `updateProfile`, the one place that has both the tier and the
stored profile.

**The cap is checked at write time only, and the clause that makes that real
is `&& > current.length`.** The refusal is "this write would leave you with
more than your plan allows _and_ more than you already had". Without the second
half every migrated v1 user holding five languages could never edit a level,
reorder priorities, or even remove one — the profile would be frozen by a limit
introduced after it was written. Applied per array, so being over on natives
does not block a learning-language edit.

Capping _native_ languages is not the same trade as capping learning ones, and
it is worth naming: discovery's mutual-fit `$match` reads the viewer's
`nativeLanguages`, so a free user held to one native language is not merely
limited, they are **findable by fewer people**. For someone raised bilingual a
second native language is an identity fact rather than a feature. The ladder is
what was asked for and it is what shipped; the cost is recorded here so it is
not rediscovered as a mystery.

None of this introduced a `tier > 'free'` comparison. `hasFeature`,
`tierUnlocking` and `effectivePlanTier` read the real table and were not
touched — which is the property that let two capabilities change tier without a
single call site moving with them.

## Languages added during a gift pause for matching when it ends

**18 October 2026.** _The cap is checked at write time only_, above, made the
language ladder a limit on growing the list and nothing else: "nothing is ever
stripped, and discovery keeps matching on whatever is stored". That is right
for the case it was written for — a v1 account that arrived with five
languages — and wrong for a gift. A week of Pro let somebody add four
languages, and once it ended they were matched on all five for good, on the
free plan. Matching on more than one language a side is part of what Pro is;
a gift that leaves it behind is a gift that never ends.

**Marked on the way in, paused on the way out.** A code added to either list
while the account's Pro is a gift (`entitlement.store: 'gift'`) is recorded in
`giftLanguages`. When the plan is free again, the marked ones beyond the free
allowance are listed in `pausedLanguages`, and discovery neither searches with
them (the viewer's side) nor finds anybody by them (every candidate's side,
in the query). They stay on the profile, its owner still sees them, and they
count again the moment the account holds Pro — any Pro, bought or given.

**Never below the free allowance.** Somebody who swapped the language they
joined with for one they added during the gift keeps that one: gift languages
fill whatever room the unmarked ones leave, in the order the person set, and
only the rest pause (`pausedLanguageCodes`). Unmarked languages never pause,
however many there are, so the v1 grandfathering above stands as it was, and so
does anything added under a subscription — somebody who paid for a month and
added a language is not the leak.

**Stored, because a candidate has to be asked in the query.** "Lists French and
French is not paused for them" is two conditions on one code, so the language
fit is now one clause per code (at most five a side) rather than one `$in`,
each still led by the indexed field. `pausedLanguages` changes at two moments
only — a language edit, and an entitlement write — and both recompute it:
`updateProfile`, and `refreshEntitlement`, which every gift's end passes
through. Between a gift's end and the half-hourly pass that refreshes it the
languages still match, which is the same half hour the gift's own reminders
live with.

**Said, not found out.** A pause nobody is told about reads as Discover going
quiet. The gift's reminder says the languages added during it will pause, and
its goodbye says they now are — only to somebody for whom one does — in the
same @langx notes every installed build already reads (_Gifts of Pro_ in
`docs/notifications.md`). Neither says Pro brings them back: that would be a
reason to buy, in a note sent without a consent. The app says it where the
list is: the languages screen marks a paused language ("Paused in Discover on
the free plan"), and Discover's header and its scope chips leave it out, since
a search is not made with it. The plan page's "What you have" ticks the
welcome pack only for somebody who was handed it.

**What changes for people on a gift today:** a language added _after this
deploys_, while a gift runs, pauses when that gift ends. Nothing already on
anybody's profile is marked, so nobody's current languages pause.

## Pro's translations are unlimited, under a fair-use ceiling

**17 October 2026.** This reverses _Translation has a number on every tier_ in
the entry above — the bullet that took "unlimited translation" out of the plan
and gave the paid tiers a daily number instead, which Pro inherited as
Polyglot's 1,000 (_One plan: Pro_). Behic's decision of 16 October 2026: Pro's
translations are unlimited. The free plan keeps its 20 a day.

The reason the number existed has not gone away. Google bills per character,
and the bullet refused to sell a word that would have to be quietly
rate-limited the first time somebody scripted it. So the word now stands on a
ceiling that is said out loud:

- **`translationsPer24h` is `null` on Pro**, the way `initiationsPer24h` is.
  Nothing writes Pro's daily bucket any more, `/me/quota` reports it
  unlimited, and no Pro account is refused for it — including one that spent a
  whole day of the old allowance just before the deploy.
- **`translationFairUsePer24h` is the ceiling**: 1,000 misses per rolling 24
  hours, the same on every row, like `mediaPer24h` and `echoCapturesPerDay`.
  `rules.test.ts` pins the sameness and that it sits above the free allowance,
  so only an unlimited account ever reaches it. It has its own bucket,
  `quota.translationFairUse`, because Pro's daily one writes nothing; a cache
  hit costs neither. The number is Pro's old daily one on purpose: the most a
  scripted account can bill in a day does not move, and a person would have to
  translate a message every half-minute for eight hours to meet it. Changing
  it is one number in `limits.ts`.
- **Its refusal is fair use, never a sale.** The server marks it
  `limit: 'translationFairUsePer24h'` beside `QUOTA_EXCEEDED`, as the post cap
  is marked, and the app answers with a plain alert that says "fair use" and
  when it resets — within the rolling window, quoted in hours from
  `QUOTA_WINDOW_MS` — and never mentions buying or opens the paywall
  (`limitCopy.ts`). The free allowance's refusal carries no mark
  and still leads a free account to the plans. Refusals of both kinds land in
  `quotaRefusalKinds`, so the operator panel shows whether the ceiling ever
  bites.
- **The copy says "unlimited translations"**: the chat refusal, the paywall
  row — whose body now names the free plan's allowance, as the chat row names
  its own — Settings → Plan, the store listings, langx.io and the GitBook
  docs. The Terms (§5) name the ceiling, as they name the media one.

**Behic's decision of 17 October 2026, on the ceiling:** it stays at 1,000
translations per rolling 24 hours; the app keeps saying "unlimited
translations" and quotes no number; and the number is disclosed in the Terms
(§5), which say plainly that Pro has unlimited translations subject to a
fair-use limit of 1,000 per 24 hours to prevent automated abuse, that reaching
it shows a notice, and that it resets after 24 hours. Raising or lowering it is
still the one number in `limits.ts` — and the Terms with it.

A build whose bundled copy predates this keeps quoting a number until its OTA
arrives; the server stops refusing Pro for the allowance at once, and such a
build meets the ceiling at the count its old Pro limit stood at, worded as it
worded that limit.

## Known risks

- **Play signing key.** Narrowed but not closed: if Play App Signing is
  enabled, a lost upload key is recoverable via a reset, but the request must
  come from the Account Owner and the new key takes days to activate.
- **16 KB page size.** Already in force. Third-party native libraries are the
  risk; each needs checking before the rollout widens.
- **The paywall can be tested against RevenueCat's Test Store, not a real
  store.** The catalog, both entitlements and the client SDK are wired, so
  purchase and restore can be exercised in a dev build. What that cannot cover
  is anything only a real store produces: StoreKit/Play receipts, upgrade
  proration between Fluent and Polyglot in one subscription group, and review. Those
  still wait on the App Store Connect and Play Console prerequisites.
- **The webhook has no configured endpoint yet.** Entitlement therefore only
  moves when the client calls `POST /billing/refresh`; a purchase made outside
  the app reaches the server on the next refresh, not immediately. Configuring
  it needs a publicly reachable API URL, which localhost is not.
- **`langx.io/terms-conditions` still has no subscription clauses.** The
  paywall links to it, as a store requires, and the document it links to does
  not yet cover renewal or cancellation.
- **The promise change** reaches the community as a broken promise unless it is
  explained deliberately.

## A pronunciation answer is recorded twice; a voice note still is not

The decision above — _"A voice note plays at half speed, rather than being
recorded twice"_ — stands, and this bounds it rather than reversing it. That
one is about a note somebody already sent: you nearly caught the sentence, and
stretching the recording you have is the right tool, works on all 1,270 notes
imported from v1, and costs nothing on the server.

A pronunciation request is the other case. The asker has never heard the word,
so there is no recording to stretch, and the thing they need is a person
re-articulating — choosing different sounds, not the same sounds slower. The
old decision conceded exactly this ("the two are not the same thing") while
correctly ruling that the common case did not justify the machinery.

So the second take exists only here, and it is **optional**. The fast one is
the answer; the slow one is a bonus. Requiring both would leave requests
unanswered while somebody re-records, which is a worse failure than a request
answered once.

It answers the question that decision named and left open: **two files spend
one unit of the media quota, not two.** The quota is documented as a ceiling on
abuse rather than a paywall, and charging per file would make the optional take
feel expensive and be skipped — the one behaviour it exists to encourage. The
byte ceiling is still per file, and that is the control that actually bounds
storage. Every file is validated before any of them is charged for, so a
rejected slow take does not burn a unit for an answer that was never written.

`assertAttachable` takes a list for this, and the list is what makes the
ordering explicit rather than incidental.

## Comments pay nothing, and cannot be liked

> **Restated 27 September 2026 — see _The feed is one timeline, ranked for the reader_ below.** Comments are
> still never a ranking input.

A like pays nothing because one tap is not worth paying for. A comment is one
sentence, which is barely more, and unlike a correction there is nothing in its
shape that makes it teaching. Two accounts can trade sentences all day.

It is also not a likeable target. A like says "this helped", and it means
something on a post, a correction or a recording because each of those is
capped at one per person and each took real work. An unlimited, unpaid,
uncapped row is the cheapest thing in the app to reciprocate on.

Which is also why `postComments` has **no unique index**, alone among the
child-of-post collections. Many comments per person per post is the point, and
the absence is written down in `indexes.ts` so it does not read as an oversight
and get "fixed" by symmetry.

The count is computed at read time. `correctionCount` and `answerCount` earn
their drift risk by being sort keys; nothing sorts by comments, and nothing may
start to — the moment the feed ranks by chatter it stops being a correction
queue.

## The feed's kind is absent on every post that already exists

> **Amended 27 September 2026 — see _Asks are optional, and only asked-for help
> can be given_ below.** What a post asks for is now `asks`; `kind` keeps its
> meaning for installed builds and gains a stored `'moment'`. `answerCount` is
> written on every new post, and nothing ever reads it without `?? 0`. Still no
> backfill.

`posts.kind` arrived with the pronunciation section, and every row already on
disk is a correction post with no such field. There is no migration
infrastructure in this repo and none was added for one boolean's worth of
meaning.

The correction section matches `{ kind: { $in: ['correction', null] } }`, which
catches the missing field and stays index-bounded on
`kind_needs_correction`. `{ $ne: 'pronunciation' }` reads identically, returns
the same rows, and **cannot be bounded** — MongoDB has no bounds for a negation,
so the main feed would quietly become a collection scan with nothing failing to
say so. That is the whole reason the `$in` is written the way it is, and the
reason a comment sits beside it.

`answerCount`'s absence on legacy rows is harmless only while the sections stay
separate: a legacy post never appears on the tab that sorts by it. If they are
ever unified, that stops being true.

The two new indexes are new _names_ rather than widened keys, because changing
a live index's key is an `IndexOptionsConflict` rather than a rebuild — the
failure this file has already recorded twice.

## Pronunciation pays its own token kind, keyed on the request

A recorded answer is the same act as a correction in a different medium, so it
pays the same ten. It is a **separate `TokenKind`** all the same, because
`countCorrectionsWritten` feeds the correction badges and the cosmetic gates,
and folding a different act into that number moves a threshold that names the
other one. It also earns its own line in the token history, which is the honest
answer to "where did these come from".

It advances the streak — the third qualifying action, which rewrites the
product rule in `architecture.md` on purpose rather than by accident. It
deliberately does **not** touch `dailyActivity` or the daily pool's weights:
those are a published formula mirrored on the website and in two GitBook pages,
and a fourth term is a pool rebalance, not a feature. The consequence is worth
stating out loud: an answer pays its ten and advances the streak, and
contributes nothing to that day's pool share.

The `refId` is `pron:<postId>` — the request's id, not the answer's. See below.

## Deleting a post takes its corrections with it

Not a tombstone. `deleteMessage` leaves one because a withdrawn message still
has a place in a thread; here the post _is_ the sentence its corrections are
corrections of, and an empty one leaves a list of rewrites of nothing. Somebody
removing a sentence they regret posting means it to be gone, and half-gone is
the answer nobody asked for.

So the post, its corrections, its recordings, its comments, its likes and every
object behind them go together. **Earned token does not.** The ledger is
append-only and the people who answered did the work; deleting the sentence
does not undo their afternoon.

There is no time limit, unlike the two-day window on withdrawing a message.
That window bounds reaching into somebody else's device; a feed post was never
on one, and "you may no longer delete your own words" is not a rule this app
wants to explain.

Ownership lives in the delete filter rather than in an `if` above it, and
`deletedCount` is what tells the second of two racing devices that it lost —
the same design `deleteMessage` uses. 404, never 403: a 403 confirms the row
exists.

One accepted residue: a `correctPost` racing between the post's deletion and
its children's can leave one orphan row. It is invisible — every reader reaches
a correction through its post, and that lookup now 404s — but its attachment
stays in the bucket. Closing it would need a `deletingAt` flag and a two-phase
delete, which is more machinery than one stranded object is worth.

The account purge is a different question and keeps its own answer: posts and
corrections survive it as "Deleted account", because that is somebody else's
learning. _(Amended 27 September 2026: a moment with no words is deleted whole
at purge — see below.)_ **Recorded answers do not** — an answer is its bytes and nothing else,
so stripping the media that the purge must delete would leave an empty row
pretending to be an answer. They are deleted outright and `answerCount` comes
down with them.

## The correction award is keyed to the post, not to the row

`awardForPostCorrection` used to file its ledger row under the correction's
`_id`. That was safe exactly as long as a correction could not be deleted.

It can now, and a deleted-then-rewritten correction mints a fresh `_id`, a
fresh `refId`, and a second payment — an unbounded payout from one post. Keyed
on the post (`postcorr:<postId>`, and `pron:<postId>` for recordings), the
ledger's existing `{userId, kind, refId}` unique index _is_ the rule "paid once
per post per person". No extra read, no "have I paid this before" flag,
permanent.

Prefixed for the reason `mutualRefId` is: a bare ObjectId hex says nothing
about which collection it came from.

Every row written before this carries the old key, so until
`scripts/backfill-correction-refids.ts` has run, one user deleting one
pre-existing correction and rewriting it is paid a second time. Bounded,
one-time, and silent — nothing fails, the ledger just gains a row it should not
have. **It must run before this deploys.**

## Opening the app holds the streak, but does not pay for holding it

The streak used to require a meaningful action every single day, and the rule
was written down in four places as a point of principle: _"a streak should mean
you practised, not that you visited"_.

The principle is right about what a streak should _mean_ and wrong about what
losing one does. The people it motivated were never the problem; the ones who
had a day with nothing to say and lost two hundred of them were. A streak that
punishes a quiet day does not teach people to practise, it teaches them to stop
looking — and someone who opened the app on a bad day and left is exactly the
person a streak is supposed to bring back tomorrow.

So `POST /me/check-in` credits the day. The client calls it once per local day
on foreground, never as a side effect of a query: a write that fires from a
background refetch or a prefetch is a write nobody can predict, and "your streak
advanced because something polled" is not a rule anyone could plan around.

**It pays no milestone, ever.** That is the half that keeps the first half
honest. The milestone is what makes a long streak worth token — 5,000 at a year
— and the all-time leaderboard ranks token earned. Paying it for app launches
would put somebody at the top of a table that other people climb by correcting
strangers' sentences, without ever having corrected one. The number on screen
goes up for showing up; the token behind it is still earned.

A milestone crossed by a check-in is not lost, only deferred: the first real
action of the same day pays it. That needed a **second** field —
`streak.lastActionDay` beside `lastQualifiedDay` — because the two facts came
apart the moment check-ins existed. The streak can be credited for today while
no work has happened yet, and one boolean could not carry both. Each gets its
own conditional write and its own race guard; the ledger's `refId: <day>` is
still the thing that makes a double payment impossible.

`lastActionDay` is absent on every profile written before this. `$ne` matches a
missing field, so the first action of the day claims it, which is the right
answer — and a milestone already paid today under the old rule is caught by the
ledger anyway.

**A check-in spends a banked freeze.** This looks like a silent purchase and is
the opposite. A freeze exists to stop a gap ending a streak; the gap is
yesterday's, not today's. Refusing to spend it here would mean a check-in
quietly resetting a streak the user had already paid 200 token to protect — and
no later action could undo it, because the day is claimed by then.

The activity map tells the two kinds of day apart, and had to. `actions` is a
count of work, so a check-in must not increment it or every quiet day would look
as busy as a day of teaching. The square is filled at its own faint shade —
`checkedIn` on the cell, not another step on the intensity scale, because
intensity counts work and this day has none. The history screen names it
outright. A day that opened as a check-in and later saw a real message keeps
`source: 'checkIn'` — the field says how the day _began_ — so both readers go by
`actions`, not by the source alone.

Never on somebody else's map. The public activity endpoint sends an intensity
and no source, the same line that already hides which squares were bought.

## The feed has one queue, and the people you follow come first

> **Superseded for the timeline, 27 September 2026 — see _The feed is one timeline, ranked for the reader_ below.**
> There, the people you follow are a weight, not a band that always comes
> first. Everything below still holds for `GET /feed?kind=`, which installed
> builds read.

The correction section had two tabs, "Needs a correction" and "Following". The
second one split a small feed into two smaller ones, and made the reader choose
between helping a friend and helping whoever had waited longest — a choice the
app can make for them. It is one list now: the people you follow (and have
talked to, the union from the section above), uncorrected first; then everybody
else, uncorrected first. Following outranks the count, so a friend's answered
sentence still sits above a stranger's open one.

"People you follow" is not a field on the post, so no index can sort by it, and
computing it per document would make every page an in-memory sort of the whole
collection. `listFeed` is two queries stitched end to end instead — the
audience's posts to exhaustion, then everybody else's, both served from
`kind_needs_correction` — and the cursor carries an `f.` prefix while it is
still inside the first half, so page two does not start it again. The second
query runs even when the first filled the page exactly: its `+1` is the only
thing that can say whether there is a page two. The countless cursor form went
with the recency tab; every feed page now sorts on a count.

The pronunciation section is unchanged — one queue, no graph in it yet — and
takes the same code path with an empty audience.

## Achievements share as a picture; everything else is still a sentence

Reversing most of the section below, in September 2026, after using the thing.
A streak shared as a line of text is a line of text in a feed of pictures — it
is the one moment somebody is willing to post about this app and it looked like
nothing. Streaks, badges and ranks now render a card; profiles, posts and
messages still do not, for the second reason below, which did not change.

The first objection was the binding one and server rendering answers it. The
card is drawn by `satori` and rasterised by `@resvg/resvg-js` inside the API —
no `react-native-view-shot`, no native module, no new binary for a picture, and
the whole thing ships over the air. That is the same move `avatar.ts` and
`qr.ts` already made, for the same reason, and this is the third time it has
been the right one.

The third objection stands and is honoured: `shareText.ts` is untouched and
still pure, and it is still what gets shared when there is no card — a failed
render falls back to the sentence rather than reporting an error for something
the user asked to _share_.

Three shapes, because there is no ratio that survives all three destinations: a
9:16 card on a timeline is a stamp and a 16:9 card in a story is a band across
an empty screen. The app asks where it is going before the picture is drawn.

**What the link points at is a page, not the picture.** `app.langx.io/s/<id>`
carries the OpenGraph tags, shows the card and offers the download; a raw
`media.langx.io` URL unfurls as a bare image with no title and gives whoever
taps it nowhere to go. That page is a Cloudflare Pages Function rather than an
Expo route, because the web build is a static export — every route ships the
same empty shell and fills it in on the client, so a crawler fetching one sees
no title and no image. Meta tags have to be in the bytes the crawler is handed.

**What goes into the share sheet is the picture, as a file** — a reversal of
the paragraph above, on 5 September 2026, after trying to post one. Handed the
page URL, Instagram's share extension offers exactly one thing: send it in a
message. Handed an image it asks Story or Post, which is what a 9:16 card was
drawn for. So on iOS and Android the app downloads the PNG into the cache and
hands the file to `expo-sharing`; the page is still what "Just the link" sends,
what the web build shares (a browser cannot hand a file to Instagram), and what
goes out when the download or the file share fails. The cost is the one the
first paragraph of this section was proud of avoiding: `expo-sharing` is a
native module, so this needed a build and a store submission rather than an
update. It is a small one — no permission, no plugin configuration — and the
fingerprint runtime version keeps the update away from binaries that lack it.
A file share carries no sentence and no URL; the card carries the handle and
the profile QR, so the referral rule below still holds.

The card carries the sharer's profile QR. That is what makes it worth posting
rather than just nice to look at: a story is watched on one phone and scanned
with another, and without the code the only route from the picture back to the
person is reading a handle off the screen and typing it. It points at
`inviteUrl`, per the rule below that an achievement carries the referral
marker.

## Sharing is a sentence and a link, not a card

Six more things can leave the app through the share sheet — somebody else's
profile, a post, a streak, a rank, a badge, a message — and every one of them
goes out as words with a URL after them. The obvious alternative was a shareable
image: a streak card, a badge tile, the kind of thing that does well on a
story. It was not built, for three reasons that each stand on their own.

**No image export.** Drawing a card means `react-native-view-shot`, a native
module: a new binary for every store, and no OTA for a picture. The QR code
already went server-side for exactly this reason, and a share card is a bigger
picture with the same cost.

**No new public reads.** `GET /public/profiles/:handle` is the one
unauthenticated endpoint and it hides streak, tokens and tier on purpose. A
"view this post" page for strangers would be a second one, with a post's full
text behind a guessable id. So a post link resolves inside `Stack.Protected`:
sign-in for a stranger, the post for a member — and the sentence carries an
excerpt so the recipient knows what they are being asked to open. Accepted
until universal links land, when the same link opens the app.

**The wording is the product, so it is tested.** `shareText.ts` is pure and
`share.ts` is the only file that touches `Share.share`. Two rules live there:
an achievement carries `inviteUrl`, because "look at my streak" is the moment a
friend tries the app and the referral marker costs nothing; and a token total
never appears — `token-messaging-brief.md` says an achievement, never money,
and a share is the most public sentence the app writes.

One quirk worth knowing: only the web rejects when the sheet is closed
(`AbortError`), and desktop browsers without `navigator.share` reject with
"not supported". `shareLink` treats the first as nothing and the second as
"copy it instead", with a toast — the button never silently does nothing.

## An iPhone's own photos could not be sent, and nothing said why

Every attachment test on iOS failed with "That attachment could not be sent.
Try again." The storage was fine — presign, PUT and the socket send all worked
from a script against the same bucket. The photo was HEIC.

An iPhone camera stores HEIC by default, and expo-image-picker passes HEIC
through untouched even with `quality: 0.8`: its iOS converter re-encodes only
the formats it does not recognise, and HEIC is one it does (`case
UTType.heic: return (rawData, ".heic")`). The server refused `image/heic`, as
designed — browsers cannot show it — and the chat screen folded that 400 into
the same sentence it uses for a dropped connection. Retrying, as invited, hit
the same wall.

Two changes, both small. `pickImageAsset` asks PhotoKit for the
**`Compatible`** representation, so HEIC arrives as JPEG before any of our
code sees it; the avatar pickers do the same, although `allowsEditing` already
had them exporting JPEG. And the media checks now raise
**`UNSUPPORTED_MEDIA_TYPE`** (415) and **`MEDIA_TOO_LARGE`** (413) rather than
`VALIDATION_FAILED`, so the chat and feed screens can say "use a JPEG, PNG or
WebP" or "too large" instead of "try again". The picker also refuses a format
it could not convert — a TIFF, say — with the same sentence, before the round
trip.

The lesson is the one the quota message taught earlier in this file: a catch
that generalises every failure into one string hides the failures that have a
specific fix. The chat screen now logs the code before it generalises.

## Nobody types their city

The profile had a `city` text field, asked for in two forms, matched by the Pro
discovery filter through a fold (`cityKey`) that existed to make "İstanbul",
"Istanbul" and "istanbul" agree — and drawn on **no screen at all**. The store
privacy declaration said "shown on profile", which was simply not true.

Meanwhile the coordinate that answers the same question exactly was already
being stored, coarsened to about a kilometre, for distance.

So the field is gone and the answer is derived: the nearest place in a fixed
list, `$geoNear` against the coordinates already there. That removes the fold,
the free text on both sides of the filter, and the "optional" field that was
blank for almost everyone.

**Three things follow from it, and each is a decision of its own.**

_It is shown, behind a switch._ Showing a derived value is a new disclosure —
worse, one nobody chose. Somebody who turned on location sharing to find people
nearby did not thereby agree to name the town they live in. `privacy.hideCity`
is free, not a Pro feature, and sits with the activity-map preference rather
than with incognito.

_No location, no city._ Cloudflare's free tier gives `CF-IPCountry` and nothing
finer, so the country still comes from the connection and the city cannot. A
user who does not share their location has a country and no city, and does not
appear in city-filtered results. That is stated on the filter screen: a filter
that silently excluded most of the app would read as broken.

_The old values were cleared, not migrated._ A typed string cannot be matched
to a canonical id with any confidence — three Springfields, four spellings, a
country nobody wrote down — and guessing would put people in the wrong place.
`scripts/unset-city.ts` clears them and drops `city_key`, which `ensureIndexes`
would never have removed on its own.

The city list is GeoNames' `cities15000`, CC BY 4.0. The attribution is a
licence condition and lives in three places; `docs/data-sources.md` is the one
that explains why.

## The notification matrix is back, because every cell has a sender now

The channel axis was removed on 30 August with a good argument: nothing in the
app sent mail except verification and password reset, so six of the eight
switches did nothing, and a screen offering a choice which changes nothing is
worse than one that does not offer it.

That argument was about the senders, not about the shape. Building them —
a digest for unread messages, an evening streak mail, a weekly profile-visit
summary, a badge round-up, a campaign script — makes the same reasoning point
the other way. The axis returns, and the rule that keeps a dead switch off the
screen is written down rather than implied: **the email half of a row is
disabled until the address is verified.**

Three stored shapes are live at once and `notificationsAllowed(prefs, kind,
channel)` is the only thing allowed to read them.

- A bare `boolean` for everything is a v1 account. `false` is silence;
  `true` is the defaults, which keeps promotions off.
- A bare boolean per kind is what the app wrote in between. **Push reads it
  literally** — push was the only channel with a sender, so the switch was in
  practice a push switch and a `true` on promotions is a real decision to be
  pushed at. **Email cannot.** Nobody was shown an email option while that
  shape was being written, so nothing in it consented to mail; email falls to
  the default, which is off for promotions.
- A `{push, email}` object is both the retired matrix and what this version
  writes, byte-identical, and both halves are read literally. While no sender
  existed, reading `email` would have been reading a preference filed against
  nothing; now it is somebody's decision. The matrix lived for hours on a build
  that reached no store, so the accounts whose `email` predates a sender were
  counted by hand before this shipped rather than reasoned about in code —
  `scripts/inspect-notification-prefs.ts`.

The write stops at the kind, not the channel.
`settings.notifications.streak.email` is a path _into_ a sub-document, and over
the bare boolean older profiles still hold there is none to enter: Mongo
refuses it outright rather than replacing the boolean. So each touched kind is
resolved and written whole, which is also what migrates it — one kind at a
time, on the first switch its owner touches.

## A message in the foreground is an in-app banner, not an OS one

Phase 10 decided that a push only goes out if the recipient has no live socket:
somebody with the thread open does not need their phone to buzz. What it left
was a gap — somebody with the app open and a message arriving in a _different_
thread was told nothing at all, and on the web, where there is no push, that
was the whole notification story.

The banner fills it, and three things about it were decided rather than
defaulted.

_It replaces rather than queues_, unlike `toast.ts` beside it. A toast reports
the outcome of something the user did and has to be seen, or the app has
silently swallowed an answer. A banner points at the chat list, which already
shows every one of these messages with an unread count. Three quick messages
must not hold the top of the screen for fifteen seconds.

_It obeys the messages/push switch._ It is that channel's foreground face, and
one switch labelled "Messages — Push" has to silence every unsolicited
"somebody wrote to you", wherever it happens to be drawn. The chat list and its
counts still update, because that is data arriving rather than a notification
being sent — and on the web this is the only thing that switch does.

_An OS notification for a message while the app is in front is suppressed and
handed to the same banner._ A heads-up sliding over the app somebody is already
using is the most irritating thing this system can do, and it says nothing the
banner does not. The badge still ticks. Streak, badge and profile-visit
notifications keep the OS presentation: once a day, no in-app equivalent, and
worth swiping away and finding again in the shade.

The read receipt moved from mount to **focus** at the same time, which fixed a
bug that was already there: `chat/[id]` is a hidden tab route and never
unmounts, so returning to an open thread posted nothing and the app went on
believing it was being read. `appActive` is checked separately, because Android
keeps the JS thread alive in the background — the chat screen can be the
focused route with nobody looking at it, and marking a message read there
clears a badge for something never seen.

## One unread number, three places, and the resync that only covered two

The phone showed a dot on the icon, a `1` on the Chats tab and a `5` on the
one conversation in the list, all at the same time and all from the same
field: `conversations.unread[userId]`, which `countUnread` sums for
`/me/unread` and for a push's `badge`. Nothing was counted twice — the three
readers were simply refreshed on different paths, and one of them had a hole.

The chat rows live under `['conversations']`, which `invalidateMissedEvents`
refetches when the app comes back from the background. The tab badge and the
icon read `['unread']`, which sits outside that prefix on purpose: the socket
patches `['conversations']` with `setQueriesData` and the patcher walks
`data.pages`, so a bare number under that prefix would be handed to it and
throw. The consequence went unnoticed. The only things that invalidated
`['unread']` were socket events, and a message that arrives while the phone is
in the background is precisely _not_ one — it is a push. So the row came back
correct, the badge kept the number it had when the app was last awake, and the
icon kept whatever the push had written.

The test that looked like it covered this listed `['conversations', 'unread']`
among the keys it expected to go stale — a key nothing writes, since the
filters are `all`/`unreplied`/`archived`. It passed for the same reason it was
meaningless.

So `invalidateMissedEvents` invalidates `['unread']` too, and the icon effect
is keyed on `dataUpdatedAt` as well as the value: the icon has a second writer
in the push payload, and a refetch that confirms the number it already held
must still overwrite what that push left behind. A gap is a gap for all three.

**And a read on one device is news on your other ones.** `conversation:read`
went only to the other participant, where it means "they have seen it". The
reader's own second device is holding a badge for messages that no longer
count, and it has no way to know: it hears nothing, and the total is the
server's to give. Both emitters now also publish to the reader's own room, and
the client invalidates the badge when it arrives.

## The same number again: eighteen on the icon, three in the app

The icon had two writers and the resyncs covered one gap each — a reconnect
and a return from the background — so a screenshot arrived with `18` on the
home screen and `3` on the Chats tab, taken in the same minute. Two separate
faults, one symptom.

**A push that lands on an app that is already open.** The server skips push for
anyone holding a socket, so this one only happens when the socket is down while
the app is in front — and then the push is the only notice of that message
there is. The OS applies its `badge` (the server's count); the app draws the
in-app banner and, until now, refetched nothing. The chat list, the open thread
and `['unread']` kept what they held before the message existed, and nothing
was left to correct them: the socket never dropped, so no reconnect fired, and
the app never went to the background, so no resume fired. The received-listener
now runs `invalidateMissedEvents`, which is what the rest of the app already
does with a gap the socket left.

**A deleted thread kept its unread count.** `countUnread` excluded the archive
and blocked counterparts, and not `deletedBy` — which `listConversations` and
the unread digest have always excluded. Deleting a thread with two unread
messages left those two in the badge with nowhere to clear them: reading is
what zeroes `unread`, and there is no thread left to open. The count is dropped
at deletion now (every message in it is hidden for that user, so it counts
nothing) and `countUnread` skips deleted threads besides, for the rows already
written. Both halves are needed: `recordMessage` revives a deleted thread when
the other person writes again, and without the first it would come back showing
its old count over the one message the user can see.

## The root overlays carry a paint order, not just a place in the tree

The first iOS device test sent a message while the app sat on another tab and
no banner appeared, though the socket handler ran, the decision was `banner`
and the host mounted. A banner drawn later in the same session, after moving
around the app, was fine.

`AppSplash` had the answer written on it already: its layer carries
`zIndex`/`elevation` with the comment _"over `react-native-screens`, which a
plain later-sibling is not enough for"_. `ToastHost` and `MessageBannerHost`
are the same kind of absolutely-positioned sibling of `<Stack>` and carried
neither, so on native they painted behind the navigator's screen containers in
an order nothing guarantees — which is exactly a banner that is missing, then
present once the stack has changed under it. The dialogs escaped it by being
`Modal`s, which are their own native window. On the web, DOM order alone puts
them on top, so nothing about this was ever visible there.

The three numbers now live together in `src/lib/overlayLayers.ts`: splash over
banner over toast, the order `app/_layout.tsx` renders them in. `elevation` as
well as `zIndex`, because Android orders by the first and iOS by the second.

The banner was hardened at the same time, and that part is belt-and-braces
rather than a diagnosis: it is drawn at full opacity and only its position
animates, so it no longer depends on the first native-driver animation of a
launch having connected. `ToastHost` still fades, which is fine — a fade that
never runs on a layer that paints where it should is a toast that appears
without sliding, not a toast nobody sees.

## Scheduled notifications claim before they send

Every pass writes a row into `notificationLedger` — `_id` is
`<job>:<userId>:<periodKey>` — and the insert failing on a duplicate key _is_
the check. A read followed by a write has a gap, and two half-hourly ticks
landing in that gap is somebody told the same thing twice, which is how a
notification permission gets revoked.

The claim happens **before** the send, deliberately. A send that then fails is
one notification nobody got. A claim that fails to record is one they get again
every thirty minutes until the hour passes.

The period key is not always a day. The unread digest keys on
`stats.lastActiveAt`, which does not move while somebody is away — so a
fortnight of absence is one email rather than fourteen, and coming back and
leaving again is a new key, which is exactly when a second digest is worth
sending. A daily key would have made it the thing an unread-message email is
usually guilty of.

Badges are the exception, and they are on the profile instead:
`stats.notifiedBadgeIds`. The ledger expires its rows after thirty days, which
is right for "already nudged them today" and catastrophic for "they have had
this badge since March" — an expiring row would re-announce every badge every
month. That field is a log of what was sent rather than a second copy of the
badges: it grants nothing and cannot disagree with them. An account it has
never seen is **seeded, not congratulated**, so nobody was notified about a
year of past achievements the day it shipped.

## Profile visits are batched, and the count is the free half

The viewer _list_ is Polyglot's; the count is free. So a push on every view
would hand a free user the paywall's argument several times an afternoon, and
any name in it would give away the thing being sold.

One push a day, carrying a number and naming nobody, landing on `/viewers` —
which draws the free/Pro line itself. One email a week, which may name people,
for the tier allowed to see them. `viewSummarySince` decides that, not either
sender, so the line is drawn in one module; there is a test that Fluent, which
buys other things, still does not get the names in writing.

The daily push has no email fallback, unlike the streak nudge. Somebody with no
phone gets the weekly summary _instead of_ a daily notification, not as well as.

Noon local, eight hours from the streak nudge at 20:00 and two from the badge
round-up at 18:00. The fastest way to make somebody turn all three off is to
let them arrive together.

## Unsubscribe is a signed, non-expiring token on a POST

The link in the footer of a notification email carries its own authority. No
session, no login: somebody who left the app, forgot the password and still
gets mail must be able to stop it, and RFC 8058's one-click is a mail server
following a link with no way to sign in at all.

**It never expires.** A footer sits in an inbox for years and has to keep
working; CAN-SPAM's thirty days is a floor, not a design. The safety is the
HMAC — 256 bits keyed by a 32-character secret, and the worst a replay achieves
is switching off mail its holder already receives.

**Its secret is its own**, not `BETTER_AUTH_SECRET`. The auth secret is what
you rotate the morning a session store leaks, and doing that must not silently
break the legal way out of every email ever sent. `EMAIL_UNSUBSCRIBE_SECRET` is
generated once and never rotated; unset, it falls back and inherits the problem.

**The GET only asks.** Scanners, link previewers and click-protection proxies
all fetch a URL before a human sees the message, so a GET that acted would
unsubscribe people who never opened the mail. The change is on the POST, which
also parses a form body — one-click clients send an empty one, and Fastify
answers 415 for a content-type nothing can read.

**Unsubscribing touches email only.** Somebody stopping mail said nothing about
their phone, and silencing that too would be answering a question they were not
asked.

Everything a notification sender does goes through `sendNotificationEmail`,
which checks deleted, then the preference, then the address, in that order — a
consent check that lives in five places is one that four of them will
eventually get wrong.

## Push stays on Expo's relay, after a day on Firebase directly

For most of 3 September 2026 push went straight to Firebase Cloud Messaging:
a JWT-signed sender on the API, the Firebase SDK on the phone, the APNs key
in Firebase. It worked, and it was reverted the same evening.

The argument for it was "upload nothing to Expo" — builds were going to be
made locally and Expo was going to hold only the over-the-air updates. That
premise changed once Behic used the EAS dashboard: the keystore is in EAS,
builds run in the cloud, and he wants shipping — builds, submissions, updates,
push — managed in one place. With credentials in Expo anyway, the relay costs
nothing and removes the Firebase SDK from the app, the static frameworks from
iOS, and one more credential from the server.

So the revert is deliberate, not a rollback of something broken. What the day
left behind is worth keeping: the runbook's check that a service account can
reach FCM (`400 INVALID_ARGUMENT` on a fake token), which still proves the
key Expo is handed is a working one before any build exists; and the lesson
that `expo-notifications` and the Firebase SDK both hook the same iOS delegate
and should not share a build.

## A resume refetches what the socket missed

The socket is the only realtime channel and nothing replays it. A phone in the
background has no JS running and no connection; a message sent then reaches
the server, becomes a push, and never becomes a `message:new`. On the first
iOS device test, tapping that push opened the right thread with the message
missing — `chat/[id]` was already mounted as the hidden tab and kept its
cached pages, and nothing anywhere invalidated them. `useNotificationRouting`
only navigates, `markConversationRead` only touches the list, and TanStack's
`focusManager` is not wired to `AppState` on native, so `refetchOnWindowFocus`
had never once fired.

Two signals say a gap happened, and `useSocket` listens for both: the app
coming back from the background, and the socket's Manager reporting a
reconnection after a drop while the app was open. Both invalidate the
`['conversations']` and `['messages']` prefixes and nothing else. Only active
queries refetch — the mounted chat list and the one thread the hidden tab
holds — so the "every loaded page" cost the `message:new` handler refuses to
pay per message is paid once per gap.

Three other places were considered and passed over. The routing hook covers
the tap and nothing else; the chat screen's focus effect would refetch every
loaded page on every navigation; a `focusManager` wiring would refetch every
mounted screen on every foreground. Only `background → active` counts as a
resume: `inactive → active` is the notification shade or Face ID going away a
second later, the socket never dropped, and on iOS that happens far more
often.

Presence has the same gap. The chat header reads "last seen" off a cached
profile, and a message sent while the phone slept left it saying "27 minutes
ago" under that very message. A `message:new` from someone now moves their
cached `lastActiveAt` forward (never onto a profile that hides it, never
backwards), and a resume invalidates the `['profile']` prefix too — only the
active ones refetch, which is the open thread's partner, not a request per
chat row, since the list carries its partners itself.

Left as it was: the ~45 s after a resume during which the server may still
see the old socket in the user's room, so a message sent in that window gets
neither a push nor a delivery stamp until the ping timeout. That is fan-out
semantics, not this bug.

## Shipping lives on expo.dev, and only tests live on GitHub

Behic's call on 3 September 2026, after a day of weighing the alternative:
builds, store submissions and over-the-air updates are EAS workflows in
`apps/mobile/.eas/workflows/`, started from Expo's dashboard or by a push to
`main`. GitHub Actions keeps `ci.yml`, and since 5 September 2026 the one
workflow that turns a version tag into a Release page — see _The version is two
numbers_ below. The API and the web build were deployed by hand when this was
decided and are not any more: `deploy-api.yml` and `deploy-web.yml` are GitHub
Actions on the same push to `main`, and the runbook's table is the current
list. The split the heading names is about the mobile app, where the
credentials decide the venue — not about everything that ships.

Two things decided the shape of the workflows.

_Updates are automatic, builds are not._ A merge to `main` publishes an OTA
update for nothing; a cloud build is the metered thing. So the only workflow
on a push trigger is the update, and `release.yml` is `workflow_dispatch` with
a platform input. Somebody spends a build on purpose, not because a README
changed.

_Production updates were manual too, at first._ An update reaches every store
install at once, so publishing was a deliberate `eas update --channel
production` after the matching build had shipped. That step is gone — see
_One update channel, and merging is releasing_ — and what replaced it is
below, because removing the human without replacing the guard would have been
the worst of both.

## The runtime version is a fingerprint, so merging can release

The manual production publish was a person standing in for a check the tooling
was not making. `runtimeVersion` was `{ policy: 'sdkVersion' }` — one number
for the whole of SDK 57 — so a commit that added a native module left the
runtime at `exposdk:57.0.0` and its JS would still have been offered to a
store binary without the module. The manual step was what stopped that, and it
stopped it by being slow rather than by knowing anything.

`{ policy: 'fingerprint' }` hashes the native layer itself: the native
dependencies, the config plugins, everything `expo prebuild` would produce. A
commit that changes the binary changes the version, and the update is then
offered to nobody — a mismatched phone sees no update and keeps the bundle it
shipped with. The check the human was performing is now a property of the
version, which is the only reason every merge may publish straight to
`production`.

This landed a day after the channel merge rather than with it, and for that
day `main` published automatically with `sdkVersion` still in place — the
guard removed and its replacement not yet written. Nothing shipped through the
gap.

It is paid for once. 2.0.0 (121) was built under the old policy, carries
runtime `exposdk:57.0.0`, and can never match a fingerprint: the first store
release is unreachable over the air. The next build is not. A bad JS-only
update is still undone with `eas update:rollback`.

## Every v1 account has a v2 `user` row before its owner comes back

Behic's call on 3 September 2026, after the question "can an old user get in
through forgot-password?" turned out to have the answer "no, and nothing tells
them so".

The staged v1 data — `legacyProfiles`, `handleReservations` — was keyed on a
hash of the email, and no `user` row existed until the person signed up again.
That was a sound way to avoid carrying plaintext addresses, and it made the
one route people actually try a dead end: Better Auth's reset endpoint looks
the address up in `user`, finds nobody, and by design answers "check your
email" either way. The password bridge in `routes/login.ts` would have caught
the same person had it been on, but it needs Appwrite credentials the server
does not have, and it was only ever a stopgap. The real way in was to sign up
again with the old address and click the verification link, which nobody
guesses from a sign-in screen.

So `scripts/precreate-v1-users.ts` opens a `user` row for **every** v1 Auth
account, and the row is **verified** from the start with **no credential**
behind it. Three consequences, all intended:

- "Forgot password" now works: the reset finds the row, mails the link, and
  the new password is the first credential the account ever has.
- Google and Apple link onto the row. This is why it has to be verified —
  Better Auth refuses to link a social sign-in onto an unverified local user,
  and rightly so, since that rule is the defence against a password account
  squatting on someone else's address. There is no password here to squat
  with, so the defence is not needed and the address is proven by the very
  act that first uses the row.
- Signing up fresh with the address is refused as "already exists", which is
  what we want — the old profile belongs to this row and a second account
  would strand it. The sign-up and sign-in errors now say what to do instead.

**Amended 8 September 2026: the sign-up that gets refused now finishes the
journey anyway.** Behic's point, and it is the obvious one once said aloud:
`langx.io/welcome-back` opens with "You have to sign up again", the app's
sign-up screen is where somebody who has been away a year starts, and both led
to a mail whose advice was "go to a different screen and reset a password you
never had". Three screens to get back into an account that was waiting.

So `onExistingUserSignUp` asks what the account _is_ before it writes: a row
the script opened that still has no password gets `existingAccountLinkEmail`,
carrying a magic link, and the sign-up ends where it was trying to go. Every
other account keeps the reset mail.

The predicate is both halves — pre-created **and** still passwordless — and the
second half is the one that matters. An unrequested sign-in link mailed to an
account whose owner chose a password is a way around that password, at a
stranger's keystroke; the reset screen is the answer there. For a row with no
credential there is nothing to go around, and the link is the same bargain
`requestPasswordReset` already makes with anyone who types an address into the
forgot-password form: single-use, a quarter of an hour, delivered only to the
inbox entitled to it.

What was **not** done, and why: letting the sign-up actually attach a password
to the row. It is the literal reading of "let them in through sign-up", and it
hands the account to whoever knows the address. The row is `emailVerified` from
the start — it has to be, for Google and Apple — so a credential written onto
it would be usable before the verification mail was opened. Keeping the row
unverified until then trades one takeover for another: anyone could then
un-verify any v1 row on demand and break its owner's Google sign-in. The link
proves the address without minting anything.

The mail is chosen from the account, never from the sign-up body, so whoever
types an address does not get to pick which letter its owner receives.

Whether v1 had verified the address is reported, not filtered on: an
unverified v1 address still cannot do anything with the row until a reset
link arrives at it.

The row is written by a script, so the `user.create.after` hook that stamps
the terms and restores a profile never fires for it, and neither a reset nor a
social link creates a user. The first _session_ is the event those routes
share, so `session.create.after` does both for rows carrying
`precreatedFromV1` — idempotently, since sessions are made on every sign-in —
and is a single indexed read for everyone else. The consent is stamped then,
not by the script: a consent dated to a moment nobody was present for is not
one, and continuing past the sign-in screen is the same act the social
providers already count.

Accounts their owners deleted in v1 — Appwrite `status: false`, which is what
v1's "delete account" set, since it never hard-deleted — get no row: a deleted
account must not come back as a live one. Behic wants those 837 addresses
kept for **one** announcement, so the script writes them to
`v1DeletedContacts`, the only place a v1 email is stored in the clear. That
mail is to people who ended their relationship with the product, so it is
one mail, with an unsubscribe, and the collection is dropped afterwards —
keeping it would turn a courtesy into a list. Its unsubscribe link carries
the `v1contact` scope, which has no preference to switch off and simply
forgets the address.

**Amended 13 September 2026: the send goes through the campaign queue**
(`send-campaign.ts --source v1deleted`, body `campaigns/v1-deleted-comeback.*`),
not `scripts/send-v1-deleted-announcement.ts`. The queue is what the launch
mail to 3,900 people went out on — the warm-up ramp, the send window, the
per-tick lock and the `emailCampaigns` claim — and a second sender with its
own claim column (`sentAt` on the contact row) is a second place for the
same mistake. The older script stays for its `--drop`, but that keys on the
`sentAt` it would have written, so after a queued campaign the drop is a
hand step once `--status` says `done` and every row is either claimed in
`emailCampaigns` or gone by its own unsubscribe.

**Done, 20 September 2026: `v1DeletedContacts` is dropped.** The campaign read
`done` at 837/837 on 13 September; 827 rows were left, the other ten having
been forgotten by their own unsubscribe, and every one of the 827 was claimed
in `emailCampaigns` — nobody was still owed the mail. The claim rows survive
the drop and carry only the Appwrite id, so the record that somebody was
written to outlives the address they were written to at, which is the whole
point. `--drop` was not what did it: its guard counts rows without `sentAt`,
and `sentAt` is the old sender's column, so against a queued campaign it
refuses at the full 827. The unique index on `email` came out of
`apps/api/src/db/indexes.ts` in the same change — `ensureIndexes` creates the
collection it indexes, and an empty one rebuilt on the next boot is not a
dropped one.

The letter itself is not the launch mail. These people have no `user` row,
so nothing carried over and the magic link (`disableSignUp: true`) would
reach nobody; it says the account is gone as they asked, offers a fresh
start, and points at sign-up.

Appwrite is still running and is the only place the plaintext v1 emails live;
the script needs it.

With every v1 account holding a row, the password bridge — `POST /auth/login`
asking v1 to check an old password, then creating the v2 account with it —
lost its reason to exist and was removed the same day. It had never been on
in production anyway: it needed `APPWRITE_*` on the server, which was never
set, and it was the one path that forwarded a password to another system.
The sign-in screen now calls Better Auth alone. If it goes away before the script has run, the rows
cannot be opened and this whole path is lost — see the runbook.

## An account without a photo gets a drawn face, not its initials

> **Amended 20 October 2026 — see _v3 default faces: 144 drawn faces, stored, in three pools_ below.**

Two initials on one of three fills is what a photoless account used to look
like. In a discovery list that is a column of coloured squares with letters on
them, and most accounts in a fresh install have no photo — so the wall of
squares was the ordinary case, not the edge one. A face is recognisable, and
being generated from the account id it is the _same_ face on every screen and
every device until a photo replaces it.

**DiceBear's Notionists, rendered by our own API.** The style is one import: it
draws line-art faces that read at the sizes this app uses, and swapping it
later is a one-line change, not a migration, because nothing is stored.

Not Gravatar, and not DiceBear's hosted API. Both put a third party between the
device and a picture of our users — Gravatar additionally on a hash of their
email address — and `docs/store/privacy-data-safety.md` promises exactly one
third-party SDK. The library is MIT and runs on our own server.

Not a client-side SVG renderer either. That means `react-native-svg`, a native
module, so a new binary for a picture and nothing that can ship over the air.
The QR route already settled this question the same way, and this follows it
exactly: SVG from the API, drawn with `expo-image`.

**Mild gender steering, resolved on the server.** `male` raises the beard
probability, `female` removes it, and the two private answers — `other` and
`undisclosed` — get DiceBear's untouched defaults, so an account that declined
to say is drawn from the same pool as one that was never asked. Notionists'
hair variants are unnamed (`variant01`…`variant63`), so the beard is the only
lever the style names outright, and taking more would mean hard-coding
somebody's idea of which numbered hairstyle is which gender.

The gender is read from the account by the route, never sent by the caller.
Most of the DTOs that feed an avatar — a feed author, a chat partner, a
leaderboard row — carry no gender at all, so a `?g=` parameter would give the
same person a beard on one screen and none on the next.

Two consequences follow, both deliberate. An id nobody holds gets a face and a
200 rather than a 404, because with a lookup behind it a 404 would answer
"does this account exist" one id at a time. And the cache is a week rather
than `immutable`, because the picture is no longer a pure function of its URL —
gender is writable, at most once every `GENDER_CHANGE_COOLDOWN_DAYS`, and a
cache-busting parameter would have to carry the very field this keeps off the
wire. A week is well inside the cooldown, so a changed gender is reflected long
before it can change again.

The onboarding photo step shows that face too, where it used to draw a single
letter on a flat circle — the one screen whose whole question is "a photo, or
the face we made you" was the one screen answering it with something nobody
would ever see again. Skipping is now a visible choice of avatar rather than an
empty slot left behind.

## v3 default faces: 144 drawn faces, stored, in three pools

_20 October 2026._ For the redesign, an account without a photo wears one of
144 faces drawn for LangX instead of a Notionists face. There are three pools
of 48: W for `female`, M for `male`, and N for everybody else. Every face is
built from shared parts: 29 hair shapes, coverings, accessories, beards, six
skin tones, six grounds and four soft shapes. The master sheet and the plan
live with the design work, not in the repo.

**Served as PNG by the API, as the Notionists faces were.** Three things in
the earlier entry still hold: the API serves the picture, no native module is
added, and no third party sits between the device and a picture of our users.
What changes is the format. The faces are rendered by the resvg the share
cards already use, so an email, a recap card and a push can carry the same
face, and none of them draws SVG. The route is
`/public/avatar/v3/:seed?s=&c=&v=`. It renders four sizes and three cuts:

- textured at 96pt and up;
- flat from 64pt;
- flat with the figure 15% larger below 64pt.

The cut follows the size the face is _shown_ at, not the pixels asked for,
because a 40pt row on a 3x phone asks for 160px and still wants the small
cut.

**Stored, not only derived.** A new profile is given
`profiles.defaultAvatar = { pool, index, ground }` once, at sign-up or on a
v1 restore. The face is the least used in its pool among the last 500
profiles, and the ground comes from the hash of the id. A hash alone bunches
the way any 48-way hash of a few thousand ids does, so a wave of sign-ups
would meet each other wearing the same face. The 500 are read by walking the
`_id` index backwards, so the field gets no index of its own. A profile with
nothing stored wears the pure hash of its id, so nothing is ever blank, and
`scripts/backfill-default-avatars.ts` evens out the profiles that existed
before this (a dry run first, then `--apply`).

**The URL can name the face.** `?v=1-W07-3` (art revision, pool and index,
ground) makes the PNG a pure function of the URL, so it is cached as
immutable. The DTOs that feed an avatar carry it as `defaultAvatarRev`: the
public profile, the discovery item, the shared profile, the chat partner and
the call peer. It names nothing a viewer is not already shown. Without `v`,
the server looks the face up and the answer is cached for a day. This
replaces the earlier entry's week-long cache and its reason: the gender now
changes the stored face, and the stored face changes the `v`.

**A weak existence signal, accepted.** Without `v`, an account answers with
its stored face and an id nobody holds answers with the neutral hash. Someone
who computes the hash can therefore tell some real ids from unused ones. This
is not fixed by answering every request without `v` from the hash, because
several DTOs carry no `defaultAvatarRev`: feed authors, leaderboards, likes,
the profile header. Those screens would draw the hash while the lists draw
the stored face, and one person would wear two faces. The Notionists route
made the same trade, since it read the gender. An id discloses no name, handle
or photo, and the route is rate-limited.

**Rendering is bounded.** resvg runs off the event loop
(`renderAsync`), at most two renders at once. Concurrent asks for one face
share a render, and the PNGs sit in a byte-bounded in-process cache. The
480px face is the slowest to draw and the likeliest to miss the cache, so it
has its own rate-limit bucket at a tenth of the list sizes'. Grids of many
small faces, such as the picker, cap their fetch at 160px.

**Gender, as before, is read and never sent.** A gender change moves an
assigned face to the new pool and keeps its index and ground, so the person
still looks like themselves, drawn from the other set. A face the person
picked (`POST /profiles/me/default-avatar`, any pool) stays through a gender
change. That choice is theirs.

**`other` draws from the neutral pool, with `undisclosed`.** If declining to
say drew a different face from never being asked, the picture would disclose
what was declined. This sits beside `GenderMark`, which does show a symbol
for `other` and none for `undisclosed`. The two do not contradict each other.
The mark is the person's own stated answer, shown where they chose to state
it; the face adds no fourth signal. Someone who wants no hint at all answers
`undisclosed` and gets neither. The W and M faces show the gender already
public on the profile, and a face picked from another pool is the person's
own choice.

**Honest about being a default.** `avatarUrl` stays empty, so "has a photo"
keeps one meaning. A drawn face never opens full screen and never counts as a
photo. The owner alone sees a nudge on Me to add one. It is put away for a
week when closed, carries no counts, and never blocks anything. Viewers see
the face like any other.

**Two switches.** The app draws v3 faces only under `flags.v3Home`, read from
the launch latch. The server's own surfaces follow the shared constant
`DEFAULT_AVATAR_STYLE`, which arrives with the 3.0 launch and not before:
until then, 2.9 builds keep their Notionists faces. With it at `'v3'`, the
digest and match emails inline the face as a PNG, the recap card draws it,
the ring push gains
`callerDefaultAvatarUrl`, and the old `/public/avatar/:seed` sends a 302 to
the v3 face, so builds from before v3 show it within their cache. Setting the
constant back to `'notionists'` undoes all four. `@dicebear/*` and
`avatarOptionsFor` go one release after the switch, once no build depends on
the redirect's other side.

**Covering and nationality.** No named persona, in copy, fixtures or store
art, is tied to a head covering. The faces with coverings are spread across
skin tones, and that spread is for the reviewer of the master sheet to
confirm.

## Sign in with an emailed link: the link opens the app, and the app spends the token

Added 5 September 2026. Every v1 account exists here as a verified `user` row
with no password (the entry above), so a returning person had two doors: a
password reset, or Google/Apple. An emailed one-tap link is the lighter one,
and for those rows it is exactly the right shape — a verified address and
nothing else is what a magic link authenticates.

Better Auth's `magicLink` plugin is used, with three decisions layered on it.

**The mail carries a page, not the endpoint.** The plugin's own `url` is a
GET on this API that spends the token and sets a session cookie on whatever
made the request. Two things make that GET before a human does: mail
scanners and previewers (`routes/email.ts` records the same lesson for the
deletion link), and the mail client's browser — which would be the thing
signed in, not the app; `verify-email-success.tsx` documents that failure for
the verification link. So `sendMagicLink` ignores the plugin's URL and mails
`magicLinkUrl(token)`: `https://app.langx.io/magic-link?token=…`. On a phone
with LangX that host is a universal link, so the tap opens the app and the
app calls `/magic-link/verify` itself, the way `reset-password` already
spends its token — and the session lands in SecureStore. Without the app,
the web build serves the same route; there the page shows a button, because
link previewers do run JavaScript, and a tap between them and the token is
what keeps the link alive. A scheme link (`langx://magic-link?token=…`) is
offered from that page for the phones where the https link opened a browser
anyway: an Android build whose app link is not verified, a link pasted into
Safari.

**`disableSignUp: true` is the load-bearing line.** At its default the
endpoint creates an account for any address it is handed, around the terms
tick-box and the age gate that sign-up has. With it on, an unknown address
gets no mail and the same `{ status: true }` as everyone else — Better Auth's
own `requestPasswordReset` shape — so the endpoint answers "is this address
registered" to nobody. The handle rewrite that lets people sign in with
`@handle` covers this endpoint too.

**Failures are a redirect, so the API gives them somewhere to land.** The
plugin never answers a failed verify in JSON; every one is a redirect to
`errorCallbackURL?error=…`, whose default is the API root, i.e. the 404
handler. The app passes `/auth/magic-link/failed`, a route that answers 400
`INVALID_TOKEN` — one code for expired, used and unknown alike, on purpose —
and `errors.ts` already maps that to "no longer valid". One more thing the
client does by hand: the base client's session listener does not include
`/magic-link/verify`, so after a successful verify on the web the screen
notifies the store itself; native's Expo client already did.

Tokens are stored hashed (`storeToken: 'hashed'`) and live fifteen minutes,
single-use. `magicLink.test.ts` pins the URL shape, the unknown-address
silence, single use, the failure route, expiry, and the pre-created v1 row
getting in and being settled on that first session.

## Device sign-in: claim first, a scheme link in the QR, and a cookie the plugin does not set

Fixed on 3 September 2026, after "that code is no longer valid" turned out to
be the answer to every approval ever attempted from the phone. Three separate
faults sat on the path between the browser showing a code and the phone
approving it, and none of them was the expiry the message described.

**The claim.** Better Auth's device plugin will not approve a code until a
signed-in `GET /device?user_code=` has attached it to an account. The screen
called `approve` straight away, so every attempt came back
`DEVICE_CODE_NOT_CLAIMED`. The claim runs first now, and its response — which
names the client asking — is only returned to the account that claimed, so the
confirmation can say what is being approved. The single failure message stays
deliberately vague across expired, used and unknown codes, so guessing a code
learns nothing.

**The session.** `/device/token` is an OAuth endpoint: it answers with a bearer
token and nothing else. Nothing in this app sends an `Authorization` header —
every client is cookie-based — so even a correct approval left the browser with
a 200 and no session. A `hooks.after` middleware in `auth.ts` writes the
session cookie for the session the plugin has already created. It is scoped to
that one path; everything else that creates a session sets its own.

**The QR.** It encoded an `https://` link to the web app. The picture is scanned
with the phone's own camera, and the phone is where the session already is —
so the link opened a browser on that same phone, signed in as nobody, which is
the one place the approval cannot be given. It encodes `langx://link-device`
now (`deviceLinkTarget` in `packages/shared`), which the installed app resolves
to the approval screen. No native code, ships over the air. Not a universal
link on the web host: that needs `.well-known` served from a host that still
answers with v1, which is an infrastructure move rather than a QR change. Some
Android cameras ignore custom schemes, so the typed code stays the primary
path. It was eight characters — the plugin's default, not a choice; three
comments and a placeholder even claimed six — and on 5 September 2026 it
became **five**: 32⁵ ≈ 33.5 million codes, two minutes of life, five tries
per window on `/device`, and a code that only ever grants what the approving
phone already has. Five is what a person reads off one screen and types on
another without a second look. The same day the app gained its own scanner:
a scan icon beside the gear on the Me tab opens `(app)/scan.tsx`
(`expo-camera`, a native module — the build that ships it is the one that
ships share-as-file), reads the `langx://link-device` QR and lands on the
approve screen with the code filled in, or a profile/invite QR and lands on
that profile. Approve or deny stays a human decision on the approve screen.

**`freshAge: 0`.** The same screen lists where the account is signed in, which
is also the only feedback that an approval landed, since the device it signed
in is somewhere else. Better Auth puts `/list-sessions` behind a 24-hour
freshness check by default, so a phone that signed in last week could not open
the list at all. Zero turns the check off. Revocation uses the
authoritative-session check, not the freshness one, and is unaffected. The
only other fresh-gated endpoint is `/unlink-account`, and the sign-in methods
screen does call it. With the check off, a session of any age could link a
provider account of its own (linking accepts a different address) and then
disconnect the owner's, so a `before` hook in `auth.ts` puts the 24-hour check
back on that endpoint alone (`UNLINK_FRESH_SESSION_SECONDS` in
`packages/shared`), answering with Better Auth's own `SESSION_NOT_FRESH`; the
screen turns that into "sign out and back in, then try again". `/link-social`
stays ungated: linking only adds a way in, linking and unlinking both send the
owner a security notice, and once the owner has signed in again they can remove
a link they did not make. Removing is the step that can lock them out.

All of it is covered end to end in `routes/deviceFlow.test.ts`, including the
case as it was lived — approve without claim — and a test that fails without
the `freshAge` line.

## The age gate went from 18 to 16

LangX launched v2 as 18+. The number came from v1's published Terms and from
the reasoning in `age.ts`: at 18 neither COPPA nor GDPR's Article 8 can apply,
so nothing about parental consent ever had to be built. The store docs went a
step further and predicted that unrestricted chat plus user photos would rate
17+/18+ on both stores, "which matches the age gate".

The questionnaires came back 13+ on Apple and Teen on Google. That is a rating
of the content and says nothing about who may hold an account, but it made the
question unavoidable: 18 was a choice, not a constraint. Behic lowered it to 16
on 3 September 2026.

Why 16 and not the 13 the stores suggest: Article 8 lets each EU state set its
digital-consent age between 13 and 16, and several chose 16. At 16 no country
in the EU or UK needs a parental-consent flow; COPPA covers under-13s and stays
irrelevant. 13 would have needed consent flows in half of Europe and the extra
duties that come with minors on a stranger-to-stranger chat. 16 needed a
constant, a handful of sentences and a Play Console declaration.

Two things did not change. The arithmetic is still whole years from the birth
year, so somebody who turns 16 in December is admitted in January; the strict
version was possible and is still not adopted. And nobody already inside was
affected — lowering a floor only admits people. The one visible side effect is
in `legacyRestore.ts`, which treats an under-age v1 birth date as a missing
field: v1 holders aged 16 and 17, bounced back to onboarding until now, can
finish the restore.

The lesson is about the docs, not the number: a prediction about what a form
will say should not be written as if the form had been filled in.

## One update channel, and merging is releasing

Mobile shipping arrived with two channels. `preview` took an over-the-air
update on every merge to `main` and fed internal APK installs; `production`
was reserved for store builds and nothing ever published to it, on the
argument that an update there reaches everyone at once.

Behic removed the split on 4 September 2026: one channel, `production`, and
every merge to `main` publishes to it automatically. The staging tier was
buying very little. Nothing had shipped to a store, so `production` had never
carried a single update, and the only installs on `preview` were a handful of
test devices. The cost of the split was a release step that had to be
remembered by hand and a second set of profiles and workflows to keep honest.

What it costs instead: what merges is what ships, for JS changes, with no
stage in between. `release.yml` still needs a decision because a native build
does, but a JS regression now reaches users on their next launch. That is the
trade, and it is only defensible while the tests are the gate.

Removing the split also uncovered why it had never worked. `EXPO_PUBLIC_*`
values are inlined into the bundle when it is built, an update job builds on
EAS from a fresh checkout with no `.env`, and `eas.json`'s `env` blocks belong
to build profiles that an update job never reads. So every update published
before this change was bundled with `EXPO_PUBLIC_API_URL` unset, and
`resolveApiUrl` only rewrites loopback in development. Each one shipped
`http://localhost:4000` to whoever installed it. Nobody caught it because the
device tests ran against the binary, which had the URL compiled in from the
build profile, and an OTA overwrote it only on a later launch.

The fix is `environment: production` on the update job plus the variable in
the EAS `production` environment. A local export proved both halves: without
the variable the Android bundle contains `http://localhost:4000` and no
`api.langx.io` at all.

One more trap on the way, worth writing down because it wastes an hour
silently. Metro caches transforms, and the inlined value is part of one. An
export re-run with the variable corrected returned a byte-identical bundle,
still holding the old address. `--clear` is required whenever an
`EXPO_PUBLIC_*` value changes.

## The version is two numbers, in one file, and a tag makes the release

Behic's call on 5 September 2026, after the settings footer on the web read
`LangX 0.0.0`. The number came from `expo-application`, which reads it off the
installed binary and returns null where there is none, and the fallback for
null was the placeholder. Fixing the footer raised the wider question of where
the version lived, and the answer was five places by hand: `app.config.ts`,
four `package.json` files, and nothing that would have noticed them drifting.

Now it lives in the root `package.json` and nowhere else is written; the
release script keeps the workspace packages in step, and `app.config.ts`
imports the root copy, so the store binaries, the web build and the request
headers all ship it.

**It is `major.minor`, not semver.** `2.0`, then `2.1`. Every merge to `main`
already reaches installed apps over the air without a number changing, so a
patch level would be a number that never means anything — the third digit of
`2.0.4` would say "some merges happened", which the update id in the footer
already says exactly. A version now changes when someone decides a release is
worth naming, and both stores accept two digits as a version name.

pnpm does not, quite. `pnpm install` takes `2.0` on a private package, but
`pnpm deploy` — the step that turns `apps/api` into the Fly image — matches
`@langx/shared@workspace:*` by semver, and `2.0` matched nothing: the first
deploy after the two digits reached the workspace manifests failed with
`ERR_PNPM_NO_MATCHING_VERSION_INSIDE_WORKSPACE`. So the three workspace
`package.json` files carry `2.0.0`, the same number with a `.0` that nothing
reads, and `pnpm release` writes it there. The root copy is what the version
is; the trailing zero is what pnpm needs.

**`pnpm release minor` is the whole ceremony.** It bumps the number, commits
`Release 2.1` and tags it `v2.1`; pushing the tag makes the GitHub Release
(`.github/workflows/github-release.yml`), with notes generated from the pull
requests since the last tag. The script does not push, because `main` is
protected and the release commit goes through a pull request like everything
else. The workflow refuses a tag that does not match `package.json`, so a tag
typed by hand cannot name a version nothing ships as.

This bends _Shipping lives on expo.dev, and only tests live on GitHub_ by one
workflow, and deliberately not further: the tag makes a Release page and
nothing else. A store build is metered and stays a decision made on expo.dev.
A tag could start `release.yml` there, and the day that is wanted it is one
trigger away; until then a new number on `main` reaches the stores when
someone builds, and the web when someone deploys.

What was considered and passed over: reading the version off a git tag in
`app.config.ts` (EAS builds from an archive without tag history, so the number
would be wrong exactly where it matters), and release-please (a full bump
automation that needs every commit message in the conventional format, which
this repo's are not).

## Six attachments, a field beside the old one, and one unit of quota

A message and a post carry a list now. Three decisions hold it up.

**`attachments` sits next to `media` rather than replacing it.** Every binary
in the wild writes and reads a single `media`, and cannot be updated in step
with the server; so do the 3,604 messages the v1 import brought over. The send
schemas rewrite a `{ kind, media }` body into the new shape, every new write
fills `media` with the first file, and everything reads through
`attachmentsOf`. An installed app therefore keeps working and shows the first
photo of a gallery — the honest degradation, and visibly better than an empty
bubble. Migrating the collection and dropping the field is a change of its own,
with no deadline attached: the duplicated field costs a few bytes a row and
nothing else.

**Six, matching `PLAN_LIMITS.maxPhotos` on a profile.** One number to remember
rather than two that differ for no reason. It is not a cost control — the
per-file ceilings are — it is what keeps a gallery a gallery instead of an
album, and it bounds how many video players one row can allocate.

**One message is one unit of `mediaPer24h`, however many files it holds.** The
two-take pronunciation answer already established this, and for the same
reason: charging per file makes the second take feel expensive and it stops
being recorded. Bytes are billed by the byte, so the per-file ceiling is the
control that actually bounds storage. A voice note still cannot ride along with
pictures — two recordings can, because that is the answer's two takes — since
mixing kinds would make a message's type, and so its preview line and its
notification, a coin toss between "photo" and "voice message".

## The one thing this server converts: a browser's voice note

A note recorded on the site did not play on an iPhone. The bubble showed `⋯`
and never resolved — not the "this will not play" the app already had a string
for, which made it look like a network problem rather than a file the phone
could not open.

Two faults, and they had been covering for each other.

**The file really was unplayable.** `webRecordingType` prefers `audio/mp4`
where a browser can produce it, and that preference had never once been
reached: it labels what came _out_ of `MediaRecorder`, while what goes _in_ is
`RecordingPresets.HIGH_QUALITY`, which names `audio/webm` for the web and which
expo-audio passes straight through. So every browser note was Opus, honestly
labelled and undecodable on iOS. `useVoiceRecorder` now asks for
`audio/mp4;codecs=mp4a.40.2` where `isTypeSupported` says yes — Chrome from 126
and every Safari — which is free and shortens the path.

**And the bubble read a dead player as a loading one.** When AVFoundation fails
an item it reports `isLoaded: false` _and_ `isBuffering: true`: its "am I
buffering" test asks whether the item is neither likely to keep up nor holding
a buffer, and a failed item is both. `audioProgress` read that as `'loading'`.
It reads `playbackState === 'failed'` first now. The `'unsupported'` branch
beside it was dead in a more embarrassing way — it asked the _server's_
allowlist whether the platform could decode the type, and `audio/webm` is on
that list precisely because a browser has no other output, so the one case the
check existed for was the one case it answered wrong. `canDecodeAudio` takes
the platform.

**And the label was not even true.** The note that started this was stored as
`audio/m4a`, under a `.m4a` key, with WebM/Opus inside — 2,243 bytes for three
seconds, which is not a bitrate AAC has. An older web build labelled every
recording `audio/m4a` whatever `MediaRecorder` had produced, so the one
attribute anything downstream could check was the one that had been guessed. A
conversion keyed on `contentType` would have walked straight past it, and the
first run of the backfill found nothing at all. So the server fetches every
voice note and decides on its first four bytes — EBML or `OggS` — which also
means it never has to recognise the formats that are fine. The converted file
then lands on the key it came from, and the delete-the-original step is skipped
when that is the same key, because otherwise it would delete what was just
written.

**Firefox still records WebM, so the server converts.** `docs/architecture.md`
says media is stored exactly as uploaded and that stays true of everything
else; this is the exception, and it is affordable for the same reason video is
not. A two-minute note is under a megabyte and an Opus→AAC pass is about a
second of CPU, against a video's tens of megabytes and minutes.

Synchronous, inside the send, rather than a job: a queue would need a claim
across two Fly machines, a second socket event for chat, and something the feed
does not have at all — there is no `post:*` event, so a post's note would stay
wrong until its reader happened to refetch. Converting before the insert means
the row is right the first time anything reads it, and the cost is latency
inside the twelve seconds the client already waits for its ack. ffmpeg gets
eight of them.

It never fails a send. No ffmpeg, a timeout, bytes that cannot be read back:
the original is stored, exactly as before any of this existed, and the bubble
says what it now says correctly. That is the same bargain every optional
service in `self-host.md` makes. The old original is deleted only _after_ the
new object exists — a leaked file costs bytes, and the other order costs the
note.

`scripts/transcode-web-notes.ts` does the same to the rows already stored. It
walks four collections in two shapes: `messages`, `posts` and `postCorrections`
keep a list with the first file repeated in `media`, while a pronunciation
answer keeps `media` and `slowMedia` as separate fields — which is also the
page most likely to have been recorded in a browser in the first place.

## A voice note's waveform is read by the server

The bubble draws a note as bars of its own loudness, the way Instagram does,
and those bars are computed once, by the API, and stored on the attachment.

**The server, because it already holds the bytes.** `normalizeAttachments`
fetches every voice note to sniff it — the section above — whichever device
recorded it and whichever of chat, a post, a correction or a pronunciation
answer it was sent with. So the waveform is one more ffmpeg run over bytes that
are already in memory: decode to 8kHz mono, take the loudest sample in each of
`WAVEFORM_BARS` slices, scale to the note's own peak. It runs beside the
transcode, not after it, so it adds nothing to the time a browser note already
spends inside the send's ack.

The recorder's metering was the alternative, and it loses on every count. It
samples only as often as a status update arrives, so its resolution is
whatever the platform's timer happened to be; every build already installed
would send nothing; and an array a client sends is an array a client can
invent. The schema lets a body carry a `waveform`, because it is the same
shape a message is read back in — but the normaliser drops whatever arrived
before it reads its own, so a stored waveform is only ever the server's.

**On the attachment, not in a collection of its own.** It describes one file
and lives exactly as long as that file does: deleting a message, a post or an
account removes it with nothing to clean up, and every read path —
`messageView`, the feed DTOs, the media gallery — passes it through without
knowing it is there. Forty-eight integers out of a hundred is a few hundred
bytes on a row, and the bubble resamples them to however many bars fit its
width, so the stored resolution is a ceiling rather than the look.

**Notes without one draw even bars.** Everything sent before this, a host with
no ffmpeg, and an Echo card's own recording — which does not pass through the
normaliser — have no waveform, and the bubble draws a flat row that still
fills as it plays and still seeks. There is no backfill: the bars are a nicety
on a note that already plays, and walking four collections to fetch every old
file is not worth what it would show.

## The row swipe runs on the UI thread, and Reanimated is the price

Three comments in this repo argued against exactly this change —
`SwipeableRow`, `ui/Skeleton` and `MessageBubble` all said that Reanimated 4
was a dependency nothing imported and that pulling it in would put its worklets
bundle into the shipped web build. The reasoning was sound and the conclusion
has been reversed, so all three are rewritten rather than left to contradict
the code beside them.

**What the JS-thread version actually cost.** `translateX.setValue(...)` ran on
the JS thread for every finger move while the release spring ran with
`useNativeDriver: true`. The drag was bridge-bound and the settle was not, so
the row lagged the thumb and then caught up in one jump — on the same thread
that re-renders the list, which on the chats tab is doing real work. The
capture threshold compounded it: 12px had to be travelled before anything
moved and nothing gave those pixels back, so the row started behind the finger
and stayed there. `MessageBubble`'s swipe-to-reply had a fault the row did not:
its `translateX` was `setValue`-driven, spring-animated on the native driver,
**and** read by a JS-side `interpolate` for the reply arrow — the classic "this
animated node has been moved to the native side" mismatch, which is why the
arrow stopped following after the first swipe.

**Velocity was the missing half.** `settleOffset` was distance-only: past 40%
of the drawer it opened, and with two actions that drawer is 168px, so it asked
for 67px of travel. A natural flick moves the thumb perhaps 60px before it
lifts, and the row sprang shut on a gesture that felt decisive — which reads as
the swipe failing, not as a threshold missed. It now takes the release velocity
too, and that single argument answers most of the complaint. It is plain maths
and stays tested without a renderer, as does all the other geometry.

**What it costs.** The web bundle, measured with `expo export --platform web`
before and after: 3,595,072 → 4,639,644 bytes raw, 915,242 → 1,116,102
gzipped. About 200 KB gzipped, 22% more. That is the price the three comments
were protecting against and it is real; what changed is the other side of the
trade, once the gesture was understood to be janky rather than merely
old-fashioned. `Skeleton` and `Button` keep RN's `Animated`: the bundle is paid
for either way now, and a pulse and a press are not gestures that track a
finger.

**It needs a new binary.** `runtimeVersion` is `{ policy: 'fingerprint' }`, and
`react-native-gesture-handler` is a native module, so installed apps are
offered no update at all until a build carrying it ships — the same constraint
`expo-video` had, and it belongs in the release note.

**And then it crashed the app.** The paragraph above used to end "those
functions are worklet-safe as written, which is why the move cost no logic".
That sentence was wrong, and it shipped: 2.0.0 (125) aborted on the first
swipe, anywhere in the app. The TestFlight report (incident 37EFEA45, iOS
26.6.1) is `EXC_CRASH (SIGABRT)` with a stack that names every step —
`RNGestureHandler handleGesture:` → `REANodesManager dispatchEvent:` →
`UIEventHandlerRegistry::processEvent` → `worklets::runSyncOnRuntime` → Hermes
`throwPendingError` → `abort`.

`react-native-worklets/plugin` auto-workletises `Gesture.Pan().onUpdate` and
`.onEnd` — they are in the plugin's own list of builder methods — so those two
callbacks are compiled to run on the UI runtime. A plain function they call is
captured as a stub that throws when invoked, and a JS exception on the UI
runtime has no handler above it: it leaves Hermes as a C++ exception and
terminates the process. There is no red box even in development, and nothing
in the type system says a word about it.

So the rule, which is the whole lesson: **anything a gesture callback calls is
a worklet and needs the directive** — `rowTranslation`, `settleOffset`,
`swipeTranslation` and `swipeReleased` all carry `'worklet'` now. On Node the
directive is an inert string, so the tests that made this code look proven
still run unchanged — and that is exactly why they proved nothing here. What
was missing was one swipe on a device: the simulator build in the tree and the
last device build both predated the commit.

## Shared values are read with `get()` and written with `set()`

Every `useSharedValue` in the app used to be read and assigned through
`.value`. Since 16 October 2026 it is `get()` and `set()`, in worklets and in
plain JS alike — one spelling, not one per thread. The library documents the
pair as the React-Compiler-compliant way and its own example uses them inside
`useAnimatedStyle`, so there was no reason to leave half of each file on the
old form. `modify()` stays for editing an array or object in place; it already
runs on the UI thread, which is the reason the drag lists use it.

**Why now.** The compiler treats what a hook returns as frozen and refuses an
assignment to a property of it, and the assignment to `.value` is exactly that.
Run directly over the app, it rejected the swipe row, the photo viewer, the
recap story, the photo grid and the languages list for that single reason, and
the rejection hides whatever else is wrong in the same component. Turning the
compiler on later (`experiments.reactCompiler`, in the native batch) was going
to leave those five out of it; this removes that, and changes no behaviour.

**Nothing moves between threads.** `get()` and `set()` are the `.value`
accessors, installed on the mutable on both runtimes, so a read from JS still
blocks until the UI thread answers and a write from JS still lands there later
— the hazard the languages screen's `onLayout` comment describes is unchanged.
`set()` differs in exactly one case: a function that is not an animation is
treated as an updater, `(previous) => next`. A shared value could not hold a
plain function before either (the library says so), and animation definitions
such as `withSpring(...)` are exempt, so no call site is affected.

**What it does not change.** Every function a gesture or animation callback
calls still carries `'worklet'` (see _The row swipe runs on the UI thread_).

**The healthcheck cannot be believed as it prints.** `react-compiler-healthcheck`
at the version current when this was written reports every component compiled,
and a file the compiler certainly rejects shows as "0 out of 0". Its failure
branch switches on severity names the compiler no longer uses, throws, and the
exception is swallowed by its own `try`, so a rejected component is dropped from
the count rather than added to the failures. Run the compiler plugin itself
(`babel-plugin-react-compiler`, already in the tree through `babel-preset-expo`)
with a logger on `CompileError` when the question is whether a file compiles.
What still stops the animated files is separate: reading or writing a ref
during render, in `PhotoViewer`, `RecapStory` and `MessageBubble`.

## A video is one file, and playing it needs a new build

**No thumbnail.** The obvious build is a poster image uploaded beside the
video, and it costs exactly what the second voice-note take would have cost: a
field on `Media`, a second presigned upload, a second `assertMediaAllowed`, and
a ruling on whether the pair spends one unit of quota or two. `expo-video`
holds the first frame already — a paused player _is_ the thumbnail — so the
whole feature is a `VideoView` that has not been told to play.

**Two ceilings, sixty seconds and sixty-four megabytes.** Either alone lets the
other through: seconds alone admit a 4K minute at several hundred megabytes,
bytes alone admit a long heavily-compressed clip nobody scrolls past. A minute
is a sentence being demonstrated, which is what this is for; longer is a video
call, and that is a different feature and out of scope.

A duration over the ceiling is `MEDIA_TOO_LONG`, not `MEDIA_TOO_LARGE`. A
sixty-one-second clip of six megabytes is not large, and the answer is to trim
it rather than to re-encode it — the same argument that split
`UNSUPPORTED_MEDIA_TYPE` out of `VALIDATION_FAILED` one entry above. Duration
is also _required_ for a video, unlike audio: a recording is made by us and
always carries its length, where a video arrives from a picker, and a ceiling
that can be bypassed by omitting a field is not a ceiling.

**mp4 and quicktime, not webm.** iOS has no VP8 or VP9 decoder at any level, so
accepting webm would store files half the recipients cannot open with nothing
anywhere saying why. `audio/webm` is accepted only because a browser's recorder
has no other output — and that turned out to be the same bug wearing the other
hat, which the entry below is about; the video picker hands us whatever the
camera wrote, so it has no such excuse. The same `preferredAssetRepresentationMode: Compatible`
that fixed HEIC does the second half of this on iOS: it makes PhotoKit export
an HEVC `.mov` as H.264, without which an iPhone-to-Android video is a black
frame.

**The feed autoplays, and the thread does not.** This entry used to argue
against autoplay everywhere, on the grounds that "a thread of clips that all
start as they scroll past is somebody's data allowance and somebody else's
quiet carriage". That reasoning was never about video, it was about a
conversation — and it still holds for one. A feed is a different act: it is
scanned rather than read, and a still frame behind native controls in a scanned
list reads as a video that is broken, which is exactly how it was reported.

So `VideoBubble` has two modes. The feed and a post's own attachment get
`'preview'` — muted, looping, no controls, playing only while the post is more
than 60% on screen and the tab still has focus, with a tap opening it full
screen with sound through `PhotoViewer`. A thread keeps `'controls'` and never
autoplays, and so does a list of corrections or answers, where several clips
would start at once. Muted and on-screen-only is what makes the data cost
defensible; unmuted or off-screen would not be.

The same change fixed something older and quieter: `MediaGallery`'s
single-attachment branch returned a `VideoBubble` that had no `onPress` prop at
all, so a one-video post — the ordinary case — could not be opened full screen
anywhere, while a video in a multi-attachment grid could.

**It needs a build, and the runtime version is what makes that safe.**
`expo-video` is the first native module to arrive since _The runtime version is
a fingerprint_ landed, and so the first thing that guard actually stops: under
the old `sdkVersion` policy, merging this would have published a bundle to
store binaries that do not contain the module, and the first video bubble would
have crashed on an import. Now those phones are offered no update at all and
keep what they shipped with, until a build carrying `expo-video` replaces it.
That belongs in the release note either way — nobody sees video until they
install a new binary.

## The browser signs in when the phone says so, and the phone sees it happen

**The session store has to be told.** Better Auth's client refetches
`useSession()` after a fixed list of its own endpoints — sign-in, sign-out,
change-password and so on — and `/device/token` is not on it, nor does the
device-authorization client plugin add a listener of its own. So the QR screen
was doing the one thing that looked right and was wrong: the poll succeeded,
the cookie was set, `router.replace('/')` ran, and `index.tsx` saw a store that
still said signed out and sent the browser to the welcome page. Every approval
from a phone ended on the page that asks you to sign in. The fix is the one
`magic-link.tsx` already carries for the same reason — `notify('$sessionSignal')`
— plus a rule the magic link does not yet follow: **navigate only when the
session is actually in the store**, from an effect that watches it, with a
spinner in the meantime. The old comment claiming the guard "flips as soon as
the session query sees it" was describing the bug.

**Approving does not create the session.** The plugin marks the code approved;
the _browser_ creates its session on its next poll, up to one interval later.
The phone's device list refetched once, the instant the approval returned, and
so always ran before the row existed — the laptop appeared only after leaving
the screen and coming back, or, if the person dismissed the alert slowly
enough, sometimes at once, which is the kind of intermittency that gets filed
as "flaky". The list now keeps asking on the browser's own rhythm until a row it
has not seen before shows up, says so while it waits, and highlights the row
when it lands. The poll interval came down from five seconds to two — it is the
delay between "yes" on the phone and signed-in on the laptop, and the traffic
is one signed-out browser asking one small question for at most two minutes.
The client reads the interval off the `/device/code` response rather than
assuming it, since polling faster than the server allows earns `slow_down`.

## The hourly gift is rolled on the server and never touches a leaderboard

**Why a gift at all.** The store had nothing in it that did not ask for
something. A small free thing once an hour is a reason to open the wallet
that is not "I want to spend", and the numbers are sized so that it stays a
small pleasure rather than an income: about 11 tokens an open on average, nine
in ten at 30 or under, an outright empty box a third of the time, and 250 once
in a thousand. Somebody opening every hour of the day tops out near 270 —
beside the 200 that messages pay at their daily cap — so it cannot out-earn
practising by much even for the most devoted opener. `maxClaimsPerDay` is
reserved in the rules for the day that turns out to be wrong.

**The server owns both halves.** Whether a gift opens is one conditional
`findOneAndUpdate` on `profiles.lastGiftAt` whose filter _is_ the cooldown
check, so two devices opening at once cannot both win and there is no
read-then-write window. What it holds is drawn from `node:crypto` _after_ the
claim, so nothing the client sends can steer it; the distribution itself is a
pure function in `packages/shared` (`rollGift`) with the tier table beside the
other rules and a statistical test pinning its shape. The client only ever
sees a result. A refusal answers `RATE_LIMITED` with `retryAt`, which the app
writes straight back into its wallet cache — the card was stale, and the
refusal is the correction.

**A grant kind, not an award.** Gift tokens credit the all-time bucket only,
like the sign-up bonus and the referral payouts, so the week, month and year
tables never see them. The leaderboard ranks practice, and a table that could
be climbed by opening boxes on the hour would be ranking alarm clocks. For the
same reason a moderation freeze consumes the hour and pays nothing — the act
happens, the payout stops — and an empty gift writes no ledger row, because
"you received nothing" is not a transaction.

**Shake is decoration on a button.** The gift box is a `Pressable` first; the
accelerometer, when it arrives, only calls the same handler. That keeps the
screen usable with a screen reader, on the web build, and on a binary that does
not yet carry `expo-sensors` — the store build that adds the sensor and the
haptics ships behind this, and the hooks it fills in are already there with the
shape it needs. The copy says "tap" until the hook reports the sensor is real.
The words are the token brief's: a gift, never a prize, never a spin.

## Three native modules in one build: the shake, the buzz, and the review sheet

**They travel together because a build is the expensive part.** `expo-sensors`
(shake to open the hourly gift), `expo-haptics` (the tap you feel when it
opens) and `expo-store-review` (the OS's own "rate this app" sheet) each need
a binary, and each on its own would have been a store submission for a small
thing. The gift screen shipped a build earlier with a tap and two stubs shaped
for these; this batch fills the stubs in. Under the fingerprint runtime policy
the bundle carrying them reaches only the new binary — the old one keeps
tapping.

**The shake is still decoration on a button.** `useShake` reports `available`
only once the accelerometer is actually subscribed, and the copy says "shake"
only then; the box stays a `Pressable` everywhere, so a screen reader, the web
build and a simulator all keep the same control. The threshold and the
debounce are pure functions in `lib/gift.ts` with tests, not numbers inside a
sensor callback.

**The review sheet is rationed by us before the OS rations it.** iOS shows it
at most three times a year however often it is asked, and neither platform
says whether it showed. So the rules in `lib/reviewPrompt.ts` spend those asks
on purpose: a streak milestone the day it lands (which days, from the shared
`streakMilestones` table — a milestone is a reward just received, on a day
somebody came back for), or the 3rd, 25th and 100th correction written on this
device (helping somebody is the product). Never twice in one version, ninety
days apart, never a guest, never on web. The ask is recorded _before_ the
sheet, because the OS may decline silently and asking again tomorrow would
spend the same ration twice. Settings → About gets a plain "Rate LangX" row
that opens the listing itself — a row somebody taps on purpose must always
lead somewhere, and the sheet cannot promise that.

## Fluent to Polyglot: the store swaps the plan, the paywall says what will happen

> **Superseded — see _One plan: Pro_ at the end of this file.** Fluent and
> Polyglot were merged into one plan on 28 September 2026; what follows is the
> record of the two-plan design.

Until 5 September 2026 the paywall disabled the tier held and nothing else.
A Fluent subscriber tapping Polyglot ran the ordinary first-purchase call on
every store, and a Polyglot subscriber could buy Fluent underneath. On iOS
that happens to work — both products sit in one subscription group and
StoreKit swaps them — but Play opens a second subscription beside the first
unless it is told which one is being replaced, and RevenueCat's web checkout
has no notion of replacing at all. Nobody had been through the scenario, and
the screen said nothing about it either way.

What a tap means is now one function, `planChangeFor` in `packages/shared`,
with four answers. **Covered**: the tier held or a lower one — disabled, with
"Included in Polyglot" above Fluent, since a downgrade is the store's own flow
and buying less for more is not a thing to offer. **Upgrade**: a paid plan
bought on this platform's store. iOS calls `purchasePackage` as before and the
group does the rest; Android passes `StoreProductChangeInfo` with the product
being left (from `activeSubscriptions`, `rc_promo_*` grants skipped, base
plan stripped) and `CHARGE_PRORATED_PRICE`, so the difference is charged for
the rest of the period — the same outcome Apple produces on its own, which is
why one sentence describes both. The web goes to RevenueCat's portal, where
upgrades are immediate with a refund of unused time; the SDK's `purchase`
would have started a second Stripe subscription. **Elsewhere**: a plan bought
on another platform's store — disabled, with a sentence naming where to change
it, because the alternative is two subscriptions and one very reasonable
refund request. **Buy**: the free tier, or a promotional grant.

The last case is the v1 loyalty gift, and it is the one that needed the
harness fixed rather than the paywall. Nothing sold the gift, so nothing can
prorate against it: a gifted Fluent buys Polyglot outright, holds both at
RevenueCat, resolves to Polyglot while it runs (`ENTITLEMENT_PRECEDENCE`) and
is back on Fluent — not free — when it lapses, because `EXPIRATION` reconciles
against the subscriber record and the promotional `pro` is still there. The
fake store used to keep one record per subscriber and a purchase overwrote the
grant, so this could pass in production and fail on every laptop; it now holds
the two separately and answers a second purchase with `PRODUCT_CHANGE`, and
`billingTestStore.test.ts` walks the whole sequence through the real webhook
handler. Two smaller things followed. A lifetime holder was offered "Manage or
cancel" pointing at a store subscriptions page with nothing on it, and now is
not; and the paywall tells them the gift stays underneath whatever they buy.

`inspect-lifetime-cohort.ts` answered the question the thresholds had been
carrying as a comment: against production's staged records, exactly ten
wallets clear the Polyglot line (the tenth holds 37,821, the threshold itself)
and 88 more clear Fluent's. `packages/shared/src/billing.test.ts` pins both
numbers, since the API's tests read them back from the constant and would have
stayed green through any edit.

**The screen that knew all four answers still opened on the wrong one.**
`planChangeFor` decided what a tap means, and nothing decided what the paywall
should be showing when it opens: the tier segment was seeded `'pro'`, so every
Fluent subscriber arrived on Fluent, read "Included in Fluent" over a disabled
button, and had to find the second segment to learn that a higher plan existed
at all. `firstOfferableTier`, in the same file, is the answer — the first entry
of `PAID_PLAN_TIERS` whose change is not `covered`, which is Fluent for a free
account and Polyglot for a Fluent one. It is _derived_ on the paywall rather
than seeded into `useState`, beside the period it already sits next to, and
that is not a style preference: `useEffectiveTier` reads the `me` query and
answers `free` while it is in flight, so a seeded initial state freezes a
subscriber onto the wrong tier on any cold load of `/paywall` — a reload, a
shared link — and never moves off it. The same reasoning renames the row in
Settings, which now says "Upgrade to Polyglot" to somebody who has already
bought the plans, and gives the Me tab's card a second face: the free version
keeps the quota line, because the limit is the argument, and the Fluent one
drops it, because there is no limit left to quote. `planChange.test.ts` pins
the four cases; the button reads "Your current plan" over the tier held, and
only over that one, since a lower tier is covered too and has its own sentence.

**Coming back from the web portal is a signal, and it was being thrown away.**
A web upgrade happens in RevenueCat's portal, which `Linking.openURL` opens in
another tab; the promise resolves the moment that tab exists and knows nothing
about what was done in it, and the plan change arrives at the server as a
webhook. So the screen sat on a stale tier until something else refreshed it —
in practice until the subscriber found "Restore purchases", which is the wrong
control for a change they just made. The paywall now arms a ref when it sends
someone to the portal and spends it on the next `AppState` `'active'`, which
react-native-web raises from `visibilitychange` when the original tab is looked
at again, calling the same `/billing/refresh` reconcile a purchase and a
restore already call. Once, and only for someone who actually left: a blocked
popup means nobody went anywhere, the ref stays armed, and the cost is at worst
one idempotent request the next time the tab is hidden and shown.

## The yearly price is chosen backwards from the monthly one

_Superseded on 24 September 2026 — the app now does the division itself, and
truncates; see "A yearly price is a `.99` month times twelve, plus 0.11"._

The paywall leads a yearly plan with what it costs a month, and the app never
computes that number — it prints the store's own `pricePerMonthString`, because
a price shown to a customer has to be the store's, formatted and converted by
the store. At $49.99 a year that string was **$4.16**. Nothing was wrong with
it; it was simply the remainder of a division nobody had designed for, sitting
in the largest type on the screen.

So the price moved instead of the code. Pick the monthly figure the design wants
and work back: $4.99 a month is $59.88 a year, which Apple does not sell — the
price-point endings are `.99`, `.00`, `.90` and `.95`. The `.90` at the same
dollar is the one that survives: `59.90 ÷ 12 = 4.99167`, printed as **$4.99**
whether the store rounds or truncates. `$59.99`would print`$5.00`, which is
the near miss worth writing down, because it is the number a dashboard offers
first.

The cost is that the fine print carries the odd ending — "7 days free, then
$59.90 a year" under a $4.99 headline — and that is the right way round: the
clean number belongs on the figure people compare between plans. Fluent's
advertised saving also fell from 40% to 29% when the yearly price rose to
$59.90, and nothing was edited to say so. `yearlySavingPercent` recomputed it
from the store's two numbers, which is the entire reason it does not read a
constant.

Each storefront needs the same treatment separately, since no single conversion
lands on a round monthly figure in every currency; the hand-tuned Turkish prices
were removed on 7 September 2026 so that monthly follows the stores' own
conversion everywhere and the yearly price is the only one edited per territory.
`planSaving.test.ts` asserts the division for the US pair, so a dashboard edit
that breaks the rule fails a test instead of shipping — the only place in the
repo where a real price is written down, and it is written down as an assertion.

## A report now reaches a person, and the mail is never the thing that fails

`reports` had no reader. The row was written, three distinct reporters could
freeze somebody's earning, and nobody was told any of it — a report of
harassment sat in a collection until someone thought to look. The moderation
console is still P2, so `POST /reports` now mails `SUPPORT_EMAIL` with both
parties, the reason, the whole `details` text and the ids it was raised from.

**It cannot fail the request.** `POST /feedback` lets a failed send become a
500, and that is right there: nothing is stored, so the mail _is_ the report
and a silent 202 would be a lie. Here the row and the freeze are already
written before the mail is built. Turning a mail provider's bad minute into a
500 would tell somebody their report failed when it did not, and invite a retry
that files it twice. So the send is awaited, its failure is logged, and the
answer is still 201.

The mail says whether this report crossed `REPORTS_TO_FREEZE_XP`; the response
still does not. Those are different audiences — see _a blocked user's profile
is 404_ for why the reporter is not one of them.

## The tracker gets a link, not a token

`POST /feedback` used to open the GitHub issue itself, with a
`GITHUB_ISSUE_TOKEN`. Two things were wrong with that, and the second is why it
is gone.

A fine-grained personal access token that reaches an organisation's repository
is subject to that organisation's maximum-lifetime policy, so it cannot be made
to live for ever. And `openFeedbackIssue` answered `null` on every failure —
correctly, since a tracker being down must not tell somebody their report
failed — while logging nothing at all. Put together: the token expires one
morning, issues quietly stop being opened, and the only trace is a line in the
support mail that reads like a configuration note. That is exactly how it was
found, by hand, a day after it had stopped working.

The support mail now carries a prefilled link to GitHub's own `/issues/new`
form — title, body and label already in it — and a person presses Submit. No
credential lives in this service, nothing expires, and the words that become
public are reviewed by someone before they do. A GitHub App would have solved
the expiry alone; it would not have solved anyone being able to file straight
into a public tracker from a form in the app.

The link drops its `body` parameter past 6000 characters, since GitHub answers
414 to a long enough URL and a 2000-character report in Cyrillic or Arabic gets
there. The title and label still land, and the text is in the mail the link
arrived in.

**Since October 2026 the token is back, as the first try rather than the only
path.** With `GITHUB_ISSUE_TOKEN` set, `POST /feedback` opens the issue itself,
labelled with its kind and `triage`, so that the panel can hand the sender a
link to follow. What made the old token dangerous was not the token but the
silence, and that is what changed: `openIssue` throws instead of answering
`null`, a failure is logged as an error, and the support mail says in red that
opening failed and falls back to the prefilled form above. An expired token
now costs one click per report and announces itself on the first one.

The other half of the old objection — a stranger's words going public with
nobody reading them first — is accepted rather than solved. `triage` is how
the tracker says an issue has not been looked at, the issue still carries
nothing about the sender, and `POST /feedback` stays at six an hour.

The panel then writes back: each report carries a `replyDraft` in the sender's
native language, with the issue's link once a real issue exists (never the
prefilled form, which is ours to press). The operator edits it and
`POST /admin/feedback/:id/reply` sends it from @langx **and always by mail** —
it is one person hearing back about something they wrote, not a broadcast.

## A paid report says so, on every channel, whatever the settings say

`awardTokens` notified nobody. Confirming a bounty wrote a ledger row, and the
person who had written up the bug found out by opening their wallet and
noticing a bigger number.

The award now sends a push and an email, and **neither asks a preference**.
Every other push in the codebase checks `notificationsAllowed` first and every
other email goes through `sendNotificationEmail`; this is a receipt for tokens
already in the ledger, the same class of thing as the account-deletion
confirmation. Turning it into a seventh notification kind would have meant a
switch in Settings whose honest label is "do not tell me when I am paid".

Both are sent, rather than the email being a fallback for a missing device the
way the streak reminder's is: a phone that is off should not cost somebody the
record of the payment. The trigger is `result.awarded`, so the ledger's unique
index on `{userId, kind, refId}` is what makes it exactly once — a second press
of the same link pays nothing and says nothing.

The @langx thread is the third channel, added later and for the reason the
lifetime gift has one: a push is gone once it is swiped and a mail is in
whichever inbox they gave us, while the thread is in the app the report was
written from and is still there next week. It says what the mail says, word
for word, so the two never read as two senders, and it is keyed by the
report's id under `sender_client_id_unique`, the lock every message from that
account carries. The push keeps opening the wallet, where the number is.

## A campaign is queued, and the API drips it out

`send-campaign.ts` used to send from the laptop in one sitting: read the
audience, claim a batch, hand it to Resend, sleep 700 ms, repeat. Correct,
and wrong for the first real send — 3,901 v1 accounts plus 837 deleted ones
from a domain that had been sending twenty mails a day. Mailbox providers
rate a sender on what it did yesterday; that burst would have been throttled,
and the throttle does not know a verification link from a broadcast.

So the script now writes the campaign into `campaignQueue` and the
notification scheduler sends it: a day's budget from
`CAMPAIGN_WARMUP_PER_DAY` (1000, 4000, 8000), spread over the
half-hour ticks left in `CAMPAIGN_SEND_WINDOW_UTC`, so a process restarted at
noon carries on at the right pace rather than starting the day over. Two
instances are serialised through `jobRuns` on the tick's half-hour — that is
about pace; `emailCampaigns`' unique claim is what still makes double mail
impossible. `--pause` stops the next tick and `--resume` continues from the
claims. A campaign finishes when a tick finds nobody left who is not merely
deferred.

Deferred, because there is now a **marketing frequency cap**:
`MARKETING_MIN_GAP_DAYS` between two pieces of promotional mail or push to
the same person, on any channel, from any sender. Campaigns record
themselves in `emailCampaigns` and promotional passes claim under
`promo.<job>` in the ledger, so `recentlyMarketed` is two indexed reads.
Somebody inside the gap is not claimed and not skipped; the next tick after
the gap sees them again.

And an **`emailSuppressions`** list, keyed by address, which every sender
reads before every send — service mail included. It exists because two
writers have nothing but an address: the unsubscribe route, acting for a
pre-created v1 row whose owner pressed the link before ever onboarding
(there was no profile to switch anything off on, so the route answered
success and did nothing, and the profile they created later was seeded with
v1's consent as if they had never said no), and Resend's webhook, which
reports a permanent bounce or a spam complaint about a mailbox we should not
write to again. `createProfile` checks it before seeding the v1 consent. A
transient bounce is deliberately not on it: a full mailbox is a bad day, not
a dead address.

## A security notice has no switch, and no unsubscribe

Somebody could sign in to this app from a stranger's laptop and nothing
would say so. Four events now do: a sign-in from a device the account has
not been seen on, a password change (including a reset — an attacker with a
stolen inbox is exactly who the mail is about), and a sign-in method
connected or disconnected.

**None of them asks a preference**, and both channels fire rather than one
falling back to the other. The reasoning is the bounty receipt's: a setting
whose honest label is "do not tell me when somebody signs in as me" is not
one to offer, and an attacker who has the phone must not be able to keep the
mail from arriving. So no `notificationsAllowed` check, no
`sendNotificationEmail`, no `List-Unsubscribe` header — it is not a list.
The mail carries the device, the country the edge reported and the time in
UTC (labelled as such: guessing a timezone from an IP is how a notice tells
somebody in Toronto they signed in at an hour they were asleep), and one
button, to the screen that changes the password and signs every other device
out.

**Both ways to a new password end every other session**, so that button does
what the mail says. A change forces `revokeOtherSessions` on in the `before`
hook, whatever the request sent — builds already installed send `false` — and
the caller is handed a fresh session, so only the other devices are signed
out. A reset (`revokeSessionsOnPasswordReset`) ends every session the account
had, the intruder's included. Either way a device holding a cached session
cookie keeps working for up to five minutes, the `cookieCache` window in
`auth.ts`, until it next asks the database. A reset has no session for the
`after` hook to name the user by, so its notice is sent from
`onPasswordReset` instead.

**"A device we have not seen" is its own collection.** The obvious source
was `session`, and it is wrong: those rows expire in a week, so a person who
signs in every fortnight would be told every fortnight that their own phone
was new — which is how a security mail becomes the one people filter away.
`knownDevices` is keyed `<userId>:<fingerprint>` with no TTL, so the insert
failing is what says "seen before", and two sign-ins racing each other
produce one letter.

The fingerprint is deliberately coarse — `ios-safari`, `android-chrome`,
`ios-app` — because a browser version bump is not a new device. It comes
from about forty lines of regex rather than a user-agent library: those
carry a pattern database the size of this app's whole i18n catalogue in
order to tell Chrome 118 from Chrome 119, which is the one distinction being
thrown away here.

All of it hangs off a single Better Auth `after` hook keyed on
`ctx.context.newSession` rather than on a list of sign-in paths, because
that list is exactly the thing a future plugin would silently add to. A
sign-up is excluded: being told you signed in seconds after creating the
account is noise. Nothing thrown inside is allowed to reach the caller —
these fire on the response to a correct password, and a mail provider having
a bad minute must not turn that into an error page.

## Six nudges, one pass, one at a time

> **Amended 18 October 2026 — see _The streak repair push leaves the table, and both streak pushes say the rule_ below.**
> **Amended 18 October 2026 — see _The nudge table stops dropping what it owes, behind a switch_ below.**

The remarketing scenarios could each have been a pass, the way the digest and
the visit round-up are. They are not, and the reason is arithmetic: the
candidates are the same people every time — everybody with `promotions.email`
on — and what separates the scenarios is two or three fields on a profile
that has already been read. Six passes would have been six collection scans
every half hour in order to send, on most ticks, nothing.

So `promotions.ts` is a **table**, walked in order for each candidate, and
the order is the priority: photo, streak repair, 7 days away, 30 days away,
idle tokens, invite. The first one that matches is sent and the loop breaks.
`MARKETING_MIN_GAP_DAYS` then keeps the next one a week off, so somebody who
qualifies for three hears one, and hears the second only if it is still true
next week. The list is a queue of things worth saying, not a list of things
to say at once.

Two choices inside it are worth naming. The **streak repair sits under the
`streak` switch, not `promotions`** — it is about the streak, the repair is
one sentence, and somebody who asked for streak reminders asked for exactly
this; putting it behind the marketing switch would have hidden it from the
people it is for. And the **away nudges key on `stats.lastActiveAt`**, which
does not move while somebody is away — the same trick the unread digest uses,
and what makes "we miss you" one letter rather than a daily one.

The push half is not a fallback for the mail and not gated on it. Somebody
with the app installed and promotions on asked for both, and the mail is
often the one that is never opened.

## The streak repair push leaves the table, and both streak pushes say the rule

_18 October 2026._ This changes the entry above for one row of its table.

**The repair's push is a pass of its own** (`modules/notifications/
streakRepair.ts`). The entry above says the push half is not gated on the
mail; in the code it was. The push was sent from inside the table's loop, so
it went out only after the mail's own checks had passed: `streak.email` on, no
digest that evening, no marketing in the last week. Somebody who kept the
streak push and turned streak mail off never heard about a repair at all. A
streak push that names no plan, price or purchase is a streak notification,
not a promotion, so the marketing slot and the week's gap were never its
rules. It now answers to the push half of the streak switch alone, at the
reminder's hour, and claims its own row in `notificationLedger`. The mail stays
in the table, where its slot and its gap belong.

**Who is told changed, on both channels.** The row counted hours from noon UTC
on the last qualified day and fired between one and two days later. West of
about UTC+8 that was the evening the streak was still alive, and the same
evening's reminder said "keep it going". Both now ask one function,
`streakRepairDay`: the last day was the day before yesterday on the reader's
calendar, no freeze is banked, the run was at least
`STREAK_REPAIR_NUDGE_MIN_STREAK` long, and a repair is left this month and
affordable. An offer that ends on "you have used both" or "not enough tokens"
is a loss with nothing to do about it.

**It is sent as `wallet`, not a kind of its own.** An unknown kind routes
nowhere on an installed build, and most phones learn a new one only from a
store release. `wallet` already opens the wallet on every build since it
existed; a `repairDay` field lets a newer build open the store instead and
keep the push in the shade as a reminder. The cost is analytics:
`notification_opened` counts a tapped repair as `wallet`.

**Both pushes word the rule as it is.** "Send one message today to keep it
going" was the rule before _Opening the app holds the streak_, and opening
the app is what keeps it now, the tap on the push included. The reminder
says so, and so do the intro slide, How it works and @copilot's notes. The
repair says "Pick your streak back up", never "buy". The Streak reminder
row's description in Settings now names the evening after a streak broke,
which this switch has gated since September without saying so, and stops
saying that everything under it comes by email only without a phone: that was
true of the reminder and never of the repair mail.

**It ships off.** The new pass reaches people the old repair push never did —
the streak push on and the streak mail off — so it is a widening of what this
switch sends, and that is a consent decision rather than a merge's.
`flags.streakRepairPush` starts false, like `captchaRequired`; while it is,
nobody gets a repair push of either kind, and the mail goes on as before.
Switched on, it skips readers under eighteen (`STREAK_REPAIR_PUSH_MIN_AGE`,
by `ageFromBirthDate`) and readers with no birth date, the default the EU's
guidance on minors asks for streak pushes. Placeholder birth dates read as
adults, which is a limit of the data rather than of the rule.

## The nudge table stops dropping what it owes, behind a switch

_18 October 2026._ This changes the entry two above, _Six nudges, one pass,
one at a time_, in one claim: "somebody who qualifies for three hears one, and
hears the second only if it is still true next week". In the code, the second
often never came, and nothing recorded that it had been owed. Four ways, all
closed by `flags.nudgeNoSilentDrops`:

**A nudge already said held the evening.** The pass claims the day's
marketing slot before the nudge's own key, which is right for the race it was
written against. But a nudge that stays true after it is sent — no photo yet,
tokens still unspent this month — matched again every week, took the slot,
found its own key spent and sent nothing, and the slot, being a `promo.` row,
restarted the week's gap. Everything below it in the table waited for as long
as it stayed true. With the switch on, a nudge already said this period is
passed over and the next one has the evening.

**One-day windows inside a seven-day gap.** "Away seven days", "away thirty
days" and "a plan that ended a week ago" were each true for one evening. If
that evening fell inside the gap, or the digest went that night, the window
had closed before the nudge could be said. They now stay open for
`MARKETING_MIN_GAP_DAYS` and a day more: said late rather than never, and
still once, because the period keys are unchanged.

**Idle tokens above money.** The table walked "you have N tokens waiting"
fifth — the catalogue in `notifications.md` already listed it eighth. It is
true for weeks, while the win-back is true for its window and the trial for
two days. Above them it took the slot and the gap outlasted them. The money
nudges now come first, and `promotions.test.ts` pins both orders, so a
reordering is a test change somebody has to mean.

**The likes batch at any hour.** It went at the first tick that found a like
in the last day, which is just after midnight UTC — three in the morning in
Istanbul. It now waits for `LIKES_ROUND_UP_LOCAL_HOUR`, 15:00 on the author's
clock: three hours from the visits round-up and three from the badges. It
claims the author's local day, which has the same shape as the UTC day it
replaces, so the day the switch is thrown sends no batch twice.

**Who may be told is unchanged.** Promotions consent, the week's gap, the
20:00 hour and the evening letter decide exactly as before. Nobody under
eighteen is treated differently: the table has never had an age rule, and
this adds none and removes none. Two things a reader might expect here are
deliberately not changed. A person with promotions push on and mail off is
still never a candidate, although the entry two above says the push "is not
gated on the mail". Making them one would widen the audience, which is a
consent decision. And the quota nudge still needs three refusals in the last
three days, because `quotaRefusals` keeps no more than that.

**Past the month away, only the farewell.** `promo.away30` says "this is the
last we will say about it", and before the switch nothing else could follow
it except by landing on a one-day window. With the win-back open for eight
days and a spent photo nudge no longer holding the evening, a plan that ended
while somebody was away would be sold to them after that letter. So with the
switch on, somebody whose last visit was thirty days ago or more is offered
nothing but the farewell, as `MATCH_SUGGESTIONS.maxAwayDays` already stops the
suggestions there.

**Held back, counted.** Whatever stops somebody's first eligible nudge on the
evening — the digest, the gap, a lost slot, a nudge already said — is logged
once per pass as a count per nudge and reason, with no id or address in it.
That holds with the switch off too, so the size of what the switch would
release can be read before it is thrown.

**It ships off.** On, more of what consenting people already qualify for
reaches them. That is more marketing mail and push, so it is a decision rather
than a merge.

## The newsletter is monthly, and its editorial half is a pull request

A weekly recap was the obvious cadence and the numbers rule it out: a week of
a language exchange is three conversations and a correction, which reads as
an accusation rather than a summary. Monthly, at ten in the morning on the
reader's own clock — and on **any of the first seven days**, not only the
first, because a deploy that slipped would otherwise skip a month silently
and the ledger claim already makes a second send impossible.

Two halves, and both are load-bearing. The personal numbers are the reason to
open it; the community numbers are the reason to come back, because they are
true whether or not the reader was there. A month somebody sat out swaps the
personal half for a single sentence rather than printing three zeroes at
them.

Nothing new is stored to compute any of it. `dailyActivity` already holds a
row per person per day with the two numbers a recap wants — it exists to cap
the daily pool — and `tokenAggregates` already has the month's tokens.
Summing thirty small rows is cheaper than a second running total that could
disagree with the first.

**The editorial half is written by a scheduled routine and approved by
merging its pull request.** The alternative — an admin screen, or a note
typed into a database — would have put the one piece of user-facing copy this
app sends outside review, outside git, and outside the eight-language
catalogue that every other string lives in. A month with no merged note still
gets its recap; the numbers are the part that is always true. See
`src/email/newsletters/README.md`.

## Promotional email is opt-out now, and the published copy moved with it

This reverses a decision recorded above. Promotions used to be off on both
channels, with the argument that consent to be marketed at has to be given
rather than withdrawn. On 10 September 2026 the owner decided otherwise:
everybody is on the mailing list, and the unsubscribe in every message is the
way out. Three profiles had promotional email on at the time, so the
alternative was building a remarketing programme and a newsletter for three
people.

I raised the objection and it is worth keeping written down: a pre-ticked box
is not consent under GDPR, CASL asks for consent too, and the practical risk
is not a regulator but deliverability — spam complaints land on the domain
that also carries the verification links. Behic reaffirmed it. What the
decision bought in exchange is that the list is real; what it cost is that
the app now has to be _very_ good at the unsubscribe, which is the rest of
this entry.

Three things did not move:

- **Push stays off.** Nobody asked to be buzzed at by marketing, and it is
  the intrusive channel.
- **An explicit refusal wins over everything.** `opt-in-everyone.ts` changes
  only profiles that `notificationsUntouched` recognises — every set of
  preferences this codebase has ever written on somebody's behalf, which now
  includes the pre-flip default. Somebody who opened Settings and left
  promotions off had already answered; re-adding them is the one thing worse
  than never having asked.
- **A suppressed address gets nothing**, whatever its profile says. That is
  what makes an unsubscribe pressed before onboarding survive the account
  being created afterwards.

And the published copy had to change **before** the script could run, because
a default-on list under text that says "off unless you ask" is a false claim
rather than a stale one: the Settings row in eight locales, and
`docs/legal/promise-change.md`, which describes the default out loud.

## The app speaks for itself from a profile row, not a message type

`@langx` and `@copilot` are accounts. They could have been a `system` message
type with a flag on it, and every consideration pointed the other way: a
conversation with the assistant has to sort, unread-count, translate, archive,
delete, push and render exactly like a conversation with a person, and all of
that already exists for profiles. A parallel system-message world would have
had to re-earn every one of those behaviours, and would have got one of them
subtly wrong.

What follows from that choice is the rest of this entry.

**They are created at boot**, right after the indexes, rather than by a
migration or a seed script. A migration is a thing somebody has to remember to
run; boot is a thing that happens. So a fresh self-host, a test database and
production all have the accounts, and nobody has to be told to make them. It is
idempotent on `handle_unique`, and a handle already held by a real account is
left alone and logged loudly — `copilot` was only reserved once these accounts
were designed, so a database that predates that may have somebody sitting on
the word, and taking it off them would be a data loss no index would catch.

**Nobody can sign in to them.** The Better Auth row carries an address under
`.invalid`, which RFC 2606 reserves and DNS resolves nowhere. That is stronger
than a flag saying "do not allow login": there is no mailbox for a reset link,
a magic link or a verification mail to arrive in, so the account cannot become
a session by any route the app has, including ones added later.

**The assistant is an optional service**, like email, storage and translation.
Without `ANTHROPIC_API_KEY` it is off and says so; the welcome message and
announcements are unaffected, because those are ours and not the model's. The
provider sits behind an interface so the orchestration is tested against a fake
— which account answers, the daily ceiling, what the tools write, what a
failure says — and no test needs a key or a network.

**Official conversations are outside the token economy.** `awardForSend`
returns early for either side of an official pair, so talking to a program pays
nothing, moves no streak and reaches no leaderboard. `startConversation` charges
no initiation quota, because spending one of five daily slots to ask a question
— or to report somebody — would price support out of the free tier.

**An account already answering as LangX is adopted, not replaced.** Production
had a real account on `@langx` — the support address, a bio of links, five
conversations, two dozen messages — which is precisely the thing this feature
automates. Renaming it would have broken every link anybody had been given, and
`ensureOfficialAccounts` will not take a handle from a profile it did not
create, by design. So adoption is its own script, run once by a person: it
keeps the history and takes away the sign-in, because "nobody can sign in to an
official account" is a property of the design rather than a rule with an
exception in it. The side effect is that the support address goes back to being
only a mailbox, which is what it should have been.

That is also why the display name, the avatar and the bio are rewritten from
code on every boot rather than only at creation: an adopted account arrives
wearing whatever it was wearing, and after adoption there is no screen left
that could change it.

The one thing the accounts are _not_ is a second authorisation story. The
assistant's two tools are the flows that already existed: `report_user` is the
call the profile menu makes, and `submit_feedback` is the call `POST /feedback`
makes, lifted out of the route unchanged. The reporter is always the person
writing — not a rule the model is asked to honour, but the only id the call can
be given.

## Copilot ships dark, behind two switches and a consent

> **Amended 20 October 2026 — see _Copilot v1: an allow-list per account, Say it, and Explain on a partner's text_ below.**

_18 October 2026._ Copilot is three one-tap helps in a chat — **Check** a
sentence before sending it, **Reply ideas** for the thread, **Explain** a
person's correction — written by the same provider as the assistant above. Its
server side, its consent sheet and its allowance shipped before any screen
offers it, and before the switch that would let one. Behic approved the
direction (Copilot as the reason Pro exists); this entry is what the first PR
decided about the plumbing.

**Two switches, and both must be on.** A key (`ANTHROPIC_API_KEY`) and the
operator's `flags.copilotEnabled`, which starts off. The key alone must never
be enough, because it is shared with the assistant and because turning Copilot
on is not a credentials question: it sends people's text to a third party, so
it waits until the published privacy policy and both store forms name that
party and a spend limit is set on the key. The flag is a database write
(`scripts/maintenance.ts flag copilotEnabled true`), read per request, so it
goes on and off without a deploy. `/app-config` says `copilotService` — both
switches — and the app treats a missing answer as off.

**Nothing reaches the model without recorded consent.** A one-time sheet names
the provider, what is sent (the text asked about, with the person's languages
and levels; for Reply ideas, the last few lines of the thread) and what never
is (names, email, photos, voice notes), and the agreement is stored on the
profile against `COPILOT_RULES.consentVersion`. The server refuses with
`COPILOT_CONSENT_REQUIRED` before anything is read for the model; raising the
version asks everybody again; withdrawing is one call and takes effect on the
next request. On the profile, so the export carries it and the purge removes
it.

**Off for 16- and 17-year-olds by default**, with an exact birthday check
rather than the year arithmetic profiles print, because that one would let a
17-year-old in for up to a year. Off covers their words as well as their
button: Reply ideas and Explain refuse a chat whose other person is under the
age (`partner_age`), because both send that person's lines, and otherwise any
adult they talk to would send them for them. Check sends only the asker's own
sentence and still works there. `COPILOT_RULES.minimumAge` is the one number
to change if Behic decides otherwise; it moves both. _(Removed on 21 October
2026, both checks: see Copilot has no age rule of its own, and 24 a day
for Pro.)_

**Finite on both tiers.** `copilotPer24h` is a small free taste and a Pro
ceiling sized so that one person spending every unit every day for a month
costs less than the yearly plan brings in a month after the store's
commission; `COPILOT_RULES.globalCallsPerDay` bounds everybody, as the
assistant's counter does, in its own collection so neither can spend the
other's day. The arithmetic is on `copilotPer24h`, at the assistant's model's
price, and has to be redone before changing the model (`COPILOT_MODEL`). This
changes what `architecture.md` planned — "Pro: unlimited within fair use" — to
a stated number: every unit is a paid call, and "unlimited" would be a promise
made against somebody else's meter. A unit is spent only when the model writes
an answer: a cached answer is free, and a declined or failed one is refunded.
_(Pro raised to 24 on 21 October 2026, past that yearly-plan bound: see Copilot
has no age rule of its own, and 24 a day for Pro.)_ _(22 October 2026: a
declined or failed answer now gives back its global call as well as the
person's unit, or one person repeating a question the model always declines
could spend the day's 500 for everybody without spending their own allowance.
Those calls are still billed and no longer count toward the 500, so what
bounds them is `COPILOT_RULES.askRoutePerHour` — 30 asks an hour per account
on each ask route, answered or not.)_

**Cached by a hash of the question**, not of the person: the prompt's version,
the model, the action and the exact user turn. Two people asking the same
thing share an answer and the row names neither. A week, not translation's
month, because a Reply ideas answer is derived from a private thread.

**The person's text is never in the system prompt.** It arrives as the user
turn, as JSON, so the system prompts are the same bytes for everybody and a
sentence cannot close a tag and start giving instructions. Structured output
means an answer arrives in the schema's shape or not at all, and Check's
"changed" is decided by comparing the two strings, not taken on the model's
word. Explain explains the person's correction as given and is told never to
offer its own — a correction from a person stays the thing that leads, is
green, and pays; Copilot is blue and labelled "AI · may be wrong".

**`sendsEffort` was re-checked** against the current model list while the
structured provider was added beside it. It withheld effort from every Haiku,
written when Haiku 4.5 was the only one; Haiku 5.5 takes it, so the rule now
names the models that reject it — Haiku 4.5, Sonnet 4.5 and everything older —
and a move to the cheap model is sent `low` rather than left at its `medium`
default. The models that offer a server-side refusal fallback get it on
Copilot's calls; the assistant keeps its own reasoning for not sending one.

## Copilot v1: an allow-list per account, Say it, and Explain on a partner's text

> **Amended 25 October 2026 — the allow-list is gone. See _Copilot opens to every account; the flag is the off switch_ below.**

_20 October 2026._ Behic asked for a simple Copilot first, one he can turn on
for some people rather than for everybody, connected straight to the Claude
API. Everything in the entry above still holds: the flag, the key, the exact
18+ check, the partner-age guard, the consent sheet, `copilotPer24h`, the
global day, the cache. Three things are added. _(Both age checks were removed
on 21 October 2026: see Copilot has no age rule of its own, and 24 a day for
Pro.)_

**A third switch, per account.** `copilotAccess` on the profile, set from the
operator panel (Find someone → Copilot access) and listed in the Copilot lab.
Without it the status says `off` and an ask is refused as `off` before
anything of the person's is read, so the app hides Copilot exactly as it does
for the flag. No new reason: the person has nothing different to do about it.
Being an admin grants nothing. An operator allows themselves like anybody
else, so the list is the whole answer to "whose text can reach the model". The
switch opens nothing by itself, since the age floor and the person's own
consent still apply. Allowing and revoking are audited as `copilot.allow` and
`copilot.revoke`.

**Say it.** The person writes what they want to say in their own language and
gets up to three natural ways to say it in a language they are learning, each
with a short gloss. Only their own line, the language named in English and
their level are sent. That is the same as Check, so like Check it does not
look at the partner's age.

**Explain reads a partner's plain text, as well as a correction.** It is the
question learners ask most in a real chat, and the answer stays on the reader's
side: the partner sees nothing. It sends that one message's body, clipped, and
never who sent it, other lines, media, a view-once or a deleted message. The
partner-age guard runs before the message is even looked at, so a minor's text
never reaches the model whichever kind it is. Because the sheet's words did not
mention a partner's message, `consentVersion` goes to 2. Nobody has agreed on
production yet (the flag is off), so the bump asks nobody again.

**One provider, the Anthropic API, behind the small `StructuredProvider`
interface it already had.** No key means no provider, which means `off`, and
the app boots and works. There is no second adapter. Tests hand the module a
fake that records its prompts. Each ask writes one log line, `copilot answered`,
with the action, whether it was cached, how it ended, how long it took and the
model. It carries no message text, message id or user id.

**Reply ideas gets no place in the thread.** It keeps its route and its lab
button. People who suspect their partner of AI-written replies trust them
less, and a language exchange is a trust product.

_Superseded in October 2026, at the product owner's request:_ Reply ideas is in
the v3 thread after all. The trust concern still stands, so what reached the
thread was shaped to stay a nudge rather than a ghostwriter:

- **It is asked for, never offered unprompted.** A chip appears only when the
  other person's newest line is unanswered and the composer is empty. Nothing
  is asked until it is tapped, and each fresh answer spends the person's own
  Copilot allowance.
- **An idea only fills the draft.** The person still reads it, can change it,
  and sends it themselves. Nothing ever goes out from the card.
- **It is gated like the rest of Copilot.** It needs the operator's
  allow-list and consent, and it refuses a chat with an under-age partner.
  Copilot is still tried by a few people, not everybody.

If the trust cost shows up in what partners say, this is the first piece of
Copilot to take back out.

## The feed and the wallet get switches of their own

Two kinds joined the six: `social` — a follow, a correction or a recorded
answer on a post, a batch of likes — and `wallet`, for the daily pool paying
out and the hourly gift coming back. Both default to push on, email off, and
neither has an email sender.

They are not folded into the kinds that already existed, and the reason is
what a person means when they turn one off. A message is somebody addressing
you directly and waiting; the feed is the room reacting to something you left
in it. Somebody who mutes one very often wants the other, and a shared switch
makes that choice unavailable. `wallet` is separated from both for a simpler
reason: it is the only kind that is about a number rather than a person.

**The feed sent nothing at all before this**, which was the largest hole on
the channel and the most expensive one: a correction is the whole product,
and it arrives while its author is somewhere else.

Three throttles carry the design, and each is the answer to a specific way
these become the notifications people mute:

- **One push per post per hour.** Three people correcting the same sentence
  within a minute is the good case, not the rare one.
- **Likes are a daily batch, never an event.** A like is the cheapest thing
  anybody can do here, so a post that does well would otherwise be twenty
  buzzes about twenty taps.
- **One follow notice per follower, ever.** Unfollowing and following again
  is not news.

The pool push is read from `tokenLedger` by a pass rather than sent by
`runDailyPool` itself, and that is deliberate: the pool pays at a fixed UTC
hour, and being buzzed about tokens at four in the morning is worse than not
being told. The pass picks each person up when it is nine where they are.

## Three-letter usernames, and what the floor was actually protecting

`HANDLE_MIN_LENGTH` was four; on 10 September 2026 it became three, which is
`HANDLE_PATTERN`'s own minimum. Claiming and reading now agree on length, and
the only thing left between the two schemas is the reserved list.

Two arguments had held the floor up, and neither survived being looked at.

The first was route collisions: a profile lives at `/<handle>`, short names
are the ones a future page will want, and `api`, `www` and `app` are all three
letters. True, and answered by the wrong mechanism. `RESERVED_HANDLES` is what
stops a collision, `routeLiterals.test.ts` fails CI when a screen is added
without reserving its name, and a four-letter route — `chat`, `feed`, `post` —
is exactly as much of a collision as a three-letter one. The length was a
proxy for a check that already exists and is stricter.

The second was squatting, and it was a guess. Nobody has squatted anything
here; what the floor did instead was refuse the handle to every person whose
name is three letters, which is a great many people in Turkish, Chinese and
Korean.

Dropping it made four words claimable that had never been reachable before, so
they are reserved now: `pro`, which is a page on langx.io rather than a screen
in this tree and so is invisible to the route test, and `dev`, `ftp` and `git`
beside the hostnames already there. Numbers-first names like `404` were never
possible — `HANDLE_PATTERN` requires a letter first.

The reading schema does not move, because it never could: v1 handles came
across under a three-character rule, so a three-letter account has existed all
along. What changed is that somebody can now be given one on purpose.

## A refusal is worth remembering, and a correction is worth a digest

The last two scenarios in the plan, and both were blocked on the same kind of
thing: the code knew something momentarily and threw it away.

**`consumeQuota` refused people and forgot.** "You keep hitting the free
limits" is the one nudge here that is an argument for paying, and it needs to
tell a person who ran out once from a person who runs out every evening —
which nothing recorded. `quotaRefusals` is a rolling three-day array,
written inside `consumeQuota` rather than at the three call sites that catch
its `false`: that is where the refusal is _decided_, so the fourth caller,
whenever it arrives, gets this for free rather than being the one that forgot.
Three refusals in three days is the threshold — once is Tuesday, twice is a
coincidence. Free tiers only: a paid tier has no limit to hit, so the array
can only be stale, and somebody who upgraded yesterday must not be sold the
thing they just bought.

**`social.email` had a switch and nothing behind it.** The feed's push fires
on the reply and is throttled to one an hour; the digest is the other half,
and the two answer different questions. A push says _something happened, look
now_. A digest says _here is what the day amounted to_ — which is the one
worth reading when the corrections are the reason somebody posted at all. It
goes in the evening, because a sentence posted in the morning has had the day
to be answered and a correction is something people sit down with.

The letter carries counts and the opening words of the reader's **own**
sentence, never the correction itself. The unread digest withholds message
text for privacy; this withholds it for a different reason — a mail that
already contains the answer is a mail nobody clicks, and a correction is
worth seeing beside the sentence it corrects.

With a sender behind it, `social.email` now defaults **on**, like `messages`.
A switch that was off because it did nothing should not stay off once it does
the thing people joined for.

## The app keeps what it says, not only that it said it

`social.ts` throttles the reply push to one per post per hour and explains
why in a comment that ends _"the rest are waiting in the app"_. They were
not. Nothing stored them. A person could write a sentence, have it corrected
by three strangers, get one push, read it on a lock screen and swipe it away,
and there was no screen anywhere that could tell them what the other two had
said. The same hole swallowed every like — batched to a daily push by design,
because a like is one tap — and every follow after the first.

So there is a `notifications` collection now, and a bell in the Feed header
over it. Four things about its shape were decisions rather than defaults.

**It is per event, where the push is batched.** Three comments are three rows
even though they were one push. The throttles were never about volume being
uninteresting; they were about a phone buzzing three times, which is how a
notification permission gets revoked. A list somebody chose to open interrupts
nobody, so the reason does not apply and the rows all stay. Not one sender,
ledger claim or throttle changed to make room for this.

**It is not gated by the notification switches.** `notificationsAllowed` is
never called on the write path, and the badge write in `badges.ts` sits
deliberately _above_ the `wantsPush`/`wantsEmail` check with a test pinning it
there — because moving it below reads like tidying and would quietly make the
centre a ninth switch nobody agreed to. Those eight kinds have two channels,
push and email, and both are about what **leaves** the app. Somebody who
turned social push off asked not to be buzzed at. They did not ask never to
find out.

**Uniqueness is ninety days long, not eternal.** `{userId, kind, refId}` is
unique and the insert failing is the check, the same trick as everywhere else
here — but `ttl_90d` removes the row that carries it, so unfollowing and
refollowing next season is news again. That would be a bug in
`notificationLedger`, whose whole job is "we already told them, ever", and it
is correct in a feed, which is the clearest statement of why the two are
different collections rather than one with a flag.

**The wire carries data, never prose.** Every push in this app is composed
server-side because the OS draws it; an inbox row is drawn by a component that
has all eight catalogues, so the row ships an actor and a count and the app
writes the sentence. A count assembled on the server would be English grammar
wearing eight translations — and `{count} people looked at your profile` needs
a plural entry, which Russian splits four ways and Arabic six.

Three things were deliberately left out. **Chat messages**, because the Chats
tab already is that inbox and folding them in would bury everything else under
them. **The hourly gift**, because "your gift is ready" is a statement about a
button being available rather than a record of something that happened, and a
row saying it was ready three days ago is noise in a list meant to be scanned.
And **who viewed you** — the visit row is a count with no actor, because
identities are the paid half of that feature and a row carrying a name and a
face would hand the paywall's argument out to everybody. That one also had a
second, quieter reason: a per-day row whose count grew would have to be
_updated_, and a row that moves inside a keyset page makes a cursor skip or
repeat, which is the exact failure `dateIdCursor` exists to prevent.

Badges and profile visits are written inside their existing scheduled passes
rather than at a source, because neither has one: a badge is derived from
counters and never stored, so the pass that diffs `notifiedBadgeIds` is the
only thing in the system that knows one was earned. Both therefore inherit
their pass's hour — a badge earned at breakfast appears that evening. The
pool payout does have a real source, `awardTokens` saying it paid, so its row
lands at 04:00 with the money while the push still waits for 09:00 on the
reader's own clock. A record and a phone buzzing are different things, and
only the second has an opinion about what hour it is.

## Ten comments are one piece of news, and reading is not marking

Two things were wrong with the notification centre the day after it worked.

**A pile of replies was a pile of rows.** Ten people commenting on one
sentence produced ten rows, which is faithful and useless: the screen exists
to be scanned, and a list that repeats itself ten times cannot be. They
collapse now — one row per `{kind, post}`, reading "and 9 others" — while a
follow never does, because each one is a different person and the row opens
that person rather than the pile.

The grouping is done when the list is **read**, in an aggregation, and not by
keeping a counter on a single row. A counter is the obvious design and it is
the wrong one here for a reason this codebase has already paid for once: a row
whose count grows has to move its `createdAt` to be noticed, and a row that
moves inside a keyset page makes a cursor skip or repeat — which is exactly
why the profile-visit row is insert-only. So the cursor points at the group's
newest member and the `$match` for it runs after the `$group`.

The unread count had to learn the same trick, and that is not a detail. It was
a plain `countDocuments`, which would have put **10** on the badge over a list
with one thing in it. A badge that disagrees with the screen it leads to is
worse than no badge: it sends somebody looking for nine things that were never
there. It filters blocked people for the same reason.

**And opening the list marked it read.** That was convenient and quietly
destructive: somebody who came to check one name had thereby dealt with the
other eleven, and the only record of what they had not looked at was gone.
It is a button now — hard right in the header, and drawn only when there is
something to clear, because a control that can do nothing should not be on
screen.

Making it explicit deleted more code than it added. The dots read `read`
straight off the row again, so the sticky set that kept them visible through
the automatic mark, and the fetch-timestamp latch that stopped that mark
firing before the page it was marking had arrived, both went. Both were
careful, both were tested, and both existed only to hold up a behaviour that
turned out to be the wrong one.

## A tap is what marks a notification read

Opening the centre marks nothing, and for a while a **Mark all read** button
was the only thing that did. That was better than the automatic version it
replaced, and still wrong in its own way: most people never press a button
like that, so the badge becomes a number that is always on — and a number
always on stops being read, which eventually trains people not to look at the
bell at all. An explicit control was the right instinct applied to the wrong
half of the problem.

So a tap reads the row it opened. The count then means "things not yet dealt
with" and falls as they are dealt with, which is the only reading of a badge
that survives contact with somebody who uses the app every day. The button
keeps its job — the leftovers, the ones being deliberately ignored — and is
drawn only when there are any.

A tap reads the **whole pile** behind the row, not the one document the row
was named after. The row already said nine other people commented; leaving
eight of its members unread would put the badge straight back up for something
the reader has demonstrably just looked at. Server-side that is the same
grouping rule the list uses, which is why `markNotificationsRead` takes a row
id rather than a list of them and resolves the group itself — and why it scopes
the lookup by `userId` as well as `_id`, so an id belonging to somebody else
matches nothing instead of reading their inbox for them.

## Two machines, one socket bus

On 3 September 2026 the API went from one Fly machine to two, so a crash-loop
would be a degradation rather than an outage. The paragraph above had said,
since the first deploy, that going past one machine needs a Socket.io adapter
first. It did not get one.

What that looked like from a chat: two people, two browsers, the first message
arrives instantly and the reply never does — until a refresh, which fetches it
over REST and shows it was there all along. Not one direction: whichever
direction crossed the machines. Socket.io's default adapter keeps every room in
the process's own memory, and Fly's proxy hands each new WebSocket to whichever
machine it likes, so the two participants held sockets on different machines
about half the time. `io.to(userRoom(x))` on the machine that took the send
reached nobody on the other. The `message:new` was gone, and so was everything
else on that path: the delivered tick (`fetchSockets()` saw no recipient, so
none was stamped — and a push went out to somebody who was sitting right
there), typing, and the read receipt. The client's "resync on reconnect" never
fired because the socket had not dropped; it was connected, healthy, and
listening on the wrong machine.

The one-instance test suite could not see it, because with one process every
room lookup happens to be local. `ws/crossInstance.test.ts` boots two API
instances over one database — production's shape — puts one participant on
each, and asserts all four paths. All four failed before the fix and pass
after it.

The fix is `@socket.io/mongo-adapter`: every emit is written to a
`socketEvents` collection and every instance tails it with a change stream,
so a broadcast reaches a socket held anywhere. Mongo rather than Redis because
Mongo is already here and is already a replica set (Better Auth needs one),
which is what a change stream needs — no new service, no new secret. A TTL
index, declared in `db/indexes.ts` like every other, expires the rows after a
minute: nothing replays them, and a `fetchSockets` answer carries each socket's
handshake, session cookie included, so they should not linger. That cookie is
the one thing to know about the collection — it is the same token the
`session` collection already holds in the same database, so it widens nothing,
but it is there.

`fetchSockets()` is a cluster-wide question now and can time out (5s) when a
machine that answered a heartbeat in the last ten seconds has since died —
a blue-green switch is exactly that. `fanOut.ts` catches it: the emit has
already gone out, and what is lost is one message's tick and push. The adapter
also reopens its change stream a second after every close for as long as it
lives, so `attachSocketServer` closes it in an `onClose` hook — a test that
closes the Mongo client without that gets a failed reopen every second, forever.

One semantic shift came with it, and the test suite is where it showed. A
broadcast used to be synchronous: whoever was in the room at the instant of
the emit got it, nobody else ever would. Now it is written first and delivered
a moment later — locally on the next tick after the insert, remotely when the
change stream catches up — so a socket that joins the room inside that gap is
handed what was just broadcast to it. In the tests, that was the conversation's
opening message (sent over REST before the sockets connected) arriving on a
socket that had been waiting for the _next_ one; the waiters now say which
event they mean. In the app it is a duplicate the client already discards by
id, since the same echo reaches the sender's own socket by design.

## Signing in navigated and reconfigured the navigator in the same breath

Every sign-in on Android ended on a red screen. `SurfaceMountingManager` threw
`addViewAt: cannot insert view [328] into parent [348]: View already has a
parent [330]` — Fabric being asked to move a view it had not been told to
remove first. Reloading recovered completely, which is the only reason it was
survivable in development and the reason it went unnoticed for so long: iOS
never reproduced it, and a reload made it look like a hiccup rather than a
certainty.

It was neither a stale dev client nor a library bug. Rebuilding the Android
dev client from the current tree reproduced it exactly, and so did a tree with
the overlay hosts removed, and one with every `Stack.Protected` guard pinned
open — all three of the obvious suspects, all three wrong.

The cause was one line in `sign-in.tsx`, and its own comment described the
race without naming it: _"the root layout's Stack.Protected re-evaluates on
the session change this triggers, but replacing the route now avoids a stale
sign-in screen flash while that catches up"_. Both things happen in the **same
commit**. The session appears, so `Stack.Protected` rebuilds the set of screens
in the root navigator — and `router.replace('/')` asks that same navigator to
move between two of them at the same moment. `react-native-screens` gets a
reorder and a rebuild in one mounting transaction, and on Fabric that is the
reparent above.

The replace is not needed. `(auth)` unmounts when the guard flips, taking the
sign-in screen with it, and the navigator falls back to `index`, which
redirects. Measured frame by frame with the call removed: the form, one splash
frame, then Discovery — there is no flash for it to have been covering. The
same call in `SocialAuthButtons` goes for the same reason; it only ever renders
inside `(auth)`.

`magic-link` and `verify-email` keep theirs, and the difference is the whole
rule: those two are registered at the **root**, outside both guards, so nothing
unmounts them. The guard alone would leave the reader sitting on the screen
they arrived through. **Replace after a session appears only from a screen the
guard will not take away.**

## v1 named nine people in ten, and they get one chance to answer

_Superseded four days later by the section after this one — the one chance
became a weekly cooldown for everybody. Kept because what it says about
keeping the old name is still the rule._

v1 handed out usernames. Its generator wrote `langx_` and four hex characters
— `langx_6430`, `langx_003c`, `langx_00a5` — and against the staged records
that is **2846 of 3164** profiles. 313 people named themselves, five typed
something starting with `langx_` by hand, and everybody else is carrying an
address a machine picked in 2023. The digits-only ones are not a category:
they are the draws that happened to land on `0-9`.

So `POST /profiles/me/handle` exists, and the rule against renaming still
stands for everybody else. The reason it stands has not changed — a handle is
a public address, and moving off one breaks every link already shared — but it
was written for a name its owner chose, and most of these are not that.
"You cannot change your name" is a fair rule; "you cannot change the name we
gave you" is not.

**The offer is not narrowed to the generated shape**, even though the shape is
exact enough to match on. Anyone whose v1 profile came back gets the one
claim. Refusing `langx_david` while allowing `langx_00a5` is a distinction no
recipient could explain, and the 313 who did name themselves did it under v1's
rules and years ago. `canClaimNewHandle` is the whole of it, in
`packages/shared` so the server's refusal and the app's Settings row cannot
drift into disagreeing about who is being offered what.

**Once, and `previousHandle` is what counts it** — no flag, no counter. The
old name has to be kept anyway, so its presence already says the claim was
spent and its absence makes the first one free with no migration. Same shape
as `genderChangedAt`, for the same reason.

Keeping the old name is the half that took the most thought, and releasing it
was never really an option. Links outlive names: a v1 profile URL, a QR code
printed on something, a screenshot of a card. `findProfileByHandleOrId`,
`getSharedProfile` and `emailForHandle` all resolve through `previousHandle`,
so none of those break. And a released name is a name a stranger can take,
which would turn every one of those links into somebody else's profile — a
small door, since nobody covets `langx_003c`, but an impersonation door all
the same.

What that costs is one guard no index can express. Mongo will make `handle`
unique, and `previousHandle` unique, and has no way to say that a value in one
excludes the same value in the other. So `assertNotSomeonesOldHandle` is a
read, on both paths that write a handle — the claim and onboarding — and the
window between the read and the write stays open, about as wide as
`isHandleAvailable`'s and over the same kind of name.

The claim consults the reservation like onboarding does, and that is not
tidiness: the reservation is what stops two people racing for one v1 handle,
and a second path that skipped it would be the way around it. It also buys the
case this route is quietly for — somebody who onboarded under a made-up name
because they could not face `langx_00ec`, and whose real v1 handle has been
sitting unclaimed ever since. They take it back here, past the floor and the
reserved list, because it was reserved for them all along.

Consulting it and spending it are two calls, and the split is a bug this route
shipped with. Asking used to write `claimedBy` in the same breath, before the
cooldown filter had run — so a change refused with `HANDLE_CHANGE_TOO_SOON`
still spent the reservation. Nothing releases a claim, and `isHandleAvailable`
reads a claimed one as free, so the refusal handed the person's own v1 name to
whoever asked for it next. `reservationVerdict` now only reads, and
`markReservationClaimed` runs after the profile write has succeeded. The
ordering matters more than the atomicity it replaced: `handle_unique` on
`profiles` is what actually stops two people holding one handle, because the
profile write is where a handle changes hands.

It is offered in two places, and skipping it costs nothing. The welcome-back
screen already had a line about the handle, saying it was theirs again; for
these accounts it now says who chose it and offers the alternative, and
"Start exploring" walks past it. Settings → Account keeps the row for as long
as it goes untaken, which is also the answer for the people who came back
before any of this shipped.

## A username changes once a week

The section above was the whole rename story for four days, and it was a
story with two halves: "never", and one exception for the nine in ten v1
accounts carrying a name a machine picked. The exception was right and the
"never" was not. It left everybody who signed up here — and the tenth v1
account, the one that chose `langx_david` in 2023 and regrets it — with the
old rule's only remedy, which was deleting the account. And it made the
Settings row a thing that appeared for some people and not others, for a
reason none of them could see.

So the exception became the rule, on a cooldown: **any account may change its
handle once every `HANDLE_CHANGE_COOLDOWN_DAYS`**, seven days. The reasoning
behind "never" has not gone anywhere — a handle is a public address, and one
that changes daily is nobody's address — and a week per move is what keeps
that true while letting a person fix the name they typed at sign-up. It is
the same shape as the gender cooldown, and for the same reason it is a
cooldown rather than a count: a count runs out, and then the remedy is
deleting the account again.

**The first change is free and there is no migration**, because nothing wrote
`handleChangedAt` before this. The eight v1 accounts that had already spent
their one claim read as accounts that have never changed, which is a week's
grace they were not promised and nobody will notice. `restoredFromV1` no
longer gates anything here; the welcome-back screen still makes the offer,
because that is the one screen a returning user passes through, and the
username screen still tells a v1 account who chose the name it is leaving.

**`previousHandle` is one slot, not a history.** Everything the section above
says about keeping the old name still holds — links outlive names, and a
released name is a name a stranger can take — and it holds for the name you
left last week exactly as it held for `langx_003c`. What changed is what
happens on the change after that: the slot is overwritten, and the name
before last is released. A list would keep every old link alive forever, and
would also let one account hold fifty names a year at a change a week, which
is a squatting tool with a nice story attached. One slot covers the week in
which an old link is most likely to be followed, and it is the most a rate
limit can honestly promise.

The slot has one exception in the other direction: **your own old name is
yours to go back to.** `assertNotSomeonesOldHandle` and `isHandleAvailable`
both exclude the asker, so a rename regretted on Tuesday is undone the
following Tuesday rather than never — the availability check has to agree,
because the form's button hangs on it.

**Confirmed before it is applied**, on the screen and not only in the note
above the field: it is the one control on the profile that spends something,
and the dialog names the price — a week before it can be changed again.
Edit profile gained a row that shows the current name and leads to that
screen, dimmed and locked with the date while the cooldown runs, the same
drawing the gender picker uses for the same state.

## The one dialog, and the flag that was written before it opened

A phone arrived with no notifications at all, and its iOS Settings page showed
no Notifications row either — Siri, Search, Cellular Data, and then nothing.
That row is not something an app can lose: iOS adds it the first time
an app actually requests authorisation, so its absence is proof the dialog had
never opened, not that permission had been refused.

Two things met to make that state permanent. The chats tab is the only asker
after onboarding — `NotificationPriming` mounts on the two onboarding exits and
`welcome-back` is shown once, so neither is reachable again — and the tab wrote
`pushAsked` _before_ calling `requestPermissionsAsync`. That order is right for
a ledger claim, where a notification nobody gets beats one that repeats every
evening; here it is exactly backwards. Anything between the two — a throw
inside the request, the app killed on that frame — records an answer to a
dialog nobody saw, and there is no second asker and no row in Settings to put
it right from the outside. The phone is silent for good, while the per-kind
push switches in Settings go on reading as on.

So the flag is written after the dialog returns, and `shouldAskForPush` decides
when it is worth believing. **iOS cannot collect an answer without showing the
dialog**, so a status still undetermined there means it never appeared,
whatever the flag says — and asking again is the only thing that can be right.
**Android can**: its dialog is dismissable and a dismissal leaves that same
state, so the flag stands there, which is what keeps one dismissal from
becoming a dialog on every visit to the tab. The asymmetry is the platforms',
not a preference.

**And Settings became the second asker**, because the first one cannot be
enough. Every automatic ask happens once and passes: the priming card mounts
on the two onboarding exits, `welcome-back` is shown once, and a phone that
arrives at an existing account — a reinstall, a new handset — reaches neither,
so the chats tab's single attempt is the whole of it. A phone that misses that
has nowhere to complain, since iOS shows no Notifications row for an app that
has never requested. The reinstall that was supposed to prove the flag theory
is what settled this: it cleared the flag, and the phone was still silent.

So the per-device switch tells the truth and does something about it. It read
its own flag, which defaults to on, and so sat there promising notifications a
phone had been granted nothing for; it now reads granted-and-not-silenced, and
turning it on raises the dialog — ignoring `pushAsked` entirely, because
somebody who taps a switch labelled "notifications on this phone" has asked in
so many words. Where iOS will not raise it again the switch opens the Settings
app instead, which is the only place left that can change the answer, and the
screen re-reads the permission on focus for when they come back from it.

## Notification permission gets the page location already had

`settings/location.tsx` exists because "location does not work" has four
different answers and only one of them is "allow it" — the OS may never ask
again, the device-wide switch may be off, and a browser settles it somewhere
the app cannot reach. Notifications have exactly that shape and had no such
page: the only thing the app could say was a switch that sprang back.

So there is a second guide, `settings/push.tsx`, and it is deliberately the
same screen: the same states-as-a-value split (`pushGuideStatus`, pure and
tested, beside `locationGuideStatus`), the same numbered steps per platform,
the same re-read on every foreground — the path both pages exist for ends in
the Settings app, and a guide still saying "your device will not ask again"
when you come back from granting it looks broken at the moment it worked.

Its fourth state is the one location does not have. `servicesOff` there means
the device switch is off; `silenced` here means **LangX's own** per-device
switch is off while the OS is perfectly willing. Nothing in the Settings app
would fix it, so that state offers no button at all and names the switch one
screen up instead. Calling it "on" because the OS said yes would be a lie to
somebody receiving nothing, which is the failure this whole run of work
started from.

The row sits under the switch it explains, exactly where
`privacy.locationPermission` sits under the two rows it explains, and it
carries no live state for that row's stated reason: what the permission
currently is takes an OS read and an `AppState` listener to stay true, and a
row that goes stale in a list of switches reads as a switch that is wrong.

## A reported post can be hidden from the mailbox, never deleted from it

A report raised from the feed is usually about one sentence, not about the
person who wrote it, and until now the report email could only decide the
person: suspend for N days, suspend forever, dismiss. The proportionate answer
— take that post down and leave the account alone — did not exist, so the
choice was between doing too much and doing nothing.

It exists now as `hide_post` / `unhide_post`, offered on the review page only
when the report names a post. What it writes is `hiddenAt` on the post, and
`notHidden()` is spread into every read that can put a post in front of
somebody — the feed's two queries, the thread, the comments, the answers, the
likes, and the author's own `/me/posts`.

**There is deliberately no `delete_post`.** `email/reviewToken.ts` justifies
treating a mailbox as authorisation by a single property: the worst a stolen or
forwarded link can do is something a person can undo. A hard delete takes the
post, its corrections, its answers and its attachments with it and breaks that
property outright. Hiding is the reversible half of the same intent; a genuine
deletion stays a script somebody runs by hand.

The author's own list filters it too, which is the part worth stating because
it looks like an oversight. Hiding is silent — nobody is emailed, nothing is
labelled — so the one place the post stayed visible would be the one place the
silence broke, and a writer watching their sentence sit in a list nobody else
can reach is worse than either honest answer.

Showing it again does not reopen the report. The second decision corrects the
first rather than handing somebody work that is already done.

## Discovery accepts a one-sided match while the app is this small — temporarily

> **Amended 18 October 2026 — see _Discovery puts the people who answer first, behind a switch_ below.**

Mutual fit is the honest rule and the whole point of the product: their native
is something I am learning **and** their learning is something I speak. With
the number of profiles there are today that conjunction returns nothing for
most people. Somebody signs up, finishes onboarding, opens Discover and sees an
empty screen — which is not a list with no results, it is an app that looks
broken, and it is the one first impression there is no recovering from.

So `DISCOVERY_CROSS_MATCH_FALLBACK` in `packages/shared` turns the `and` into
an `or` for the **default** search. A Turkish native learning English now sees
an English native learning French: one side fits, the other does not, and a
half-fit somebody can still talk to beats a blank screen. It is one constant
and it is meant to be flipped back.

Three boundaries, each of which is the thing the relaxation could easily have
broken:

**It widens the match, it does not remove it.** Somebody who shares no language
at all in either direction is still not a candidate. The screen fills with
people you have something in common with, not with everybody.

**A named language scope restores both directions.** `learningLanguages` or
`nativeLanguages` on the request is somebody asking about particular languages,
and the answer to a question asked explicitly is the strict one. Note that
_either_ side named restores _both_ — scoping the relaxation to the side the
request happened to narrow would answer a question nobody asked.

Other filters do not turn it off, deliberately. Age, country or gender narrow a
pool that is already too small; a relaxation that exists to fill an empty
screen must not switch itself off the moment somebody touches the filter
sheet. The level band is the one that constrains the match anyway, because
`$elemMatch` on `learning` re-imposes "their learning is one of my natives" by
construction — that is consistent rather than accidental, and it is what a
level filter means.

**Ranking needed no rule.** `recommended` scores the two intersections and
sums them, so a mutual fit scores 2 where a one-sided fit scores 1 and leads
it without anything being added. `active` and `nearby` intermix them, which is
correct: those sorts answer "who is here" and "who is close", not "who fits
best".

The one thing this cost is a shape. The language fit is a top-level `$or` now,
and the boosted strip spreads the shared scope into an object where it adds an
expiry `$or` of its own — the second key would have silently replaced the
first, and the strip would have shown every paying member in the app
regardless of language, with nothing failing anywhere. The strip composes the
two halves with `$and` instead, and a test pins it.

Reverting is the constant, the tests named `cross-match fallback`, and the
second case in the index-usage test. Do it once there are enough profiles for
the honest rule to fill a page.

## Discovery puts the people who answer first, behind a switch

**18 October 2026.** Bold move S2, built on the server and switched off:
`flags.discoveryReplyFirst` in `appConfig`, default false, thrown by Behic with
`scripts/maintenance.ts flag discoveryReplyFirst true`. Off, `/discovery`
builds exactly the pipeline it built before and `/discovery/new` is empty. On,
it changes the claim in the entry above that ranking needed no rule.

The default list is where a first message gets written, and a first message
nobody answers is the worst first evening the app can give somebody. Today's
order says how well a person fits and whether they are online. It says nothing
about whether they will answer, or whether they have been here this month.

**Four changes, all to `recommended`:**

- **People you already talk to are left out** — any thread, whoever opened it.
  They are a tap away in Chats, and a list that keeps proposing them spends its
  first rows on people already found. Only the default sort: `active` and
  `nearby` answer "who is here" and "who is close", and a partner is a true
  answer to both. The boosted strip is untouched; a placement somebody paid for
  is not this list's to thin.
- **Profiles idle past `DISCOVERY_DORMANT_DAYS` sort after everybody else**,
  after online-first and before the score. A bucket, not a filter: they still
  come back, at the end. This is what amends the entry above. A mutual fit now
  leads a one-sided one only among people seen in the last two weeks; an
  English native learning Turkish who left a month ago sorts after an English
  native learning French who was here this morning. The line is measured from
  page one's moment, read off the pinned online cutoff, so it does not move
  mid-scroll.
- **A responsiveness term**, `(answered + 1) / (received + 2)` times
  `DISCOVERY_RESPONSIVENESS_WEIGHT`. The prior is the point. An account nobody
  has written to — every account, the day this ships — sits at one half, which
  is where everybody sat before the term existed, so nobody is ranked down for
  being new or for predating the counters. The whole spread is less than one
  language side, so inside a bucket a mutual fit still always leads a
  one-sided one: the entry above's claim survives there.
- **"Usually replies within a day"**, a `repliesWithinDay: true` on the card:
  only past `DISCOVERY_REPLY_SIGNAL_MIN_SAMPLE` first messages, only at
  `DISCOVERY_REPLY_SIGNAL_MIN_RATE` or better, never for somebody who hides
  their online status (it says when they are around), and never a number. The
  rate stays on the server.

**The counters.** The recipient's `stats.openersReceived` goes up when a person
opens a thread with them; `openersAnswered` and `openersAnsweredWithinDay` on
their first reply, and the thread gets `firstReplyAt`. The reply rides the
conditional write that already claims `bothSpoke` — exactly one writer can win
it, which is why the reciprocity bonus pays once — so a reply counts once
however the sends race. A thread opened since the counters exist starts at
`firstReplyAt: null`, and only a `null` thread's reply counts: one from before
has no field and counts for nobody, so answered cannot outgrow received (and
the term clamps it anyway). Threads with our own accounts count on neither
side. The counters are written whatever the switch says, so a sample exists
the day it is thrown; nothing reads them while it is off. They are in the
account export with the rest of the profile, and in
`docs/store/privacy-data-safety.md`.

One weakness, named so it is not rediscovered: an opener counts as received
whoever sent it, so being written to by somebody you rightly ignore lowers
your term a little, and a block does not refund it. The prior and the weight
bound it — ten ignored openers move a score by less than one language side. If
it shows in practice, count only openers from accounts the recipient has not
blocked.

**"New on LangX"** is `GET /discovery/new`: accounts made in the last
`DISCOVERY_NEW_DAYS`, newest first, at most `DISCOVERY_NEW_LIMIT`, inside the
list's own scope — blocks, "Show me in Discover", suspensions, the language
fit, every filter — less the people already talked to. Its own route, never a
mode of `/discovery/boosted`: every installed build labels that endpoint's
items "Boosted", so a newcomer sent through it would be called a paying member
on every old phone. **Adults only, at both ends**, by the exact birthday
(`adultBornOnOrBefore`) rather than the year arithmetic the age on a card
uses: a new account is the one strangers write to first, so a 16- or
17-year-old is never on the strip, and a viewer under 18 gets an empty one.
`joined` (`{ createdAt: -1 }`) already served the range; no index was added.

**"Show me in Discover" off still means off everywhere.** Every change here
narrows or reorders inside `resolveDiscoveryScope`'s match, which keeps
`settings.discoverable: true`, and the new strip uses the same match.

**What old builds see once it is on:** the list in the new order without their
partners. No line on the card — they drop a field they do not know — and no
strip, because they never ask for one. Nothing breaks.

Reverting is the switch. Deleting it is the flag, the reply-first branches in
`discoverProfiles`, `newProfiles` and its route, and `replyFirst.test.ts`; the
counters can stay.

## The operator panel, and why the mailbox stays

Every operator decision this app has ever taken was made from `hi@langx.io`.
A report, an appeal and a bug report each arrived as mail carrying a signed
link to a small HTML page the API rendered, and that was deliberate: no admin
route, no session, no console — see `email/reviewToken.ts` for the bargain,
which is that a forwarded or stolen link can only do things a person can undo.

It worked for deciding. It could not answer **"what is still open"**, and
three things were only visible once somebody tried to build a screen that
could:

- `tokenFrozenAt`, which `reportUser` sets after three distinct reporters and
  which **nothing in the codebase ever cleared**. A report that turned out to
  be wrong left that person unable to earn a token, permanently and silently.
- The appeal queue, which could only grow. `lift` removes the whole suspension
  sub-document so an appeal answered that way disappears; `keep` and `shorten`
  left the appeal exactly as they found it, so a refused appeal and an unread
  one were the same row.
- Bug reports, which had no row at all. `routes/feedback.ts` argued against a
  collection and the argument was sound — "a copy of a decision taken in an
  inbox, with no screen able to close a row and nobody looking at the ones left
  open". The panel is that screen, and the row is not a copy: its `_id` is the
  uuid `submit.ts` already minted for the emailed bounty link, which is also
  the ledger's `refId`. One string in three places, so paying from the panel
  and paying from a six-week-old forwarded mail are physically the same
  payment.

**The mailbox flow is not removed.** It is the path that still works when
nobody can sign in, and the one that can be handed to somebody who has no
account. Both doors call `moderation/decide.ts` — the emailed page's POST with
the HTML taken off — so the only difference in what they write is
`suspension.by`, which a capability token cannot know because it authorises
whoever holds it.

### The parts that were argued about

**Authorisation is a flag on a profile, not `ADMIN_USER_IDS`.** That env var
already existed and was tempting. It exists to let an id through the
maintenance gate when the database may itself be the problem, which is a
different question from who may decide a report — and reading it here would
have made that depend on a redeploy. `requireAuth` already made one projected
profile read per request for the suspension check; it projects one more field
now, so the panel costs no extra round trip.

**The panel is English, and a lint rule points the opposite way to the
convention.** Every other string in this app comes from `t()` and exists in
eight catalogues. These do not, for the reason `routes/operatorPage.ts` gives
about the pages it renders: every other page and mail this service produces is
read by the person it is about, and this one is read by us. The real cost of
doing it the usual way is not seven translations of "Suspend permanently" — it
is that operator vocabulary would ship in everybody's bundle and turn up in the
Settings search index. `eslint.config.mjs` refuses the i18n import inside
`app/(app)/admin/**`, `adminStrings.test.ts` asserts no screen reaches for `t()`
by another route, and the note at the top of `src/lib/adminStrings.ts` says
why — three layers, because a single one reads as an oversight and the obvious
next move for whoever finds it is to "finish the translations".

**Maintenance is read only.** `scripts/maintenance.ts` explains why the kill
switch is a script: it is the control you reach for when something is wrong,
and it must not depend on the API being healthy enough to authenticate you. On
top of that, `ALWAYS_OPEN` does not include `/admin/*`, so the panel is already
503 during maintenance — making it the maintenance switch would have put the
key behind the door it locks. The feature flags are read only for the same
reason at one remove: splitting them would make the panel "the thing that
changes some config", and which half is which is not readable from the screen.

**Job health is its own collection, not `jobRuns`.** `jobRuns` looked like the
place — two schedulers already write to it. But its unique `{job, periodKey}`
is a **lock**: the first inserter owns the tick. Giving the other eight passes
a row there would have handed them lock semantics they were never written for
and quietly changed which instance runs what. `jobHealth` is a record and only
a record: one document per job, swallowed write failures, and it rethrows so
every existing catch still runs. Until it existed, a scheduled pass that
stopped firing said nothing at all — the first sign would have been somebody
asking why their streak reminders had stopped.

**The broadcast queue needs no claim collection.** `campaignQueue` has
`emailCampaigns` beside it because an SMTP send leaves no row we own, so
nothing can be asked afterwards whether a person was already written to. A chat
message _is_ the row: `messages.sender_client_id_unique` on
`{senderId, clientId}` refuses the second write for a recipient and lets every
other one through. The cursor paces the work and the index makes it exactly
once, so a batch lost to a crash is simply replayed. There is a test that rolls
the cursor back and asserts on the **message count** rather than on what the
pass returned, because `deliverOfficialMessage` hands back the message it found
and a duplicate looks like success from the caller's side — which is exactly
how a shared clientId once messaged 25 people and reported five thousand.

**The confirmation for a broadcast is the recipient count, typed.** "SEND" is
muscle memory. A number proves the preview above it was read, and unlike a word
it does not depend on what language the operator thinks in. Beside it,
`/test` delivers the real message to the operator alone first — the only
preview that catches a broken line break in a translated body before everybody
gets it, and it is **required**: `isUntestedDraft` refuses `draft → queued`, so
neither the panel nor `send-announcement.ts --confirm` can arm something nobody
has read. The proof is `testedAt` on the job rather than the toast the button
used to leave, because a toast is gone on the next render and the job is what
the next person asks.

**Editing a draft un-tests it, and carries a rev.** The first half is the same
rule read backwards: a body changed after the test is a body nobody has read,
so `updateBroadcastBodies` clears `testedAt` and the arming controls go away
again. The second is not obvious and cost a test to pin down. The test send's
clientId used to be `broadcast:<slug>:test:<userId>`, which is stable across an
edit — so the second test send is refused by `sender_client_id_unique`,
`deliverOfficialMessage` hands back the message it already found, and the
operator re-reads the typo they just fixed while every return value says it
worked. The `rev` in that clientId is what makes the second test a second
message. The **real** send's clientId still has no rev in it: a person gets one
copy of a broadcast, whatever it was called on the way here.

**The panel will not edit a translated broadcast.** `bodies` replaces rather
than merges, and the panel writes English alone — so saving there would drop
the seven translations, invisibly, since a reader only ever sees one body.
Merging would be worse in a quieter way: a Turkish body still saying last
week's thing under an English one that was just fixed. Those are authored in
files and reviewed in a diff, so the panel says so and offers delete instead.

**A note from `@langx` is one way, and stays one way.** `OFFICIAL_WRITABLE.langx`
is false, so nothing can be addressed back and the chat screen draws no
composer on that thread. That was decided when the account was built — a
broadcast account that sometimes replies is a promise about attention nobody
can keep — and building a support surface was not the moment to quietly undo
it. So the feature is right for "we got your report" and wrong for a
conversation, and what is written should say where a reply goes. A test asserts
the refusal, so opening that thread stays a decision somebody makes.

## Measure first: activation, cohorts and a money timeline, from what the server already keeps

The redesign is judged against a baseline, and until now there was none that
could be read twice. PostHog answers the funnel; it cannot say whether the
person who sent a first message was answered, who came back on the seventh day,
or what one account has been given and paid for, because those are facts about
rows we hold. `/admin/measure` and the money timeline on the account screen
read them, and nothing else. They are the first thing built for the redesign
because every later move is judged against them.

**Private, and no number is ever written down.** Retention and activation are
the figures [`insight.md`](insight.md) keeps off the public page, for the reason
_The analytics dashboard is private_ gives, so none of this may be re-exported
to `modules/insight/publicStats.ts`. And the repo is public: a reading reaches a
decision as "the figures shared on <date>", in chat, never in a file, a commit
or a PR. The tests use fixtures and say so.

### The definitions are config

`packages/shared/src/measurement.ts` is where "it is working" is written down:
**activation** is two two-way conversations inside the first 72 hours
(`ACTIVATION_RULES`), the cohorts are read at **Day 1, 7 and 30**
(`COHORT_RETURN_DAYS`), and a first message is **unanswered** after 24 hours
(`FIRST_MESSAGE_RULES`). A baseline is only a baseline if the thing it measures
stays still, so changing one of these is a dated entry here, not a tweak — a
reading taken against one definition cannot be set beside one taken against
another.

_Two-way_ means both people have written. A first message nobody answered is an
attempt, and counting attempts would make the number rise when we got better at
sending rather than at connecting people. The moment a conversation becomes
two-way is when the person who did not open it first writes back, so it counts
for a member only if that reply landed inside their window — and it does not
matter who opened it, because answering a stranger is as much a start as writing
to one. A call's row is not a reply: it records something that happened to both
people, not something one of them said.

### Where each figure comes from

Said on the screen as well as here, because "from the data we have" is only
honest if it says which data.

- **Sign-ups** are `profiles.createdAt`, weekly by the UTC Monday. Guests,
  official accounts and deleted accounts are out; they are not people who could
  have been retained.
- **Returned on Day N** is a `streakDays` document for the Nth local day after
  the one they joined on, other than a bought one. That collection is the only
  record of which days a person showed up (`profiles.stats.lastActiveAt` keeps
  the last one and nothing before it). It is keyed on the person's **own**
  calendar, so Day 7 is counted on it too: someone who joined at 23:30 in Toronto
  joined, to their streak, on a different UTC day. A bought day is somebody
  paying to mend a streak, not somebody being there.
- **The cut-off is real.** `streakDays` exists from 29 August 2026, and a day
  with only a visit in it was written from 1 September ("Let opening the app
  hold the streak"). Before that a day was recorded only when the person did
  something that counted, so a return day earlier than `RETURN_RECORDED_FROM`
  reads low for a reason that has nothing to do with them. It is not measured,
  rather than measured wrongly.
- **Rates carry their denominator.** A cohort is only counted for Day N once
  that day has fully ended on the person's calendar, and for activation once the
  72 hours have passed. Before that "not yet" would read as "no", and every young
  cohort would look like a failure. The panel prints `x of y` under every rate: a
  cohort of four people at half and one of four hundred at half are different
  readings.
- **Activated, unanswered and the median reply** all need the instant a
  conversation became two-way. `conversations.bothSpoke` is a boolean with no
  time, and adding a timestamp would change the send path for a measurement, so
  the time is read: the earliest message in the thread from someone other than
  its opener, one `$lookup` over the two-way conversations of the window. It
  works for history without a backfill. The median covers conversations that got
  a reply, however late, so the newest weeks read faster than they will turn out
  to be; the screen says so.
- **Refusals per limit** are `profiles.quotaRefusals` and the kind now recorded
  beside it. See below.
- **The money timeline** is three things the server holds: `proGifts` (an
  operator's, a streak's, an invitee's, a code's), `subscriptions` (one row per
  RevenueCat webhook event), and `profiles.churnedFrom`.

### What it cannot say, and the screen says so

- **Paywall views and taps on them are PostHog's.** The server never sees them,
  and a timeline with a stretch of nothing between "joined" and "bought" would
  read as a person who never saw the paywall. The card says it is not measured
  here rather than leaving the gap to look like an answer. Inventing a view from
  anything else was the alternative, and it was refused.
- **A free trial cannot be told from a first paid period in the history.** The
  stored webhook rows do not keep RevenueCat's `period_type`; only the
  entitlement's _current_ `periodType` is known. So each start shows how long the
  period it opened was, which is what a person reads a trial off, and the "right
  now" line says whether the one running is a trial. Recording `period_type` on
  the row is one additive field and a later change; this PR reads and does not
  change what a webhook writes.
- **Refusals reach back three days and no further**, because that is all
  `quotaRefusals` keeps. It is a rolling picture of the last three days, not a
  trend, and says so.

### The one write: which limit it was

`consumeQuota` is where a refusal is decided and already wrote the instant to
`quotaRefusals`. It now also writes `{at, kind}` to **`quotaRefusalKinds`**,
beside it, in the same pipeline and pruned by the same cut-off.

A second array rather than changing the first one's elements, because
`quotaRefusals` is read as a list of instants by the upsell nudge
(`promotions.ts`), and during a rolling deploy an API instance from before this
change appends to it as exactly that. Changing the element type would have made
the old instance corrupt what the new one reads and the reverse. A refusal with
an instant and no entry in the second array predates the field, and the panel
calls it **unknown** rather than guessing which limit it was.

It stays on the profile and is not a collection of its own. A collection with a
`userId` is a collection the account purge has to learn about, and a log of who
hit which limit is exactly what a purge must not forget; a field on the profile
goes with the profile.

### Bounded, because it runs on a small shared cluster

Every read has a date range on an index or goes by `_id`, and every one has a
ceiling; when a ceiling is hit the answer says `truncated` rather than quietly
covering less than it claims. Two indexes are new, both in `indexes.ts` and
neither on a Better Auth collection: `conversations.first_message_at` (a bare
range that no existing index could serve), and a **partial** index on
`profiles.quotaRefusals`, which is absent on everybody who has never hit a
limit, so it holds only the ones who did. The cohort read rides the existing
`joined` index. The answer is kept for five minutes, per window of weeks, so
opening the screen twice is one set of reads.

### What this does not do

It asks nobody anything and switches nothing. "What would make Pro worth it?"
is built with the paywall, under the rule that a dismissal question appears only
after the paywall has closed, and the cohort switches follow as their own
changes judged against decision rules written first. This is the baseline they
are measured against, and nothing more.

## A card is a copy, the cap is not a price, and a phrase card is mirrored

> **Amended 18 October 2026 — see _A correction you receive is kept in Echo by itself, behind a switch_ below.**

[`echo.md`](./echo.md) is the design. Four things about the first phase are
decisions rather than details, and each one has an obvious-looking alternative
that is wrong for a reason worth writing down.

**A capture copies the text instead of pointing at the message.** The
referencing version is cheaper and reads better in a schema: one id, no
duplication, an edit to the message quietly improving the card. It is wrong
because of what a card is. A message belongs to two people and can be edited,
withdrawn, deleted with its account, or left behind in a conversation somebody
walked out of. A card belongs to one person and is the residue of work they
did — six reviews, an ease of 2.1, a due date three weeks out. Making the
second depend on the first means an ordinary act by the other person empties
something that was yours. So `front`, `back` and the media are taken once, at
capture, and `source` is kept only so the session can say "Marie, three days
ago" and deep-link back. The deep link is the part allowed to stop resolving.
The price is that fixing a typo in a message does not fix the card, which is
the right price: a card somebody has reviewed six times is theirs, including
its mistakes.

**`echoCapturesPerDay` is a ceiling, and the app must never sell it.** Two
hundred and fifty a day, the same number on all three tiers, and
`rules.test.ts` asserts the sameness so it cannot drift into a product
decision by accident. It exists
because capture asks Google to translate a sentence the thread had not
translated, which is billed per character — so it is an abuse control on a
third-party bill, exactly like `mediaPer24h`. Everything follows from that.
The refusal is a plain alert and not the paywall, which is the one place the
Echo code deliberately differs from the translate quota three lines above it
in the same file: `translationsPer24h` really does differ by plan, so there is
something to offer; here the upgrade screen would be selling a number the
buyer already has. The row is `PLAN_LIMITS` rather than a constant so that
metering _new cards_ later — `echoNewCardsPerDay`, null on every tier today —
is a config change and not a migration. Nothing in the app, on the website or
in the store copy says "forever".

**A phrase card is mirrored into Echo, not replaced by it.** The two look like
the same feature and are not. A phrase card is a _message_: both people see
it, it was written on purpose, with a meaning and an example typed by hand,
and it has a deck screen and a CSV export behind Polyglot. That is a social
act between two people. An Echo card is a note to yourself that nobody else
can see. Folding one into the other would have had to lose something — either
the recipient stops seeing what was written for them, or a private schedule
becomes visible to somebody else. So `sendPhrase` writes both, and the mirror
is awaited, swallowed, and incapable of failing the send: the person asked to
save a phrase, and a card that did not get made must not turn that into an
error. It also runs on the duplicate path, because `conversation_term_unique`
is per _conversation_ and the person who loses that race is usually the other
one — whose own card is still theirs to have, under a per-user index that
keeps the two apart correctly.

**The server voice was costed and dropped.** Google Cloud Text-to-Speech is
$4 per million characters for a Standard voice and $16 for Neural2, free up to
four million and one million a month. At thirty-five live profiles that is
zero. The reason it is not built anyway is that the daily cap bounds how many
cards a person makes and not what those cards cost: a thousand daily users at
fifty captures — the cap at the time — is three hundred million characters a
month, which is
thousands of dollars for a voice worse than the one already in the building.
A pronunciation answer is a real person saying the sentence, already recorded,
already paid for, and it is the thing that distinguishes this from Memrise —
which plays a stranger. What the decision cost is that resolving "the
recording that answers this message" had to stop being a guess: the client
used to scan whatever messages happened to be loaded for any voice note
quoting the sentence, which counted replies that answered nothing, counted the
asker reading their own sentence back, and forgot every answer that had
scrolled out of the window. A recording now carries `answersMessageId` and the
asked message is stamped `answeredAt`, the way `sendCorrection` already stamps
`correctedAt` — fifteen lines that make the chat's own "answered" badge a
server fact as well.

**…and came back, self-hosted, a fortnight later.** The objection was never
the voice; it was the meter. When the packs settled on Kokoro-82M for its
licence (see _A machine may read a line_ below), the meter went away with it:
the same model now runs in `apps/tts`, a private Fly app with no public
address that starts on the first request and stops a few idle minutes later,
so a reading costs CPU seconds on a machine that sleeps most of the day. What
had been "thousands of dollars a month" became a `[[vm]]` line. Three things
were kept from the refusal. **A person's recording stays first** — the button
appears only on a card with no readings, under whatever people already said.
**It is on request, never on capture** — a card made from a chat usually has
the partner's voice a tap away, and a machine that reads every sentence the
moment it is kept would drown that. And **the ceiling is a number in
`PLAN_LIMITS`**, `echoVoicesPerDay`, one unit per card however many voices,
because a sleeping machine is only cheap while it sleeps. Looked up before it
is spent: `echoVoiceCache` keys a reading by the sentence's hash, so the
second person to keep "on y va demain ?" is served the file and charged
nothing. Six languages and not the model's nine, because the service
phonemises through espeak-ng and Japanese and Chinese were not trained on
that — a reading a native speaker winces at is worse than the button not
being there.

**Twenty-four more, once chat wanted the same thing.** Six is a reasonable
number for a deck somebody builds in the language they are studying and an
absurd one for a chat thread, where the sentence is in whatever the two
people write in. Kokoro cannot be made to read a seventh, so Piper went in
beside it: one small model per language, the same espeak-ng, a quality below
Kokoro's and far above nothing, and Kokoro keeps its six — which also keeps
them on the cache keys they already occupy. Loaded three at a time, because
twenty-four models at 60 MB do not fit beside Kokoro on a 2 GB machine and
almost nobody needs the twenty-fourth.

**And the list is decided by licences, not by the catalogue.** Piper's voices
are each licensed separately; ours are CC0, MIT, Apache-2.0 or CC-BY, and the
ten CC-BY ones are why `settings/voices` exists at all — crediting them is a
condition of shipping them. The languages that are _still_ silent are silent
for that reason and no other: the catalogue has Turkish, Arabic, Japanese and
Korean voices and every one of them is CC BY-NC, which an app that sells
subscriptions cannot use. This is the same bar that chose Kokoro over Coqui
XTTS, applied a second time and costing us something this time.

**Two more are missing for a reason that is not the licence**, and they are
worth separating out. `lt_LT-reginute1-medium` is built for a `lithuanian`
phoneme type `piper-tts` does not implement — found by the build's own self
test, not by reading anything. Chinese needs `piper-tts[zh]`, which pulls
`transformers` and then downloads a g2pW model the first time somebody asks for
a reading: a large dependency and a network call on a machine that sleeps, for
one language. Both are revisitable in a way a non-commercial licence is not.

_Chinese was revisited, and not through Piper._ Kokoro already had Chinese
voices; what was wrong was espeak-ng, whose Mandarin has no tones. misaki,
Kokoro's own front end (Apache-2.0, over jieba and pypinyin, both MIT), is a
few megabytes and no network call, and the difference measured is 41% of
characters recognised against 97%. Lithuanian is the one still missing here.

Both stay in `APP_TO_ISO3` all the same, and that is the point of keeping that
table wider than the one we can read: a Chinese message wins its own sentence
and then loses the button, rather than being read aloud in whichever voice we
happen to ship.

**And five went on weight rather than on any failure.** Marathi, Telugu,
Nepali, Welsh and Kazakh are 409 MB of the image between them — Kazakh alone is
128, having only a `high` model — against close to nobody exchanging them here.
The image is 2.1 GB instead of 2.5, which matters not for memory (three voices
are resident at a time whatever the manifest says) nor for the bill, but for
how long a deploy that touches this directory takes. A line each in
`SPEECH_VOICES` brings any of them back.

**Why the two engines both stay**, since the obvious question is whether one
could do it alone. Piper has cleanly-licensed voices for five of Kokoro's six,
so it nearly covers it — but not Hindi, whose Piper voices are all CC BY-NC,
and not at Kokoro's quality: Kokoro is 82M parameters over all six languages
where a Piper medium is around 15-20M for one. Dropping Kokoro would cost
Hindi, lower five major languages, and save nothing, because the five
replacements weigh about what Kokoro's single model does. Going the other way
is not on offer at all — Kokoro has six languages and cannot be given a
seventh. So: Kokoro where it was trained, Piper for the rest, and no overlap in
the manifest.

**Which language a message is in turned out to be the hard part**, and it took
three goes. There is no `lang` on a message and nothing in the repo detected one.

The first shape asked `franc` only within the languages we can read, which is
worse than it sounds: a detector confined to a list always answers from the
list, so it can never say "none of these", and Turkish came back as Norwegian.
The second opened the question up — and that fixes the refusal while destroying
the detection. On four hundred languages `franc` reads "Hey! How was your
weekend?" as Afrikaans, "see you tomorrow" as Haitian Creole and "Good morning,
I hope you slept well" as Swedish. Two of nine ordinary English messages got the
button. Every unit test passed throughout, because they fed the detector's
answer in and proved the rules around it; what was wrong was the answer.

The third shape is the one that works, and it is the obvious one in hindsight:
confine the detector to **these two people's** languages. It is a choice between
three or four candidates instead of four hundred, which trigrams handle well
even on half a sentence, and the languages we _cannot_ read are in the running,
so Turkish wins its own sentence and is then dropped for want of a voice rather
than read in the nearest one we happen to have. Eight of those nine messages now
get the button, the ninth being "ok".

That is also the honest model of the situation. Two people on a language
exchange write in the languages they came to practise, and those are already on
their profiles — the app knew the answer all along and was asking a trigram
table instead. A provider's `sourceLang` is still believed above all of it,
because Google read that exact sentence rather than guessing at it.

The price is a floor: below twelve characters, or with fewer than two languages
to choose between, there is no button. "ok" does not get read aloud, and that is
the right way round.

## A correction you receive is kept in Echo by itself, behind a switch

**18 October 2026.** Bold move S4, the server half, built and switched off:
`flags.echoFromCorrections` in `appConfig`, default false. It reverses _The
Add echo gesture_ in [`echo.md`](./echo.md) — a card is made only when somebody
taps — for one source: a correction somebody else wrote to you. The reversal
takes effect the day the switch is thrown, and that waits for the app's half
(Phase 5): a "Saved to your Echo · Undo" toast and a "Save corrections to
Echo" setting, on by default. Until then nothing anybody sees changes. It is
one of the rules the redesign's direction (_The redesign is v3_, above) said
would be overturned in the pull request that builds it.

The reason is that a correction is the sentence a learner most needs to keep:
written by a person, about their own mistake, in a thread they chose. Today it
is kept only if they remember to long-press it, and the ones that matter most
are the ones that arrive mid-conversation, when nobody stops to file anything.

**The same capture the tap runs.** After `sendCorrection` has stored the
message, `captureReceivedCorrection` calls `captureFromMessage` for the other
participant — the person whose sentence it was — so the access check, the
corrected text on the front, the language and the daily ceiling are one
definition, not two. Fired rather than awaited, unlike the phrase mirror: that
one is one insert, this is a whole capture, and the corrector's ack should not
wait on a card for somebody else. In `sendCorrection` rather than the socket
handler, so every way of sending a correction gets it. It never throws.

**The source key is the idempotence.** The card is filed under
`msg:<correctionId>`, the key the tap writes, so `card_source_unique` makes a
later tap spend nothing and write no second card, and the thread draws the
message as already kept. Removing it is the existing "Remove from Echo", which
is what the toast's Undo will call.

**It never asks Google.** The tap translates a missing back at capture time;
this does not. The privacy declaration says the text sent for translation is
"the text you asked to translate", and nobody asked — and it would bill a
sentence for every correction, to an account that may never open the card. A
translation already on the message, or already in the shared cache, is copied:
neither costs anything or sends anything anywhere. Otherwise the card is kept
with an empty back, the state `backFor` already returns when no key is
configured. A later "Add echo" tap on the same correction fills that empty
back, once — the tap is a person asking, and the card already spent its
capture. Translating it when the person opens or reviews the card is the app's
half, and is a person asking too.

**The ceiling still counts, and a full one is silent.** Each card spends one
`echoCapturesPerDay`, like a tap: the ceiling bounds how many cards a day can
make as well as what they cost, and a later translation of this card is a bill
too. Two hundred and fifty is far beyond a day of corrections. When it is
full, the capture is skipped without a word — no alert, never the paywall:
the person did nothing they need telling about.

**What old builds will see once it is on**, which is why the switch waits:
the card appears in their Echo and the correction shows as kept, with no toast
saying so and no setting to stop it. Nothing breaks; it is simply unexplained.

Reverting is the switch. Deleting it is the flag, `correctionCapture.ts`, its
one call in `sendCorrection`, and its tests.

## The opening is a ripple, because the old one looked like a fault

The first version of `AppSplash` opened with four arcs: partial rings — two of
a `View`'s four borders coloured and the other two transparent — at 1.45, 2.3,
3.4 and 4.8 times the badge's width, each pushed off centre and swung around
it, turning in alternating directions at four speeds between nine and
twenty-seven seconds. Every part of that was deliberate and written down. The
outermost was twice the width of a phone on purpose, so its arc would leave the
screen and come back.

On a device it reads as a rendering fault. At those radii a part-coloured
border is not an arc, it is a yellow stripe crossing the whole display, ending
in the visible mitre where the lit sides meet the transparent ones. Four of
them at co-prime speeds have no period a viewer can pick up, so there is no
moment where the thing looks like it is doing what it meant to do. And this is
the one screen with no context to be read against: it is the first thing anyone
sees, before any of the app exists, so a reader who thinks something is broken
has nothing to check that against.

What replaced it is three identical rings, one badge-width across, growing to
2.2 and fading as they go, set off a third of a cycle apart. No rotation, no
eccentricity, no difference between them but when each started. A concentric
ripple has a period anybody can see at a glance, never reaches the bezel, and —
being a loop with no end state — can be cut off at any frame without looking
interrupted, which is what let `MIN_VISIBLE_MS` come back down to 800: the
floor had been raised to 900 only so the last arc's spring could land.

Two smaller things went with it, and both were the same mistake as the arcs —
motion the reader cannot attribute to anything:

**The badge no longer animates in.** It used to spring from `0.96`, which is a
4% dip and a bounce landing on the handover frame — the one frame where the JS
layer and the OS's own splash are supposed to be the same picture, and the one
most likely to be dropped on a cold start. An entrance for something already on
screen is just the logo twitching. The life on the screen comes from the halo
instead, which starts from nothing and so has nothing to jump from.

**The exit no longer floods the screen yellow.** A disc the size of the
diagonal used to grow out of the badge and cover the display before the ground
faded — a full-screen `#ffc409` for 460ms, at launch, in a room that might be
dark. The exit now is the badge dissolving and drifting a few percent towards
the reader while the ground, which is `colors.bg` in both schemes and therefore
the same colour the screen behind it starts with, fades out from under it.

The one ordering constraint in that is worth stating because it is invisible
until you slow it down: **the ground may not start fading before the badge has
finished.** The ground is the only opaque thing on the layer, so an overlap
that looks generous on paper shows the first screen's headline and buttons
_through_ the logo — and the badge fades on `Easing.in`, so it is still at a
third of its opacity most of the way through. `EXIT_GROUND_DELAY_MS` is
`EXIT_TILE_MS`, the same constant rather than a number that happens to match,
and a test in `splashTiming.test.ts` holds the two together.

## The opening is the end card of Venus's videos

The launch film used to be two rails of hellos bending into the mark. It is
now the closing card of the Venus streak videos, built from the ground the OS
draws: the yellow closes down into the badge with white opening round it (in
dark the badge pops out of the dark ground instead), the halo from the section
above breathes out of it, the wordmark rises, and Venus drops in from the top,
lands behind the badge hard enough to dent it, stares as if she meant that,
slow-blinks and flicks an ear. Same layout, eases and colours as the card, so
the first thing the app shows and the last thing every video shows are one
piece. There are no words in it — the wordmark is outlines — so nothing needs
translating.

- **3.4 s, up from 1.8.** The first cut was 2.4 s, and Venus was on screen
  for barely a second and a half: watched in the hand, she went by before
  anyone had looked at her. Now she stares, blinks and flicks an ear at the
  videos' own times and holds there. Only the device's first launch waits the
  film out (`launchFilm.ts`); later launches cut it whenever the app is
  ready, so most of them never reach Venus. That is the price of not making
  every cold start wait for her.
- **The film's "seen" flag is renamed with the film.** `launchFilmSeen`
  shipped a few hours before Venus did, so the devices that opened the app in
  between had the old film marked as seen and never got her first launch.
  The key's stored name changes whenever the film does, so every device gets
  one full showing of the new one.
- **The light film ends on white, not on the yellow it starts on.** Under a
  `cover` film that is invisible, but a `contain` one (a tablet, a desktop
  browser) has bars beside it in the layer's own colour, which would stand
  yellow either side of a white card. They turn white over `PAPER_MS`, the
  time the yellow takes to close.
- **The reduced-motion still keeps a rim in light.** It is the last frame on
  the launch ground, and on yellow the yellow badge has no edge: Venus was
  peeking over nothing. A thin ring in the yellow's shade gives her the edge.
- **The rig is a copy.** `tools/showreel/src/splash/venus-rig.js` is the 2D
  rig the videos are drawn with, so the film renders from this repo. Venus is
  2D vector only; nothing photographic goes into the film or the repo.

## A machine may read a line, but it may not choose what a line means

Echo refuses machine translation for a gloss and accepts machine synthesis for
a reading. That looks inconsistent and is not, so it is written down.

A gloss is a **judgement**. `bank` is an institution or a river's edge, and the
pipeline picking one is picking the sense a learner will memorise; measured on
eight beginner words, taking the first translation table got three wrong, and
the second version only got six of six by counting how many languages had a
word for each sense — a signal, not an answer. That is why
`apps/api/scripts/seed-echo-packs.ts` refuses a pack a person has not read.

A reading is **not** a judgement. The text is already decided, by a person, and
read by a person before the pack was allowed to ship. The synthesiser adds no
meaning; it pronounces what is there. The failure it can produce is "that is
not quite how anyone says it", which is a quality complaint — where a wrong
gloss teaches somebody the wrong word and they cannot tell.

So the rule is the boundary between the two, not a ban on machines:

- **A machine never decides what a line means.** Glosses come from a person, in
  every locale, or the card falls back and says so.
- **A machine may voice a line that is already decided**, if its licence allows
  it and the card says what it is.

Both halves of that second condition are load-bearing. The licence, because the
obvious sources are closed: Tatoeba's own recordings are 98% CC BY-NC-ND,
Apple's `say` voices are personal-use-only by the macOS SLA regardless of
whether the feature is sold, and Coqui XTTS is non-commercial. Kokoro-82M is
Apache-2.0 over its weights and its voice packs, which is why it is the one.

And the label, because a pack mixes the two on one card. A person's recording
is drawn first and credited by name — every Commons licence on the allowlist
but CC0 requires it. A synthesised take is drawn under it, in a quieter colour,
labelled by register and by **nothing else**: it carries no name, because there
is nobody to credit, and inventing one would make a model indistinguishable
from the volunteer above it. `echoVoiceSchema` is a separate type from
`echoAudioSchema` for that reason alone — the two are not interchangeable and
the schema should not let them be confused.

### Pinyin is drafted by a machine and read by a person

Pinyin sits between the two. Like a synthesised voice it adds no meaning — the
sentence is decided — but unlike one it can be _wrong_ in a way a learner
copies: 觉 is _jué_ in 觉得 and _jiào_ in 睡觉, 得 is _de_, _dé_ or _děi_, and a
wrong tone on the card is a wrong tone in somebody's mouth. So the Chinese
packs' `reading` is drafted by `tools/echo-content/hsk/pick.py` and goes
through the same gate as a gloss: the pack is `"reviewed": false` until the
reading column has been read, and the seed refuses it until then.

The Japanese packs' kana are the same kind of thing and go through the same
gate: 今日 is _kyō_ in one sentence and _konnichi_ in another, and 何 is _nani_
or _nan_ by what follows it. `tools/echo-content/jlpt/pick.py` drafts them,
preferring a reading a Tatoeba member signed over the tagger's, and the voice
reads the reviewed kana rather than the characters, so a corrected reading is
also a corrected pronunciation.

## A badge can be a cohort, and `next` must never offer one

Every badge kind was a monotonic counter with thresholds along it, and the
module header of `badges.ts` says why: a badge is a fact the ledger already
holds, so a stored one would be a second copy written from a different code
path, and the first time the two disagreed the badge would be the one lying.

"Was on LangX v1" satisfies every word of that and none of the shape. It is
derived — from `user.precreatedFromV1`, written once by a script that will
never run again — and it is monotonic in the only sense a boolean can be. It is
in fact the _safest_ kind in the catalogue: the v1 cohort is closed, so it
cannot be taken away by definition rather than by care. But it has no scale, so
there is no progress to draw and no next rung to sell.

`BADGE_SHAPES` is that distinction, and it is a `Record<BadgeKind, …>` rather
than an optional flag on the definition for exactly the reason `progress` in
`getBadgeSummary` is one: a kind added to `BADGE_KINDS` must not compile until
somebody has answered. Nothing else would fail. A cohort badge quietly measured
as a counter sits at the bottom of `next` forever and eventually offers itself
to somebody with nothing else close — a badge they can never earn, presented as
the one to go and get.

An unearned cohort badge is **dropped from the catalogue in the server**, not
filtered in the grid. One line in `getBadgeSummary` then makes three things
true at once that would otherwise need three fixes in three files: `next` never
ranks it, the grid never draws a row reading "Locked" under a promise this app
will never keep, and `earnedOf`'s denominator and `publicSummary.earnedCount`
stay honest without either knowing the concept exists.

`earnedAt` is `null` and not `precreatedFromV1.at`. The date it was earned is a
date in v1 that this database does not hold; the field records the day a script
ran. A date that looks exact and is not is worse than the "Earned" the three
counting kinds already show.

## `user.precreatedFromV1` is the cohort, `profiles.restoredFromV1` is not

They look interchangeable and are not. `restoredFromV1` is written by
`legacyRestore.ts` when a _staged_ v1 profile is claimed;
`precreate-v1-users.ts` also opened rows for v1 auth users with nothing staged
behind them. Asking `restoredFromV1` therefore under-counts the cohort it looks
like it names — and the people it misses are the ones with least to show for
having been here, which is precisely who a badge for being here is for. That
mistake was live: `POST /profiles` gated the @langx hello on `restoredFromV1`,
so people who had been on LangX for years were sent the new user's welcome.

The right question costs one point read on `user._id` — `cameFromV1`, already
written for the onboarding path. It is deliberately **not** denormalised onto
`profiles`, where it would be free: that is a stored copy of a derived fact,
the exact thing `badges.ts` exists to avoid, and it would need a write in two
creation paths plus a backfill whose misses would make somebody's badge
silently vanish. Better Auth's collections also stay unindexed — an index on
`user` crash-loops the API with `IndexOptionsConflict`, and none is needed for
a query on `_id`.

The live trigger for the welcome-back is `session.create.after` in `auth.ts`,
not `POST /profiles`. The restore moved out of onboarding: `restoreByHash`
creates the profile itself, so a returning user never posts to `/profiles` at
all. Onboarding still calls the sender, for the slice whose staged record was
too thin to build a profile from, and the shared `welcomeback:<userId>`
`clientId` is what lets both paths and the backfill script run without knowing
about each other.

---

## The Me tab is the public profile, plus what only its owner can use

> **Amended 18 October 2026 — see _Home holds the day; Me goes back to being the profile — behind a flag_ below.**
> **Amended 19 October 2026 — see _Me on its own colour, and a first week instead of zeros — behind a flag_ below.**

**22 September 2026.** The owner's tab had grown into its own arrangement: an
80px avatar where every other profile draws 96, the photos under the upgrade
card at the very bottom, badges as a bare count, no interests at all, and a
fifth stat tile alone on a row because four was all that fit. It read as a
thinner profile than the one strangers were shown, and the gap was the
emptiness people saw.

So the tab now follows the public profile's order — hero, photos, languages,
numbers, chart, badges, bio, interests — and only then the rows nobody else
gets: wallet, viewers, follows, preview. Three things about it were decisions:

**The badge count became the shelf.** The public profile's `BadgeStrip`, with
the nearest unearned badge and its bar under it. "0 badges" was the whole of
what a new account read there; "Next: 7 days · 3 / 7" is a target on a screen
otherwise about what has already happened. The count survives as "3 of 25
earned" in the shelf's header.

**The bell moved here from the Feed header**, and the tab badge with it. A
like, a follow and a correction on your sentence are about you, not about the
feed, and a bell on the feed was found by people who happened to be there.
The reason it never got a tab of its own has not changed — a bell is somewhere
you go when a number appears — and the `notifications` screen goes back to
this tab now.

**A privacy switch marks; it no longer hides from the owner.** "Hide my city"
used to withhold the city on this screen too, so the two views could not
disagree — and read, on the one screen that is about its owner, as the
location having been lost. The city stays, and `HiddenFromOthers` under the
name says who does not see it; the week's chart gets the same mark when "Show
my week chart" is off. Tapping either opens the privacy settings. The rule is
that the owner always sees their own data and is told which of it is theirs
alone.

## Home holds the day; Me goes back to being the profile — behind a flag

> **Amended 19 October 2026 — see _Me on its own colour, and a first week instead of zeros — behind a flag_ below.**

**18 October 2026.** The entry above made the Me tab the public profile plus
the rows only its owner can use, and the owner's day — the streak, the next
badge, the Pro card — rode along on it because there was nowhere else to put
it. With `flags.v3Home` on there is: Home holds the day (the entry _Home leads the bar, and People holds Discover and the Feed — behind a flag_),
and Me's job narrows back to the profile and the owner's rows, as move S1 and
Phase 4 have it.

This pull request moves nothing off Me. Under the flag, the streak, the next
step and the Pro card appear on Home **as well as** on Me, and Me is unchanged
in both bars — taking a block off Me is a change somebody without the flag
would see, so it waits for the Me pull request, which takes off what Home now
shows and keeps the bell, the wallet, the viewers, follows and preview. The
rules about what the owner sees of their own profile do not change.

## Me on its own colour, and a first week instead of zeros — behind a flag

**19 October 2026.** The Me pull request the entry above was waiting for.
**None of it takes effect until `flags.v3Home` is on**, read once per launch
like the bar it sits in; with it off, Me is the screen the two entries above
describe, line for line. `app/(app)/(tabs)/me.tsx` picks the screen at its
top and the redesign's is `src/screens/MeScreenV3.tsx`, so today's screen
moved by one function name.

With the flag on, Me is drawn from the canvas's `V-Me`:

- **The person, on their own colour.** The hero is the hue everybody else
  sees them in (`partnerHueFor` on their own id): the face with a camera on
  its shoulder that changes it — the long press it replaces was never
  announced — the name, `@handle · city`, their languages, the PRO chip, and
  the streak as an ink pill into the streak screen. The bell and Settings
  are `IconButton`s at the hero's end, ink in both schemes (the `hue` look).
- **Then what has added up.** Three numbers — corrections given, posts and
  cards reviewed; corrections and the feed stay two numbers — the streak with
  its longest run and banked freezes, the Pro block for a free account only,
  the badges with the next one as a big card that says what it pays and,
  where a press brings it closer, the button that does, and the owner's rows.
  Invite and Share come back from Settings → Share & invite as the two big
  buttons; Settings keeps them too.

**What it reverses.** First, _the Me tab is the public profile_: under the
flag Me no longer repeats the public profile's order — photos, the language
columns, the week's chart, bio and interests. "Preview my profile" is how the
owner sees that page, and the Languages and Edit profile rows lead to where
it is changed. The rule about the owner's own data stands: the city is drawn
with "Hidden from others" when the switch hides it. Second, the entry above
said this pull request would take off Me what Home now shows. The drawing
keeps a streak card and the Pro block, and so does the screen: Home is what
to do now, Me is where you stand, and the two do not compete for one block.
Gifted, lifetime and paid Pro are Pro to `useEffectiveTier`, so the Pro block
reaches nobody who has Pro by any road (rule 10); it opens the paywall with
source `me`.

**A new account never sees a page of zeros.** For its first
`FIRST_WEEK_DAYS` (`packages/shared`), Me shows `V-MeNew`'s checklist under a
ring instead of numbers it does not have yet: say hello, get a first
correction, add an Echo card, invite a friend, each a button to the place it
is done. Three are read off responses the app already makes — the chat list,
Echo's summary, the referrals — and the fourth off the one field this added:
`/me/tokens` sends `firstWeek: { corrected }` only inside the week, and never
for a restored v1 account. It reads the `correctedAt` stamp a chat correction
leaves on its target and a post's `correctionCount`, through indexes that lead
with the person rather than the stamp, which is cheap only while an account
has written little; that is why it is a first-week field and not a lifetime
one. The server says when the week is over, so every phone agrees. The list
goes when the week ends or all four are done (`planFirstWeek` in
`src/lib/mePlan.ts`). Past it, a block with nothing to say is not drawn: no
row of three zeros, no streak of nothing, no "0 of 25 earned", no "0
followers · 0 following".

**What it leaves out.** The `me` tip slot is not on the redesign's Me — tips
are Phase 7's to redo. The Pro block is the drawing's, a title and the
viewers teaser, not Phase 4's trial line and benefit chips, and a subscriber
gets no status card. There is no partners or shared-days number: nothing the
app fetches counts them, and pair streaks are not built.

## A number that has not arrived is a skeleton, not a zero

**16 October 2026.** The Me tab's tiles and rows were written `data?.n ?? 0`,
which draws a zero for three different things: a request still on its way, a
request that never arrived, and an account that really has none. The first is
the one people watched — a "0" that turned into the real number a moment
later, with the badge shelf appearing under it and pushing the rows down — and
the Echo tab showed a bare spinner where its whole stage was about to be.

`loadState` (`src/lib/loadState.ts`) tells the three apart: a block of
`ui/Skeleton` for the first, a dash for the second, and `0` only for the third.
Data in hand outranks a failed refetch, and a paused or refused request with
nothing to show stops being "loading" — a skeleton that pulses for as long as
the train is in the tunnel is what `queryFailed` exists to prevent. The check is
`data !== undefined`, never truthiness, so a loaded zero keeps drawing itself.

`ui/CrossFade` is the dissolve from placeholder to content. It is opacity and
nothing else: it measures nothing and animates no layout, so a skeleton is only
as good as its size — `StatTile`, `ListRow` and the files in `skeletons/` are
each drawn to the height of the thing they stand in for. That is also why it
needs no Reanimated layout animation, which this app must not put on a recycled
row until a newer Reanimated is in the binary. It stays on RN's `Animated`, like
`Skeleton`, for the reason recorded above (_The row swipe runs on the UI
thread_): an opacity needs nothing from the JS thread.

Two rules ride along. Content that is there on the first render — a screen
restored from the persisted cache — never animates, because there was no
skeleton to leave. And with Reduce Motion on, content simply replaces the
placeholder, and `Skeleton` holds still instead of pulsing.

What this does not cover: a skeleton cannot know the shape of an answer it has
not received. An account with no badge earned has no strip, so the shelf is a
strip shorter than its placeholder; the rows under it move up once. The
placeholder is drawn for the common case, not the rare one.

## The media viewer zooms on the UI thread, and saving is write-only

**The pinch was wrong arithmetic before it was slow.** `PhotoViewer` recomputed
the offset on every frame as `focus * (1 - scale)` from the fingers' midpoint.
That is right for exactly one case, a pinch that starts at life size with the
picture centred. Anything else broke. A second pinch on a zoomed picture threw
away where it had been panned to and jumped. Two fingers moving together
dragged the picture the wrong way. A pinch on the black letterbox, where the
midpoint is far from centre, spent every frame pinned against the clamp, so the
picture slid out from under the fingers; that is what the complaint was about.
Lifting one finger mid-pinch panned from the pre-pinch offset plus the whole
gesture's travel, which threw the picture somewhere else entirely. `zoomAbout`
now applies each frame's change of spread to wherever the picture already is,
so nothing has a starting state to go stale. Past the edges the picture gives
(`resist`, `resistScaleChange`) instead of stopping dead, and it springs back
inside on release (`settleZoom`).

**Then it moved to gesture-handler**, the same move as the row swipe above and
for the same reason: `setValue` per frame across the bridge. Nothing new is
paid for, because Reanimated and gesture-handler are already in the binary and
the bundle. The rule from the 2.0.0 crash applies unchanged: every function in
`lib/pinch.ts` carries `'worklet'`. The viewer's `Modal` gets its own
`GestureHandlerRootView`, because a `Modal` is a separate native window and the
root in `app/_layout.tsx` does not reach it.

**Saving asks for write access and nothing else.** On iOS that is the add-only
prompt (`NSPhotoLibraryAddUsageDescription`). On Android 11+, inserting into
MediaStore needs no permission, and on 10 and below it needs
`WRITE_EXTERNAL_STORAGE`, which the camera already brings. expo-media-library's
plugin adds `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO` and `READ_MEDIA_AUDIO` by
default and its manifest declares `READ_MEDIA_VISUAL_USER_SELECTED`. The first
three are turned off with `granularPermissions: []` and the fourth is in
`blockedPermissions`. That is the broad gallery access Play has already refused
this app over once, and a save button does not need it.

**It needs a new binary.** expo-media-library is a native module and
`runtimeVersion` is fingerprint-based, so installed apps are offered no update
at all until a build carrying it ships. This is the same constraint
`expo-video` had, and it belongs in the release note.

## Android keeps a saved file's own date, and iOS does not

**On iOS the save is the date.** Photos files an asset by the date in the file
itself, so a picture taken weeks ago landed weeks back in the grid and only
"Recently Saved" showed it. `patches/expo-media-library@57.0.5.patch` sets the
asset's `creationDate` to now. It waited for the 3.1 binary, because a patch to
a native module changes the runtime fingerprint (#2057).

**Android gets no date write, because Android does not keep one.** The plan in
#2067 was to do the same in the same patch: set `DATE_TAKEN` to now when the row
goes into MediaStore. On Android 11 and later, expo-media-library 57.0.5 saves in three
steps (`AssetModernFactory`): insert a pending row (`IS_PENDING = 1`), copy the
bytes in, publish it (`IS_PENDING = 0`). Publishing makes MediaProvider scan
the file there and then, and the scan clears `DATE_TAKEN` and fills it again
from the file alone. A value put in with the insert does not survive the scan,
and one written after the publish is dropped, with "Ignoring mutation of" in
the log. On Android 10 and below the library inserts no row of its own
(`AssetLegacyFactory`): it copies the file into a public folder and has the
media scanner index it, so the row is the scanner's from the start. Nothing was
measured there. Shipping the write anyway would have put native code in 3.1
that does nothing, under a comment saying it fixed this.

**What was measured, on 26 October 2026,** on an Android 16 emulator, reading
and writing MediaStore rows with `adb shell content`: a file that carries its
own date keeps that date, and a file that carries none ends with `DATE_TAKEN`
empty, which Google Photos then files at the moment it was saved. The plan
named two cases, a weeks-old photo and a Venus video. The Venus videos carry no
date: ten sampled across six locales, all muxed by ffmpeg (Lavf 62.3.100), have
no `creation_time`, so on Android they should already land at the end. The
weeks-old photo still lands weeks back if its EXIF says so, and that date is
the file telling the truth.

**What would change it is a repro first, not a write.** A named device and
gallery app (Samsung's Gallery was not tested and may sort differently from
Google Photos), the file that was saved, and where it landed. The plan's
Android premise was inferred, not observed, and the next change should start
from an observation. If a dated file must land at save time, the only lever left is
rewriting the date inside the file before it is handed over, EXIF for a photo
and `creation_time` for a video, which the plan ruled out as separate code per
format. Either way it is not a MediaStore write, and editing the patch is a
fingerprint change that waits for the next store build.

## A yearly price is a `.99` month times twelve, plus 0.11

> **Amended 21 October 2026 — see _The yearly price ends in 9.99_ below.**
> Where the yearly stood at 83.99 or 95.99 in USD, EUR or GBP (and EUR 71.99 on
> Play) it was lowered to the `…9.99` below it, and its per-month figure no longer ends in `.99`. The
> rule still describes every storefront that kept its price, and why the
> division is truncated.

On 24 September 2026 the prices went up — Fluent $9.99 a month or $83.99 a
year, Polyglot $16.99 or $131.99 — and every figure on the paywall has to end in
`.99`, the per-month headline of a yearly plan included. The old rule could not
deliver that. It picked a yearly price whose division the _store_ would round
to a `.99` month (`$59.90 → $4.99`), which needs a `.90` price point, and Apple
sells none above about $100: `$131.99 ÷ 12`rounds to`$11.00`, and so does
every other `.99` yearly above that line.

So the app truncates instead. `12 × month + 0.11` always ends in `.99` and
always truncates back to the month — `83.99 ÷ 12 = 6.99917 → $6.99` — so the
yearly total and the headline are both clean. `perMonthPriceString` does it in
the yearly string's own format rather than through `Intl`, because the store
formats in the storefront's locale and not the device's, and a per-month figure
in a different style from the price under it reads as a different currency. The
understatement is under a cent a month, and the charge is stated beside it in
the store's own words.

The same day showed why a storefront cannot be priced in isolation: in Türkiye
the yearly plans cost two thirds _more_ than twelve months. The 7 September
recalculation had reset every yearly price from the dollar, TRY included, and
left the hand-lowered lira monthlies where they were. So every storefront now
moves together: the monthly price by the US ratio from what that storefront
charged, which keeps a deliberately lower price lower; the yearly price chosen
from it by the rule above; and a script that refuses a yearly price at or
above twelve months, or a Polyglot price at or below Fluent's, before it writes
anything. The per-store results are in `release-runbook.md`, _The prices of
24 September 2026_.

The paywall also stopped hiding the saving in the segment label. The yearly
price now carries the monthly price struck through and "Save N%" beneath it,
still computed from the two store prices and never written down.

## Client — the query cache survives a launch

Every screen reads through TanStack Query, and the cache lived in memory
alone. A cold start therefore drew every list as skeletons and followed each
chat row with a profile request of its own; a thread left for five minutes was
garbage-collected and drew six skeleton bubbles when reopened. Half of "every
time I open it, it loads from scratch" was that second case, and did not even
need the app to be closed.

The cache is now written to the device and restored at launch —
`src/lib/queryPersistence.ts` (the rules, tested), `src/lib/queryStorage.ts`
(the writing), `src/hooks/usePersistedQueries.ts` (the wiring) and
`src/lib/queryLifetimes.ts` (what a longer life costs). TanStack's persister
for the writes, over `expo-file-system` on a phone and IndexedDB on the web.
The choices that look arbitrary:

**No new native module.** `expo-file-system` has been in the binary since the
meeting file, so this ships over the air — the same reasoning as Echo's offline
snapshot, at a larger scale. SQLite would be a store round and a migration
story bought for a cache; AsyncStorage a third storage dependency next to
SecureStore and the file system. The file is in the cache directory, which iOS
may empty and never backs up — right for a copy of what the server holds. On
the web `localStorage`'s five megabytes is too small for a chat history, so it
is IndexedDB through `idb-keyval`, in a database of its own.

**One key per account, restored at the root.** The key carries the user id,
so the next account on a shared device restores a file that does not exist
rather than one that has to be refused after reading — the moment between
restoring and knowing who is signed in is exactly when a screen could paint
somebody else's rows. At the root rather than in `(app)/_layout` because the
first screen that wants the cache is `app/index.tsx`, the gate that reads
`me`. On a phone `@better-auth/expo` restores the session from secure storage
without a request, so a cold start in a tunnel now knows the account, restores
its cache and passes the gate into the chat list instead of stopping at the
splash. The web has no such session cache and still waits for `/get-session`.
Guests are excluded: their accounts are thrown away at registration or swept.

**Restored by hand.** `PersistQueryClientProvider` restores when it mounts,
and at the root the account is not known at mount. `persistQueryClient` can be
told to stop subscribing but not to stop a restore already reading, so a
sign-out landing during the read would clear the cache and then have the
previous account's rows hydrated back into it. The hook checks a cancelled
flag and calls `hydrate` in one synchronous step instead. `hydrate` writes
stored data only over a query with nothing newer, so it fills a request still
in flight and never overwrites an answer.

**The account-switch effect deletes the file, and the hook is declared after
it.** React runs every cleanup of a commit before any effect body, then the
bodies in declaration order: the old subscription ends, the cache is cleared
and the file deleted, then the new account's restore begins. The persister's
throttle is trailing, so the last change before a sign-out would be written
seconds after the deletion and put the file back; the cleanup closes the
storage to writes first, which is what `guardWrites` is for.

**Everything restored is stale, and says so.** Each state is written with
`isInvalidated: true`, which makes the first screen to read it refetch it
whatever its `staleTime`. Without that, a launch within thirty seconds of the
last write would trust the disk — and a push tapped from a cold start would
open a thread without the message the push was about, the bug
`missedEvents.ts` exists for, back by another door.

**A failed refetch is still written.** TanStack's default keeps successes
only, and a list whose background refetch timed out is an `error` that still
holds every row — one captive portal would have deleted the chat list from
disk at the moment it was needed. Anything with data is written, as the
success it was before the refetch failed.

**The buster is a hand-bumped constant, not the update id.** Every merge to
`main` publishes an OTA and a web deploy, several times a day; a cache keyed to
either would rarely live long enough to be worth writing. `QUERY_CACHE_VERSION`
is bumped when a persisted DTO changes shape in a way a screen cannot survive
for one round trip. Forgetting is bounded by the rule above: a restored shape
is refetched on first read, so an old one is on screen for one round trip at
most — the window every screen already tolerates while a JS update runs ahead
of the API deploy behind it.

**A deny-list plus one rule, rather than a whitelist.** Everything with data
is written except `app-config`, `admin`, `echo`, `suspension`, the handle and
city searches and link previews — and anything whose own `gcTime` is shorter
than the cache's `maxAge`. `app-config` is the one that would hurt: a stored
"update required" would lock out the binary that answered it, and a stored
maintenance window would hold a phone in a tunnel on the maintenance screen.
The `gcTime` rule is what keeps the list short: a query given a deliberately
short life (the jump window's sixty seconds, the Echo queue's zero) would be
collected before the stored copy could be read, so it excludes itself. It also
decided the default `gcTime`: a week, matching `maxAge`, as the persister's
documentation requires.

**A week of `gcTime` costs something, and threads pay it back.** At five
minutes a thread you had scrolled through was collected soon after you left,
and reopening fetched one page. At a week every page stays, and reopening a
stale thread refetches all of them in sequence. `keepUnwatchedThreadsShort`
cuts a live thread to its newest page when the last screen showing it goes,
and again if a late refetch fills it back up. Nothing visible is lost — a
thread opens at its newest message — and it bounds the one cache that grows by
scrolling. The chat list's tabs are left alone: they are one hook whose key
changes with the segment, and cutting the tab just left would scroll it back
to the top.

**First page only, newest first, capped, budgeted.** The same reasoning on
disk: a restored infinite query is refetched, and one page is one request.
Then a ceiling per prefix (forty threads, two hundred profiles, ten discovery
filters, fifty of anything else) and two megabytes over the whole, because
the whole thing is serialised on every write, at most every five seconds. The
string is assembled from the per-query strings the budget already produced
rather than stringified a second time.

**Profile rows keep their five minutes.** Everything restored is refetched on
first read, so a longer `staleTime` would not save a cold start a single
request — and the online dot on each chat row comes from that query, so it
would only have made the dot staler. The rows are drawn from the cache at once
and refreshed behind it. Folding the partner into the list response, which
would retire those requests, is a server change of its own.

Mutations are never written: unsent messages are `unsentStore.ts`'s to keep,
in a shape the chat screen can retry, and a restored mutation has no function
to run.

## The profile's timezone follows the device

Onboarding wrote `timezone` once and nothing wrote it again, so every account
from before that — and every one restored from v1 — had none. The streak ran
on UTC for them, and the chat header's "11:14 PM local time" had nothing to
draw from. `useTimezoneSync` now writes the device's zone on launch and on
each foreground: when the profile has none, or when the two differ and the
cooldown has passed.

**Silent**, because nobody asked for it at that moment and there is only one
right answer; the device already knows it. A refusal is a network failure or
the cooldown, and the next foreground tries again.

**Bound by the same cooldown as a manual change.** The streak runs on the
profile's local day (see _Phase 8_ above), so a zone that follows the device
unconditionally would let a phone setting open a second local day inside one
UTC day. The client checks `TIMEZONE_UPDATE_COOLDOWN_MS` only to avoid sending
a request it knows will be refused; the server's check is the rule.

**A change of zone moves the streak's day keys with it.** `lastQualifiedDay`
is a day on the old calendar and the next action is judged on the new one, and
at one instant the two can be a day apart. Left alone, a westward move put
today _before_ the last credited day and `nextStreak` reset the run to 1 — an
American who wrote in the evening was credited on UTC's tomorrow, and the first
fill would have ended their streak. Eastward, the same moment counted as a
second day. `streakDaysInZone` shifts `lastQualifiedDay` and `lastActionDay` by
the difference between the two todays, so the streak stands exactly where it
did relative to today: no day lost, none gained.

## Transliteration runs on rules we own

"Show in Latin letters" in the message menu puts a message's reading under
it, the way a translation sits. The roadmap first put it on Google Cloud
Translation's `romanizeText`, behind the service account translation already
uses. It is not there, for three reasons:

- **It is a Preview endpoint**, with no promise it keeps its shape or exists.
- **It does not cover the languages that need it most.** As of September 2026
  it romanizes Amharic, Arabic, Belarusian, Bengali, Hindi, Japanese, Burmese,
  Russian, Serbian and Ukrainian — not Chinese, Korean or Greek, which is most
  of the demand in a language exchange.
- **It is billed per character**, as translation is, for something that is,
  for most scripts, a table lookup.

So the scripts whose spelling tells you the sound are transliterated by pure
TypeScript in `packages/shared/src/romanize/`: Cyrillic (Russian, Ukrainian,
Belarusian, Serbian, Bulgarian — one published standard each, named in
`cyrillic.ts`), Greek (ELOT 743), Korean (Revised Romanization, with the sound
changes between syllables) and Hindi (a diacritic-free Hunterian with a
schwa-deletion heuristic). They run on the device: no request, no quota, no
cache, nothing to keep, and they work offline. Each file says what its rules
do not handle; Hindi's inherent vowel and Korean's inserted `ㄴ` are where a
dictionary would do better.

Chinese and Japanese cannot be done that way — which reading a character
takes depends on the word it is in — so they go to our own voice service,
which already carries the Chinese segmenter for Kokoro: jieba and pypinyin
for word-segmented, tone-marked pinyin, cutlet and unidic-lite for Hepburn
romaji. pykakasi and unidecode, the obvious Japanese picks, are GPL and are
not used. The API caches each reading for ninety days and charges no quota —
quotas here count what costs money per unit, and this is milliseconds of
dictionary lookups on a machine already running for the voices. A reading
from there is machine-drafted and shown unreviewed, which the Echo packs do
not allow (see _Pinyin is drafted by a machine and read by a person_). The
difference is what happens next: a pack's reading is memorised from a card,
while this one is a hint about one message, on screen for as long as the
thread is open, drawn in the accent colour the other machine help uses.

**Arabic, Persian, Urdu and Hebrew get no reading, on purpose.** They are
written without most of their vowels; the letters of كتب are `ktb`, and
whether that is _kataba_, _kutub_ or _kutiba_ is grammar and context. A
guess shown as "how it reads" would teach the word wrong, which is worse than
no row. **Thai** is left out for a different reason: no spaces between words
and tones that depend on the syllable, so doing it properly needs the
dictionary-backed segmenter this design exists to avoid. `romanizationFor`
answers `null` for all of them, and the row is not drawn.

## Asks are optional, and only asked-for help can be given

_27 September 2026._ A post used to be a request: a sentence to correct or a
word to say, filed under one of two tabs by `kind`. It is now whatever somebody
posts — words, a photo, a video — and **asking is a flag on it**: `asks` holds
`'correction'`, `'pronunciation'`, both, or nothing. A post that asks for
nothing is a **moment**.

**Only an asked-for help can be given.** `correctPost` refuses a post whose
asks do not include a correction, `answerPronunciation` one without a
recording, both with `VALIDATION_FAILED` and `reason: 'not_asked'`. Three
reasons. The ask is the author's consent to having their words rewritten, and
unasked corrections are the complaint most often made about the apps this one
is compared with. The correction award is uncapped, so a cheap moment that
could be corrected would be a farm. And the thing a card offers should be the
thing its author asked for. A moment gets likes and comments, which pay
nothing. A post asking for both can pay a helper twice — once per ask, keyed
as before on `postcorr:` and `pron:`, so each still pays once.

**Existing posts are not migrated.** `asksOf` reads `asks` when the row has it
and derives it from `kind` otherwise: absent or `'correction'` asked for a
correction, `'pronunciation'` for a recording, `'moment'` for nothing. The
pattern `attachmentsOf` set — read the new field or derive it from the old —
reused rather than a backfill that could half-finish.

**`kind` stays, as the legacy projection.** Installed builds read two sections
by it and post with it. A new post stores `kind = legacySectionOf(asks)`:
`'correction'` for any correction ask (both included — that queue reaches the
most readers), `'pronunciation'` for a recording ask alone, and `'moment'` for
none — a value neither old filter (`$in: ['correction', null]`,
`'pronunciation'`) matches, so moments never appear in an old build's tabs and
are never correctable there against their caption. Leaving `kind` absent on a
moment was rejected: absent means correction. Responses carry a two-value
`kind` from `legacyKindOf`, so an old enum never meets `'moment'`. Invariant:
on a row with `asks`, `kind === legacySectionOf(asks)`; anything that ever
edits asks writes both in one update. `answerCount` is written as `0` on every
new post.

**Words are required with any ask.** A correction is an edit of them and a
recording is them said aloud (`reason: 'ask_needs_words'`). A moment may have
none when it carries a photo or a video; a voice note alone still needs words
(`moment_needs_content`), for the old entry's reason — there is nothing on the
card to read. `body` is then stored as `''`, never absent. `postBodySchema`
is not loosened, because a correction's `corrected` shares it; captions have
`postCaptionSchema`, and the rules live in `createPost` as refusals that carry
a `reason`.

**A moment may be in a language you speak.** Asks stay learning-only
(`ask_needs_learning_language`), the rule that was implicit until now. A moment
may also be in one of the author's native languages (`language_not_yours`
otherwise) — natives posting their day for the people learning it is half of
what a moment is. The composer never relabels a post's language to make an ask
fit; it disables the asks instead.

**A daily post cap, because text is free.** `FEED_POSTS_PER_24H = 20`, config in
`packages/shared` rather than a plan limit — it is abuse control, not a tier.
A sentence costs nothing, and the timeline ranks a window of recent posts, so a
flood is the one way to push everybody else out of it. Counted on the `author`
index, before the media quota so a refused post spends no unit; over it is
`QUOTA_EXCEEDED` with `limit: 'postsPer24h'` and `retryAt`.

**The purge deletes a moment with no words.** Once its files are gone there is
nothing left of it, so it goes whole through `deletePostCascade` — the same
cascade as `deletePost` — taking its comments and likes. Posts with words still
survive as "Deleted account". The purge also unsets `attachments` beside
`media`, and sweeps `posts/{userId}/`.

**Refusals carry a `reason`.** A new top-level field on the error body, not
inside `details`, which the global handler already fills with zod's issues.
Every refusal keeps the code it had, so an installed build shows what it
showed before.

**Deploy order.** From the hardening PR on, every API refused an `asks` field
outright rather than letting zod strip it, so a rollback, a blue-green overlap
or a stale machine turns a moment into a loud failure, never into a correction
request its author did not make. APIs deploy before the client that sends
`asks`; if one is ever reverted under a live client, revert the client first.

## The feed is one timeline, ranked for the reader

_27 September 2026._ With asks optional (see the entry above), two sections
stopped making sense: a moment belongs in neither, and a post asking for both
belonged in both. New builds read `GET /feed/timeline` — every post in one
list, most relevant to the person reading it first. `GET /feed?kind=` stays
exactly as it was for installed builds.

**What "relevant" means.** A post scores a base weight, plus more if its author
is somebody you follow or have talked to (`audience`), if it is in a language
you are learning (`peer`), and — decaying over a week rather than a day and a
half — if it asks for help nobody has given yet, in a language you speak
natively, and you can give it (`needsYou`). The weights and half-lives are
config (`FEED_RANK*` in `packages/shared`); the formula is pure, in
`modules/feed/timelineRank.ts`.

- **Likes and comments are never inputs**, nor presence, nor paid tier. The
  entries on likes and comments above are restated, not relaxed: a ranking
  that counts chatter becomes a popularity contest, presence would leak
  `hideOnlineStatus`, and paying buys no reach.
- **Following is a weight, not a band.** The "people you follow first" rule is
  reversed for the timeline: a fresh open question in your native language can
  outrank a friend's day-old photo. It is kept for the sections.
- **Language only rewards exchange.** A post you can learn from, or an ask you
  can answer. A moment in your own native language gets no bonus — that is
  familiarity, not exchange (the lesson of the one-sided-match entry).
- **Asks still drain.** `needsYou` counts only an ask with no answer yet, per
  ask, so a post asking for both keeps pulling natives while either half is
  open, and drops for everybody once both are answered. The slower decay is
  what keeps a question unanswered for three days above a friend's photo from
  yesterday — with one decay it fell below, and the queue stopped draining.
- **Nobody fills the top.** Each older post by the same author in the window
  counts half the one before it.
- **Guests and unverified readers** get no `needsYou`: they cannot act on it.
- **Your own post** stays on top for an hour, where the app put it when you
  pressed Post, then ranks on the base weight alone.
- **No hourly jitter** in this version; decay already moves the top every hour.

**The window, not the collection.** The score is not a field, so no index can
sort by it — the objection that has always stopped an in-memory sort. Page one
reads the newest `FEED_TIMELINE_WINDOW` (200) posts on `recent`, projected to
the eight fields ranking reads, and pins three things in the cursor: the `now`
the scores decayed against, and the newest and oldest `(createdAt, _id)` it
read. Every later page re-reads exactly that range and ranks it again, so the
order is identical; a post written since cannot enter, and a delete, hide or
block only removes itself. Below the window the feed continues in plain
recency, in the same response, so it never ends early. The assumption that 200
posts cover more than an open ask's half-life is logged on every page one; the
follow-up if it stops holding is a second small read of open asks, not a
bigger window.

**A keyset, not an offset.** The cursor carries the last key served — tier,
integer score, `createdAt`, `_id` — so a count changing between pages moves
only that card. Cursors are versioned: `tl<FEED_RANK_VERSION>.`, and any change
to a weight or the formula bumps it. A cursor from another version is a 400
with `reason: 'stale_cursor'` and the client starts from page one — which is
what a persisted page from an older build needs, too. The `tl` prefix can never
be read as a section cursor (`[f.]<count>.…`) or the other way round. This
amends the cursor-by-shape entry.

**No new index.** The window, the pinned range and the tail are bounded scans
of `recent`; the page's own documents are fetched by `_id` with the filters
applied again; the daily cap counts on `author`. `kind_needs_correction` and
`kind_answer_queue` stay for installed builds. A later ask-led band would get
a new name, never a wider key on a live index.

**Cost.** A window page is about a dozen reads, in one client round trip: the
reader's blocks, follows, conversations and profile in parallel, the window,
the page, and hydration — which only asks the correction and answer summaries
about posts whose count is above zero. Caching the reader across pages was
rejected: a new block would stay stale for the life of the cache.

## Voice notes are written out on a machine of ours

"Show text" under a voice note could have been a call to a cloud speech API —
Google, Deepgram, OpenAI's hosted Whisper — in a day's work and with better
accuracy on a good day. It is faster-whisper instead, inside the voice service
on the private Fly app we already run, for three reasons in order of weight.

**A voice note is the most private thing in a thread.** It is somebody's
voice, saying something to one other person. Storing it in our bucket is the
promise the app already makes; sending it to a third party to be listened to
is a different promise, one the privacy forms would have to declare and one a
person recording to a friend has not agreed to. Translation does send text
out, and that was argued for on the grounds that no one can host a translator
for a hundred languages — Whisper is exactly the model that can be hosted.

**The meter is ours, the way it became ours for readings.** A hosted API bills
per second of audio, and a two-minute note is the unit people send; the
readings story (_…and came back, self-hosted_, above) is the precedent for
turning a bill into a `[[vm]]` line on a machine that sleeps. The ceiling is
still a number in `PLAN_LIMITS`, `transcriptsPerDay`, finite on every tier and
lower than the readings beside it because one transcript is several readings'
worth of CPU. It is not a paywall and a refusal is a plain alert.

**The licence is clean all the way down**: faster-whisper, the Whisper weights
and Systran's CTranslate2 conversion are all MIT, and the image downloads a
pinned revision of that conversion. `small` in int8 on the CPU, because it is
the largest multilingual size that fits beside Kokoro and the first that is
honestly useful beyond English — a wrong word is worse in the language
somebody is learning than in their own, and that is where `base` fails.

**It lives in the voice service, not beside it.** The first version was
`apps/stt`, a Fly app of its own on the voice service's pattern, and it never
ran: its deploy failed on a merge because the app and its deploy token did not
exist yet, and creating them was six manual steps for a feature used a few
times an hour. Folding it into `apps/tts` removed all of them — the machine
is already paid for, already private, already asleep between requests, and
already deployed by `deploy-tts.yml` on every merge — and one `TTS_URL` now
turns on both directions. What that cost is a bigger machine: Kokoro, a full
Piper cache and Whisper reading a long note peak above 2 GB together, so the
voice service went from `shared-cpu-2x`/2 GB to `shared-cpu-4x`/3 GB (its
`fly.toml` has the measurement), a cent an hour more while awake and nothing
while asleep. It is also past the 2 GB Fly recommends for suspending, which
makes its snapshot slower to write and read back; the alternative was a
machine that runs out of memory on the longest notes. What was kept apart is
the waiting: Whisper has a lock of its own, so a two-minute note never holds
up a one-sentence reading, and it is loaded by the first transcription rather
than at boot, so a cold start for a reading is no slower than it was.

Two shapes follow from what a language exchange knows that Whisper does not.
**The two people's languages go with the note** as candidates, and the service
picks the likeliest of those rather than of Whisper's hundred: a slow, careful
sentence from a learner is exactly what open detection mistakes for English,
and the text that follows is then English too. And **the words are kept on the
attachment**, not in a cache keyed by hash: they describe that one recording,
both people are entitled to them, and whoever asks first pays the one unit.
They are still shown only on request — somebody practising their listening has
not asked to read the answer.

## "Send later" is the server's job, and it asks again at send time

A long press on send offers "In their morning" and "Pick a time". The message
waits in `scheduledMessages` and a one-minute pass sends it
(`modules/chat/scheduledSender.ts`). The phone could have held it and sent it
itself, and that was the rejected version: a phone asleep, offline or
uninstalled at 09:00 sends nothing, and the person who scheduled it has no way
to know. The server is awake at nine.

**Their morning is worked out on the server**, from the timezone the partner's
public profile shows. "Hide my city" withholds that zone (see
`toPublicProfile`), and the option is not offered then: a server that
answered "their morning" anyway would be telling the sender the one thing the
setting exists to hide.

**Everything is checked again when it goes.** A row is claimed from `pending`
to `sending` with one `findOneAndUpdate`, so two machines cannot both take it,
and then sent through `sendTextMessage` and `fanOutMessage` — the functions
every live text send uses. A block placed overnight, a partner suspended or
deleted since, the sender's own suspension: each refuses the scheduled message
exactly as it would refuse one typed at nine, and the row turns `failed` with
the refusal's code, drawn under the thread until its author dismisses it. A
check made only when the message was written would have let the scheduler
deliver to somebody who had since blocked the sender.

**Sent once.** The message carries `clientId: scheduled:<rowId>`, so
`sender_client_id_unique` refuses a second copy even if a claim dies between
writing the message and recording it; the stale claim is retried once, finds
the message already there, and records it without announcing it again.

Text only, in an existing conversation: the first message of a thread spends
the initiation quota and an attachment spends storage, and neither should be
charged at a time the sender is not there to see it.

## A shared location is a card, rounded by the server, and behind the media lock

The `+` menu can send where you are, once — not a live location. The bubble
is a card: a pin, the place's name, and "Open in Maps".

**It shipped without a map image.** A tile needs a map provider, an API key
and, for a native map view, a new native module — which is a store release
rather than an update over the air. The name is resolved by the sender's phone
at send time (`reverseGeocodeAsync`), and "Open in Maps" is an https link
Apple Maps or Google Maps catches. The web has no geocoder, and there the card
shows the coordinates instead.

**Then a native map went on top of the card**, because Behic wanted the
WhatsApp bubble and decided it should be a real map rather than a picture of
one. `expo-maps` (Apple Maps on iOS, Google Maps on Android) rather than
`react-native-maps`: it is versioned with the SDK like every other `expo-*`
module here, so `bundledNativeModules.json` names its version and it moves
with an SDK upgrade instead of on its own release train — and every native
version bump is a fingerprint change that cuts off over-the-air updates
(`release-runbook.md`). What that gives up is Android's lite mode; the map is
instead a fixed-size view with every control off and `pointerEvents: 'none'`,
so it cannot pan under the list's scroll or the swipe-to-reply, and a tap on it
is the same link as "Open in Maps". **Approximate is a translucent circle one
grid step wide and no pin**: the stored point is a grid point the sender may
be half a kilometre from, and a pin on it would claim the precision the
rounding removed.

**The map is optional at runtime, not only at build time.**
`LocationMapPreview` asks for the native module by name
(`requireOptionalNativeModule`) and requires `expo-maps` only after the answer
is yes, since the package throws on import where the module is missing; the
decision is `canShowMapPreview`, tested. iOS below 17 cannot draw it, and an
Android build without `GOOGLE_MAPS_ANDROID_API_KEY` would crash when the SDK
starts, so it learns about the key from `extra.googleMapsAndroid`. In every
one of those cases, and on the web, the bubble is the card it was before.
The fingerprint keeps this bundle away from store builds without the module;
the guard is for the builds it does not cover — an older development client —
and for the day it fails.

**Approximate is rounded on the server.** The sheet offers approximate first
and exact second, and says what exact gives away. An approximate point is put
on the ~1 km grid discovery already stores (`coarsen`) by `sendLocation`,
whatever the client sent: a card that says "approximate area" over somebody's
front door is the one failure this feature cannot have, and a client that
forgot to round — or chose not to — would produce exactly that. The client
also names only the area for an approximate place, because a street name on
that card would undo the rounding. Exact is stored as sent; the person chose
it on a sheet that said so.

**The media lock applies**, although nothing is uploaded. The lock
(`MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES`) exists so that a stranger's first
move cannot be something nobody agreed to receive, and "here is where I am" is
that as much as a photograph is. There is no media quota: no bytes are stored.
A withdrawn location and a purged account's locations are removed from the
row, not only hidden, and the chat list and push say `📍 Location`, never the
place.

## Comments get one level of replies

_27 September 2026._

A comment can now be answered, and the answer can be answered, but the thread
never gets deeper than one level. A reply to a reply is filed under the same
first comment (`parentId` is always the **root**), carries `replyToAuthorId`,
and the client starts it with `@name`. That is what Instagram and HelloTalk do,
and for the same two reasons: a tree three levels deep does not read on a
phone, and one level is one indexed range per thread
(`post_parent_created_id`, a new name beside `post_created_id` rather than a
re-key of it). The server resolves any comment id to its root, so a client
never has to.

_Comments pay nothing, cannot be liked and are never a sort key._ Everything in
_Comments pay nothing, and cannot be liked_ stands, replies included. A reply
is a comment: no award, no streak, no like target, no unique index, and it
counts in `commentCount`, which nothing sorts by.

_Installed builds keep their flat list._ `GET /posts/:id/comments` without
`threaded` answers exactly what it always did — every comment oldest first,
replies included and merely unindented — and a comment nobody answered
serialises to the same four fields. `?threaded=1` is the new shape: roots with
`replyCount` and the first `COMMENT_REPLY_PREVIEW` replies, the rest behind
`GET /posts/:id/comments/:commentId/replies`.

_A deleted root with replies becomes a tombstone._ Its words are unset and the
row stays, so the replies keep something to answer; the threaded read draws it
as "Comment removed", the flat list leaves it out (on an old build a deleted
comment has only ever vanished), and it is swept with its last reply. The
account purge follows the same rule: comments still go with the account,
except a root other people answered, which is tombstoned and renders as
"Deleted account".

_A comment can be reported and hidden._ `reportSchema.commentId` must name the
reported person's own comment, and the report stores no `postId` beside it —
otherwise the review page would offer "Hide this post" against somebody who was
never reported. `hide_comment` / `unhide_comment` sit beside the post pair, are
just as reversible, and a hidden root with replies draws as removed like a
tombstone.

_Replies are push-only for now, and that was measured, not assumed._ The inbox
kind `commentReply` exists, but the 2.7 store build renders the notification
centre through a `switch` with no `default` and reads `copy.key` off the
answer; a kind it does not know throws inside the list's render, and there is
no error boundary to catch it. One such row in somebody's first page would take
the screen — and with it the app — down. The push is safe on that build: its
data says `social` with a `postId`, which it already opens. So
`COMMENT_REPLY_INBOX_ROWS` in `routes/feed.ts` stays `false` until the builds
that cannot draw the row are gone, and the post's author keeps the
`postComment` row they always got. Nobody is told twice about one comment: a
post author who is also in the thread gets the reply push instead of the
comment push, never both. `postComment` was not reused for the others because
it says "commented on your post", which is false for them.

_27 September 2026, later: the rows are on, behind a declaration._ Waiting for
the 2.7 build to be gone was waiting for something that does not happen: the
OTA reaches a 2.7 binary only once it has been opened and restarted, and never
reaches an older one, whose fingerprint it does not match. The version header
cannot tell them apart either — it names the binary, not the JavaScript inside
it. So the client now says what it can draw. Every request carries
`x-inbox-kinds` (`INBOX_KINDS_HEADER`), a comma-separated list of the kinds the
build was compiled with, and the socket carries the same list as
`auth.inboxKinds`. A client that says nothing is treated as 2.7 and is sent
only `INBOX_KINDS_V2_7`, the eight kinds every build since the centre has
drawn, written down once in `packages/shared` and never to be added to. Every
read path takes the list: the page, its grouping, the bell's count, a
single-row read (a row of a kind you were never shown reads nothing) and
"Mark all read" (which leaves the kinds you cannot see unread, for the build
that can). `notification:new` goes to a room per kind, `inboxRoom`, which a
socket joins only for the kinds it declared, and `notification:read` goes to
the rooms of the kinds the read touched. `COMMENT_REPLY_INBOX_ROWS` is gone and
`commentReply` rows are written for everybody in the thread, the post's author
included. The price is on the old builds and it is a missing row, not a crash:
a post author on 2.7 who is in the thread gets the reply push and no row, where
the flag had given them a `postComment` one. The client got the net the old one
lacked as well — every `switch` over the kind has a `never`-typed `default`,
malformed rows are dropped before the list sees them, and each row renders
inside `RowBoundary` — so the next kind needs only its entry in
`IN_APP_NOTIFICATION_KINDS`.

## A correction pays once per message, and never for your own

_28 September 2026._ `sendCorrection` checked only that its target was in the
same conversation, and `awardForSend` filed the ten tokens under the
correction's own `_id`, so every correction minted a fresh `refId`. A
correction of your own message paid, and so did every repeat of one, into the
week, month and year buckets the leaderboards rank — limited only by the
socket's rate limit. The app offers Correct only on the other person's text,
which guarded nothing: the socket takes any message id in the thread. Found
while planning a monthly leaderboard contest, which is exactly what a farm like
that would decide.

**Your own message is refused** — `VALIDATION_FAILED`, before anything is
written: no message, no `correctedAt` locking the sentence against its author's
edits, no pool count, nothing for `countCorrectionsWritten` to put towards a
badge. It is the rule `correctPost` holds for a post, for the reason given
there: correcting your own sentence is not teaching. The website's line was
already "Correct someone else's sentence". Accepting it and paying zero was the
other option and the worse one, because an accepted self-correction would still
count as teaching everywhere that counts corrections.

**A repeat is sent, and pays nothing.** The award's `refId` is now
`msgcorr:<targetMessageId>`, so the ledger's `{userId, kind, refId}` unique
index is the rule "paid once per message per person" — the design `postcorr:`
and `pron:` already use, and race-proof for their reason: a burst of repeats is
answered by the index, not by a read. Repeats are not refused. "Corrections are
unlimited on every plan" is a published claim, `correctPart` exists to correct a
long message a sentence at a time, and a test sends fifty corrections of one
message from a free account. The price is that a second sentence of the same
message earns nothing — the bargain a post strikes too, where a second
correction is not even accepted. No `TOKEN_RULES` number moved, so the website,
token.langx.io and the GitBook pages stay as they are.

**The daily pool is untouched.** Its term is "corrections you wrote today" in
the published formula, and deciding that a repeat should not count there is a
change to the pool, not to this award.

**Rows written before this keep their old key**, the correction's own id, so a
message corrected before the deploy can pay its corrector once more. No
backfill this time: that is one payment per pair that already existed, once,
and not worth a second in-place rewrite of a ledger whose rule is append-only.

## "Why are you leaving?" is asked, kept without a name, and never in the way

_28 September 2026._ The delete-account screen now opens on one question — a
single choice from `ACCOUNT_DELETION_REASONS` and an optional note of up to
`ACCOUNT_DELETION_NOTE_MAX` characters — before the handle step, which is
unchanged.

**Optional, all the way down.** "Continue" needs nothing picked, "Skip" sits
right under it, the request carries nothing when it is skipped, and both routes accept a body
without either field — every build already in people's hands sends exactly
that. Deletion is a right the stores require to be reachable; a question that
had to be answered first would be a toll on it, and an answer given to get
past a form is worth less than none.

**Anonymous, and anonymous at the moment it matters.** The row in
`accountDeletionFeedback` has no user id, handle, email, country or language:
the reason, the note, the plan, whole 30-day months of account age, and the
_day_ it was written — a day, not an instant, because `analyticsDeletions` is
written in the same purge keyed by the user id, and a shared millisecond is a
join. The screen asks people to leave names out of the note, and says their
answer is kept with nothing linking it back to them.

**Held on the profile until the purge, not written at the request.** During
the 30 days the answer is `profiles.deletionFeedback`, one more field of an
account that still exists, and `cancelDeletion` removes it with `deletedAt`.
Written straight away, it would count people who changed their mind as people
who left, and for a month its date would match `deletedAt` on a profile that
was still there. The purge writes the anonymous row in the same `Promise.all`
that deletes the profile. The cost is that the panel's numbers run a grace
period behind: "last 30 days" means purged in the last 30 days. The plan is
the one exception taken at request time, because a subscription can lapse
during the grace period and "a paying member left" is the fact worth keeping.
On the emailed path the answer rides on the `deletionTokens` row, since the
page the link opens belongs to the API and nothing else carries it there; the
row is gone once spent or expired.

**It never blocks the deletion.** `recordDeletionFeedback` swallows its own
failure and logs it without an id. Losing an opinion is a shame; stranding the
purge it rides in is a broken promise.

The operator panel's system screen counts rows per reason over 30 and 90 days,
every reason listed with its zeroes. Notes are not shown there; reading them is
a database query, which is where it should stay until there are enough to need
more.

## One plan: Pro

> **Amended 18 October 2026 — see _The welcome pack waits for a purchase or a store's free week_ below.**
>
> **Amended 21 October 2026 — see _The yearly price ends in 9.99_ below.** The
> US yearly is $79.99, and the yearly rule is no longer `.99 × 12 + 0.11` for
> USD, EUR and GBP.

Two paid plans confused people: Fluent (`pro`) and Polyglot (`pro_plus`) read
as two products to choose between, and every large competitor sells one. On
28 September 2026 they became one plan, **Pro**, holding everything Polyglot
held, at Fluent's price — $9.99 a month or $83.99 a year in the US, with a free
week on both. Nobody's price went up; Polyglot's came down. The `.99 × 12 +
0.11` yearly rule above still holds.

**`pro_plus` cannot be deleted, so it is read, not trusted.** A RevenueCat
entitlement id cannot be renamed or retired while anyone holds it, so
`pro_plus` keeps arriving from renewing Polyglot subscriptions and from the v1
lifetime gifts granted as Polyglot. `ENTITLEMENT_TIERS` maps it to `pro`. And
nothing ever validated a stored tier: `PLAN_LIMITS[tier]` on an unknown tier
is `undefined` and the request a 500. So stored fields are typed
`StoredPlanTier` and read through `normalizePlanTier` / `effectivePlanTier`
(`pro_plus` → `pro`, anything unknown → `free`), and
`scripts/merge-pro-tiers.ts` rewrites the rows once the API is live
everywhere. Mongo queries accept both spellings until then.

**The entitlement kept is the one that ends last.** `getEntitlement` used to
try `pro_plus` before `pro`. With one plan behind both ids that is wrong: a
cancelled Polyglot week beside a fresh Pro year stored the week, and the
account fell to free with a paid year left. Now a lifetime beats any date, the
later date beats the earlier, and on a tie the paid one beats a grant.

**A timed promotional grant is reported as the store `gift`.** Every paywall
already released reads `promotional` as "for life", and would tell somebody
given a month that it was theirs forever. `promotional` is kept for lifetimes
only; a gift has no period and does not renew, and `planChangeFor` lets it be
subscribed on top of.

**Old apps are told `pro_plus`.** Apps up to 2.8 — and 2.7/2.8 until an update
lands — unlock features off their **own** profile's `entitlement.tier`, and to
them `pro` is Fluent: a Pro subscriber would see half the plan locked behind
"Upgrade to Polyglot". They also write any profile-shaped response into their
`me` cache. So every route that returns the caller's own profile goes through
`toOwnProfileWire`, which writes `pro_plus` for any paid tier and for
`restoredFromV1.lifetimeGranted`; a route test walks all of them. Everything
else — public profiles, discovery, admin — carries the canonical `pro`. No
header negotiation: a new app has to accept `pro_plus` anyway, from its own
persisted cache. **Removal:** when `stats.appVersion` shows no build older than
the first one with this JS (probably 2.9), raise `minVersion` past them and
delete `toOwnProfileWire`.

**The Boosted strip lost its tier band and its chip.** Polyglot used to lead
Fluent in every order; now the readiness band and the rotation decide. The
card's FLUENT/POLYGLOT chip is gone rather than turned into PRO — the ring
already marks the card — and the name carries the age instead, through a key
because Arabic's comma is not ours. The server keeps sending `tier` (always
`pro`) because old apps draw their chip from it.

**Media and photos are fair use, the assistant is flat.** 500 attachments a day
and ten photos on every tier; the refusal is a plain alert, never the paywall.
The @langx assistant's per-tier allowance (5/10/15) was priced against two paid
plans and is now `OFFICIAL_ASSISTANT.maxRepliesPerDay` for everybody.

**The referral top-up waits for money.** It was paid on any free → paid edge
and on every `INITIAL_PURCHASE`, and both include a free week cancelled on day
six and a promotional grant nobody paid for. Now it is paid when the
entitlement is a paid tier in a real store with `periodType: 'normal'`
(`isPaidPurchase`), from both the webhook and `/billing/refresh`, idempotently —
so the `RENEWAL` that turns a trial into a charged month is what pays.

**The yearly card says "N months free", computed.** `floor(12 − yearly ÷
monthly)` from the store's two prices, never written down; every storefront is
3.3–3.6 today, so it reads "3 months free", and below one month it falls back
to the percentage. The trial reads in weeks when it is whole weeks.

**The welcome pack is Polyglot's.** `welcomePackAt` keeps both keys and either
means "given" — rewriting them would hand an ex-Polyglot the pack and two
freezes again. An ex-Fluent subscriber is given the missing cosmetics once, by
the merge script, without freezes.

**The loyalty ladder is one rung.** The p99 v1 wallets were given lifetime
Polyglot, the p90 lifetime Fluent; both are lifetime Pro now, so the table is
one rung at 9,136.

This supersedes _A third tier, and the four things two tiers were hiding_,
_Pro+ products grant the `pro` entitlement too_, _The plans are Fluent and
Polyglot, and three things moved_ and _Fluent to Polyglot: the store swaps the
plan, the paywall says what will happen_.

## The welcome pack waits for a purchase or a store's free week

**18 October 2026.** The pack — the frames, the title and two streak freezes —
was handed over by `refreshEntitlement` to any tier but free. Every gift of
Pro passes through that refresh, so a streak's week, an operator's month, a
gift code, three invitees' month and the v1 lifetime gift each came with the
pack as well. Nobody decided that; it fell out of "Pro is Pro". It mattered
the moment a gift could reach every new account (_The Pro Week: a week of Pro
at sign-up, behind a switch_): two freezes are a thing tokens buy, and a week
of Pro that also stocked the wallet would have been a second gift, and a
shortcut on the streak the Pro Week's second week is earned by.

Now the pack goes with an entitlement bought in a store — a subscription, a
lifetime, or a store's free week — and never with a grant (`earnsWelcomePack`).
The test is the store, not `periodType`: RevenueCat labels a lifetime purchase
with no period at all, and every store row is either paid or a free week. A
free week counts because starting one is a purchase decision with a card
behind it; the pack is still never taken back, so a trial cancelled on day six
keeps it, as before. `isPayingStore` is the one list of stores, shared with the
referral top-up, so the two cannot come to disagree about what a store is.

**What changes for people on a gift today:** nothing they already have — the
pack is never taken back. Somebody whose first Pro is a gift no longer gets
the pack with it; they get it if they later start a subscription or a free
week, once, as anybody does.

## The paywall sells the free week

> **Amended 18 October 2026 — see _The trial reminder is a billing notice, not a nudge_ below.**
> **Amended 16 October 2026 — see _The paywall leads with what it charges_ below.**
> **Amended 18 October 2026 — see _The paywall in v3: a reason per road, then the table_ below.**

With one plan the paywall has one question left — yearly or monthly — so the
page was rebuilt around the thing that actually lowers the bar: a week free.
When the store offers the trial, the headline is "Try Pro free for a week", the
button is "Start your free week", and a three-step timeline says what happens
after the tap. When it does not (`ineligibleForTrial`, a plan already had), all
trial wording disappears and the button reads "Subscribe".

**The timeline has no reminder step.** The pattern everybody copies is "Today →
Day 5: we remind you → Day 7: billing". The only reminder this app sends is
promotion nudge 5, which reaches people who switched marketing mail on _and_
already cancelled, so "we'll remind you" would be the one sentence on the page
that is false for most readers. The middle step says instead that cancelling at
least a day before the charge costs nothing — true on both stores, which want
the cancellation a day ahead. If a transactional trial-ending reminder ever
exists, it earns the step back.

**Dates, not day numbers.** "5 October: your plan starts" is checked against
the reader's calendar; "Day 7" leaves them to count, and to wonder whether
today was day 0 or day 1.

**Two cards, not a segmented control.** Both quote a month on the right —
`$6.99` beside `$9.99` is the whole argument for the year — with the actual
charge underneath in the store's words, and "3 months free" on the yearly card.
That replaces the struck-through monthly price under the yearly one (_A yearly
price is a `.99` month times twelve_): the monthly card itself is now the
comparison. Yearly is picked on open.

**Four benefits, then "And N more".** Twelve rows of equal weight pushed the
price below the fold and nobody read to the end. The four lead rows are what a
free account runs into; opened from a locked feature, that feature takes the
first row. The full list is one tap away, since it is where `nearby` says what
it costs and `copilot` says it is not shipped yet.

**The trial terms sit on the button.** One line directly above it — "1 week
free, then $83.99 a year · Cancel anytime", or the renewal price without a
trial — so guideline 3.1.2's "terms next to the purchase" does not depend on
anybody scrolling to the small print. On iOS the footer also links Apple's
standard EULA, which is what App Store subscriptions here are sold under.

**Motion is one entrance and one spring.** The blocks fade and rise 8pt,
staggered 60ms, once the store has answered (at most a second), so the page
never arrives with one headline and swaps to another. The picked card's radio
dot springs, with a selection haptic; nothing else moves, and with reduced
motion nothing moves at all. No native module was added, so it ships over the
air.

## The trial reminder is a billing notice, not a nudge

_18 October 2026._ Decided on 16 October as D7 of the redesign. The entry above
gave the timeline no reminder step because "the only reminder this app sends
is promotion nudge 5", which reached people who had switched marketing mail on
_and_ already cancelled, and said a transactional reminder would earn the step
back. This is that reminder (`modules/billing/trialEnding.ts`), and it changes
who hears what about a trial ending.

**It is the third billing notice, so it has no switch.** Beside "your payment
did not go through" and "your plan has ended", and on the same terms: it is
about somebody's money, so no preference is read, the marketing week and the
evening digest do not hold it back, and a sixteen-year-old is told exactly as
an adult is — those two letters have no age rule either, because the store
charges a minor's subscription like anybody's. What it may say is what rule 22
allows the Billing class: the date, the plan, and how to cancel in the store
that sold it, with one button to the plan screen and nothing that sells.

**It names no amount.** The brief asked for the store's billed amount and
period, from data the server already holds, and there is none: RevenueCat
reports the start of a free trial at a price of zero (checked against its
webhook and customer-record reference), and no field of ours keeps a price.
Inventing one, or writing the price list into the copy, would be the one false
sentence in a letter whose job is to prevent a surprise. So it says the store
will charge for the plan they chose at the price it showed them, and points at
the store's subscription page, which shows the figure. The way to print it is
for the app to send the store's price string with the purchase; that is a
client change after the paywall work in flight lands, and Behic's call.

**Two days ahead, on the reader's calendar.** `TRIAL_REMINDER_DAYS_BEFORE` and
`trialReminderDay` live in `packages/shared` so the paywall and the pass
compute the same date: the trial's last day where the reader lives, less two,
at the first tick in waking hours. Two days leaves a whole day to act where
Apple takes the payment a day early. A calendar day rather than forty-eight
hours, because a promise the paywall prints as a date has to be kept as a
date. A trial seen late is told at the next waking tick; one that has ended is
not told at all. It claims `billing.trialEnding` on the UTC day the trial ends,
once per trial.

**Promotion nudge 5 stops writing to trialists.** Everybody it could match is
in a trial, holds Pro, and per rule 10 is sold nothing; its "Keep my plan"
button was a sale to somebody who already has the plan. With the reminder on,
the nudge matches nobody, and somebody who cancelled during the trial hears
nothing until the plan-ended letter, then the win-back a week later under
their promotions consent.

**The paywall may say "We'll remind you" only to somebody it can reach.**
`GET /me/quota` carries `trialReminder`: the switch is on, and there is a push
device that registered with permission and was not silenced on the phone, or
a verified address `emailSuppressions` does not list. Additive, so a build
that does not read it draws what it draws today. The step itself is drawn by
the paywall, after the paywall PR in flight merges.

**It ships off.** `flags.trialEndingReminder` starts false: on, it sends mail
and a push to people who never had either, and it retires a nudge, so turning
it on is a decision rather than a side effect of a merge. Off, nothing about a
trial changes.

## The paywall leads with what it charges

> **Amended 18 October 2026 — see _The paywall in v3: a reason per road, then the table_ below.**

**16 October 2026.** This reverses _Two cards, not a segmented control_ in the
entry above, and the reason it gave: both cards quoted a month on the right,
because "`$6.99` beside `$9.99` is the whole argument for the year", with the
actual charge underneath in small muted type. That is the layout both stores
name. Apple's subscription guidance wants the billed amount to be the most
prominent pricing element on the screen, with anything calculated from it — a
month's worth of a year — subordinate in position and size; Google Play's
subscription policy lists an annual subscription priced most prominently in
monthly terms as a violation. This app has been rejected under guideline 3.1.2
before. A comparison that wins the argument and fails the review sells nothing.

**Each card leads with what will be charged.** The figure on the end is the
store's own price for the period — `$83.99`, with "a year" under it in full ink
— at the size and weight the month used to have. The month a year works out to
moves under the title as the muted line, and "3 months free" moves from the
card's top edge, where it sat above the price, to a small badge after that
line, which wraps onto a line of its own under the month when the card is
narrow — on a phone, always. Both are still computed from the store's two
prices (`planSaving.ts`, `perMonthPrice.ts`), and every price is still the
store's string. `planPrice.ts` is the one place that decides which figure
leads, and its test pins it to the charge. The monthly card keeps "Billed
monthly" under its title, so both cards still read title, then the quiet line;
on the yearly card the badge sits under that line on a phone.

**The terms line sets the charge strong.** "1 week free, then **$83.99 a year**
· Cancel anytime" keeps its order — the trial, then what follows it — but the
price and its period are the only words in it set in full ink and bold. The
values are marked inside the translated sentence (`emphasis.ts`) rather than
translated as fragments either side of them, because Turkish puts the period
first.

**The button carries no figure.** It names what the tap does — "Start your free
week" where the store offers a free week this person can still have,
"Subscribe" otherwise — and the line directly above it says what that costs.

**The free week leaves the headline.** At title size the headline is the
largest type on the page, and "Try Pro free for a week" is a price claim — a
week for nothing — so leading with it outranked the charge on every card. The
headline is now "Go further with Pro" for everybody who can buy, and the same
words about the free week sit directly under it, one size down, wherever the
store offers a free week this person can still have. The button and the terms
line still say it, and it stays above the fold. The alternative was the
trial-led headline with only the cards and the terms line changed; it leaves
the largest words on the screen a price claim, which is what both stores'
rules are about.

Unchanged: the two cards, yearly picked on open, the dated timeline, the trial's
terms in one line directly above the button, Restore, Terms, Privacy and the iOS
EULA, and the X that closes the screen in one tap.

## The paywall in v3: a reason per road, then the table

**18 October 2026.** The paywall is the first screen to move onto the v3 look
(_The redesign is v3: A's structure, B's look_), and the move changes five
things the two entries above recorded.

**The yearly card's computed figures are one coloured badge.** Behic's call on
16 October, from the drawings: the charge and its period — "$83.99 a year" —
stay the biggest, heaviest, full-ink price on the card, at headline size, and
what a year comes to a month and the months it gives away sit under it as one
mint badge, "$6.99 a month · 3 months free", at the small label size. Colour is
how the badge is found; size and position still rank it below the charge, which
is what both stores' rules are about. This replaces the muted month line with a
separate saving badge after it. The monthly card loses "Billed monthly": its
price already says "a month". `planPrice.ts` still decides which figure leads,
and its test still pins it to the charge.

**A reason per road instead of four rows for everybody.** The page now knows why
it opened (`paywallRoad`): the new-chat allowance ran out, a locked capability
was tapped, or nothing — the profile, Settings, an @langx card, a link. A gate
leads with three rows, the refused feature first, and the headline names what
that person was trying to do: "Meet as many English speakers as you like" (their
first learning language) when the chats ran out, "See who viewed your profile"
from the viewer list, "Find exactly who you're looking for" from filters, with
the locked filters drawn as chips. With no gate the headline stays "Go further
with Pro" and a Free and Pro table takes the rows' place: five rows, then the
rest behind "And N more", every cell read off `PLAN_LIMITS` by `compareRows`, so
a limit changed in `packages/shared` changes the table and nothing else has to.
A feature that has not shipped reads "Soon" in the Pro column, never a tick. On
a gate the whole table follows the plans.

**The spent allowance says when the next chat opens, from the server.** The
composer passes the refusal's `retryAt` to `openPaywall`, and the screen says
"The next one opens at 14:20" — or "tomorrow at", because the window is a
rolling day. A plain time and no countdown: a ticking clock on a sales screen is
pressure, and the line is there to say the wait is short. "Continue free" sits
under the purchase on this road, at the same size, as it does at the end of
onboarding: replying is still free, and going back to it has to be as easy as
paying. The viewer list's road says how many people looked in the last week only
at or above `PAYWALL_RULES.viewerCountMin`; under it the plain "is part of Pro"
line stands. The count is the one the viewer list already shows that person,
read from its cache, never an identity and never fetched again.

**The free promise is pinned beside the button.** "Replies and corrections stay
free on every plan", in a correction's green, sits in the footer directly above
the terms line, so it is on screen at every window height and next to the plans
whatever scrolls. The free plan's promise belongs on the paywall's first
screen, next to the plans, and a block that scrolls with the page cannot be
there on every phone. It replaces the lead line under the headline, which had
been kept on short screens for the same reason.

**Restore moves to the row under the button**, beside Terms, Privacy and the
iOS EULA, and the header keeps the X and the plan's mark. The gift-code link
moves from under the button to the foot of the page.

Nunito Black, which the v3 title uses, is loaded by the paywall itself rather
than at the root: the root's `useFonts` holds every cold start's splash, and
most launches never open this screen. The entrance already waits up to a second
for the store; it waits for the font under the same second, so the headline
never arrives in the platform face and swaps.

Unchanged: the charge leads every card; the free week is in the line under the
headline, not the headline (the trial-led headline stays the alternative Behic
can pick at merge); the button names what the tap does and carries no figure;
the trial's terms in one line directly above it, the charge set strong; yearly
picked on open; the dated timeline; the X closes in one tap and nothing
intercepts back or the swipe; nothing is sold to a paid or lifetime plan; every
event in _The paywall counts every way out_.

## The roads to Pro that are not a gate

**18 October 2026.** Four ways into the paywall that no refusal opens, each
with its own `source` in `PAYWALL_SOURCES` and one rule in `proRoads.ts`, whose
test walks every plan through every road: nothing is sold to an account that
already holds Pro, and nothing is sold before the viewer's own profile has
loaded, because until then every account reads as free.

**Settings and the app-icon picker get their own sources.** "See the plans" in
Settings → Subscription is `settings` and a tile in the app-icon picker is
`app_icon`; both were sent as `me`, so the Me card's numbers included them. The
row keeps its rule: the free plan's and a gift's, never a paid or lifetime
plan's — a gift ends on a date, and subscribing on top is how Pro carries on
after it, from a paywall the holder opens themselves. A search for the row from
Pro lands on the plan page, never on the paywall. An icon tile does nothing
until the profile has loaded, so a subscriber's tap never lands on a sale.

**The PRO badge on a profile opens "What's Pro?"** It was a mark nobody could
ask about. The sheet lists the paywall's comparison lead with its numbers from
`PLAN_LIMITS`, through the paywall's own copy so the two cannot describe Pro
differently, and the paywall's promise that replies and corrections stay free,
because a badge beside a name must not read as the price of talking to that
person. Only the end differs: a free account gets one button (`pro_badge`); an
account holding Pro — paid, gifted or lifetime — is told "Everything in Pro is
yours"; a guest, and an owner on their own page, get neither.

**The first reply waits until it has been answered.** `first_reply` was
declared and never sent. It is now a card at the foot of the thread — inline,
not a sheet, a toast or anything that takes focus — in a thread the viewer
opened, after the partner wrote back _and the viewer has answered them_. A
reply after a first hello is the moment this app exists for, and a card that
arrived with it would stand between somebody and their answer; one that waits
is read in the pause after. It says first that replies stay free, then that Pro
removes the daily limit on new chats. The ✕ closes it in one tap.

- **Once per account.** Written to the device when it is first drawn, keyed
  by account, so it does not come back whether it was closed, tapped or
  ignored. A second phone holds no copy of that flag, so the card is also tied
  to the account's first two-way thread: it shows only when no other thread in
  the chat list has both people in it, threads with official accounts aside. A
  second device can therefore only ever show it about the same reply. A flag on
  the server would make it strictly once; a write on the send path for one
  card was not worth it.
- **Only for a day after the answer** (`FIRST_REPLY_FRESH_MS`). Nothing else
  dates the moment, and the build that carries the card reaches accounts whose
  one short exchange happened months ago: opening that thread again is not a
  first reply, and "wrote back" would be old news. The same day bounds a
  reinstall or a second phone, which can draw the card again only within it.
- **Read, never fetched.** Whether another thread is two-way comes from the
  chat list's cache. A list that is not loaded, or not loaded to its end,
  leaves the card out — a road missed costs less than a sale to somebody it was
  never for. The thread's own history must be loaded to its start for the same
  reason.
- **Never for Pro, gifted Pro or a guest**, never with an official account or
  one that can no longer be written to.

The card has no event of its own; `paywall_viewed` with `first_reply` counts
its taps. What old builds see: nothing — the sources exist only in this JS, and
a link naming one reaches an older paywall as `gate`.

**Amended 20 October 2026: eight app icons are free, and only a Pro tile is a
road.** Behic asked for the picker to follow the v3 design with new icons, some
free and some Pro. There are now seventeen: eight free (Classic, Night, Split,
Contrast, Paper Cut, Running Stitch, Woven Reed, Linocut) and nine with Pro.
Contrast is free because an accessibility icon is never paid. `appIconTap` takes
the icon and checks `PRO_ICONS`: a free tile is chosen on any plan and does not
wait for the profile, since there is nothing to sell; a Pro tile keeps the
rules above. On the free plan, the v3 picker first opens a short sheet saying
what Pro includes, and its "See Pro" opens the paywall with `app_icon`. When
Pro ends, a Pro icon already on the home screen stays there: switching it back
would make the OS show a notice the person did not ask for. In the picker it
is still marked current but locked with its Pro tag, and tapping it opens the
sheet.
`KEEP_PRO_ICON_AFTER_PRO_ENDS` in `src/lib/appIconList.ts` flips this.
Behic confirmed on 21 October 2026 that the icon stays, so this is decided
rather than a default awaiting his call, and the constant stays `true`.

## Gift codes give time, not discounts

An operator can hand out a code — `UBER` on a partner's newsletter, a word on
a poster — and anybody can type it once under the paywall's button, "Have a
gift code?", for months of Pro. It is never a percentage off a price.

**Because one of the three stores cannot do the other thing.** Google Play has
no percent-off code for a subscription; App Store offer codes and a web coupon
would each work in their own store and nowhere else, so a code printed once
would mean three different things depending on the phone that read it. Months
of Pro granted by us work identically everywhere, need nothing from any store,
and are the gift mechanism the operator panel, the streak and the referral
rewards already use: a redemption becomes one `proGifts` row
(`code:<codeId>:<userId>`, `source: 'code'`), with the same stacking, the same
letter — whose first line names the code — and the same reminders before it
ends.

**Once per person is an index, the cap is a conditional increment.** The
redemption row is written first against a unique `{codeId, userId}`; then one
redemption is taken with `$inc` on a code whose filter still says one is left.
A claim that loses the last one removes only its own row, so a race on the
final redemption can never overshoot the cap or disturb anybody else's.

**Guessing is slow on purpose.** Ten attempts per person per rolling hour,
right or wrong, counted in a TTL'd `giftCodeAttempts`; the eleventh is refused
without the code being looked at. A lifetime holder and an official account
are refused, each with its own reason, and so is every other refusal
(`GIFT_CODE_REJECTED` with `reason`), because "used up" and "you already used
it" are different sentences.

## Corrections and the feed are two numbers

For a day, "feed" — posts plus corrections — replaced the correction count
everywhere a person's record was shown: the badge ladder, the Aurora frame's
5,000, the weekly chart, the pool screen, the recap, insight and the operator
panel. It was reverted the same day. A single sum said neither how much
somebody teaches nor how much they ask, and it moved thresholds that name
one act (a badge called "100 corrections", a frame earned by teaching) onto
a number that also counts the other.

What stayed is the split: the profile and the Me tab show **Corrections** and
**Feed** as two tiles. Corrections is `countCorrectionsWritten`, unchanged;
Feed is `countPostsByAuthor`, posts not hidden. Each tile opens its own tab of
the same list screen. Everything else counts corrections as it did before.

## Profile reviews are references, not ratings

Two people who have talked long enough can each write a short review on the
other's profile — text only, 30 to 500 characters — and the person it is about
can hide any of them. In the code they are `testimonials`: "review" already
names three other things here (a moderation review link, an Echo card that is
due, the store's rating sheet), and a fourth would make every search for the
word ambiguous.

**No stars, because the owner can hide.** An average over a set that its
subject curates only ever goes up; a score next to a hide button is a number
that means nothing and looks like it means something. What a profile shows is
the references its owner chose to keep, and it is presented as exactly that:
no score, and no count of the hidden ones.

**Each side has written fifty, and three days have passed.** The request was
"the 100th message", a total. A total is the hole the media lock closed on
4 September 2026 — one person can clear it alone — and here what it would open
is a public sentence about somebody who never answered. Counting each side
makes it take two. The three days slow the other shortcut: a hundred messages
in an hour between two accounts that want to praise each other. On
30 September 2026 this let 3 pairs, 5 people, write one. That empty start was
chosen with the numbers in front of us, and it is invisible: a profile with no
reviews draws no section at all. Both numbers are config in `packages/shared`.

**The lock is never shown.** The chat shows a card once it opens — "Review
Sofia" — and nothing before that: no countdown, no "12 more messages". A
counter turns a conversation into a grind towards it, and the threshold is the
app's business, not the reader's. The server does not even send the remaining
count.

**Hiding is not telling.** A hidden review disappears for everyone except its
author, who still sees their own as they wrote it. It is the blocking rule: the
person acted upon is not told, because telling them is what the act exists to
avoid. A moderator's removal is a separate field the owner cannot undo, and an
edit clears neither — otherwise editing would be the way to put a hidden review
back.

**Blocking hides reviews, it does not delete them.** They are filtered at read
time through `blockedUserIds`, in both directions, like every other list, and
unblocking brings them back.

**In the app only.** The signed-out `/<handle>` page leaves reviews out. A
review is signed with its author's name, and an indexable page would publish
the author further than they agreed to when they wrote it.

**No tokens.** Paying for praise makes praise the thing to farm.

**Names never take a suffix in Turkish.** "Sofia için yorum yaz", not
"Sofia'yı değerlendir": the case ending follows the name's last vowel, so a
template with one suffix is wrong for half the names it meets. The Turkish
strings are built around postpositions and pronouns for that reason.

## "Your Year" is the month's story over twelve months

The yearly recap is not a second feature. It is `GET /me/recap/year`, which
sums the same `dailyActivity` rows `recapForMonth` reads and takes tokens and
Echo reviews from the `year` rows those two ledgers already keep, played
through the same `RecapStory` and drawn on the same poster. The card asks for
`month: '2026'`: four digits mean a year, so the server reads the year's
numbers and the year becomes the headline instead of sitting beside the
kicker as well.

Only the calendar differs. 365 squares is no picture on a phone, so the
streak slide shows a square per month, shaded by the share of its days that
were active. The Me tab offers it from 20 December (the year so far, when
people look back) through 7 January (the year just ended, the same week as
December's recap). Any other day `/recap?year=YYYY` still opens it.

## Calls: two devices, a relay, and a server that only keeps the state

Two people in a thread can call each other — voice, or voice with the camera —
from the chat header. This reverses a decision. On 23 September 2026 the
watch-and-car plan recorded calling as "not built, and this is the decision,
not a deferral", and set a condition for reopening it: agreed meetings becoming
a weekly habit. That measurement is not what reopened it. On 3 October 2026 it
was decided as a product: practising a language is speaking it, and people who
had agreed a time to talk were being sent to another app to do the talking.
Everything the earlier note listed as the cost — a media path, an abuse story,
store questions — still had to be paid, and what follows is how each was.

**The media never touches us.** A call is WebRTC between the two devices,
encrypted end to end by the protocol itself. There is no media server of ours
in the path, so nothing is recorded, nothing can be, and there is no content to
moderate — which is why the whole safety story is about who may ring whom, and
not about listening. A media server (an SFU) exists to mix more than two
people; a one-to-one call needs none, and a calling SDK would have put one in
anyway, along with a per-minute bill and signalling that never passes our own
guards.

**Relay only, and no calls at all without one.** The two devices meet through
a TURN relay (Cloudflare's; a self-hosted coturn by config), and production
tells them to use _nothing but_ the relay. WebRTC's default is to try a direct
path first, which works by each device telling the other its address — fine
between friends, and not something to do between two people who met in an app
last week. The relay sees ciphertext and two IP addresses; neither person sees
the other's. The cost is a hop and a bandwidth bill, and the consequence is
deliberate: with no relay configured, production reports `callService: false`
and draws no button, rather than offering calls that work by handing strangers
each other's IP. Anywhere but production an empty server list is allowed, which
is what lets two browsers on one machine be the test.

**Who may call whom is the media gate, with the media gate's number.** A call
is the most intrusive thing one account can do to another — it makes a phone
ring — so it is gated exactly as a photo is: you can call somebody once they
have sent you `MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES` messages, on every plan,
with no way to buy past it. On top of that is one switch, `privacy.refuseCalls`,
and it cuts both ways: somebody who takes no calls places none, because a
switch that only blocked incoming calls would let a person ring people who
cannot ring back. Official accounts, guests, a blocked pair and a suspended
account are refused before any of that. Calling is free; `CALL_LIMITS` in
`packages/shared` holds every number, and none of them is a plan limit.

**One live call per person is an index, not a check.** `calls.parties` is the
two people, and a unique index over it — partial, on `live: true` — means a
second live call naming either of them cannot be inserted, by any machine,
under any race. That is "busy", and it is also what stops one account ringing
two people from two phones. There is no lock collection to keep in step with
the call: ending a call unsets `live`, the document leaves the index, and there
is nothing left to release.

**The server owns the state, and a dropped socket is not a hang-up.** A call
is `ringing → connecting → active → ended`, and every step is a conditional
write that exactly one caller wins; only the winner tells anybody. Each state
has a deadline on the document — 45 seconds to answer, 30 to connect, then a
90-second lease the two devices renew every 30 — and a sweeper on every machine
ends whatever is past it. So a call survives its socket dying under it (a
tunnel, a network change, a blue-green deploy moving both people to new
machines) and comes back with the key each device was handed when it joined,
while a call whose devices have really gone ends by itself a lease later.
Nothing is ended on `disconnect`. The timers each machine also keeps are an
optimisation: a ring that ends on the second rather than a sweep later.

**Signalling is relayed without a read.** The frames two devices exchange to
set up the media path go through the socket, and the only question asked of
each is whether its sender is in the call's room — a room joined in exactly
three guarded places. The realtime bus between machines is a Mongo collection
(_Two machines, one socket bus_), so every relayed frame is already one write;
it must not also be a read. Clients batch their candidates for the same reason.

**A call's row is not a message.** A finished call leaves a row in the thread
(`type: 'call'`), and it is written by `recordCallLog`, not `recordMessage`,
because of everything that function does that a call must not: no
`messageCountBy` (the counter the gate above reads — a call must not be a way
to ring past the rule that decides whether you may call), no `bothSpoke`, no
tokens, no streak day, no share of the pool. Two accounts holding a line open
is the cheapest thing in the app to do and would be the easiest to farm. The
row stores what happened — completed, missed, declined, busy, failed — and
each reader words it from where they stand: "missed" is the callee's word and
"no answer" the caller's. Only a call that happened without the person being
called (missed, busy) counts as unread and sends a push, and that push is an
ordinary message push, under the `messages` switch and a thread's mute. A row
cannot be replied to, reacted to, starred, pinned, corrected or withdrawn —
correcting one would have paid ten tokens per call received.

**Three unanswered calls, and then it is the other person's move.** After
three calls in a row that nobody picked up, the caller waits — not for a day,
but for the person: a message from them or a call back clears it at once. That
is the difference between a rate limit and a rule about consent; this one is
released by whoever it protects.

**A ring goes only to what said it can ring.** A client declares that it can
take a call when its socket connects (`auth.calls`), the way it declares the
inbox kinds it can draw, and for the same reason: a version header names a
binary, not the JavaScript running in it or whether that JavaScript has a
media engine. A build that says nothing is never rung. When nothing of
somebody's can be rung at all, the caller is told at once and the thread still
records a missed call — an older build draws it as its "update the app" card,
which is the honest thing for it to say.

**An iPhone is rung by Apple directly: the one push that does not go through
Expo.** _Push stays on Expo's relay_ stands for every notification. A VoIP
push is not one — it is its own APNs push type, to its own token, and the only
push iOS will start a killed app for and let it put the system's call screen
on a locked phone. Expo's service does not carry it, so the API sends it
(`modules/calls/voipPush.ts`: HTTP/2, a token signed with an APNs key, no
SDK). It is only ever sent to ring, because iOS requires every VoIP push to
end in a reported call and cuts off an app that breaks the rule. Without a key
— or where the system call screen is not allowed — an iPhone gets an ordinary
notification instead and has to be opened to answer. Android is rung through
Expo with a data push the phone's own code turns into the system call screen.
The ring carries a ticket (`callToken.ts`) that can decline that one call and
do nothing else, because "Decline" on a lock screen runs with no session in
reach.

**Kept a month.** The `calls` document — who, when, which device, why it
ended — expires thirty days after the call. The thread's row stays as long as
the thread does. Nothing was ever said to us, so there is nothing else to keep.

**The browser first, the phones with a store round.** The server and the
contract came first, and by themselves rang nobody. The browser client
followed, because it needs no native code: the browser has WebRTC built in,
and `rtc.web.ts` is the whole of its media engine. The phones follow with a
store round, because the media engine, CallKit and PushKit, and Android's
Telecom integration are a native module and change the build fingerprint.
Until then the phone build answers "no" to `engine.supported()`, and that one
answer is the whole switch: the socket declares nothing, the server never
rings the phone, and the header draws no button. Call rows other people's
calls leave in a thread are drawn all the same — they are just messages.

**Every call carries a video line, even a voice call.** Both devices always
negotiate one audio and one video line, and a voice call is a video line with
nothing on it. Turning the camera on, answering a video call without one, and
turning it off again are each a track swapped onto a line that already exists,
so after the answer the only thing ever renegotiated is the path itself, when
a network changes — and the caller is always the one who offers, so two offers
never cross. Two people pressing call at the same moment is the one race the
caller-offers rule does not cover: the server refuses the second with
`CALL_GLARE`, and that device answers the call that is ringing it instead,
which is what both of them were trying to do.

**On a phone, LiveKit's build of react-native-webrtc.** Two candidates were
measured on 5 October 2026: react-native-webrtc 124.0.8 (Jitsi's WebRTC M124)
and `@livekit/react-native-webrtc` 144.2.0 (WebRTC M144). Both Android
libraries are 16 KB aligned on the 64-bit ABIs (`LOAD` alignment `0x4000`), so
the requirement Play enforces disqualified neither. What decided it is what
the library is for: WebRTC parses packets sent by a stranger's device, and
M124 is two and a half years of security fixes behind M144. LiveKit's build
is also the one maintained this month, and the one the CallKit and Telecom
work can share a WebRTC with. It declares a screen-sharing foreground service
calls never use, which `plugins/withCalls.js` removes from the manifest so
Play has nothing to ask about. Its Java classes are reached by name from C++,
so R8 keeps `livekit.org.webrtc.**`.

**On a phone, the system's own call screens.** A call that comes in while
LangX is closed rings the way a phone call does: CallKit on an iPhone, and on
Android the call-style notification of a foreground service, full screen over
a locked phone where the permission allows. Two things in the way of that are
worth knowing before changing it. A tap on Android's Answer opens the app
through `CallOpenActivity`, a windowless activity that records the tap in the
process first, because the development client's launcher swaps the intent
that opened the app for its own and the tap's meaning was lost on a cold
start; and the answer is held until the call is on screen, because from a
cold start the first look at the server comes before the session is read.
On an iPhone the app starts React Native only when a scene connects
(`withSceneLifecycle`), so a call answered from the lock screen of a phone
whose app was not running rings and answers in CallKit, and connects once
LangX is opened — the media path needs JavaScript. Starting React Native
without a scene for that one case is the remaining piece, and it needs a real
iPhone to prove. CallKit is not allowed in mainland China, where the app is
offered: an iPhone on that storefront registers no PushKit token and is rung
by an ordinary notification.

**A call that is put away pushes the app down; it does not float over it.**
The small green strip a call leaves when somebody goes to look something up
sits in the layout above every screen, the way a phone's in-call bar does. The
first version floated it over the top of the screen, like the message banner,
and in a thread that put it over the name of the person on the call.

## View-once hides, it does not delete

A photo or a video can be sent to be seen once, or once and replayed once —
Instagram's "view once" and "allow replay". The chat roadmap
(`docs/plans/chat-features.md`) had listed view-once under "not doing, on
purpose" with no reason written down; on 5 October 2026 it was decided as a
feature, with the camera that shoots it: always 16:9, full screen, tap for a
photo and hold for a clip.

**The file is kept.** Viewing never deletes anything from the bucket. A
view-once file stays where every chat file stays, under
`messages/<conversationId>/`, and like every chat file it outlives the
sender's "delete for everyone" — see _Nothing a person deletes leaves the
bucket_. The reason is
reports. The person most likely to report a picture is the one who has just
seen it, and by then a file deleted on viewing would be gone, leaving the
operator to judge a report about nothing. So the report detail in the panel
shows the reported message with its files, view-once or not, and the file is
there to be shown.

**What ends is the address being handed out.** The bucket is public, so the
address is the file, and the whole of "once" is that the server stops giving
it to anyone. `toMessageView` drops the attachments of a view-once message for
_both_ people — the sender too, because the row is shared, and a URL in the
sender's copy is a URL in their starred list and their cache — and puts a
`viewOnce` summary in their place. The only door is
`POST /conversations/:id/messages/:messageId/view-once`, which counts an open
with a conditional `$inc` below `VIEW_ONCE_OPENS` and only then returns the
address. Two devices tapping at once get one open each. The grid, forwarding
and Echo all refuse the message, and its caption is forbidden by the send
schema because a caption is what the chat list and the lock screen would read
out.

**It is a promise, not DRM.** A recipient who keeps the address has kept the
picture, which a camera pointed at the screen also does. While the file is
open the app blocks screenshots and screen recording — `FLAG_SECURE` on
Android, a secure layer on iOS, both through `expo-screen-capture` — and tells
the sender when one is attempted, which is as far as an app can honestly go.
Their bubble says "Screenshot blocked", not "taken": the capture comes out
black, and the first wording read as if a copy had been made. A
signed, short-lived URL would not have added anything: its key is the public
key, so it reveals the permanent address anyway, and the bucket would have to
stop being public for every other file to change that.

**Old builds get a sentence.** A build that predates `viewOnce` would draw an
image message with no image as an empty bubble, for as long as it stays
installed. The projection puts "📷 View-once photo · update LangX to open it"
in `body` for them, and a build that knows the field ignores `body` there. The
stored body stays empty, so the list row, a push and a quote never read it.

## Taking no new chats closes one door, in one direction

`privacy.refuseNewChats` stops anybody new from starting a conversation. It is
for somebody who is being found and written to by people they did not choose,
and it is free on every plan, for `refuseCalls`'s reason: a way to be left
alone is not something to charge for.

**One direction, unlike calls.** The person with the switch on can still write
to anyone, and whoever they write to can answer, because the conversation then
exists. `refuseCalls` cuts both ways so nobody can ring people who cannot ring
back; here the asymmetry is the feature, and it is safe because the person
written to keeps every way out — the thread's header still opens the profile,
and block and report work exactly as they do for anyone else.

**Conversations that already exist are untouched.** The check sits in
`startConversation`, after the existing-conversation check, so somebody already
in a thread is handed it rather than told the door is shut. It is the only gate
needed: every other way of writing — the socket, scheduled messages,
forwarding, calls — needs a conversation that exists. Official accounts'
messages go through `deliverOfficialMessage` and are not refused; a welcome or
a warning is not a stranger writing. Before the quota, so a refused first
message costs no slot.

**Said, not hidden.** The profile shows "isn't taking new chats right now" in
place of the message button, rather than leaving the button out: a person with
no way to write to them and no reason given reads as a broken screen.
`acceptsNewChats: false` is about the account, like `acceptsCalls`, and the
profile reads `conversationId` first.

## "Show me in Discover" off takes you off the leaderboards too

A leaderboard is a place strangers find people: every row opens a profile, and
the token board is readable by anyone on the web without signing in. The
switch promised "nobody will find you", and for as long as the boards ignored
it that promise was false for anyone active enough to rank.

All three boards — tokens, streaks and Echo — now leave such a person out,
exactly the way each board already leaves out a deleted account. On the token
and Echo boards they keep their place, so turning the switch off promotes
nobody past them. On the streak board they are left out in the query and the
ranks close up, as they do there around a deletion: a row skipped after the
fetch still takes a place in the page's limit, and somebody hidden near the top
would have cut that board short for everyone. The viewer always sees their own
row.

The feed is not filtered. A post is something a person chose to publish, and
hiding it would quietly retract what they said in public; the switch's copy
names Discover, the leaderboards, follower and like lists and username
search, and nothing else.

**Follower and following lists too**, for the same reason as the boards: they
are where people browse from one profile to the next. Left out of anybody
else's view of a list, and out of its counts, which agree with the list for
the block's reason — a number bigger than the rows under it says somebody is
missing. Never out of the list's owner's own view, though: they chose to follow
that person or were told they followed, and somebody you follow but cannot see
in your own list is somebody you cannot unfollow.

**And who liked a post**, for the same reason and with the same exceptions:
the author of what was liked still sees everyone — they were told who liked it
— and the person sees themselves. The like count on the card is left as it is,
for the reason `listLikers` already gives for blocks: likers are many and the
count is unattributable, so nobody can tell which name is missing.

**A suspended account is off the boards as well**, without any switch: nothing
proposes one — discovery, the boosted strip and handle search already used
`notSuspended()` — and the leaderboards had simply been missed. It is left out
the same way as a deleted account on each board.

## Hidden mode is a gate over four switches

Settings → Privacy opens with "Hidden mode", and under it, set in: hide me from
Discover, hide when I'm online, only people I talk to can write, and browse
incognito. With the switch off all four are off — greyed out on the screen,
and off for real on the server. Turned back on, they come back as they were.
Changing one of the four leaves the switch alone.

**The four fields keep holding what is in force.** `settings.discoverable`,
`hideOnlineStatus`, `refuseNewChats` and `incognito` are still the values
discovery's `$match`, presence, `startConversation` and `recordProfileView`
read, so none of those had to learn about the switch and no index moved. What
the switch adds is somewhere to keep the person's choices while it is off:
`privacy.hiddenModeChoices`, written only by `hiddenModePaths` and outside the
PATCH schema, so no request can name it. On the server, because a choice kept
on one phone is lost on the next and the switch would then restore something
nobody picked.

**No backfill, and that is the important part.** Everybody who switched
Discover or their online status off before the switch existed has no
`hiddenMode` stored. Read as off, their rows would draw greyed out and the next
write would put them back on: an app update would have made them visible.
`effectiveHiddenMode` reads a missing switch as "on if anything is hidden", and
the first time one of the four is touched it is pinned, so a switch nobody
touched never flips by itself.

**An old app cannot break the rule.** A build from before the switch writes the
four directly. "Off means nothing is hidden" survives it: hiding anything while
the switch is off turns the switch on.

**The first time on is all four**, incognito only on a plan that has it — and so
are kept choices that hide nothing, because restoring "nothing hidden" would
leave somebody who asked to be hidden exactly as visible as before. A retried
"off" keeps what the first one kept rather than overwriting it with the
all-visible values in force by then.

Boost is not under the switch: it makes a person more visible, not less. It is
greyed out while they are hidden from Discover, which the strip is part of.

## Nothing a person deletes leaves the bucket

Deleting something in the app takes it out of the database and out of every
screen; the file it pointed at stays in storage. That covers a chat message
withdrawn for everyone, a post with its corrections and recordings, a single
correction or recording, a picture or recording taken off an Echo card, the
original of a voice note the server re-encoded for iPhones, and an avatar the
operator panel takes down.

The reason is reports, the same as view-once's. The person most likely to
report something is the one who has just seen it, and the sender can delete it
a minute later: before this, a picture sent, opened and withdrawn for everyone
left the operator judging a report about nothing. A file that is in the bucket
can be looked at; one that was deleted cannot be brought back for anybody.

What it costs: storage grows by what people delete as well as what they keep,
and a file whose address somebody already had stays fetchable at it, because
the bucket is public. Nothing in the app links to it any more — the address
was only ever in the row that is gone.

The account purge is not part of this. The privacy policy says a deleted
account's photos, videos and voice messages are removed from storage, and it
still does exactly that.

## Signing back in cancels a deletion

The delete screen, the confirmation mail and langx.io's privacy policy, data
deletion page and terms all say that signing back in within the 30 days cancels
a deletion. Nothing did. The only caller of `cancelDeletion` was the banner's
"Keep it", so somebody who came back as told found a countdown instead of their
account — and the test named for signing back in called the function directly,
so it passed throughout.

Making the code keep the promise beat rewording it: the promise is in eight
languages in the app and the mail, in three legal pages, and in mail already
sent to everyone with a deletion pending. `cancelDeletionOnSignIn` runs in the
session-create hook, which every way in passes through. Its test signs in
through the real endpoint.

The cost is that signing in only to download your data also cancels. The data
deletion page already tells people to export before deleting, and a person who
signs in by mistake can delete again.

## Turnstile on the password forms

Email sign-up, email sign-in and the password-reset request carry a Cloudflare
Turnstile token, checked by Better Auth's `captcha` plugin. Those three are the
forms a script is worth pointing at: two send mail to whatever address is typed,
and the third tries passwords. The widget is Managed and drawn
`interaction-only`, so most people never see it; the native app hosts it in a
WebView whose page claims `https://app.langx.io`, because a site key only works
on the hostnames its widget lists. Without `TURNSTILE_SECRET_KEY` on the API the
plugin is not registered; without `EXPO_PUBLIC_TURNSTILE_SITE_KEY` in the client
no widget is drawn. Either way the forms work as before.

**Two stages, because 2.9 and older send no token.** Registering the plugin
bare would have refused every email sign-up and sign-in from every installed
build the day the API deployed. So `auth/captcha.ts` wraps it:

1. `flags.captchaRequired` off — the default. A request that carries a token is
   checked and a bad one refused; a request without one passes, as it always
   has. This protects nothing against a bot that simply leaves the header off,
   and is not meant to: it proves the widget works in every client before
   anything depends on it.
2. Once `minVersion` has moved everybody to a build that sends tokens, the
   operator turns `flags.captchaRequired` on — from the admin panel's System
   screen or `scripts/maintenance.ts flag captchaRequired true` — and a missing
   token is refused too. No deploy either way, and off is the undo.

The switch is in the app config rather than an env var for that last reason:
if the widget turns out to fail somewhere, the fix is one press, not a deploy.
It is the one flag that starts off; the others are kill switches, and a switch
nobody has thrown is on.

A widget that fails in the client lets the form submit without a token rather
than locking the person out — while the flag is off that request is accepted,
and once it is on the form says the check failed and fetches a new token. A
token is single-use, so every failed attempt fetches a new one too.

**The magic link and the resent verification mail too** _(22 October 2026)_.
`/sign-in/magic-link` and `/send-verification-email` mail a typed address just
as sign-up does, and Better Auth's default list leaves them out, so a script
could use them to mail anybody once the flag was on. They are in
`CAPTCHA_ENDPOINTS` now, under the same two stages. The app's
"email me a link" and "resend" screens send a token from the build after 22
October 2026; `src/lib/captchaScreens.test.ts` fails if any call to a covered
endpoint stops sending one. That build has to be the `minVersion` before
`flags.captchaRequired` is turned on, or every older install loses both.

## Sign-up refuses throwaway addresses and caps accounts per network

Two rules sit in front of account creation.

**Throwaway addresses.** An email sign-up whose address is on a known
temporary-mail domain, or a subdomain of one, is refused with
`DISPOSABLE_EMAIL`. The list is the public-domain `disposable-email-domains`
project, vendored as `apps/api/src/auth/disposableDomains.ts` rather than
installed, so it changes only when somebody refreshes the file. The check runs
before the endpoint, so the answer is the same whether or not the address
already has an account. Social sign-up is not checked: the provider hands over
an address it holds for the person.

**Accounts per network.** At most `SIGN_UP_RULES.accountsPerIp` new accounts
per network in a rolling day; past that, `SIGN_UP_LIMIT_REACHED`. It is checked
in Better Auth's user-create hook, which every way of opening an account passes
through — email sign-up and a first sign-in with any social provider — so a new
provider is covered without anyone remembering to add it. Guest sessions are
not counted: the app opens one before anybody has decided to sign up. The
address comes from Cloudflare when the edge secret proves the request came
through it, and from Fastify's `request.ip` otherwise; IPv6 is grouped by its
/64. Loopback and private addresses are not counted, which is what keeps local
development and the test suite working without configuration, and a request
with no address at all is let through rather than refused.

That address is resolved once, in the bridge to Better Auth, and handed to it
in a header the bridge always overwrites. Better Auth reads the same header for
its rate limiter and for `session.ipAddress`. Its default, `X-Forwarded-For`,
is ignored when it holds more than one address unless trusted proxies are
listed, and behind Cloudflare and Fly it always holds two — so until this,
sessions recorded no address and the rate limiter counted every client in one
bucket per route.

The API's own rate limiter (`@fastify/rate-limit`, every route's limit) counts
by the same address, through the same function, `clientIpOf`. It used to key on
`request.ip` with `trustProxy: true`, and that was no limit at all: `true`
believes every entry of `X-Forwarded-For` and takes the left-most, Cloudflare
and Fly append to whatever header the client sent rather than replacing it, so
the left-most entry was the client's to write — a new one per request, a new
bucket per request. Now Fastify trusts one hop, the socket's peer, which is
Fly's proxy, so `request.ip` is the entry Fly appended: Cloudflare's address
for a request through the edge, where the edge secret lets `CF-Connecting-IP`
name the visitor instead, and the client's own for a request sent straight to
the origin. Cloudflare is not counted as a hop, because the origin can be
reached around it. `TRUST_PROXY_HOPS` changes the count for a deployment with a
different chain in front of it; one hop too many hands the address back to the
client.

The counter is a collection, `signUpsByIp`, not Better Auth's rate limiter.
That limiter keeps its counts in process memory, and the API runs on more than
one machine, so each would count on its own and the cap would be multiplied by
however many machines were up. Rows hold an HMAC of the network under
`BETTER_AUTH_SECRET`, not the address, and a TTL removes them when the window
ends.

The app shows both refusals in the reader's language, from the sign-up form and
from a social sign-in's return. The message about the cap does not give the
number.

## The streak's first gift of Pro is a week, at seven days

> **Amended 18 October 2026 — see _The Pro Week: a week of Pro at sign-up, behind a switch_ below.**

The streak rungs were 100 days for a month and 365 for three. Few people reach
100, so the gift that is meant to show what Pro is like reached almost nobody.
A rung at seven days now gives a week — the length of the store's free trial,
and the first milestone most people actually cross.

**A length is `months` plus `weeks`.** Every other door gives whole months, so
`weeks` is an optional field on the `proGifts` row rather than a new unit for
all of them: the week rung is `months: 0, weeks: 1`, and rows written before it
have no `weeks` at all. The end is still decided once, stacked on any gift
already running. The letter's first line has its own key, `introStreakWeeks`,
because "0 months of Pro" is what the old one would say. The "You're Pro now"
screen gets no length for a week and falls back to its title without one, which
is also what every app already in the stores does with it.

**No "ends in a week" for a gift that is a week.** A week-long gift is inside
the week reminder's window from the moment it is granted, so the reminder would
arrive straight after the letter announcing it. A reminder is skipped when the
gift's own length is no longer than its window; the day-before one still goes.

**"At least" still holds, so it is paid backwards once.** Everybody whose streak
is already past seven days — including those already given the 100-day month —
is owed the week on their next real action. That is one wave of grants after
the deploy, drained by the scheduler fifty per pass, not a standing cost.

## The Pro Week: a week of Pro at sign-up, behind a switch

**18 October 2026.** Behic said yes to D12 (b) of the redesign brief: every new
account starts with seven days of Pro, a reverse trial, and a seven-day streak
inside them keeps Pro a second week. It is built behind `flags.proWeek`, which
starts off. Off, a new account starts free and onboarding ends exactly as it
did; weeks already given run to their end whatever the switch says.

**Through the gift path, not a new one.** The week is a `proGifts` row with
`source: 'welcome'` (`welcome:1:<user>`), granted the moment the profile exists
— `POST /profiles` awaits the grant, so the end of onboarding can say the week
has started. RevenueCat's promotional grant is what makes it Pro everywhere,
so it stacks, ends, reminds and is shown in the operator's money timeline like
every other gift — a week from a friend's invite (_Give a week, get a week,
behind a switch_) lands after it rather than inside it. Without billing configured there is no week, because a gift
is a row nothing would ever grant. It is never called a free trial: that is the
store's, it is a purchase, and it is still there afterwards, untouched.

**Only to an app that says it can show it.** The 2.8 and 2.9 builds open the
end-of-onboarding paywall without asking the tier, so a week given to them
would be sold to on its first screen — and nothing is sold to gifted Pro. The
app declares it (`supportsProWeek` on the onboarding body) and the server still
decides. A declaration rides the JavaScript that sends it, so an over-the-air
update is what turns it on for an installed binary, and an old one never sends
it.

**Who.** A new adult account on the free plan. Never a guest (no account to
hold it), never a returning v1 account (`cameFromV1`: the account is years old
and gets the welcome back it gets today), never somebody already on Pro, and
never a 16- or 17-year-old. The gift path itself has no age rule — a minor is
given a streak's week, a code's month or an operator's gift like anybody — and
this one is different because it reaches every new account unasked and ends in
a "Keep Pro". A minor's onboarding ends as it does today. A refused sign-up has
no profile to give it to.

**Once per person, as an index.** The key is the account, and `welcome_once` —
unique on `{userId, welcome}` over the rows that carry `welcome` — refuses a
second week-one or week-two row under any key. "Person" is the account: the
rows are purged with it, so a deleted account that signs up again is new.
Keeping a mark past deletion would be keeping data the privacy policy says
goes, and that is not a choice made here.

**It says nothing.** No @langx letter, no push, no mail, and no "You're Pro
now" (`GIFT_WELCOME_SOURCE.welcome` is `null`). A letter listing what Pro opens,
sent to everybody who signs up, is a sales letter, and those need a consent
these never ask for (rule 22 of the brief); the app's own first screen is the
announcement. The end follows _Gifts of Pro_ in `docs/notifications.md`: the
end date and where the plan screen is, nothing that sells — in the week's own
words (`proGift.reminderDayWelcome` and friends), because the existing day
note named only the date, and a week is usually only long enough for the
day's note.

**The second week is earned by practice, not by the streak counter.** Seven
local days in a row from the day the week began, each with a qualifying action
on the streak calendar (`isPracticeDay`). A day only opened, a day bridged by
a freeze, and a day bought back count for nothing: freezes and repairs are
bought with tokens, and tokens never unlock Pro. It is the streak's own first
rung under a stricter count, so it can never be a third week: while the Pro
Week runs, `queueStreakGifts` holds the seven-day rung back; earned, the second
week is that rung's and it is marked given; not earned, the rung is owed as it
always was, on the first real action after the week. The second week's end is
stacked on the first's, as every gift's is. The amendment to the entry above
is only that hold.

**What the app shows** — the end of onboarding's "Your Pro week starts now" in
place of the paywall, "Pro · yours until {date}" on Pro features during it, and
on the last day a recap with "Keep Pro" and "Continue free" — reads
`profile.proWeek`, which the gift path keeps (`startedAt`, the end, whether the
second week was earned, whether the recap was seen). The recap is
`GET /me/pro-week`: from a day before the end to a week after it, once, never
to a subscriber (a store's free week included) or a lifetime, and not while a
later gift carries Pro past the week. It counts only what the free plan does
not do — chats opened beyond the free daily allowance, replayed against it;
messages sent with a translation; languages that pause on the free plan — and
never a reply, a correction or a call.

**Two leaks closed first**, each its own entry: _The welcome pack waits for a
purchase or a store's free week_, and _Languages added during a gift pause for
matching when it ends_.

**When the switch is turned on**, three copies need the week added before it
goes: the GitBook's _Getting Pro Free_ page (`library/free-pro.md`, and the
line in its README that lists the ways), whose "When free Pro ends" also says
every gift is announced a week before it ends, which a one-week gift is not;
and the "Or get Pro for free" paragraph of `docs/store/listing.md`. The
website's plans page names only the store's free trial and stays true. None of
them is false while the switch is off, so none changes here.

## The leaderboard counts every reward

The hourly gift, a bounty, a report reward and the three referral payouts were
grant kinds: all-time only, never the week, month or year. The argument,
recorded above under _A new account starts with tokens, and grants do not rank
you_ and in the referral and gift sections, was that the ranked periods show
practising and none of those is practising.

What it produced was a table that disagreed with the wallet. Somebody who had
been paid a bounty and a week of gifts saw the tokens arrive, saw them in the
history, and saw a weekly rank that did not know about them — and read the
leaderboard as wrong, not as principled. "Earned this week" that leaves out
things you were paid this week is not a number anyone can check.

So `TOKEN_GRANT_KINDS` is now the three credits that mark an account's
_arrival_ — `signupBonus`, `welcomeBack`, `legacyTokenConversion` — and nothing
else. Those three stay all-time only for the original reason: a sign-up bonus
would put every new account above people who talked to somebody, and a
converted v1 balance is tokens earned in 2023, not this week. Everything else
credits all four periods, the daily pool included (it always did).

The referral argument — twenty activations in a week is twenty thousand tokens
without a message sent — is still true and is accepted: `maxActivationsPerMonth`
caps it, and inviting twenty people who go on to talk to someone is not
nothing. The gift is the weakest case, at most a few dozen tokens an hour, and
a table that could be climbed by opening boxes on the hour is no longer climbed
far by it.

**Old rows are backfilled, not added on.** `awardTokens` only writes forwards,
so every reward paid before this change sits in all-time and nowhere else.
`scripts/backfill-reward-periods.ts` recomputes the week, month and year rows
of everyone who has ever been paid a reward from the ledger, which carries the
period keys each row was written with, and writes only the rows that disagree.
Run it once after deploying; a second run finds nothing to do.

## "Where did you hear about us?" is asked, not inferred

Nothing in the app can say where a new account came from. PostHog's
`$initial_referring_domain` and UTM fields are empty on every app sign-up —
a store install carries no referrer — and the store consoles' acquisition
reports are per install, not per person. So @langx asks, once, as a poll
under the welcome.

The options come from where people actually arrive, read from PostHog before
the list was written: store search, web search, AI assistants (ChatGPT tags
its links, and they turned out to be a real channel), a friend, two social
buckets, app-list sites, and "other". Channels we have no traffic from are not
offered, because an option nobody picks says nothing and one that is merely
plausible draws answers from people who are not sure.

"Other" is only a choice. @langx is a channel nobody can write back to
(`OFFICIAL_WRITABLE`), so there is no reply to collect a free-text answer in,
and opening the thread for one question would undo that decision for a
footnote's worth of data.

Telegram hears about it from `langx/admin-tg`, not from this API. The bot
already follows inserts on the collections it announces, holds a read-only
database user, and runs on exactly one machine; the unique
`{pollId, userId}` index means an insert happens once per person, so "only
the first answer" needs no code at all.

## A promotional nudge about the plans opens the paywall, behind a switch

Two of the nine nudges are about the plans — "You are running into the free
limits" and "Your plan ended a week ago" — and both end on "See the plans".
Their mail opened Settings → Subscription, which for the free accounts these
reach lists nothing held and offers a button to the paywall; their push opened
Discover, like every `promotion` push. One answered the sentence a screen late,
the other not at all, and the paywall that eventually opened could not tell
either from the Settings row (`settings`) or from nothing.

With `flags.promoPaywallLinks` on, both open the paywall directly, each with
its own road: `nudge_limits` and `nudge_win_back`. The mail's button is
`/paywall?source=…` on the web host, which the app claims, so it opens the
app's paywall where LangX is installed and the web build's anywhere else. The
push carries `paywallSource` beside `kind: 'promotion'` rather than a new kind,
so a build that does not read it opens Discover as it always did.

- **One list, in `@langx/shared`.** `PROMOTION_PAYWALL_SOURCES` is what the
  server may write and what the app's `PAYWALL_SOURCES` spreads in. A road the
  API names and the app does not know would be read as `gate` — the bucket of
  people refused by a quota a moment ago, whose rate this would distort most —
  so the app's push routing checks the field against the same list and opens
  Discover for anything else.
- **One source per message, not per channel.** The mail and the push are the
  same sentence on the same evening; `notification_opened` already counts the
  tapped pushes.
- **Not the trial nudge.** Everybody it reaches is in a trial and holds Pro;
  its link stays on the plan they hold.
- **Only the landing moves.** Who is told, when, and under which consent is
  decided exactly as with the switch off; nothing is sent that was not sent
  before. It starts off because it is promotion, and promotion moves when
  Behic switches it rather than when a pull request merges.
- **The limits nudge counts only limits a plan lifts.** It used to count three
  refusals of any quota, so somebody refused by the media ceiling or the
  translation fair-use ceiling — the same on both plans — was told "a plan
  lifts them" and, with the switch on, sent to a paywall that lifts nothing of
  the kind. It now counts refusals of a limit the free plan has and Pro does
  not have at all (`REFUSALS_A_PLAN_LIFTS` in `promotions.ts`, read from
  `PLAN_LIMITS`): today new conversations and translations, which is what its
  mail names. This applies with the switch off too; it narrows who is told,
  and never widens it.

## The monthly plan has the free week too

**20 October 2026.** From 3.0, both subscriptions carry the store's one-week
free trial, not only the yearly one. Behic configures it in the three stores;
the app was already reading the trial per package, so nothing in it has to
know which plan a trial is on, and nothing may.

- **The store decides, per package and per person.** The paywall's trial line,
  timeline, terms and button follow the selected card's own offer. iOS asks
  StoreKit for eligibility per product (one introductory offer per
  subscription group, so a past yearly trial spends the monthly one too);
  Play is read off the option the purchase actually buys (`defaultOption`'s
  free phase), which Play returns only to somebody eligible; the web SDK's
  offerings carry only the options the customer is entitled to. Before this,
  Play was read off the product-level `introPrice`, which describes an offer on
  the product rather than the one the tap buys.
- **Yearly is still picked on open.** It is the one the saving is measured on;
  the trial no longer decides between the two cards, so it is not a reason to
  move the default.
- **The server never knew the product.** The webhook records the store's
  `period_type`, and the trial-ending reminder reads `periodType: 'trial'`;
  tests now pin a monthly trial alongside a yearly one.
- **On iOS, only a confirmed "eligible" is a promise.** A missing answer,
  `UNKNOWN`, or an eligibility call that throws shows no trial wording
  (`iosIneligibleForTrial`). It used to show the trial when the call threw; a
  trial the store then grants unannounced is a pleasant surprise, a promised one
  it does not grant is a false price.

## Six more badge kinds, and only the v3 shelf is sent them

The v3 badge shelf adds six kinds to the twenty-five badges: languages
practised (2, 3, 5), calls of five minutes or more (1, 10, 50), Echo reviews
(100, 1,000, 5,000), partners who wrote about you (1, 5, 20), different people
you corrected (3, 10, 50) and first messages answered within a day (10, 50,
200). The thresholds are in `packages/shared/src/badges.ts`, next to the rest.

- **Still derived, never stored.** Each is a count of what the database
  already records (`badgeCounts.ts`), so there is nothing to award, nothing to
  award twice. Each runs on every open of Me and of the shelf, so each reads
  indexes rather than rows; the one index added for them is
  `posts.author_language`, so the languages somebody posted in are a skip
  through an index. Every count is retroactive: it counts what
  was done before the badge existed. Calls are read from the call rows in the
  threads, because `calls` keeps a call for only thirty days.
- **None pays.** A badge never does; the streak milestones pay, as before.
- **Sent only on request.** An installed build words a badge by looking its
  kind up in a table, and a kind it has never heard of finds no row. So both
  badge reads answer with the `classic` catalogue unless asked for
  `?catalogue=v3`, which only the v3 shelf asks for. The evening round-up
  stays on `classic` (`BADGE_ROUND_UP_CATALOGUE`) until the shelf ships, and
  `scripts/seed-v3-badge-notices.ts --apply` runs right before it moves, so
  the first evening does not announce every retroactive badge at once.
- **New is the device's.** The shelf marks a badge New until it is opened on
  this device, and the first reading treats what is already earned as seen,
  except for the six new families, which are news on their first day.

## An earned gift skips somebody already paying for Pro

**20 October 2026.** The streak's gifts, the invite gifts and the Pro Week's
second week are skipped (`skippedReason: 'subscribed'`) for somebody whose
store subscription runs past the gift's end: one that renews, or one that has
been cancelled but still ends later than the gift would. A promotional grant
runs beside a subscription rather than after it, so the gift changed nothing
they could notice. It was granted quietly for a streak and with a letter about
billing for an invite.

**Spent, not owed.** The streak rung stays on `proGiftStreaks` and the invite
slot stays taken, as on a lifetime. Holding the gift until the subscription
ends was weighed and turned down: a row that waits for a plan to stop is a
second scheduler for a case nobody has been in yet. A subscription that
cancels and ends _before_ the gift does is not "already Pro" for this rule.
The gift adds real days after the plan stops, and is given and announced as
before.

**Only the earned ones.** An operator's gift and a gift code still go through
to a subscriber, with the letter that says their billing carries on. Both
answer something somebody did on purpose, and `isEarned` is a switch with no
default, so a new source has to say which side it is on. A gift on top of a
running gift is unchanged: it goes on the end, so it is never wasted.

**What the app shows.** The streak ladder promises a subscriber no Pro rungs
(`proGiftRungs` is empty for one, as for a lifetime). Which side of their plan's
end a rung will land on is not known until the day it is reached. A gift that
arrives unpromised after a cancellation is a surprise. One promised and then
skipped is a broken promise.

The decision is made once, when the row's end is decided. A row that already
has an end may already be at RevenueCat, so it finishes the way it started.

## The flags are switched from the panel, and every switch is audited

**21 October 2026.** `appConfig.flags` has a page on the operator panel, and
`POST /admin/app-config/flags` behind it. This amends _The panel may raise the
banner, and may not touch anything else_. That entry kept the flags in
`scripts/maintenance.ts` because they can refuse somebody service. Since then
they have become mostly rollout stages and consents rather than kill switches:
`v3Home`, `proWeek`, `copilotEnabled`, `promoPaywallLinks` and the rest start
off and go on when Behic decides. A decision that needs a machine that can
reach Mongo is one that waits for that machine.

**Maintenance stays in the script.** The panel is 503 while maintenance is on,
so it cannot be the switch that turns it off, and that reasoning is unchanged.
The script's `flag` command stays too, for the day the API is too unwell to
sign anybody in.

**Every switch is audited.** Each one is an `appConfig.flag` row with the name
and the value, like every other panel action. A flag that went on and nobody
remembers turning on is a mystery a week later.

**Only a known name, only a boolean.** The name is checked against the flags
schema's own keys, and the body is strict. The write sets one dotted path,
`flags.<name>`, with the name taken from that list rather than read off the
request. It does not write the flags whole from a cached read. The cache is per
machine, so two switches made seconds apart on two machines would undo each
other, and the audit log would still say both had stuck. The captcha route and
the script's `flag` command write the same way, through `setAppConfigFlag`: one
writer that still wrote the flags whole would undo the others just as well. The
audit row is
best-effort like every panel action's: a failed audit insert is logged and does
not undo the switch. `captchaRequired` keeps its own route
beside the minimum version, because it is thrown in step with it. Conditions a
pull request asked for (`promoPaywallLinks`, `stickerGifts`) are shown as a
caution, not a lock. Whether they are met is the operator's call, and the app
cannot see it.

## v3 draws no pronouns

**21 October 2026.** The v3 profile, the Me hero and the shared page no longer
draw `pronouns`, and v3's Edit profile no longer asks for them. On the profile
the line sat under the handle and repeated the gender mark beside the name —
"he" under a ♂ — and somebody who keeps their gender to themselves has no mark
and is left without one, with no word standing in for it.

- **Nothing is deleted.** The field stays in the schemas and in the stored
  profiles, and the API still returns it. The old look, which is what the app
  shows with `v3Home` off, still draws and edits it. v3's save leaves the key
  out of its PATCH, so a value written before is kept, not cleared.
- **The form goes with the line.** Its hint promised the pronouns were shown on
  your profile. With nothing in v3 drawing them that promise would be false,
  and a value nobody can see is better not asked for.

What _Pronouns are free text, and gender is not_ says about the field still
holds; its reason for being on `sharedProfileSchema` now holds for the old look
only.

## One person's sentences pay ten corrections a day

**21 October 2026.** `TOKEN_RULES.caps.correctionsPerPartnerPerDay` is 10.
Past it, a correction of that person's words still sends, still shows in the
thread and still counts as a correction written, on the profile and in the
day's activity; it pays nothing, and the send's award says `capped`.

- **Per partner, not per day.** Teaching many people stays unbounded. What a
  correction pays was bounded once per sentence (`msgcorr:`, `postcorr:`), and
  nothing bounded how many sentences of one person could pay one corrector in
  a day. Messages have had that bound from the start
  (`messagesPerPartnerPerDay`); corrections now have the same shape.
- **Ten.** A hundred token a day from one person, half the day's message
  ceiling. That keeps the rule the message caps hold — one partner is never
  worth a whole day — and ten sentences of one person put right in a day is a
  real lesson, not the edge of one. `rules.test.ts` holds that one partner
  stays below a day's message ceiling, so a change that breaks it fails loudly.
- **Chat and posts share one counter**, keyed on whoever wrote the corrected
  words: the conversation's other participant, or the post's author. A
  person's sentences pay the same whether they were written in a thread or on
  a post.
- **Counted in the day's activity document**, as
  `correctionsPerPartner.<id>`, read back from the same `findOneAndUpdate` that
  bumps it — the per-partner message cap's mechanism, so a burst at the
  boundary pays exactly the cap. No new index: the document's `_id` is already
  unique per user per UTC day, and the counter cannot race inside it. UTC, for
  the reason every cap is.
- **Sentences, not attempts.** A correction of a sentence that has already
  paid gives its slot back (`releaseCorrectionSlot`), so going over a message
  again never costs a later one: somebody who fixes three things in each of a
  partner's messages is still paid for ten messages. A correction past the cap
  does count, as a message past the cap counts towards its own. Sending is
  never refused, so the cost is only ever to the payout. The release comes
  after the award, so a burst can over-count for a moment, which can refuse a
  payout but never make one.
- **The post's author is not a partner.** The counter does not touch
  `partners`, the pool's `distinctPartners` term: a post's author may be
  somebody the corrector has never spoken to, and the pool is unchanged.
- **A capped post correction settles no referral.** Activation waits on an
  earning act, and this one earned nothing. Chat already settles only on a
  send that paid something (`tokens > 0`).

The public token pages quoted corrections as having no cap. langx.io
(langx/website#290), the GitBook token page (langx/docs#58) and token.langx.io
(langx/token-website#36) say ten from any one person. The post's correction
box drew "+10 tokens · Unlimited on every plan", which read as unlimited
earning; it now draws the award alone, in all eight languages.

## The yearly price ends in 9.99

**21 October 2026.** Pro's yearly price was lowered wherever it ended in 83.99
or 95.99 — and 71.99 on Play — rounding it down to the next `…9.99`: $83.99 →
$79.99, €95.99 → €89.99, £83.99 → £79.99, EUR 71.99 → 69.99 in eight West and
Central African Play regions. App Store from 23 October, Play live on 21 October, and
on the web a new product, `langx_pro_yearly_v2` at $79.99, because web prices
cannot be edited. Monthly prices did not move. The release runbook (_One plan:
Pro_) has the storefront counts.

- **The yearly keeps the clean ending; the month gives way.** The yearly is
  the charge on the card and in the trial line. The per-month figure is still
  the truncated division (`perMonthPrice.ts`), so the US paywall now reads
  "$6.66 a month" rather than a `.99`. That replaces the 24 September rule
  (12 × a `.99` month + 0.11) for these storefronts.
- **A cut and not a rise**, so nobody's price goes up: storefronts that already
  ended in `9.99` (CAD/AUD 119.99, TRY 1,799.99, NZD 179.99) or have no `x9.99`
  point near them on Apple's ladder (JPY, INR, CHF and the rest) are unchanged.
  Existing Play subscribers keep their old price.
- **"3 months free" survives.** `floor(12 − 79.99 ÷ 9.99)` is 3, and so is every
  storefront in the runbook's table. A lower yearly can only add months: where
  the monthly is above the usual one — USD 89.99 against $11.99, EUR 69.99
  against €8.99 — the card now reads "4 months free", computed as before from
  the store's own prices. Nothing on the paywall is typed.

## Copilot has no age rule of its own, and 24 a day for Pro

_21 October 2026._ Behic removed Copilot's own 18+ gate. The app's minimum age
is 16 (`MINIMUM_AGE`, checked at sign-up), and whoever the app lets in may use
Copilot like any other feature; it does not check age a second time. That
removes both halves of the entry _Copilot ships dark_ describes: the asker's
exact-birthday check (`COPILOT_RULES.minimumAge`, `copilotAgeAllows`), and the
partner-age guard that refused Reply ideas and Explain in a chat with somebody
under 18. The `age` and `partner_age` reasons are gone from
`COPILOT_UNAVAILABLE_REASONS`, and so is the line the app showed for the
second. Every other switch still applies: the flag, a key, the operator's
allow-list and the person's own consent.

Only Copilot changes. The sticker gifts' adult-only rule (`ADULT_AGE`) and
every other feature's age rule stay as they are.

**Pro's allowance is 24 a day, up from 12** (`PLAN_LIMITS.pro.copilotPer24h`);
free stays at 3. Twelve was sized so one person spending every unit every day
for a month cost less than the yearly plan nets in a month (about $5.95 then,
$5.67 at the new $79.99); 24 is about $9.40 at that worst case, which Behic
accepted: it takes one person maxing it every day, and `COPILOT_RULES.globalCallsPerDay` (500, unchanged)
caps the whole bill whatever the tiers say. 500 is still above 24, so one Pro
account can always spend its own allowance.

## Copilot is sold as a beta, rolling out

> **Superseded 26 October 2026 — it is not rolling out any more, and it is not Pro's. See _Copilot is a beta on every plan; Pro is more answers_ below.**
> **Amended 25 October 2026 — there is no allow-list any more; the qualifier stays. See _Copilot opens to every account; the flag is the off switch_ below.**

**21 October 2026.** Copilot works, so the paywall stops calling it "Soon" —
but it answers only accounts on the operator's allow-list, so a buyer may not
get it on the day they pay. Wherever Pro is listed it is therefore named with
one qualifier, "beta, rolling out", in the app, on langx.io and in the GitBook
docs alike, and never ticked as if every buyer gets it.

- **A third state, not a flipped flag.** `BenefitCopy.beta` sits beside
  `shipped`: the comparison's Pro cell reads "Beta" instead of a tick, the row
  carries the "Beta, rolling out" tag, the plan page's "What you have" line
  says the same, the "What's Pro?" sheet does not count it in "And N more",
  and `sellableFeature` never names it as the refused feature "part of Pro".
- **The chip on every answer reads "Copilot · Beta".** It names who wrote the
  answer, in the same blue. "AI can be wrong" moves entirely to the consent
  sheet, which is read before the first answer and stays the disclosure; its
  sentence now says the answers are marked Copilot, since they no longer say
  AI. This replaces the "AI · may be wrong" label in _Copilot ships dark_.
- **Free is not a cross in the server's eyes.** An allow-listed free account
  gets `PLAN_LIMITS.free.copilotPer24h` answers; the paywall still draws the
  free column from the `copilot` flag. Left as it was here, since the plan
  promise is Behic's to change.

The qualifier is one phrase so it can be changed in one sweep: `paywall.betaTag`
in every locale (read through `pendingTag`, which the plan page shares), the
website's copy and the docs' Copilot page.

## Other people see a first name and an initial

**22 October 2026.** "Behic Sakar" is "Behic S." to everybody but Behic. The
surname is cut by the API, at the DTO and serialization layer, never by the
client: an app that shortens what it was sent still received the surname, the
2.9 builds in the stores would keep showing it, and the web build is one
devtools tab away from the raw response. Done on the server, the change reaches
every build at once.

- **The rule** is `shortDisplayName` in `packages/shared`: trim and collapse
  spaces; one word stays as it is; otherwise every word but the last, then the
  first grapheme of the last and a dot ("Ana Maria Silva" → "Ana Maria S.",
  "محمد علي" → "محمد ع."). A name already ending in an initial is left alone,
  and so is anything in Chinese, Japanese or Korean script, which puts the
  family name first — cutting the last word there would hide the wrong half.
- **Where it applies:** every place another member's name leaves the server —
  profiles (`toPublicProfile`, the signed-out shared profile), Discover and
  search, the chat list, calls, followers and visitors, posts, comments and
  likes, testimonials, polls, sticker gifts, referrals, the leaderboards,
  push titles and bodies, digest and notification mails, share cards, and the
  speaker on an Echo card (shortened when it is read too, so cards copied
  before this stop sending the surname without a backfill).
- **The exceptions:** the owner — `GET /profiles/me`, the edit screen, and
  `GET /profiles/:id` when it is their own id — and the operator panel and
  the operator's mails, which are read by us rather than by other members.
- **Search is unchanged.** `nameTokens` still holds every word, so typing the
  whole name finds the person and a surname alone still matches. That lets
  somebody who already knows a surname confirm it — and, since every word
  matches as a prefix, spell one out a letter at a time at the search's 60 a
  minute. Accepted for now: the point is that a stranger is not shown it, not
  that a name somebody already half knows cannot be looked up.

## Venus is a free sticker pack, owned by everybody

**23 October 2026.** `stickers.venus` — thirty stickers of LangX's cat — is
priced 0, and a price of 0 means "included": every account owns it without
buying it. Nothing is written to profiles. `ownedCosmetics` adds the included
packs whenever ownership is read: the wallet the app draws, the sticker send
gate, the purchase check (buying it is refused as already owned) and the store
and keyboards on the client. A pack made free later reaches every account at
once, with no backfill and nobody left out.

- **Not giftable.** `isGiftableCosmetic` refuses it as `notGiftable`: the
  other person already has it, and a gift of nothing would still use up the
  giver's week and the recipient's month.
- **Sticker packs only.** A free frame or title would be a rung everybody
  stands on, and `ladderOpen` was never written for that; a test holds the
  catalogue to it. "Twelve stickers a pack" is a promise about what token
  buys, so the included pack is exempt from it.
- **Raster, not SVG.** The art is the polished mascot rig, die-cut with a
  white border and a soft shadow, which an outlined SVG would lose. 384 px
  WebP, under 32 KB each, about 650 KB for the pack. Vector renders only:
  photos of the real cat stay out of every repo.
- **The same art is a public Telegram set**, `t.me/addstickers/venus_langx`,
  published from the admin bot — the link langx.io's Venus page uses. The
  Telegram set is 512 px PNG and is not generated from this repo. "Add to
  Telegram" on the pack page (31 October 2026) only opens that link, so it
  needs no native module and ships over the air, behind `telegramStickers`
  for the same reason `whatsappStickers` is a flag. Neither button, nor the
  questions on Venus's page, says how many stickers go across: WhatsApp takes
  thirty of the sixty, and Behic asked for no number on either.
- **No one language leads it** (25 October 2026). It first shipped six word
  stickers twice, in Turkish and in English. For an app in eight languages
  that read as a Turkish pack, so the words are English now — thanks, good
  morning, good night, let's practise — and eight stickers say hello, one in
  each language the app speaks. The six retired ids still draw, as the
  sticker that replaced them, because sent messages keep their ids.
- **Sixty, mostly wordless** (25 October 2026). The pack doubled to sixty
  from the mascot's new faces, poses and inventory — her fish, the treat
  tube, the box, the notes she sits on. Thirty-eight carry no words, so they
  read in any chat at sticker size. Every language gets the same greetings,
  hello and thanks, eight of each; English alone adds six more words,
  because it is the language most partners share. Turkish gets exactly what
  the others get. `tesekkurler` is a live id again, as the Turkish thanks,
  so it left `RETIRED_STICKERS`. About 1.3 MB for the pack now, still under
  32 KB a sticker. WhatsApp stops at thirty a pack, and Behic wanted one
  pack there, not two parts, so the export stays `venus` with thirty chosen
  from the sixty: one per meaning, wordless where a wordless one says it.
  The choice is the `stickers` list in `WHATSAPP_PACKS`.

## Copilot opens to every account; the flag is the off switch

> **Amended 26 October 2026 — the paywall says "Beta" now, not "Beta, rolling out". See _Copilot is a beta on every plan; Pro is more answers_ below.**

**25 October 2026.** Behic asked for the per-account allow-list to go:
Copilot is a beta already, it should reach everybody, and if something goes
wrong he switches it off. So `profiles.copilotAccess`, the operator routes that
set and listed it (`POST /admin/users/:userId/copilot`,
`GET /admin/copilot/access`) and the panel's Copilot access switches are
removed. What decides is what decided before the list was added: the
operator's `flags.copilotEnabled`, a key, and the person's own consent.

- **The off switch is `copilotEnabled` on the Flags page.** It reaches every
  client within about ten seconds, the app hides Copilot exactly as it does for
  no key, and nobody is asked anything. There is no smaller lever any more:
  the switch is for everybody or for nobody.
- **The bill is still bounded.** `copilotPer24h` per person and
  `COPILOT_RULES.globalCallsPerDay` for everybody together are unchanged, so
  more people means the day's calls run out sooner, not a larger bill.
- **A report needs the consent instead.** Reporting an answer was limited to
  allow-listed accounts so it could not be a free-text door into the
  operators' queue. Nobody is shown an answer before agreeing to the sheet, so
  the consent is now that line.
- **The old dates are gone.** The three profiles that carried `copilotAccess`
  had it unset in production the same day, after the change merged; their
  consent was left as it was. The audit actions
  `copilot.allow` and `copilot.revoke` stay in `ADMIN_ACTIONS` for the rows
  that carry them.
- **The paywall keeps "Beta, rolling out".** Copilot is drawn only in the v3
  look, so a buyer on an older build still does not get it, and the qualifier
  is a separate copy decision (_Copilot is sold as a beta, rolling out_).

## Moderators are members, so every decision is reviewed

**25 October 2026.** Moderators are picked from among the people using the
app, not hired, so the role is built as a narrow door that an operator can see
through rather than a smaller admin flag.

- **A field, not a list.** `profiles.moderator: { since, by }`, written only by
  `POST /admin/users/:userId/moderator`. An official account, a suspended or a
  deleted one cannot be made one; an operator can, for the chip and the list. `requireModerator` refuses a
  suspended moderator before it looks at the role, so nobody can moderate
  their own suspension away.
- **Their own routes.** `/mod/*` rather than `/admin/*` with a role check per
  route: `requireAdmin` stays exactly as it was, so a moderator cannot reach a
  gift, a reward, a bounty, an unfreeze or anything added to the panel later.
  The decision itself still goes through `applyReviewDecision`, so it is the
  same decision the panel and the emailed link make.
- **A smaller queue.** Open reports only, and never one about an operator, an
  official account, another moderator or the moderator themself. A report
  the moderator filed is in it, so what they spot they report and then
  decide; the operator reviews that decision like any other, and deciding
  never pays a reporter's reward. The
  reporter's identity is never sent: a member deciding about another member
  should not learn who reported whom, and the thread labels its two sides
  rather than naming them.
- **Timed suspensions with a reason.** At most `MOD_SUSPENSION_MAX_DAYS`, and
  a note of `MOD_NOTE_MIN` characters or more, refused by the schema rather
  than by the form. No permanent ban, no lifting, no appeals, no bulk action.
- **Prepared words only.** A moderator's warning is one of `REPORT_WARNINGS`,
  sent from @langx; the body is a reason, and the server writes the text.
  Nobody speaks as @langx in their own words without being an operator.
- **Every decision is a row.** `moderatorActions` is the operator's queue:
  approve, undo or thank. Undo claims the row atomically, lifts a suspension
  only while it is still that decision's — a newer one from somebody else is
  left alone — unhides what was hidden and reopens the report. A warning
  cannot be unsent; undoing one only marks it.
- **Thanks per decision, ranked.** The reward is `moderatorReward`, paid with
  the decision's id as `refId`, so the ledger's unique index pays each decision
  once. It is not in `TOKEN_GRANT_KINDS`: _The leaderboard counts every reward_
  applies, and a moderator's thanks is earned like a report's.
- **Visible to everyone.** Settings → Moderators lists them, and a MOD chip
  sits beside PRO on their profile. A role somebody exercises over others
  should not be secret. The page a shared link opens carries the chip too,
  as `moderator: true` and nothing about who granted it or when.

## Copilot is a beta on every plan; Pro is more answers

**26 October 2026.** Supersedes _Copilot is sold as a beta, rolling out_. That
entry qualified Copilot because a buyer might not get it; with the allow-list
gone (_Copilot opens to every account; the flag is the off switch_) whoever the
switch reaches has it, on either plan. Behic asked for it to reach every
account now, as a beta, with no invitation
(`docs/plans/products-and-transparency.md`, item 0). The words follow.

- **The qualifier is "Beta".** `paywall.betaTag` in every locale, read through
  `pendingTag` by the paywall's rows, its comparison and the plan page. "Rolling
  out" and "it may not be on for your account yet" are gone. The chip on every
  answer stays "Copilot · Beta", and the consent sheet is unchanged.
- **Pro is more answers, not the feature.** The paywall's Copilot row reads
  `PLAN_LIMITS.copilotPer24h` for both columns, under "Copilot answers a day",
  the way translations read theirs: the free plan's allowance against Pro's.
  Its title is "More Copilot answers" and its body quotes the free number. So a
  benefit in beta no longer blanks its Pro cell: `CompareCell`'s `beta` kind
  and `paywall.compareBeta` are gone, and "Beta" sits beside the row's label
  (`CompareRow.tag`).
- **`PLAN_LIMITS.*.copilot` is left as it was.** Nothing reads it to refuse
  anybody, and the paywall no longer reads it for this row. `true` on free
  would take `copilot` out of `PRO_FEATURES`, and with it the paywall's
  `feature` param and its analytics, for no change anybody sees; its comment
  says so.
- **Still never "part of Pro".** `sellableFeature` keeps refusing to name a
  beta as the feature the paywall opened over, now for a second reason as
  well: the free plan has Copilot too. "What you have" keeps its "Beta" tag,
  and the "What's Pro?" sheet still leaves it out of "And N more".
- **v3 decides who sees it.** The old thread draws no Copilot, so "every plan"
  is every account on v3 (`flags.v3Home`). Switching `copilotEnabled` on in
  production waits for v3 to be on for everybody, and is a person's job.
- **The other copies** — the website's plans page, the GitBook docs and
  copilot.langx.io — say the same in their own repos, by `CLAUDE.md`'s rule
  that a change in what a plan includes is mirrored by hand.

> **Note, 28 October 2026.** The switch-on above has happened: production's
> `GET /app-config` reports `flags.copilotEnabled` on, with `flags.v3Home` on
> beside it. When it was switched on was not recorded.

## For you weighs how lately somebody was here

**28 October 2026.** Amends _Discovery puts the people who answer first, behind
a switch_. With that switch off — as it is in production — last activity only
broke ties in `recommended`, after the language fit and shared interests. So an
account opened once a month ago and fitting well sat at the top of For you,
ahead of everybody who was here yesterday and fitted a little less: the first
rows went to people unlikely to answer. Behic saw exactly that.

The score now carries a recency term, on or off the switch:
`DISCOVERY_RECENCY_WEIGHT` halved every `DISCOVERY_RECENCY_HALF_LIFE_DAYS` of
absence — two points today, one after three days, under a tenth after two
weeks. Two points is a mutual fit's worth, chosen so that a one-sided fit here
today leads a mutual fit gone a month, a mutual fit from three days ago draws
level with it, and between people seen on the same day the fit still decides.
A term rather than the dormant bucket switched on alone: a bucket is a cliff at
one age and says nothing inside it, which is why a 13-day-idle mutual fit
still led somebody here an hour ago under the switch.

Age is measured from page one's moment, read off the pinned online cutoff, so
the score holds still across pages under the offset cursor. Online-first still
leads, and the dormant bucket still sits in front of the score when the switch
is on. `active` and `nearby` are untouched — they answer a question the reader
asked. The claim in the reply-first entry that a mutual fit "always leads a
one-sided one" inside a bucket now holds only between people seen as recently.

## A deleted account takes no messages, and its thread says so

**31 October 2026.** A suspended account has refused messages since moderation
landed (`RECIPIENT_SUSPENDED` in `recordMessage` and `startConversation`), and
its thread puts the composer away for a line that says why. A deleted one did
neither. Its profile said "Account deleted", and its thread still offered the
composer: a message written there was stored, showed "Sent", and was never
read — the account's sessions were destroyed the moment `deletedAt` was
written. Behic sent one. The scheduled-messages entry above already claimed a
partner "deleted since" refused a scheduled send; nothing made that true.

- **Its own code, `RECIPIENT_DELETED`**, rather than reusing the suspended
  one, because the sentence differs and the reader is owed the true one.
  403, as its sibling is.
- **Both writes refuse it.** `recordMessage`, which every message of every
  type and both transports go through, scheduled sends included; and
  `startConversation`, which writes its own first message — the profile
  route still answers for a deleting account, so a link or a cached profile
  reaches the first-message screen. In both, deletion is asked before
  suspension, the order `accountStatus` already uses.
- **A purged account is the same answer.** After the grace period the profile
  is gone and the thread is left behind, so a missing recipient profile reads
  as deleted. Our own accounts writing out stay exempt, as they are from the
  suspension check. Both halves are one function, `assertRecipientReachable`.
- **Media is refused before the bytes**: at the upload URL, and in
  `message:media` before the unit is spent and the upload claimed. Refused
  only at the write, the claim had already taken the file off the sweep's
  list, and nothing named it any more.
- **Scheduling refuses it up front**, with the same two codes, rather than
  queueing a message that would fail at nine.
- **The thread reads like a suspended one**: `readOnly`, every control that
  would send gone (the "Correct it" / "Say it" answer under a sentence
  included, and Edit, whose composer is gone), and `chat.deletedOnly` where
  the composer was. Forward stays: it sends to somebody else. The header says
  "Account deleted" or "Suspended" where it said "Last seen".
- **A refusal is believed.** The profile is cached for minutes, and a purged
  account has none to read again — its 404 is the same answer a block gets,
  so it cannot be read as "deleted". So a send from the thread's own composer
  or menus refused with either code makes it read-only at once, until the
  profile is next read successfully — a purged one never is. Both codes are
  only sent after the block check, so believing them leaks nothing. The
  sticker, time, quiz and phrase screens do not feed this yet; inside the
  cache window they say only that the send failed.

## A first message can be a wave

The empty thread offers Venus's `hello` sticker under her picture, and one tap
sends it as the whole first message — the wave other language-exchange apps
put there, for somebody who has nothing to say to a stranger yet.

- **`POST /conversations` takes a sentence or a sticker**, never both. A
  sticker is the one kind besides text: only an id travels, so the
  first-message media gate has nothing to protect anyone from, and every
  other kind a thread can carry presumes somebody is already listening.
- **It is a first message like any other.** It spends a new chat (or the
  newcomer hello), passes the same refusals in the same order, and is
  announced and paid out the same way. Ownership is checked by
  `assertCanSendSticker`, the guard `sendSticker` uses, so opening a thread is
  not a way round buying a pack.
- **From Venus's pack** because it is priced 0 and so owned by every account:
  the wave never has to ask whether it can be sent.
- **Gone once the field has text**, as the starters are, so a sentence half
  typed is never dropped for a wave.

## No feature has an age rule of its own beyond the sign-up floor

_9 November 2026._ Behic removed every adult-only rule (`ADULT_AGE`, 18) that
sat on top of the sign-up floor (`MINIMUM_AGE`, 16). The app already decides
who may hold an account, at sign-up; whoever it admits now gets every feature
on the same terms. This is the decision _Copilot has no age rule of its own,
and 24 a day for Pro_ made for one feature, taken for the rest:

- **"New on LangX"** (`GET /discovery/new`) and the **New sort**
  (`sort=new`) list 16- and 17-year-olds, and are shown to them. A guest
  viewer gets the strip too: the guest check existed only because a guest's
  `1900-01-01` would have passed the age check.
- **The newcomer hello** is free to and from a 16- or 17-year-old.
- **Sticker gifts** can be given by and to a 16- or 17-year-old.
- **The Pro Week** goes to a new 16- or 17-year-old account like any other;
  the `minor` refusal is gone.

`ADULT_AGE`, `adultBornOnOrBefore` and `isAdult` are deleted with them. The
entries that introduced each rule — _Discovery puts the people who answer
first, behind a switch_, _A hello to a newcomer is free, behind a switch_, _A
sticker pack can be given to a chat partner, behind a switch_ and _The Pro
Week: a week of Pro at sign-up, behind a switch_ — still say why they were
written; this entry is what changed since.

**Not touched here: the streak repair push.** It skips readers under
`STREAK_REPAIR_PUSH_MIN_AGE` (18) because the EU's guidance on minors under
DSA Article 28 asks for streak pushes to be off by default for them. That is a
rule about what is pushed at a minor rather than about who can reach one, so
it is a separate decision and this change leaves it as it was.

## Paying for Pro brings tokens each month, and a week of Pro to give

_1 December 2026._ Behic decided two things a paid Pro plan adds, both behind
`flags.proPerks`, which started off (retired 3 December — see the end):

- **1,500 tokens each calendar month** (`TOKEN_RULES.proMonthly`, kind
  `proMonthly`). Paid by a pass on the notification timer, keyed on the month
  in the ledger, so a month is paid once however often the pass runs.
- **One week of Pro a month to give** somebody the subscriber talks to
  (`proPartnerGift.ts`, `source: 'partner'` on a `proGifts` row). Granted,
  announced and ended by the same path as every other gift of Pro.

**This amends the oldest promise about tokens.** Until now money never put a
token in the payer's own wallet: _A new account starts with tokens, and grants
do not rank you_, `welcomePack.ts` and every public page said tokens "cannot be
bought". The monthly tokens make that false for a subscriber, and that is the
decision, not an accident of it. Two things keep what the promise protected:

- **They do not rank.** `proMonthly` is in `TOKEN_GRANT_KINDS`, so it credits
  the all-time total (a balance comes from there) and never the week, month or
  year tables. Money still moves nobody up a board other people climb by
  writing corrections.
- **Tokens still buy no Pro.** The direction that would make farming a
  substitute for subscribing is unchanged.

**"Paying" means `isPaidPurchase`**: a paid tier, bought in a real store,
past its free week. A store trial, a gift of Pro (streak, invite, code,
operator, the Pro Week) and the v1 lifetime grant earn neither perk. For the
gift that is the whole guard against a chain: a week given this way cannot
be given on, because the person holding it is not paying.

**Why 1,500.** Seven and a half streak freezes, three of the cheapest frame,
a pack of stickers; about a week and a half of days at the message cap.
Enough to feel each month, not enough that a subscriber's wallet outgrows
what talking earns.

**The partner gift takes the sticker gift's gate.** The thread must have
passed `stickerGiftThreadOpen` (50 messages each, 3 days), "keep talking" is
answered before anything about the other person, and a report between the
two, a suspension or a shared network or device is `unavailable`, never
explained. Somebody who already holds Pro by any road is refused
(`alreadyPro`): a promotional grant beside a plan they have would change
nothing. The cap is the key space — `partner:<giver>:<month>:<slot>` — so a
double tap is answered with the gift it already made.

**No row in the thread.** A new message type would draw as a broken row in
every app released before this one. The recipient hears from @langx, in
their language, with the giver's name; the giver's sheet says it landed.

**Before the flag goes on:** the website, the GitBook docs, token.langx.io
and the Terms must stop saying tokens cannot be bought. The website and
GitBook changes are drafted beside this one; token.langx.io and the Terms are
not.

_Amended 3 December 2026._ Behic retired the flag: both perks are on for
every payer from the merge that removed it, and the paywall lists them
(`monthlyTokens`, `partnerGift` in `PRO_BENEFITS`), each body saying the free
week does not count. The plan page's "What you have" never ticks them — the
perks block above it draws them, asking the server whether the plan is paid.
`GET /app-config` keeps answering `flags.proPerks: true` for the build that
read it, as it does `v3Home`. The website and GitBook pages went out with it;
token.langx.io and the Terms were still to change.

## The redesign is the only look, and `v3Home` is no longer a switch

_1 December 2026._ Behic retired `flags.v3Home`: the redesign is on for
everybody, so the second look it guarded is deleted rather than kept beside
it. Every route draws its v3 screen directly, `useV3Home`, `useV3HomeLatch`,
`useV3LaunchLook` and the launch latch in `lib/v3Home.ts` are gone, and so is
the splash's wait for `/app-config` (`V3_HOME_WAIT_MS`) — it existed only so
the first frame drew the right bar.

**The API still says yes.** Builds released before this read `flags.v3Home`
once per launch, and a missing or false value draws the old tabs and screens.
So the switch left `appConfigSchema.flags` — the Flags page cannot turn it
off, and `scripts/maintenance.ts flag v3Home` is refused like any unknown name
— but `GET /app-config` answers `v3Home: true` whatever the stored document
holds (`appConfigResponseSchema`). It can go when `minVersion` has passed
every build that reads it.

**What went with the old look.** The parity tests that held each v3 screen to
the one it replaced (`*ScreensV3.test.ts`, `iconButtonParity`,
`callV3Parity`) had nothing left to compare against and are deleted; the
checks in them that were about v3 alone — a drawing makes no request of its
own, a sheet reads only `theme.v3`, a handle is its own adjustable control —
were kept. The legacy components only the old look drew, the message keys
only they said, their style entries and their lines on the literal-`fontSize`
allowlist went too.

The entries above that say "behind `flags.v3Home`" still say why each screen
was built the way it was; this entry is what changed since.

## A sale is an offering, and the app only reads it

_1 December 2026._ Black Friday 2026: 40% off the **first** month or the first
year of Pro, from now to the end of 31 December (Toronto), for anybody who does
not already pay — never subscribed, or subscribed and lapsed. No free week
during the sale, on any store: the discount takes its place.

**A RevenueCat offering carries the whole sale.** `black_friday_2026` has the
same `$rc_*` package ids as `default`, so `PACKAGES` does not change, and a
Targeting rule makes it `current` for the sale's window — it starts and ends on
its own. Its metadata says that a campaign is running and which store offer
carries it (`apps/mobile/src/lib/campaign.ts`). Without that metadata the app
behaves exactly as on any other day, which is why the code could merge before
anything was set up in a console.

Each store sells the first period its own way, and the app reads each one off
the product data it already fetches:

- **App Store, never subscribed:** the introductory offer — the slot the free
  week lives in, and Apple allows one per group per Apple ID. For the sale it
  holds a paid first period; the free week is scheduled back for 1 January.
- **App Store, lapsed:** their introductory offer is spent, so a promotional
  offer, signed per purchase. If it cannot be signed nothing is bought: the
  card showed the discounted price, and charging the full one behind it is the
  thing not to do.
- **Play:** a "developer determined" offer on each base plan, tagged
  `rc-ignore-offer` so RevenueCat never picks it by itself; the app buys that
  option by name.
- **Web:** two new RevenueCat Billing products without a trial and with an
  introductory price. Web prices are immutable and so is a product's trial,
  hence new products, in the campaign offering's web slots only. Not discount
  codes: `purchases.purchase()` has no public parameter for one in the SDK we
  ship, and an introductory price comes back through `getOfferings` like any
  other, so the paywall reads it the same way.

**The percentage is never written into the app.** The paywall computes it from
the two prices the store reported (`discountPercent`), for the reason
`planSaving.ts` gives for the yearly saving. The mail, the push and the
broadcast cannot ask a store, so they say the one number the consoles were set
to, `BLACK_FRIDAY_SALE.percent` in `packages/shared`.

**Nobody who holds Pro is told.** The paywall shows a held plan instead of
cards, so a subscriber never sees the sale. The nudge (`promo.blackFriday2026`)
and the broadcast (`--audience free`) leave out every account whose
`entitlement.tier` is not free — paid for or given. A subscriber reading that
the price just fell is how a sale becomes refund requests, and their renewals
are untouched.

**One OTA, no build.** Every SDK call used — `getPromotionalOffer`,
`purchaseDiscountedPackage`, `purchaseSubscriptionOption` — is already in
`react-native-purchases` 10.10.

**Known, and accepted for one month:** somebody can take the monthly discount,
let it lapse and take it again inside December; and a build that never picked
up the OTA shows full prices while the App Store still applies the
introductory offer it holds. Steps to open and close the sale are in
`release-runbook.md` → _Black Friday 2026_.
