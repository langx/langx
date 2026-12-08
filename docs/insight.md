# insight.langx.io — the public stats page

One page, no login, built entirely from our own database: how many people are
here, how much they write, how much they correct, and in which languages.

It exists because v1 published its numbers and v2 stopped being able to. The
reasoning is in [`decisions.md`](decisions.md) → _The analytics dashboard is
private, and that decides the tool_, and the short version is that the internal
dashboard now reads out conversion and churn, which cannot be published, while
the transparency v1's `insight.langx.io` was carrying still can be. This is
that transparency as a separate artefact: **a different page, a different
audience, and a different source of data** — not the private dashboard with a
lock removed.

The hostname is singular, and not a choice: `insight.langx.io` is where v1's
Plausible was, and two things that already shipped still point at it — the
"Insights" row on Our Kitchen (`apps/mobile/src/lib/externalLinks.ts`) and the
badge in the repository's own README. Both have been dead since that instance
went away. This page is what makes them work again, which is also why the
route, the module and this file are named for it in the singular. Do not
"correct" any of them to `insights`; that spelling has nothing pointing at it.

## The line

| On the page                                                    | Never on the page                                       |
| -------------------------------------------------------------- | ------------------------------------------------------- |
| Members, messages, calls, post corrections, languages          | Revenue, subscriptions, plan mix                        |
| New members / messages / calls / post corrections per day, 30d | Conversion, retention, funnel steps, churn              |
| The most-learned and most-spoken languages                     | Channels, campaigns, where installs come from           |
| Longest streak of anyone here now, how many are on a streak    | Anything keyed to a person: handles, ids, cities, dates |

The right-hand column is not a backlog. Publishing it hands pricing and channel
strategy to anyone who asks, permanently — a share link can be switched off,
what has already been read cannot be unread.

Most of that column **is** computed, and is on the operator dashboard:
`apps/api/src/modules/admin/stats.ts`, served as `GET /admin/stats` behind
`requireAdmin`. That module is deliberately separate from `publicStats.ts`
rather than a superset of it, and the separation is the safeguard: this file's
module is served unauthenticated to the world, so a number added to it is
published by that act alone. Add a private number to the admin module. The
admin module reads this one rather than recomputing beside it.

Everything on the left is a count over a whole collection. No document is read
out, and the smallest group is a language. Guests and deleted accounts are left
out of every count of people — members, languages and streaks: a guest is a
browsing session with no account behind it, and would inflate all of them.
Messages and post corrections count rows, not people, so a deleted account's
messages are still in them; they stay in the other person's thread with their
words removed.

Three of those numbers are narrower than their names, and both pages word them
by what is counted:

- **Corrections are the feed's.** `corrections` counts `postCorrections`. A
  correction made in a chat is a message (`type: 'correction'`) and is counted
  in `messages`. So there is no corrections-against-messages ratio on either
  page: it would understate the teaching and overstate the talking.
- **"On a streak" is not "today".** `streaks.active` counts every streak above
  zero, and a streak is only reset once it is three days stale, so it includes
  runs last fed yesterday and the day before. `streaks.longest` is the longest
  any account that exists now has had; a deleted account's takes its record
  with it.
- **Calls are the ones people talked in.** `calls` counts call rows in
  `messages` with `outcome: 'completed'`; a missed, declined or failed call
  is left out. A call's row is never counted in `messages`. The app's page
  draws calls; `insight.html` does not yet.

The app draws the same numbers on its Transparency page
(`apps/mobile/src/screens/TransparencyScreenV3.tsx`), in the reader's own
language. It reads this endpoint and nothing else, and parses the answer with
`publicStatsSchema` from `packages/shared`, the type the API writes it in.

## Where it lives

| Part    | Where                                                                           |
| ------- | ------------------------------------------------------------------------------- |
| Numbers | `apps/api/src/modules/insight/publicStats.ts`, served as `GET /public/stats`    |
| Page    | `apps/api/assets/insight.html`, served as `GET /public/insight`                 |
| Logo    | `apps/api/assets/lockup*.png` and `icon.png`, as `GET /public/insight/<name>`   |
| Routes  | `apps/api/src/routes/public.ts`, beside the newsletter form and the token board |

The three images are **downscales of `langx/branding`**, not new artwork:
`brand/logo/lockup-horizontal.png` and its dark twin at 128px tall,
and `logo-rounded.png` at 64² for the favicon. The masters are 1024px tall and
about 145KB each, which is the right size for a store listing and the wrong one
for a logo drawn thirty pixels high. They are copies kept by hand like every
other one in [`repo-map.md`](repo-map.md): if the lockup is redrawn there, these
go stale and nothing will say so. The dark file is swapped in by
`prefers-color-scheme` — the mark keeps its yellow in both grounds and only the
wordmark changes, which is why there are two of them and not one.

The page is a static document that fetches `/public/stats` for its numbers, so
it ships with the endpoint it reads and can never be a version behind it. It is
served by the API rather than from Cloudflare Pages for that reason, and
because it needs no build step of its own: `fly deploy -a langx-api` is the
whole deployment.

The numbers are recomputed at most every ten minutes and held in memory, and
the response says so in `cache-control`. Every field is a collection scan, and
nothing on a public page is worth a database pass per visitor.

## Pointing the domain at it

Two by-hand steps in two dashboards, the same kind as everything in
[`repo-map.md`](repo-map.md). The root of the hostname is **not** one of them:
`GET /` redirects to the page from `routes/public.ts` when the host's first
label is `insight`, so a Cloudflare redirect rule is not needed and one less
setting lives somewhere nobody can read from a checkout.

1. **Cloudflare DNS**: `insight` as `A` and `AAAA` to the same Fly addresses
   `api` already uses, proxied. Copying `api` rather than inventing a record is
   the whole trick — that hostname is this Fly app behind Cloudflare and is
   known to work, and the zone's SSL mode already suits it.
2. **Fly**: `fly certs add insight.langx.io -a langx-api`, then
   `fly certs show insight.langx.io -a langx-api` until it reads `Issued`.

**The order of those two is a trap, and it cost an afternoon.** Behind
Cloudflare's proxy, Fly cannot do HTTP validation — Cloudflare terminates the
TLS the challenge would arrive over. Fly says so and asks for a
`_fly-ownership` TXT record instead; `fly certs setup insight.langx.io` prints
it, and a TXT record has no proxy setting to get wrong. Until the certificate
is issued, Cloudflare has nothing to connect to on the origin leg and the
hostname answers **525** — which reads like a mistake in the DNS and is not
one. The alternatives are to add that TXT record, or to leave the record
unproxied until the certificate is issued and turn the proxy on afterwards.

`api.langx.io/public/insight` keeps working throughout; the domain is a nicer
address for the same page, not a second deployment of it.

## Changing what is on it

The numbers are typed in `publicStats.ts` and drawn in `insight.html`, and the
two are the whole of it — there is no dashboard to configure and nothing to
click. Adding a field means adding it to the table at the top of this file
first, because that table is the promise; if a proposed field belongs in the
right-hand column, the answer is no, and the place it belongs is the private
PostHog project ([`analytics.md`](analytics.md)).

The page is English-only. It is not the app: the eight-locale rule applies to
`apps/mobile/src/i18n`, and this is a public web page like langx.io, which is
also English.
