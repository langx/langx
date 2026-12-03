# Everything this app sends

One page listing every message that leaves LangX — mail and push — with what
triggers it, which switch gates it, and what stops it arriving twice. The
reasoning behind the shape of it is in [`decisions.md`](decisions.md); the
operational side (schedulers, secrets, the campaign warm-up) is in
[`self-host.md`](self-host.md). This is the catalogue.

## The three classes

Everything here is one of three things, and which one it is decides whether
there is a switch, an unsubscribe link, or neither.

| Class             | Asks a preference?         | Unsubscribe?   | Why                                                                                                                                                                                               |
| ----------------- | -------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Transactional** | no                         | no             | It answers something the person just did, or it is about their money or their account's safety. A switch whose honest label is "do not tell me when somebody signs in as me" is not one to offer. |
| **Notification**  | yes, per kind per channel  | yes, one click | They asked for it by installing the app. Push leaves when it happens; **mail leaves once a day**, as one digest — see below.                                                                      |
| **Campaign**      | `promotions` must allow it | yes, one click | A decision somebody makes on a particular day. Queued by hand, dripped by the API.                                                                                                                |

### One mail a day

Every notification email is a **section of one letter**, sent at 19:00 on the
reader's own clock, and only when something is actually pending. Two rules make
that true rather than aspirational:

- **Nothing pending, nothing sent.** A section is either a _trigger_ —
  something happened — or a _passenger_, which rides along in a mail that is
  going anyway and may never summon one. The suggestions are a passenger, and
  so is anything a push has already delivered to a phone.
- **Read is read, whichever screen read it.** The four sections that also have
  a row in the notification centre ask it before they claim to be news, and a
  pile with nothing unread left in it is a passenger for the same reason a
  push already sent is — see _Reading counts_ below.
- **Marketing runs an hour later and stands down.** The nine nudges and the
  monthly recap moved to 20:00 local, and both skip anybody whose digest has
  already gone out today.

Security and transactional mail sit outside all of this: they answer something
that just happened, and are never batched or held back.

The assembler is `modules/notifications/digest.ts`; each section is built by
the module that owns its subject.

## The eight kinds

`NOTIFICATION_TYPES` in `packages/shared/src/notifications.ts`. Every kind has
two channels and both are real.

| Kind            | Push    | Email   | Covers                                                                                                     |
| --------------- | ------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `messages`      | on      | on      | Chat, and the unread section                                                                               |
| `streak`        | on      | on      | The evening nudge, and the repair offer                                                                    |
| `badges`        | on      | on      | A badge earned                                                                                             |
| `profileVisits` | on      | on      | Who looked at you                                                                                          |
| `meetings`      | on      | on      | Push: an hour before. Mail: what tomorrow's diary holds                                                    |
| `social`        | on      | on      | The feed reacting to you                                                                                   |
| `wallet`        | on      | on      | Tokens arriving                                                                                            |
| `promotions`    | **off** | **on**  | Marketing, the newsletter, campaigns, and the suggestions                                                  |
| `echo`          | on      | **off** | Cards due in Echo. The only service kind with mail off — the 19:00 digest is already a letter at that hour |

`promotions.email` defaults **on** since 10 September 2026 — the reversal is
in `decisions.md`. `promotions.push` stays off: nobody asked to be buzzed at
by marketing.

`badges`, `meetings` and `wallet` email moved from off to on when the digest
landed. What kept them off was never the content — it was that none of them is
worth _a letter_. A paragraph in one that was going out anyway costs no
envelope, so the objection went away with the envelopes.

An email switch now decides whether a kind gets a **paragraph**, not whether it
gets a message of its own. Turn them all off and no digest is sent at all —
which is also what the footer's one-click unsubscribe does, since a letter
carrying every kind cannot honestly offer to stop one of them.

---

## 1. Transactional — no switch, no unsubscribe

| Message                            | Fires on                                           | Channels                      | Once because                                    |
| ---------------------------------- | -------------------------------------------------- | ----------------------------- | ----------------------------------------------- |
| Verify your email                  | sign-up                                            | email                         | Better Auth mints the link                      |
| Reset your password                | forgot password                                    | email                         | —                                               |
| Sign-in link                       | magic-link request                                 | email                         | single-use, 15 min                              |
| You already have an account        | sign-up over an existing address                   | email                         | —                                               |
| Confirm account deletion           | delete request                                     | email                         | token burned on use                             |
| **Welcome to LangX**               | onboarding completes                               | email                         | `createProfile` refuses a second profile        |
| **Confirm your email** (reminder)  | unverified 24 h after sign-up, never after a week  | email                         | ledger `verifyReminder:<id>:once`               |
| **Finish your profile** (reminder) | signed up, no profile, 24 h–7 days old             | email                         | ledger `onboardingReminder:<id>:once`           |
| Bounty paid                        | a report is confirmed                              | @langx message + push + email | the ledger's unique `{userId, kind, refId}`     |
| **Thanks for a report**            | an operator rewards whoever reported somebody      | @langx message + push         | the ledger's unique `{userId, kind, refId}`     |
| **Thanks for moderating**          | an operator rewards one moderator decision         | @langx message + push         | the ledger's unique `{userId, kind, refId}`     |
| **The v1 lifetime gift**           | a restore grants a lifetime tier                   | @langx message + push + email | ledger `lifetimeGift:<id>:once`                 |
| **Welcome back from v1**           | first session on a `precreatedFromV1` row          | @langx message                | `sender_client_id_unique` on `welcomeback:<id>` |
| **Where did you hear about us?**   | onboarding completes, right after the @langx hello | @langx message (poll)         | `sender_client_id_unique` on `heard-about:<id>` |
| **Your account is open again**     | a timed suspension's end date passes, within a day | @langx message + push         | ledger `suspensionEnded:<id>:<until>`           |
| Report received / feedback         | somebody reports or writes in                      | email to support              | —                                               |

The lifetime gift and the bounty receipt are the two transactional messages
that also arrive as a **message in the app**: news with no action attached,
which a screen cannot hold onto and a thread can. The receipt says in the
thread exactly what its mail says, and its push still opens the wallet, where
the number is. The gift's push is the only one in this table that opens a
conversation rather than a screen, because there the letter is the news: it
quotes what they finished v1 with, what converted at `legacyTokenDivisor`, and
the balance as it stands when the letter is written — three numbers from three
sources, which is why `lifetimeGiftNotice.ts` reads them itself rather than
being handed them.

The welcome-back is the third message in the app here, and the only line in
this table with **no push at all**. Two reasons, and either alone would be
enough. It is sent from `session.create.after`, which runs on every sign-in and
not only the first — `deliverOfficialMessage` answers a repeated `clientId`
with the message it already wrote, so a fan-out would push the same greeting
forever, and a ledger claim would not stop it because those rows expire after
thirty days. And the badge it is about pushes that evening anyway: two knocks
for one piece of news is one too many.

**Where did you hear about us?** is a poll from @langx, sent by
`official/heardAbout.ts` straight after the in-app welcome — new accounts only,
never the welcome-back, because somebody returning from v1 knows where they
heard of us and would only blur the answer. It does not push: the welcome a
second earlier already did. One `pollId` (`HEARD_ABOUT_POLL_ID`) for every
language, so the answers add up in `pollAnswers`; the operator panel reads them
on the measure screen, and the Telegram bot in `langx/admin-tg` announces each
first answer from a change stream on that collection — nothing in this repo
talks to Telegram.

Whoever earned a rung and has **not** come back is not in this table at all:
there is nothing to notify an account nobody has opened. The same goes for the
welcome-back — a `precreatedFromV1` row nobody has ever signed into has no
languages to be written to in. That population's channel is the email
win-back, `audiencePlan(db, 'v1')`.

**Your account is open again** is the one line here that fires on a date an
operator set passing. A suspension is one field and one comparison (`moderation/suspension.ts`): nothing sweeps it, so nothing was
there to notice it ending, and the person found out by opening the app and no
longer being refused. `moderation/suspensionEnded.ts` reads `suspension.until`
on the half-hourly tick and writes once per end date — a second suspension is
a second date and gets a second notice. Only a timed suspension that ran its
course: a lifted one has no record left to find, and the appeal mail already
said so; a permanent one stores the year 9999 and never matches. Its push is
the message's own, through `fanOutMessage`, so it opens the @langx thread and
honours a muted thread and the messages switch like anything else from that
account. Bounded at a day for the reason the plan-ended letter is: the record
is never cleared, and the first run after it ships must not write to everybody
whose suspension ever ended.

**Finish your profile** waits on the clock rather than on an event, because
the event it waits for is one that never came: a `user` row is written at
sign-in and a `profiles` row when the wizard ends, so somebody who stopped in
between has an address and no profile, and an absence has nothing to fire on.
Consent lives on the profile too, which is why this sits in this table rather
than under promotions — there is no switch to respect and no consent to have,
so what goes out has to be the service message it claims to be: one letter
about the account they opened themselves. The ledger's `once` key is what makes
"never a second one" true rather than intended.

It splits in two on `emailVerified`: an unverified address cannot sign in at
all, so telling that person to finish their profile would point them at a wall
the server raises on purpose.

Bounded at **both** ends. The floor is a day, so nobody who is mid-wizard hears
from us; the ceiling is a week, so switching the pass on does not write to every
abandoned sign-up there has ever been. Catching up on a backlog outside that
window is a decision somebody makes once, and
`scripts/send-onboarding-reminder.ts` is where it is made — the same cohort and
the same two letters, with no upper bound and nothing sent until `--confirm`.
The two share one copy of the letters, in `email/onboardingReminderLetters.ts`:
the pass runs from `dist/` and cannot read a file under `scripts/`.

It is the only mail here that is not translated. `localeFor` answers English for
everybody in this cohort — it returns `null` when there is no profile yet, and
having no profile is what defines them — so eight locales would be sixteen
translations nothing could select.

**Thanks for a report** is the bounty receipt for a report about a person
rather than a bug — `moderation/reward.ts`, pressed from the report's screen in
the panel — and it has no email. Nobody files a report expecting tokens, so it
is a thank-you rather than a payment somebody is waiting to hear about, and the
thread is the durable record either way. Its push carries `bountyPaid`, which
every installed app already opens on the wallet. Neither says what was decided:
that belongs to the person the report was about, as the reporter's name is
kept from them.

**Thanks for moderating** is the same receipt for a moderator, paid per
decision from the operator panel's Moderators screen
(`moderation/moderatorActions.ts`): kind `moderatorReward`, the decision's id
as `refId`, and `moderatorReward:<id>` as the message's `clientId`. A
moderator cannot send it, nor any other token. Undoing a moderator's
suspension from the same screen sends the suspended person the appeal path's
"suspension updated" mail with the lift wording — the only mail a moderator
decision can cause after the fact — and nothing to the moderator.

**Tokens from an operator** is the same receipt with no report or decision
behind it, pressed from the panel's user screen (`tokens/adminGift.ts`): kind
`adminGift`, a freshly minted id as `refId` — every press is its own gift, so
the confirmation that names the amount is the only guard — and
`adminGift:<id>` as the message's `clientId`. Push and @langx message, no
email; the operator's note goes to the audit log and nowhere else. A gift of
Pro from the same screen can now be one or two weeks as well as months; its
letter opens with `proGift.introAdminWeeks`.

### Security — the same class, and never gated

`modules/security/notify.ts`. Both channels fire, and neither is a fallback
for the other: an attacker holding the phone must not be able to keep the
mail from arriving, and a phone that is off must not cost somebody the
notice. No `List-Unsubscribe` header — it is not a list.

| Message                          | Fires on                                                                       | Once because                                    |
| -------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------- |
| **New sign-in to your account**  | any endpoint that created a session, from a device `knownDevices` has not seen | `knownDevices` `<userId>:<fingerprint>`, no TTL |
| **Your password was changed**    | `/change-password`, `/set-password`; a reset from `onPasswordReset`            | —                                               |
| **A sign-in method was added**   | `/link-social`                                                                 | —                                               |
| **A sign-in method was removed** | `/unlink-account`                                                              | —                                               |

The mail names the device (`Safari on iPhone`, `the LangX app on Android`),
the country the edge reported, and the time **in UTC, labelled** — guessing a
timezone from an IP is how a notice tells somebody in Toronto they signed in
at an hour they were asleep. One button: change the password, which signs
every other device out.

Sign-up is excluded: being told you signed in seconds after creating the
account is noise.

### Billing — money, so also no switch

`modules/billing/notify.ts`, fired from the RevenueCat webhook.

| Message                             | Fires on                                                                             | Note                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| **Your payment did not go through** | `BILLING_ISSUE`, half an hour later, if the plan is still paid and no `RENEWAL` came | Access is untouched; the store will retry                                 |
| **Your plan has ended**             | Half an hour after the fall, if the account is still free — `planEnded.ts`           | An expiry under a gift or a second subscription that runs on ends nothing |
| **Your free trial ends on {date}**  | Two days before a renewing trial's last day, in waking hours — `trialEnding.ts`      | Once per trial; off until `flags.trialEndingReminder` is on               |

A renewal that succeeds says nothing — the store already mails a receipt.

**The trial reminder** is the one billing notice that goes out _ahead_ of the
money rather than after it, so a free week never ends in a charge nobody saw
coming. It is information and nothing else: the date the trial ends, the
plan, and how to cancel in the store that sold it — the App Store's steps,
Google Play's, the web's Settings → Subscription → Manage or cancel, or a
general line for any other store — with one button, to `/settings/plan`, and
a `billing` push that every build opens there. No line in it argues for
keeping the plan (`trialEnding.test.ts` checks the words in all eight
languages): somebody in a trial already holds Pro.

It states **no amount**, because nothing the server holds has one: RevenueCat
reports the start of a free trial at a price of zero, and its customer record
carries no price at all. So the body says the store will charge for the plan
they chose at the price it showed them, and the store's subscription page —
the same place the cancel steps lead — shows the figure. Printing it would
need the app to send the store's price string at purchase.

Who and when:

- **A trial that will renew.** `periodType: 'trial'` (a positive answer only)
  and `willRenew` not false. Somebody who already cancelled has no charge
  coming; the plan-ended letter is theirs. A sandbox or TestFlight purchase is
  skipped, by the latest `subscriptions` row, as the webhook skips them.
- **On the reader's calendar.** `trialReminderDay` in `packages/shared` — the
  trial's last day where they live, less `TRIAL_REMINDER_DAYS_BEFORE` (2) — at
  the first tick inside `NOTIFICATION_EMAIL_LOCAL_HOURS`. The paywall can name
  that date because it computes it the same way. A trial first seen later (a
  short one, or the switch turned on mid-trial) is told at the next waking
  tick; nothing goes once it has ended.
- **No switch, no age rule.** No preference is read and the marketing gap,
  the digest and a suspension do not hold it back. A sixteen-year-old is told
  as anybody is: the store charges their subscription like any other.
- **Both channels that work.** The mail to a verified address
  `emailSuppressions` does not list; the push to every device not silenced on
  the phone. Somebody with neither is not claimed, so a phone signed in the
  next day still gets it.
- **Once.** `billing.trialEnding:<userId>:<UTC day the trial ends>`. A day
  rather than the instant, because the webhook and a refresh write the same
  expiry to different precision.

**The paywall's "We'll remind you" step** may be drawn only when the reminder
can actually reach the reader. `GET /me/quota` answers that as
`trialReminder`: true when the switch is on and there is a granted, unsilenced
push device or a verified, unsuppressed address (`trialReminderReaches`).

Switching it on also **retires promotion nudge 5** for everybody in a trial —
see the table below.

Two things this deliberately does not do, both learned on 12 September 2026,
when an account was told twice that it had lost a subscription it still had:

- **The expiry letter waits half an hour.** The entitlement drops to free the
  moment RevenueCat says so, but a store retrying a card sends `EXPIRATION` and
  then, minutes later, the `RENEWAL` that undoes it — seven minutes, that day.
  So the webhook records `churnedFrom` and says nothing; `runPlanEndedPass`, on
  the half-hourly timer, looks again and writes only to accounts still free.
  That is also what keeps a subscription lapsing onto a running one quiet,
  without a rule of its own.
- **A `BILLING_ISSUE` whose period has already ended says nothing.** A store
  that has given up sends both events together — twenty-four milliseconds
  apart, that day — and "the store will retry" is then simply false.
- **The payment-failed letter waits half an hour too.** A web (`RC_BILLING`)
  trial's first charge is taken an hour before the trial ends; when it fails,
  `BILLING_ISSUE`, `CANCELLATION` and `EXPIRATION` arrive in the same second
  with the period still an hour away, so the event alone looks like a retry.
  Four people were told "your plan stays active" as it ended (21–27 Nov 2026).
  `runPaymentFailedPass` writes only to accounts still on a paid tier with no
  `RENEWAL` since the issue and no `EXPIRATION` for the same period. The tier
  alone is not enough: the webhook asks RevenueCat after that `EXPIRATION`, is
  told the trial's last hour still counts, and stores `pro` until it runs out.
- **"Still free" means past the end date, not only `tier: 'free'`.** That same
  web row says `pro` with an end date an hour away, and nothing rewrites it
  once the hour passes. `runPlanEndedPass` treats a passed `expiresAt` as free,
  so those people hear their plan ended once the hour is over (decided 30 Nov
  2026: they keep the hour).

And nothing at all is said about a **sandbox or TestFlight** event: those move
the entitlement so a tester can see the paid app, and write no `churnedFrom`,
send no mail and no push. None of it is anybody's money.

### Calls — a ring is not a notification

`modules/calls/ring.ts`. When somebody is called, every device of theirs that
said it can take a call is rung, and none of it asks a notification
preference: the switch for being called at all is `privacy.refuseCalls`, and
somebody who left that on and was then never told their phone was ringing has
been failed twice.

| What                  | Goes to                                                                     | How                                                                      | Stops                                                         |
| --------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `call:incoming`       | every open app that declared `auth.calls`                                   | the socket                                                               | `call:ended` on the same socket                               |
| **VoIP push**         | iPhones with a PushKit token, where the system call screen is allowed       | straight to Apple (`voipPush.ts`), expiring with the ring                | the phone's own ring timer; the app asking when it wakes      |
| `callRing` data push  | Android phones with the native ringer and a deliverable `devices` row       | Expo's relay, `priority: high`, lifetime of the ring; drawn by the app   | a `callCancel` data push                                      |
| **"Incoming … call"** | iPhones that cannot be rung the first way, with a deliverable `devices` row | Expo's relay, kind `call`, in the phone's language, lifetime of the ring | nothing — it stays in the shade, and tapping opens the thread |

The VoIP push is the only push in this app that does not go through Expo,
because Expo's relay does not carry that push type; `decisions.md` has the
reasoning. It is **only ever sent to ring**: iOS requires every VoIP push to
end in a call reported to the system and stops delivering them to an app that
breaks the rule, so there is no VoIP push that means "never mind".

The ring carries a ticket that can decline that one call (`callToken.ts`,
`POST /calls/:id/decline`), because "Decline" on a lock screen runs with no
session in reach. It expires a minute after the ring.

**On the phone.** Neither ring push is drawn by Expo. An iPhone's VoIP push
goes to `CallCenter.swift`, which hands it to CallKit — the system's own
incoming-call screen, Answer and Decline, the person's ringtone. An Android
phone's `callRing` reaches `car-messaging`'s notification service like every
push, which passes call pushes to `modules/calls`: a foreground service rings
with the system's call notification (its own "Calls" channel, full screen
over a locked phone where Android allows it). Decline on either goes to the
server from native code with the ticket, so it works with no JavaScript
running; Answer opens the app, which answers once the call is on screen. A
call that is answered becomes Android's "call in progress" notification, with
Hang up, which is also what keeps the microphone running in the background.

A device silenced with its own switch (`devices.pushEnabled: false`) is not
rung by either Expo-carried push. A VoIP push needs no `devices` row and no
notification permission at all.

What a call leaves behind **is** a notification, and an ordinary one: see _A
call you missed_ in the table below.

### Gifts of Pro — a record, then information

`modules/billing/proGifts.ts`, on the half-hourly timer (`runProGiftPass`) and
straight from the operator's button. One `proGifts` row per gift, and the
stamps that stop a repeat live on the row, not in the ledger — a twelve-month
gift reminds eleven months after the ledger would have forgotten it.

| Message                       | Fires on                                                                     | Channels                        | Once because                           |
| ----------------------------- | ---------------------------------------------------------------------------- | ------------------------------- | -------------------------------------- |
| **A gift of Pro**             | a gift is granted (operator, streak, referrals, gift code, a paying partner) | @langx message + push + email   | `sender_client_id_unique` + row status |
| _(the Pro Week)_              | a week is granted at sign-up, or its second week                             | **nothing**                     | —                                      |
| **Your Pro gift ends {date}** | 7 days before the end, if the gift is longer than a week                     | @langx message + email, no push | `remindedAt.week` on the row           |
| **…ends tomorrow**            | 1 day before the end                                                         | @langx message + push           | `remindedAt.day` on the row            |
| **Your Pro gift has ended**   | the end, if the refresh leaves the account free                              | @langx message, no push         | `endedNotifiedAt` on the row           |

The letter is three short paragraphs. The first line says who gave it — an
operator ("🎁 N months of LangX Pro, on us. Thanks for being here!"), a
7/100/365-day streak, three invitees who became real users, a paying partner
("🎁 {name} gave you N week of LangX Pro. Say thanks in your chat!"), or a gift code
("🎟️ Code {CODE} worked: N months of LangX Pro are yours.", the code in
capitals as it is stored) — and doubles as the push preview. While
`flags.giveAWeek` is on, an invite pays a week to each side instead of a month
for three, and both sides get the letter: the inviter's says a friend they
invited is talking and the week is theirs (`introReferralWeeks`), and the
friend's says their first real conversation earned them a week because they
came with an invite (`introInvitedWeeks`). Both are `source: 'referral'` rows,
told apart by `invitee`; see `docs/decisions.md` → _Give a week, get a week,
behind a switch_. Then four things
Pro opens, one emoji-led line each, with "…and more." under them, and the end
date. A code's gift is granted the moment it is redeemed, from
`POST /me/gift-code`, not on the next pass. Somebody with a running store
subscription who is given an operator's gift or a code's is told it carries
on as usual, and that Pro stays until the gift's end if it ever stops. An
**earned** gift (a streak, an invite or the Pro Week's second week) to
somebody whose subscription already runs past its end is not given at all.
The row is skipped and nothing is sent; see `docs/decisions.md` → _An earned
gift skips somebody already paying for Pro_.

The reminders are **information, not an offer**: when it ends and where the
plan screen is. A "subscribe now" would be marketing and would need the consent
these never ask for. When languages added during the gift will pause in
Discover on the free plan (`languagesPauseOnFree`), the reminder says so and
the goodbye says they now are (`proGift.languagesPauseSoon`,
`proGift.languagesPaused`): what changes and that they stay on the profile,
never that Pro brings them back. Installed builds draw a paused language like
any other, so these notes are where every build hears of it. None is sent when a later gift has moved the end, or when
a subscription or a lifetime carries Pro past it anyway. The pushes go through
`fanOutMessage`, so a muted @langx thread and the message switch silence them;
the mails go only to a verified address that `isUserSuppressed` does not list.

**The Pro Week** (`source: 'welcome'`, behind `flags.proWeek`, off by default)
is granted without a word: no letter, no push, no mail, and no "You're Pro
now". A letter listing what Pro opens, sent to everybody who signs up, would be
a sales letter, and the end of onboarding — "Your Pro week starts now", on the
screen the person is already looking at — is the announcement. Its second
week, earned by a seven-day streak inside the first, is just as silent: the
app's "yours until" date moves. Its reminders and goodbye are the three rows
above, on the same rules, in the week's own words: "Your Pro week ends
tomorrow, {date}", which also says where the plan screen is
(`proGift.reminderDayWelcome`), "Your Pro week ends on {date}" when the second
week makes it long enough for the week's note (`reminderWeekWelcome`), and
"Your Pro week has ended" (`endedWelcome`). None of them sells, and none needs
a consent for that reason. The recap with "Keep Pro" is a screen the app opens
on the last day, not a message.

The EXPIRATION RevenueCat sends for a promotional grant (`store: PROMOTIONAL`)
writes no `churnedFrom`, so neither "your plan has ended" nor the win-back
offer goes out about a plan nobody paid for.

---

## 2. Notifications — a switch each, two very different channels

All of these run on the half-hourly pass in
`modules/notifications/scheduler.ts` unless the trigger says otherwise, and
every one claims a row in `notificationLedger` before it sends.

**Push, the moment it happens:**

| Message                                          | Kind            | When               | Period key                                        |
| ------------------------------------------------ | --------------- | ------------------ | ------------------------------------------------- |
| A message arrived                                | `messages`      | on the message     | — (fan-out)                                       |
| **A call you missed**                            | `messages`      | when it ends       | the call — `messages.call_id_unique`              |
| **A sticker pack somebody gave you** — flag      | `messages`      | on the gift        | the gift — `stickerGifts.giver_client_unique`     |
| Streak reminder — only while still savable today | `streak`        | 20:00 local        | local day                                         |
| **Pick your streak back up** — after it broke    | `streak`        | 20:00 local, flag  | the missed day                                    |
| Badge round-up                                   | `badges`        | 18:00 local        | badge ids                                         |
| Profile visits                                   | `profileVisits` | 12:00 local        | local day                                         |
| Meeting reminder                                 | `meetings`      | an hour before     | message id                                        |
| **Somebody followed you**                        | `social`        | on the follow      | one per follower, **ever**                        |
| **A correction, answer or comment on your post** | `social`        | on the reply       | one per post per **hour**                         |
| **A reply to your comment**                      | `social`        | on the reply       | one per **thread** per hour                       |
| **Somebody wrote a review on your profile**      | `social`        | on the first write | one per author, **ever**; an edit never           |
| **Your posts' likes**                            | `social`        | daily batch¹       | UTC day¹, and not if the bell's rows are read     |
| **Yesterday's pool paid you N tokens**           | `wallet`        | 09:00 local        | pool day, and not if the bell's row is read       |
| **Your hourly gift is ready**                    | `wallet`        | waking hours       | UTC day, and only if they have taken one before   |
| **Cards are due in Echo**                        | `echo`          | 19:00 local        | local day, and only if nothing was reviewed today |

¹ With `flags.nudgeNoSilentDrops` on, at 15:00 on the author's own clock
(`LIKES_ROUND_UP_LOCAL_HOUR`, three hours from the visits and three from the
badges) and claimed under their local day. Off, at the first tick that finds a
like in the last day — just after midnight UTC, the small hours east of it.

**The two streak pushes.** The reminder says what keeps a streak: opening the
app, which checks the day in — "Open LangX today to keep it going." It used to
ask for a message, which was the rule before check-ins. It claims its day in
`streakReminders`, which predates the ledger and is shared with the digest
section below.

The repair push (`modules/notifications/streakRepair.ts`) goes the evening
after a missed day, and only when a repair is the one thing that brings the
streak back: a run of at least `STREAK_REPAIR_NUDGE_MIN_STREAK`, the last day
the day before yesterday on the reader's own calendar, no freeze banked (with
one, showing up is enough and the reminder is the message), a repair left this
month and the tokens for one. So the two never reach the same person on the
same evening. It is gated by the push half of the streak switch alone, claims
`streakRepair:<userId>:<missedDay>` in `notificationLedger`, and is sent as a
`wallet` push carrying `repairDay` — see _Where a tapped push lands_. It was
the push half of the repair mail until October 2026, and could only go out
behind it: with streak mail on, no digest that day and no marketing that week.

It is **off until `flags.streakRepairPush` is switched on**
(`scripts/maintenance.ts flag streakRepairPush true`), because it reaches
people the old one never did — streak push on, streak mail off — and that
widening is a consent decision, not a deploy's. While it is off nobody gets a
repair push at all; the mail is unaffected. On, it still skips anybody under
`STREAK_REPAIR_PUSH_MIN_AGE` (18) by `ageFromBirthDate`, and anybody with no
birth date. Accounts carrying a placeholder birth date read as adults.

Neither names Pro, a price or a purchase, in any of the eight languages
(`streakRepair.test.ts` checks them), which is what keeps both notifications
rather than promotions. The repair is "Pick your streak back up", never "buy".

**Email, all of it in one letter at 19:00 local.** The order is the order in
the mail, and the first section that survives gives the letter its subject —
so it runs from what cannot wait to what could have waited a fortnight. A
_passenger_ never causes the mail to be sent; it is only ever included in one
that was going anyway.

| Section                            | Kind            | Trigger?                | Period key                               |
| ---------------------------------- | --------------- | ----------------------- | ---------------------------------------- |
| Unread messages, with faces        | `messages`      | yes                     | `lastActiveAt` — one absence, one saying |
| Your streak breaks tonight         | `streak`        | no push device, savable | local day                                |
| Tomorrow's calls                   | `meetings`      | yes                     | tomorrow's local day                     |
| The day's replies to your posts    | `social`        | unless read in the app  | local day                                |
| Badges earned                      | `badges`        | no push, and unread     | local day                                |
| Yesterday's pool paid you N tokens | `wallet`        | no push device, unread  | pool day                                 |
| Who looked at you                  | `profileVisits` | **no — passenger**      | ISO week, Mondays                        |
| People you could practise with     | `promotions`    | **no — passenger**      | fortnight                                |

Three of those sections say something the phone or the bell has already said, and that is
what the trigger column is for: they are worth a line in a letter that is
going out, and never worth one of their own. The hourly gift is in neither
table — a button becoming available is not something that happened.

A view-once photo or video pushes "📷 View-once photo" or "🎬 View-once
video" under the sender's name, and nothing else: it cannot carry a caption,
so there are never words of its own to read out on a lock screen.

A call nobody picked up is a message too, as far as telling anybody goes. The
row it leaves in the thread goes through the same fan-out, so the push — "📞
Missed voice call", under the caller's name — reaches only the devices not
holding a socket, obeys the thread's mute and the `messages` switch, and counts
in the unread total. Only `missed` and `busy` do this: a call both people took
and a call somebody declined were both seen happening. A call ended by a
block or a suspension leaves its row and sends nothing.

A sticker pack given to somebody (`flags.stickerGifts`, off by default) is a
row in the thread as well, written by the server, and it pushes the way a
call's row does — "🎁 Sticker pack gift" under the giver's name, through the
same fan-out, under `messages`, counting in the unread total. Once per gift: a
retry of the same tap is answered with the first gift and announces nothing.
There is no new kind and no mail.

A message scheduled with "Send later" is a message: it pushes when it goes
out, through the same fan-out as one typed at that moment, under `messages`.
Nothing is sent to its author when it goes, and nothing when it fails — the
failed row sits under the thread instead, where the words are.

### Reading counts

The four sections whose news also sits in the notification centre — replies,
badges, the pool, the visitors — ask `alreadySeenInApp` before they claim to
be a trigger, and so do the two pushes that fire hours after their own row was
written: the pool at nine, and the likes batch. A pile with nothing unread
left in it stops being a reason to send.

It answers three ways, not two, and the third is the load-bearing one:

| What it finds          | Answer   | Why                                                                                 |
| ---------------------- | -------- | ----------------------------------------------------------------------------------- |
| something still unread | not seen | That is the thing worth saying, and saying it is the point                          |
| every row read         | seen     | Tonight's letter would be a repeat of a screen they closed                          |
| **no rows at all**     | not seen | An absence is not consent to go quiet — every writer swallows its own failures here |

The window is each caller's own — a badge's ids, a pool day, the same
twenty-four hours the reply collector gathered, the seven days the visitors
section counts — so what is weighed is what is being written about. One unread
day inside it and the mail goes as it always did.

This does not turn the centre into a ninth switch, which is the rule directly
above the one it borrows from. Nothing here gates what the app _records_;
reading is a thing the reader did, and the channels declining to repeat it
back is the only reasonable answer to it.

The unread section and the suggestions carry **faces**: up to three people,
photo fetched from our own bucket and attached to the mail. Without a photo,
the person's v3 drawn face is rendered by the API and attached the same way
(`DEFAULT_AVATAR_STYLE`). Initials on a coloured disc are left for when
neither can be had. Each face links to `app.langx.io/<handle>`.

The badge section is the one that cannot be recomputed at seven o'clock: the
round-up overwrites `notifiedBadgeIds` at six, so it leaves what it found in
`stats.digestBadges` for the digest to collect.

One badge in the catalogue is a **cohort** rather than a counter — `origin.v1`,
"Early Adopter", derived from `user.precreatedFromV1`. It behaves like any other
here: the round-up finds it missing from `notifiedBadgeIds`, writes the inbox
row and pushes once. Two things about it are worth knowing. It is omitted from
`GET /me/badges` entirely for everybody it is not true of, rather than sent
locked, so nobody is ever shown a goal they cannot reach. And because first
sight is never news, an account returning from v1 _after_ this shipped is never
pushed about it — the @langx welcome-back is that person's greeting, and the
badge push was for the people who had already come back.

### The three throttles that matter

- **One push per post per hour.** Three people correcting the same sentence
  within a minute is the good case, not the rare one.
- **One reply push per thread per hour.** A reply tells the thread's first
  commenter and, on a reply to a reply, the person answered. The post's author
  hears as before — unless they are one of those two, in which case the reply
  push replaces the comment push rather than joining it. Its data carries the
  thread's `commentId` beside `postId`; every build opens the post from the
  second.
- **Likes are a daily batch, never an event.** A like is the cheapest thing
  anybody can do here. With `flags.nudgeNoSilentDrops` on the batch also keeps
  to one afternoon hour on the author's clock, rather than whenever the day's
  first like was found.
- **One follow notice per follower, ever.** Unfollowing and following again
  is not news.
- **One review notice per author, ever.** Only the first write of a review
  tells anybody — an edit is the same review reworded — and deleting it and
  writing it again buzzes nobody twice. Its data carries `testimonialId` and
  no `handle`, so the tap opens the reader's own reviews.
- **One mail per local day, and one section per its own period.** The letter
  is daily; almost nothing in it is. An absence produces one unread section
  however many evenings it spans, visitors stay weekly, and a reply landing
  after the letter has gone waits for tomorrow's — the push already said it.

---

## 3. Promotions — `promotions.email` must allow it

### The ten nudges

`modules/notifications/promotions.ts` — a table walked in **priority order**
for each candidate. The first match is sent, the loop breaks, and
`MARKETING_MIN_GAP_DAYS` (7) keeps the next one a week off.

The pass runs at **20:00 on the reader's clock and nowhere else in the day**,
an hour after the digest, and skips anybody whose digest has already gone out.
It used to run any time between nine and nine, which with a daily mail in the
picture would have let a nudge at ten in the morning take the day's one slot
and leave the evening's real news with nowhere to go.

| #   | Nudge                                   | Trigger                                                                                   | Kind       |
| --- | --------------------------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| 0   | Black Friday: 40% off Pro               | `flags.blackFridaySale` on, before `BLACK_FRIDAY_SALE.endsAt`, still on free; once each   | promotions |
| 1   | Add a photo, and people will find you   | no `avatarUrl`, account > 48 h                                                            | promotions |
| 2   | Your streak broke — repair it           | `streakRepairDay`: broke **yesterday**, repairable                                        | **streak** |
| 3   | People are still practising without you | `lastActiveAt` 7–8 days ago (7–15 with the switch)                                        | promotions |
| 4   | We will stop writing after this         | `lastActiveAt` 30–31 days ago (30–38)                                                     | promotions |
| 5   | Your free week ends in two days         | `periodType: trial`, not renewing, ends within 2 days                                     | promotions |
| 6   | Your plan ended a week ago              | `churnedFrom` 7–8 days ago (7–15), still on free                                          | promotions |
| 7   | You are running into the free limits    | refused 3 times in 3 days by a limit Pro removes (new chats, translations), still on free | promotions |
| 8   | You have N tokens waiting               | balance ≥ 200, nothing spent in a fortnight                                               | promotions |
| 9   | Invite a friend                         | 14 days old, active, has invited nobody                                                   | promotions |

**Where each one's button lands** is `PROMOTION_DESTINATIONS` in
`email/templates.ts`, beside the copy: the photo nudge on Edit profile, the
streak and the tokens on the wallet, the two absences on Discover, the invite
on Settings → Share, and the three about the plans — 5, 6 and 7 — on Settings →
Subscription (`/settings/plan`). Every push of the table is a `promotion` push,
which opens Discover.

**With `flags.promoPaywallLinks` on** (off by default), nudges 6 and 7 open
the paywall instead, each with a road of its own: the mail's button points at
`/paywall?source=nudge_win_back` or `/paywall?source=nudge_limits` on the web
host — the app opens it where it is installed — and the push carries
`paywallSource` beside its kind. Both say "See the plans", and the Subscription
page answers that for a free account with a button to the paywall: one screen
more, counted as `settings`. Nudge 5 stays on `/settings/plan` whatever the
switch says: everybody it reaches is in a trial and holds Pro, and the paywall
is not shown to sell Pro to a person who has it. The switch changes where a tap
lands and nothing else — consent, the gap, the hour and the digest decide who
is told exactly as before, and no new mail or push is sent. A build that
predates the field opens Discover for the push, as it always has.

`periodType` and `churnedFrom` are written from 10 September 2026 onward and
**cannot be backfilled** — so nudges 5 and 6 reach only people whose trial
began, or whose plan ended, after that deploy.

Nudge 5 matches nobody while `flags.trialEndingReminder` is on. Everybody it
could match is in a trial and so holds Pro, and nothing is sold to a person who
holds it; what they are owed is the billing reminder above, which says when and
how to cancel. With the switch off it runs as before.

**The order above is the order with `flags.nudgeNoSilentDrops` on.** Off, the
code still walks _You have N tokens waiting_ fifth, between the month away and
the trial — which is the first of four ways a nudge somebody qualified for
could vanish without a trace, all four of which the switch closes:

- **A nudge already said held the evening.** The pass claimed the day's
  marketing slot before the nudge's own key, so a nudge that stays true after
  it is sent — no photo yet, tokens still unspent this month — took the slot,
  found its key spent, sent nothing, and the slot restarted the week's gap.
  Everything below it in the table waited for as long as it stayed true. With
  the switch on a nudge already said this period is passed over, and the next
  one has the evening.
- **One-day windows inside a seven-day gap.** Nudges 3, 4 and 6 were true for a
  single evening, and a nudge whose evening fell inside the gap, or on a night
  the digest went, had closed before it could be said. With the switch on they
  stay open for `MARKETING_MIN_GAP_DAYS` and a day more, so they are said late
  rather than never — still once, under the same period keys.
- **Idle tokens above money.** It is true for weeks; the win-back for its
  window and the trial for two days. Above them it took the slot and the gap
  outlasted them. With the switch on the money nudges come first, as listed.
  `promotions.test.ts` pins both orders.
- **The likes batch at any hour.** See _Your posts' likes_ above: with the
  switch on it waits for 15:00 on the author's clock.

Who may be told does not change: promotions consent, the gap, the 20:00 hour
and the evening letter decide exactly as before, and nobody under eighteen is
treated differently from today (the table has never had an age rule; the
streak repair push does). What changes is that more of what consenting people
already qualify for reaches them, which is why it starts off.

One thing the switch takes away rather than adds: past thirty days away,
nudge 4 is the only one left. It promises "this is the last we will say about
it", and with the win-back's window eight days wide and a spent photo nudge no
longer holding the evening, a plan that ended while somebody was away would
otherwise be sold to them after it. The match suggestions stop at the same
point for the same reason.

**Held back, counted.** Whatever stops somebody's first eligible nudge on the
evening is logged once per pass as a count per nudge and reason — `digest`,
`gap`, `slot`, or `said` — with no id or address in it: `promotions held back`,
`{ held: { 'promo.away7:gap': 3 } }`. A nudge that keeps being held shows up as
a number instead of as nothing. The count is taken with the switch off too.

The streak repair sits under the **streak** switch, not promotions: it is
about the streak, and hiding it behind the marketing switch would hide it
from the people it is for. This row is the **mail**; its push is the repair
push in section 2, which the slot, the week's gap and the digest never hold
back. Both ask `streakRepairDay`, so they agree on who is told. Until October
2026 this row counted hours from noon UTC, and west of about UTC+8 told people
their streak had broken on the evening it was still alive.

Unlike the reminder, the repair mail is not a fallback for the phone: it goes
whether or not one is signed in. The Streak reminder row in Settings says so
since October 2026 — "the warning comes by email only when no phone is signed
in" — where it used to say that of both.

### The monthly recap

`modules/notifications/newsletter.ts`. "Your **September 2026** on LangX", on
any of the first seven days of a month at 20:00 local — the same marketing
slot the nudges use, which it outranks — once per reader per month, and never
on a day the digest has written.

Monthly rather than weekly, and the numbers are the reason: a week of a
language exchange is three conversations and a correction, which reads as an
accusation rather than a summary.

- **Your month** — messages, corrections, posts, tokens, streak. A month
  somebody sat out swaps all five for one sentence.
- **Everybody's month** — new members, messages, corrections, posts, and every
  token given out that month (grants and the daily pool included, spends not).
  Computed once per tick.
- **What shipped** — optional, from `apps/api/src/email/newsletters/YYYY-MM.ts`,
  drafted by a scheduled routine, approved by **merging its pull request**.
  No note, no block; the recap still goes.

The button is **See your month**, to `/recap?month=YYYY-MM` — the same story
the Me tab offers that week. A quiet month gets **Open LangX** to `/discover`
instead: its story would be one sentence.

### Campaigns

`scripts/send-campaign.ts` **queues**; the API drips. See
`apps/api/campaigns/README.md` for the commands and
[`release-runbook.md`](release-runbook.md) for the rules.

| Source      | Who                                                                       |
| ----------- | ------------------------------------------------------------------------- |
| `consented` | `promotions.email` allows it                                              |
| `v1`        | the pre-created v1 rows **and nobody else** — a population, not a consent |
| `all`       | plus every verified address                                               |
| `v1deleted` | the addresses v1's deleted accounts left in `v1DeletedContacts`           |

`--exclude-returned` drops anybody who has since onboarded. Warm-up ramp:
1000 / 4000 / 8000 a day, 08–20 UTC. `--pause` stops the next
tick.

---

## What stops a message arriving twice

Four mechanisms, and each is in the database rather than in a caller's care.

| Mechanism                                                 | Used by                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `notificationLedger` `_id` = `<job>:<userId>:<periodKey>` | every scheduled pass; insert failing **is** the check                         |
| `dailyDigest:<userId>:<localDay>`                         | the one mail a day — and what the nudges and the recap check before they send |
| `emailCampaigns` unique `{campaignId, userId}`            | campaigns, claimed before each batch; a claim the provider rejects is kept    |
| `knownDevices` `_id` = `<userId>:<fingerprint>`           | the new-device notice                                                         |
| `jobRuns` unique `{job, periodKey}`                       | the daily pool, and the campaign drip's per-tick lock                         |

## What stops a message arriving at all

- **The switch.** `notificationsAllowed(prefs, kind, channel)` — the only
  reader, and it knows all three stored shapes the field has ever had.
- **`emailSuppressions`.** Keyed by address. Written by the unsubscribe route
  when there is no profile to hold the preference, and by Resend's webhook on
  a permanent bounce or a complaint. Read before **every** send, service mail
  included: a bounced address is a dead one.
- **The marketing cap.** `MARKETING_MIN_GAP_DAYS` across campaigns and every
  `promo.*` pass, both channels.
- **Quiet hours.** `NOTIFICATION_EMAIL_LOCAL_HOURS` (09–21) on the reader's
  own clock, for everything promotional, and for the trial reminder — the one
  billing notice that goes out ahead of the money, and so can wait for morning.
- **An unverified address.** Nothing is ever sent to one — it may belong to
  somebody else.
- **A suspension in force.** The evening letter skips the account: every
  button in it lands on the suspension screen, and "you have unread messages"
  to somebody just shut out reads as the app carrying on regardless. The
  suspension notice is their one letter.
- **Having read it already.** `alreadySeenInApp` — the four digest sections
  and the two delayed pushes whose news also has a row in the notification
  centre. It stops a mail from being _sent_, never a paragraph from being
  written: a section it silences still rides along in a letter going out for
  something else. See _Reading counts_.
- **A muted thread.** `mutedBy.<userId>` on the conversation, set from the
  chat list or the thread's own menu, and kept until it is unset — there is no
  timed mute. For that reader and that thread it silences the message push
  (an operator's note to one person included — it goes through the same
  fan-out), the digest's unread section, the in-app banner, and the push of a
  broadcast when the thread is @langx's. Nothing else changes: the message is
  delivered and ticked, the thread keeps its place, and its unread count, the
  Chats badge and the icon's number all go on counting it — muting is not
  reading.
  The transactional pushes that also write into the @langx thread (the bounty,
  the thanks for a report, the lifetime gift) do not ask, for the reason
  nothing in that class asks a switch. The banner reads the flag from the
  app's caches, so a muted thread that no loaded page holds can still draw one
  banner; the refetch that message causes brings the flag back for the next.

---

## 4. The notification centre — the one that does not leave

Everything above leaves the app and is then forgotten. `notificationLedger`
keeps a row so nobody is told twice, but it holds `{_id, sentOn}` and is
unreadable by design, so somebody who missed the push had no way of ever
learning what it said.

The `notifications` collection is the other half: a row per thing that
happened, read by a bell in the Me header and a screen behind it.

| Kind                                                     | Written where                              | `refId` — what makes it arrive once |
| -------------------------------------------------------- | ------------------------------------------ | ----------------------------------- |
| `follow`                                                 | `routes/follows.ts`                        | the follower's id                   |
| `postComment` / `postCorrection` / `pronunciationAnswer` | `routes/feed.ts` → `tellTheAuthor`         | the reply's own id                  |
| `commentReply` — only to a client that declares it       | `routes/feed.ts` → `tellTheThread`         | the reply's own id                  |
| `testimonial` — only to a client that declares it        | `routes/testimonials.ts`, first write only | the review's own id                 |
| `like`                                                   | `routes/likes.ts`                          | `<targetType>:<targetId>:<actorId>` |
| `badgeEarned`                                            | `notifications/badges.ts`                  | the badge id                        |
| `walletPool`                                             | `tokens/pool.ts`, at the payout            | the pool day                        |
| `profileVisits`                                          | `notifications/profileVisits.ts`           | the local day                       |

### Which kinds a client is sent

The 2.7 store build, and every build before it, renders this list through a
`switch` with no `default`: a kind it does not know throws inside the render
and takes the screen down. An OTA does not reach all of them, so the server
sends each client only the kinds it says it can draw.

- **The declaration.** `x-inbox-kinds` (`INBOX_KINDS_HEADER`) on every REST
  request, a comma-separated list; `auth.inboxKinds` on the socket handshake.
  The app sends `IN_APP_NOTIFICATION_KINDS` as it was compiled, which the
  compiler vouches for. `acceptedInboxKinds` keeps the names the server knows.
- **Nothing declared** is a 2.7-or-older build and gets `INBOX_KINDS_V2_7` —
  the eight kinds before `commentReply`. That list never grows.
- **Gated:** the page and its grouping, the bell, a single-row read (a row the
  client was never shown reads nothing) and "Mark all read" (the kinds it
  cannot see stay unread for a build that can). `notification:new` goes to
  `inboxRoom(userId, kind)`, joined per declared kind; `notification:read` to
  the rooms of the kinds the read touched.
- **Not gated:** the silent push's `inboxClear`. It goes to phones with no
  socket, whose JavaScript nothing names, and carries no row — so it counts
  every kind, which can only keep a push in the shade longer, never clear one
  about something unread.

So a reply to your comment is a `commentReply` row for a build that declares it
and a push only on 2.7 — for the post's author in the thread too, who on that
build no longer gets a `postComment` row for it. The client has its own net as
well: unknown kinds and malformed rows are dropped before the list, and each
row draws inside `RowBoundary`.

### The five rules it runs on

- **Per event, where the push is batched — but collapsed into one row.**
  Nothing is dropped: the push sends one an hour and likes go out once a day,
  because a phone buzzing interrupts, while a list somebody chose to open does
  not. Ten comments on one post are ten rows in the collection and **one** row
  on the screen, reading "and 9 others" — ten rows saying the same thing is a
  list nobody can scan. A follow is never collapsed: each is a different
  person, and the row opens that person. No sender, ledger claim or throttle
  changed.

  The grouping happens when the list is **read**, never by keeping a counter on
  a row: a row whose count grew would have to move its `createdAt` to be
  noticed, and a row that moves inside a keyset page makes a cursor skip or
  repeat. The unread count groups identically, so the badge and the list can
  never disagree.

- **The kinds that repeat fold onto themselves.** `badgeEarned`, `walletPool`
  and `profileVisits` each have a ceiling of one row a day, which looked like
  enough and was not: a week of them is the app saying the same three
  sentences seven times over. There is no post to key them on, so the key is
  the kind.

  What a fold shows is **not** what a post pile shows, and the difference is in
  the sentence. A pile's count _is_ the sentence — "and 3 others commented" —
  while these carry a quantity the sentence needs, so the newest speaks
  unchanged and the days behind it travel beside it, as `earlier`, rendered as
  a `+N more` next to the time. Adding them up was the other candidate and is
  wrong on the middle one: **yesterday's pool did not pay 750**. It is a
  sentence about a day, and three days summed is a figure nobody was given.

  Opening the row reads every day behind it, exactly as a pile does. That is
  what makes the fold honest rather than a way of hiding unread rows under a
  read one.

  A consequence worth knowing before writing a test: those three kinds can no
  longer supply a fixture of many rows. The keyset-tiebreak test uses
  **follows** now, which are the one kind nothing collapses.

- **Not gated by the switches.** `notificationsAllowed` is never called on this
  path. Those two channels are about what _leaves_; turning off social push is
  a request not to be buzzed, not a request to be blinded. The badge write in
  `badges.ts` sits deliberately **above** the `wantsPush`/`wantsEmail` check,
  and a test pins it there.

  It reads the other way round, though, and only the other way round: having
  read a row here is what stops the evening repeating it, through
  `alreadySeenInApp`. The arrow matters. A switch must never decide what is
  recorded; what was recorded and then dealt with may perfectly well decide
  whether anything still needs to leave.

- **Unique for ninety days.** `{userId, kind, refId}` is unique and the insert
  failing _is_ the check; `ttl_90d` then bounds it, so refollowing next season
  is news again. That is right for a feed and wrong for a send-ledger — which
  is why these are two collections.
- **No prose on the wire.** The row carries data — an actor, a post, a count —
  and the app composes the sentence from `messages/en.ts`, so a count reaches a
  plural entry in the reader's own language.
- **Reading is not marking; acting is.** Opening the centre changes nothing.
  Tapping a row reads that row — and the whole pile behind it, since the row
  was already speaking for all of it — so the count falls as things are dealt
  with, which is what makes it mean anything. A **Mark all read** button in the
  header clears the rest, and is offered only when there is something to clear.

  The middle option, marking everything the moment the screen opens, was tried
  and removed: somebody who came to check one name had then dealt with the
  other eleven whether they meant to or not.

### What it does not carry

- **Chat messages.** The Chats tab, its per-row counts and its badge are
  already that inbox.
- **The hourly gift.** "Your gift is ready" is a statement about a button being
  available, not a record of something that happened; a row saying it was ready
  three days ago is noise. The wallet screen draws the cooldown from
  `giftReadyAt`.
- **Who viewed you.** The visit row is a **count**, with no actor: identities
  are the paid half of that feature, and a row carrying a name and a face would
  hand them out to everyone. The tap lands on `/viewers`, which draws its own
  line.

Badges and visits are recorded inside their existing passes because neither has
an event to hang off — a badge is derived rather than stored, and a visit row
per viewer would be both spam and a paywall leak. Both therefore inherit their
pass's hour: a badge earned at breakfast appears that evening, a visit at 13:00
appears at noon the next day.

---

## Where a tapped push lands

`apps/mobile/src/lib/notificationRoute.ts`.

| Kind                             | Opens                                                        |
| -------------------------------- | ------------------------------------------------------------ |
| `message`, `meetingReminder`     | the conversation, or `/chats`                                |
| `call`                           | the conversation, or `/chats`                                |
| `streakReminder`                 | `/chats`                                                     |
| `badgeEarned`                    | `/me`                                                        |
| `profileVisits`                  | `/viewers`                                                   |
| `social`                         | the post, the person, your reviews, or `/notifications`      |
| `wallet`, `bountyPaid`           | `/wallet`                                                    |
| `wallet` with `repairDay`        | `/wallet/store`; `/wallet` on a build that predates it       |
| `billing`                        | `/settings/plan`                                             |
| `security`                       | `/settings/password`                                         |
| `echo`                           | `/echo`                                                      |
| `promotion`                      | `/discover`                                                  |
| `promotion` with `paywallSource` | `/paywall?source=…`; `/discover` on a build that predates it |

**A kind is routing, not consent.** The streak repair is a streak notification
sent as `wallet`, because an unknown kind routes nowhere: `notificationRoute`
returns `null` for it, and the app opens wherever it was. Every build since the
`wallet` kind opens the wallet, one tap from the store that sells the repair; a
build older than that shows the push and opens where it was. A kind of its own
would have had that fallback on every phone until a store release taught them
the name. The `notification_opened` event counts a tapped repair as `wallet`.

## What a read clears from the shade

`apps/mobile/src/lib/trayScope.ts`. The OS keeps a drawn notification until it
is swiped away, so without this a message answered at night was still on the
lock screen in the morning.

- **Opening a thread** clears that thread's `message` pushes. So does a read on
  another of the same person's devices, through `conversation:read`, while this
  one holds a socket. A `meetingReminder` stays: it is about a time.
- **Answering from the notification** marks the thread read, so it clears the
  same way and the icon's count drops with it.
- **Opening the wallet** clears `wallet` and `bountyPaid`: the gift, the pool
  and a bounty's tokens are all drawn there, and the store a streak repair
  leads to is in it.
- **"Mark all read"** clears `social`, `badgeEarned`, `profileVisits` and
  `wallet` — except a streak repair, which has no row in the centre and is a
  reminder, not tokens arriving. Neither does a read pool row clear it. A
  build that predates `repairDay` treats it as any `wallet` push.
- **Tapping a row** clears the pushes behind it, read or not. A push carries no
  notification id, so the match is on its `data`: a follow by the follower's
  `handle`, a reply or like row by `postId` (every push about that post), a
  review row by `testimonialId` (every review push, since the tap opens them
  all), and the repeating kinds by kind.

Only a device with the app running can clear its own shade. So the rules above
miss everything dealt with while this device was not looking: read on another
device while this one was asleep, or announced by a push that landed after the
read. Two things cover that: a silent push, which reaches a phone whose app is
closed, and a sweep when the app opens, which catches whatever the silent push
did not.

**The silent push** (`traySync`, `apps/api/src/ws/traySync.ts`) goes out after
every read that changed something, a thread that had unread messages or a row
in the centre, to the reader's devices that hold no socket. It draws nothing.
It wakes the app in the background (`src/lib/traySyncTask.ts`), which clears
what it says is finished and sets the icon's count:

- `message` pushes of threads not in its list of unread threads. Past
  `TRAY_SYNC_MAX_THREADS` it carries no list and leaves every message;
- `social`, `badgeEarned` and `profileVisits` when the centre has nothing
  unread;
- `security` by the same day rule as the sweep below.

It states the whole unread picture rather than naming what was just read,
because iOS delivers only the newest of a burst of background pushes and a push
that named one thread would lose the rest. It carries facts rather than asking
the phone to fetch them, because a locked iPhone cannot read the session cookie
out of the Keychain. Nothing that arrived after its `at` is touched, because a
background push can be held back for minutes and a message that arrived
meanwhile is newer than what it says.

It is best effort by the platforms' own rules. iOS allows a few background
pushes an hour and none at all to an app the person swiped away; Android may
hold one back while the phone sleeps. It needs a store build: the background
mode and `expo-task-manager` are native.

**Android does not run it.** There the background task would run for every push
that arrives while the app is closed, not only this one, and `expo-task-manager`
57.0.20 crashes the process doing so when the app is not loaded (a null app
loader in `TaskService.executeTask`). That was the largest crash in Play's
vitals for 3.2, so the app unregisters the task on Android and the server's push
lands with nothing to run it. A closed Android phone keeps its shade until the
sweep below; the task comes back with a patched `expo-task-manager` in a store
build.

**The sweep** catches the rest. It asks the server and clears what the answers
say is finished. It runs when the app opens, from cold or from the background, and on
every device holding a socket when another device reads something in the centre
(`notification:read`, which says only that something was read, not what):

- `message` pushes of a thread with nothing unread, or one this reader can no
  longer open;
- `social`, `badgeEarned`, `profileVisits` and `wallet` pushes once every row
  they belong to in the centre is read, by the same match a tapped row uses. A
  push whose rows are not in the newest page stays: not found is not read;
- `security` a day after it arrived (`SECURITY_PUSH_TRAY_MS`). It has no row in
  the centre, so nothing can mark it read, and without a limit a sign-in from
  last month stayed on the lock screen. The day is counted at the next open,
  not to the minute.

Everything else stays until it is tapped or swiped: the streak, Echo and meeting
reminders are about a time or a habit, `billing` is money, and `bountyPaid` goes
when the wallet is opened.

## Not built

Written down so the next person does not have to re-derive them.

| Scenario                                 | Blocked on                                      |
| ---------------------------------------- | ----------------------------------------------- |
| Editor's note as a standalone broadcast  | the monthly note covers it                      |
| Two-way support in the @langx thread     | `OFFICIAL_WRITABLE.langx` is false on purpose   |
| Chat messages in the notification centre | the Chats tab is already that inbox             |
| Backfilled history in the centre         | nothing — it starts empty at deploy, on purpose |

## Messages sent by hand

Four of them, all from `@langx`, all landing in the same chat thread the
welcome did — never only an email and not a push-only broadcast, so they are still
there next week.

| Message                  | Sent from                                             | Once because                                                      |
| ------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------- |
| **A broadcast**          | the operator panel, or `scripts/send-announcement.ts` | `messages.sender_client_id_unique` on `broadcast:<slug>:<userId>` |
| **A note to one person** | the operator panel's user screen                      | nothing — the same words twice are two messages here              |
| **A report's warning**   | the operator panel's report screen                    | `sender_client_id_unique` on `reportWarning:<reportId>`           |
| **A reply to a report**  | **Write back** on the bug-reports screen              | nothing — a second reply is a second message                      |
| …all three mailed too    | always, with the message                              | ledger `officialNoteEmail:<userId>:<messageId>`                   |

A broadcast is a row in `broadcastQueue` that the notification scheduler works
through, 500 recipients a tick inside 07–21 UTC. That ceiling is **not** a
deliverability ramp like `campaignDayBudget` — an in-app message has no domain
reputation to warm up; it bounds the Expo relay, the write rate, and how much
of a broadcast is already gone by the time somebody presses stop.

The UTC window keeps the push out of the night only for the half of the world
it was drawn around — 07:00 UTC is 3am in Toronto. A broadcast written with
`--local-hour 19` ignores it: each tick sends to whoever is in that hour on
their own clock (`profilesInLocalHour`, the helper the scheduled passes use)
and has no copy yet, so it takes a day to go round and closes 25 hours after
it starts. Only accounts that existed when it was written are in it — a
sign-up during that day was not counted, and has just had the welcome. While
it runs, it is the broadcast the queue is working on; another one waits.

The notes to one person — the user screen's, a report's warning and the
reply to a bug report or idea — put
the same words in the person's inbox as well, to a verified
address only (`modules/official/noteEmail.ts`). The thread is still the
record; the mail is for whoever cannot open it — a suspended account is
refused everything but the suspension screen, and the push the note made is
gone once dismissed. `scripts/email-suspension-notes.ts` was the one-off
backfill for notes sent to accounts suspended before the mail existed; it
claims the same ledger row, so neither path mails a note twice.

It used to be a second **Send + email** button on the user screen, and the
warning had none, on the reasoning that whoever is warned can still open the
app. But the usual order is warn, then suspend, and the suspension locked them
out of the one place the warning said why. A choice made at send time is the
one that gets forgotten, so there is no choice: every note is mailed.

None can be replied to: `@langx` is a channel, `OFFICIAL_WRITABLE.langx` is
false, and the chat screen draws no composer on that thread. So a note to one
person is right for "we got your report" and wrong for a conversation — what
is written should say where a reply goes.

## Every message is one format

One shell, one button, one footer — a verification link and a campaign read
as the same sender. Every image travels **inside** the mail as a `cid:`
attachment (`src/email/inlineAssets.ts`), because Outlook and a
remote-content-off Apple Mail do not fetch remote images and Gmail strips
`data:` URIs. Regenerate with `scripts/inline-email-assets.ts` after changing
one.

Nothing user-facing is written in a template. Every string is a key in
`apps/api/src/i18n/messages/en.ts` and the seven locales typed against it.
