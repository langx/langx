/**
 * Everything the **server** words for a user: the mail it sends and the
 * notifications it pushes.
 *
 * Deliberately not the app's catalogue. The two have almost nothing in common
 * — the app words screens, this words things that arrive when the app is
 * closed — and sharing one would mean shipping four hundred screen strings in
 * the API image to use six of them. What *is* shared is the engine in
 * `@langx/shared`, so both sides pluralise by the same rules.
 */
export const en = {
  push: {
    streakTitle: { one: '{count} day streak! 🔥', other: '{count} day streak! 🔥' },
    /*
     * The real rule: opening the app checks today in, so the tap on this push
     * is already enough. It used to ask for a message, which was the rule
     * before check-ins and has not been true since. It names no plan, price or
     * purchase, which is what keeps it a streak notification rather than a
     * promotional one; `streakRepair.test.ts` holds every locale to that.
     */
    streakBody: 'Open LangX today to keep it going.',
    /*
     * The evening after a streak broke, when a repair is the only thing that
     * brings it back. "Pick … back up", never "buy": a repair costs tokens,
     * and the store says how many before anything is spent.
     */
    streakRepairTitle: 'Pick your streak back up',
    streakRepairBody: 'A repair fills in yesterday, and your streak carries on.',
    echoTitle: {
      one: '1 card is ready',
      other: '{count} cards are ready',
    },
    echoBody: 'A few minutes now and they stay with you.',
    profileVisitsTitle: {
      one: '1 person viewed your profile',
      other: '{count} people viewed your profile',
    },
    profileVisitsBody: 'Tap to see who.',
    badgeOneTitle: 'New badge: {label} 🏅',
    badgeManyTitle: { one: 'You earned 1 new badge 🏅', other: 'You earned {count} new badges 🏅' },
    badgeBody: 'Nice work. Keep it going.',
    meetingTitle: 'Your language exchange is in an hour',
    meetingBody: 'Tap to open the conversation.',
    /*
     * The fallback ring: an ordinary notification, for a phone that cannot show
     * the system's call screen. The title is the caller's name, so these are
     * the whole of the sentence under it.
     */
    callIncomingVoice: 'Incoming voice call',
    callIncomingVideo: 'Incoming video call',
    bountyTitle: {
      one: '{count} token for your report 🎉',
      other: '{count} tokens for your report 🎉',
    },
    bountyBody: 'We read what you sent, and it was worth it.',
    reportRewardTitle: {
      one: '{count} token for keeping LangX safe 🛡️',
      other: '{count} tokens for keeping LangX safe 🛡️',
    },
    reportRewardBody: 'We looked into what you reported. Thank you.',
    moderatorRewardTitle: {
      one: '{count} token for moderating LangX 🛡️',
      other: '{count} tokens for moderating LangX 🛡️',
    },
    moderatorRewardBody: 'An operator reviewed one of your decisions. Thank you.',
    /** Tokens an operator gave from the panel — `tokens/adminGift.ts`. */
    adminGiftTitle: {
      one: '{count} token from LangX 🎁',
      other: '{count} tokens from LangX 🎁',
    },
    adminGiftBody: 'A small thank-you from the LangX team.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'Add a photo',
      addPhotoBody: 'Profiles with a face get far more replies.',
      awayTitle: 'People are still here',
      awayBody: 'New people to practise with.',
      awayLongTitle: 'Still here when you are',
      awayLongBody: 'Your streak and tokens are waiting.',
      limitReachedTitle: 'You keep hitting the free limits',
      limitReachedBody: 'A plan lifts them.',
      trialEndingTitle: 'Your free week ends in two days',
      trialEndingBody: 'Keeping your plan takes one tap.',
      winBackTitle: 'Your plan ended a week ago',
      winBackBody: 'Everything you made is still here.',
      tokensWaitingTitle: { one: '{count} token waiting', other: '{count} tokens waiting' },
      tokensWaitingBody: 'Open your wallet.',
      blackFridayTitle: 'Black Friday: {percent}% off Pro',
      blackFridayBody: 'Your first month or year, until 31 December.',
      inviteFriendTitle: 'Invite a friend',
      inviteFriendBody: 'You both get tokens when they join.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} followed you',

      followBody: 'Tap to see their profile.',

      correctionTitle: '{name} corrected your sentence',

      correctionBody: 'Tap to read the correction.',

      answerTitle: '{name} recorded your sentence',

      answerBody: 'Tap to listen.',

      commentTitle: '{name} commented on your post',

      commentBody: 'Tap to read it.',

      commentReplyTitle: '{name} replied to your comment',

      commentReplyBody: 'Tap to read the reply.',

      testimonialTitle: '{name} wrote a review on your profile',

      testimonialBody: 'Tap to read it.',

      likesTitle: { one: 'Your post got 1 like', other: 'Your post got {count} likes' },

      likesBody: 'Somebody liked your post.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        one: "Yesterday's pool paid you 1 token",
        other: "Yesterday's pool paid you {count} tokens",
      },

      poolBody: 'Tap to open your wallet.',

      giftTitle: 'Your hourly gift is ready',

      giftBody: 'Open the wallet and collect it.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'Your payment did not go through',
    billingEndedTitle: 'Your plan has ended',
    billingBody: 'Tap to check your plan.',
    /**
     * Two days before a free trial becomes a charge (`billing/trialEnding.ts`).
     * Information only — the date, and the tap lands on the plan screen with
     * its "Manage or cancel" row. Nothing here may sell: rule 22's Billing class.
     */
    billingTrialEndingTitle: 'Your free trial ends on {date}',
    billingTrialEndingBody: 'Tap to see your plan and how to cancel.',
    /**
     * The v1 loyalty gift. Ungated like the two above and for the same
     * reason — it is a receipt, not a nudge — but it is sent as a `message`
     * push, so the tap opens the @langx thread the news is written in rather
     * than a settings screen. `{plan}` is a brand name and stays in English.
     */
    lifetimeGiftTitle: '{plan}, for life 🎉',
    lifetimeGiftBody: {
      one: 'Your {total} token from v1 earned it.',
      other: 'Your {total} tokens from v1 earned it.',
    },
    securityBody: 'Open LangX if this was not you.',
    securityBodyDevice: 'From {device}. Open LangX if this was not you.',
    security: {
      newSignInTitle: 'New sign-in to your account',
      passwordChangedTitle: 'Your password was changed',
      methodLinkedTitle: 'A sign-in method was added',
      methodUnlinkedTitle: 'A sign-in method was removed',
    },
  },

  email: {
    ignore: 'If you didn’t request this, you can ignore this email.',
    orPaste: 'Or paste this link: {url}',

    deleteSubject: 'Confirm you want to delete your LangX account',
    deletePreheader: 'One more step to delete your LangX account',
    deleteBody: {
      one: 'You asked to delete your LangX account. Confirm below and it will be scheduled for deletion — you have {count} day to change your mind by signing back in.',
      other:
        'You asked to delete your LangX account. Confirm below and it will be scheduled for deletion — you have {count} days to change your mind by signing back in.',
    },
    deleteButton: 'Delete my account',
    deleteText: 'Confirm deleting your LangX account: {url}',
    deleteInvalid: 'This link has expired or has already been used.',
    deleteConfirmTitle: 'Delete your LangX account',
    deleteConfirmBody: {
      one: 'This schedules your account for deletion. Signing back in within {count} day cancels it.',
      other:
        'This schedules your account for deletion. Signing back in within {count} days cancels it.',
    },
    deleteConfirmButton: 'Yes, delete my account',
    deleteDoneTitle: 'Your account is scheduled for deletion',
    deleteDoneBody: {
      one: 'Sign back in within {count} day and everything comes back.',
      other: 'Sign back in within {count} days and everything comes back.',
    },
    deleteDonePurge: 'The data is removed on {date}.',

    verifySubject: 'Verify your LangX email',
    verifyPreheader: 'Verify your email to finish setting up LangX',
    verifyBody: 'Confirm this is your email address to finish setting up your account.',
    verifyButton: 'Verify email',
    verifyText: 'Verify your LangX email: {url}',

    resetSubject: 'Reset your LangX password',
    resetPreheader: 'Reset your LangX password',
    resetBody: 'Someone requested a password reset for this account. If that was you:',
    resetButton: 'Reset password',
    resetText: 'Reset your LangX password: {url}',
    magicLinkSubject: 'Your LangX sign-in link',
    magicLinkPreheader: 'Tap to sign in to LangX',
    /** `{count}` here and in the three below is `MAGIC_LINK_TTL_MINUTES`. */
    magicLinkBody: {
      one: 'Tap the button to sign in. The link works once and expires in {count} minute.',
      other: 'Tap the button to sign in. The link works once and expires in {count} minutes.',
    },
    magicLinkButton: 'Sign in to LangX',
    magicLinkText: {
      one: 'Sign in to LangX (works once, expires in {count} minute): {url}',
      other: 'Sign in to LangX (works once, expires in {count} minutes): {url}',
    },

    existingSubject: 'You already have a LangX account',
    existingPreheader: 'You already have a LangX account',
    existingBody:
      'Someone tried to sign up with this email, but an account already exists for it. To get in, reset your password, or sign in with Google or Apple using this address.',
    existingButton: 'Reset password',
    existingText: 'You already have a LangX account. Reset your password here: {url}',

    /*
     * The same news for an account with no password behind it — a v1 row
     * `legacyPrecreate.ts` opened. Carries a sign-in link, because "reset your
     * password" is strange advice for a password that was never set.
     */
    existingLinkBody: {
      one: 'Someone tried to sign up with this email, but you already have an account here, with your profile on it. Tap to sign in — there is no password to remember. The link works once and expires in {count} minute.',
      other:
        'Someone tried to sign up with this email, but you already have an account here, with your profile on it. Tap to sign in — there is no password to remember. The link works once and expires in {count} minutes.',
    },
    existingLinkText: {
      one: 'You already have a LangX account. Sign in here (works once, expires in {count} minute): {url}',
      other:
        'You already have a LangX account. Sign in here (works once, expires in {count} minutes): {url}',
    },

    /*
     * The footer every notification email carries, and the page its link
     * leads to. Not the same as `ignore` above: this mail was asked for, so it
     * says why it came and how to stop it rather than how to disregard it.
     */
    whyThisMail: 'You’re getting this because of your LangX notification settings.',
    unsubscribeLink: 'Turn these emails off',
    unsubscribeText: 'Turn these emails off: {url}',
    managePrefs: 'All notification settings',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'Get the app',
    getAppScan: 'Scan with your phone, or open',
    getAppPlatforms: 'iPhone · Android · Browser',
    /** The one button a streak email has. */
    openChats: 'Send a message',

    digestSubject: { one: '1 unread message on LangX', other: '{count} unread messages on LangX' },
    digestPreheader: 'People are waiting to hear back from you',
    digestBody: {
      one: '{names} wrote to you while you were away.',
      other: 'You have {count} unread messages, from {names}.',
    },
    digestMore: { one: 'And 1 more conversation.', other: 'And {count} more conversations.' },
    digestButton: 'Read and reply',

    visitsSubject: {
      one: '1 person viewed your profile this week',
      other: '{count} people viewed your profile this week',
    },
    visitsPreheader: 'Your profile is getting attention',
    visitsBody: {
      one: '1 person looked at your profile in the last week.',
      other: '{count} people looked at your profile in the last week.',
    },
    visitsNames: 'Among them: {names}.',
    visitsLocked: 'Upgrade to see who they were.',
    visitsButton: 'See who viewed you',

    badgeOneSubject: 'New badge: {label}',
    badgeManySubject: { one: 'You earned 1 new badge', other: 'You earned {count} new badges' },
    badgeBody: 'It is on your profile now, for anyone who looks.',
    badgeButton: 'See your badges',

    unsubscribeTitle: 'Turn off these emails?',
    unsubscribeBody:
      'You will stop getting {kind} by email. Notifications on your phone are not affected.',
    unsubscribeConfirm: 'Turn them off',
    unsubscribeAll: 'Or turn off every LangX email',
    unsubscribedTitle: 'Done — no more of these.',
    unsubscribedBody: 'You can turn them back on any time in LangX under Settings → Notifications.',
    unsubscribeInvalid:
      'This link is not valid. Open LangX and change it under Settings → Notifications.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: 'Your {month} on LangX',

    newsletterPreheader: 'The month in numbers, yours and everybody’s',

    newsletterYours: 'Your month',

    newsletterEverybody: 'Everybody’s month',

    newsletterQuiet:
      'You were quiet this month — no messages, no corrections. The people below were not, and they are still here.',

    newsletterMessages: 'Messages sent',

    newsletterCorrections: 'Corrections given',
    newsletterPosts: 'Posts shared',

    newsletterTokens: 'Tokens earned',

    newsletterStreak: 'Streak today',

    newsletterNewMembers: 'New members',

    newsletterMessagesSent: 'Messages sent',

    newsletterCorrectionsMade: 'Corrections made',

    newsletterTokensGiven: 'Tokens given out',

    newsletterButton: 'Open LangX',

    newsletterSeeMonth: 'See your month',

    /**
     * The day's replies to somebody's posts, in one letter.
     *
     * `{count}` is every correction, recording and comment of the last 24
     * hours, on posts of any age, and they may all be on one post. So "today"
     * goes with the replies, never with the posting, and the posts are "what
     * you posted" rather than "your posts".
     */

    feedDigestSubject: {
      one: '1 reply today to what you posted',
      other: '{count} replies today to what you posted',
    },

    feedDigestPreheader: 'People answered what you posted',

    feedDigestBody: {
      one: 'Somebody replied today to something you posted.',
      other: 'What you posted got {count} replies today.',
    },

    feedDigestCorrections: { one: '1 correction', other: '{count} corrections' },

    feedDigestAnswers: { one: '1 recording', other: '{count} recordings' },

    feedDigestComments: { one: '1 comment', other: '{count} comments' },

    feedDigestMore: { one: 'And 1 more post.', other: 'And {count} more posts.' },

    feedDigestButton: 'Read the replies',

    /**
     * In place of the opening words, for a photo or a video posted without
     * any. A description of the post, so the mail draws it unquoted.
     */
    feedDigestPhoto: 'Your photo',

    feedDigestVideo: 'Your video',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'People you could practise with',

    matchesPreheader: 'New people whose languages match yours',

    matchesBody: '{names} speak the languages you are learning — and are learning yours.',

    matchesButton: 'See who is here',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody:
      'They are in your wallet already. The pool is shared out every night between everybody who helped somebody the day before.',

    walletButton: 'Open my wallet',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      one: 'A call tomorrow',
      other: '{count} calls tomorrow',
    },

    meetingsPreheader: 'What is in your diary tomorrow',

    meetingsBody: {
      one: 'You agreed to one call tomorrow.',
      other: 'You agreed to {count} calls tomorrow.',
    },

    meetingsButton: 'Open my chats',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'Add a photo, and people will find you',

      addPhotoBody:
        'Profiles with a face get far more replies. It takes ten seconds and you can change it whenever you like.',

      addPhotoButton: 'Add my photo',

      streakBrokeSubject: {
        one: 'Your {count}-day streak broke',
        other: 'Your {count}-day streak broke',
      },

      streakBrokeBody:
        'You missed yesterday. A repair from the store puts the day back and the streak carries on.',

      streakBrokeButton: 'Repair yesterday',

      awaySubject: 'People are still practising without you',

      awayBody:
        'It has been a week. There are new people to talk to, and your languages have not changed.',

      awayButton: 'See who is here',

      awayLongSubject: 'We will stop writing after this',

      awayLongBody:
        'A month is a long time. Your account, your streak and your tokens are all still here if you want them — and this is the last we will say about it.',

      awayLongButton: 'Open LangX',

      limitReachedSubject: 'You are running into the free limits',

      limitReachedBody:
        'You have hit a daily limit three times in the last few days. A plan lifts them — more conversations and more translations, every day.',

      limitReachedButton: 'See the plans',

      trialEndingSubject: 'Your free week ends in two days',

      trialEndingBody:
        'After that your account goes back to the free plan. Everything you made stays; the limits come back. Keeping it is one tap.',

      trialEndingButton: 'Keep my plan',

      winBackSubject: 'Your plan ended a week ago',

      winBackBody:
        'Nothing was taken away — your streak, your tokens and everything you wrote are where you left them. The paid limits are what stopped.',

      winBackButton: 'See the plans',

      tokensWaitingSubject: {
        one: 'You have {count} token waiting',
        other: 'You have {count} tokens waiting',
      },

      tokensWaitingBody:
        'Tokens buy streak freezes, day repairs, frames and titles. Yours have been sitting there a fortnight.',

      tokensWaitingButton: 'Open my wallet',

      blackFridaySubject: 'Black Friday: {percent}% off your first month or year of Pro',

      blackFridayBody:
        'Until 31 December, your first month or your first year of Pro costs {percent}% less. After that it renews at the usual price, and you can cancel anytime.',

      blackFridayButton: 'See the offer',

      inviteFriendSubject: 'Practising is better with someone you know',

      inviteFriendBody:
        'Invite a friend and you both get tokens when they join. Your invite link is in Settings.',

      inviteFriendButton: 'Get my invite link',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'Welcome to LangX',

    welcomePreheader: 'Your first conversation is a tap away',

    welcomeTitle: 'Welcome, {name}',

    welcomeBody: 'Your profile is live at {handle}. Here is what people do first:',

    welcomeStep1: 'Find someone who speaks what you are learning, and say hello.',

    welcomeStep2:
      'Share something from your day on the Feed — and ask for a correction if you like.',

    welcomeStep3: 'Come back tomorrow — two days in a row starts a streak.',

    welcomeButton: 'Find someone to practise with',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'Confirm your email address',

    verifyReminderPreheader: 'One tap and your account is ready',

    verifyReminderBody:
      'Your LangX account is waiting for one thing: proof that this address is yours. The link below does it.',

    verifyReminderText: 'Confirm your email address: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'Plan: {tier}',

    billing: {
      paymentFailedTitle: 'Your LangX payment did not go through',

      paymentFailedBody:
        'The store could not take the payment for your subscription. It will try again, and your plan stays active in the meantime.',

      paymentFailedButton: 'Check my plan',

      planEndedTitle: 'Your LangX plan has ended',

      planEndedBody:
        'Your subscription has ended and your account is back on the free plan. Everything you made is still there.',

      planEndedButton: 'See the plans',
      /**
       * The trial-ending reminder. No amount: RevenueCat reports a trial's
       * start at a price of zero and no record we hold carries what the store
       * will charge, so the body points at the price the store showed rather
       * than inventing one. One cancel line per store, chosen by
       * `entitlement.store`, each in that store's own words.
       */
      trialEndingTitle: 'Your LangX Pro trial ends on {date}',
      trialEndingBody:
        'If you keep it, the store you subscribed in will charge for the plan you chose on {date}, at the price it showed you, and renew it until you cancel. Cancel before then and you pay nothing; Pro stays until {date}.',
      trialEndingCancelAppStore:
        'To cancel on iPhone or iPad: Settings → your name → Subscriptions → LangX → Cancel Subscription. Apple needs this at least a day before the trial ends.',
      trialEndingCancelPlayStore:
        'To cancel on Android: Google Play → your profile picture → Payments & subscriptions → Subscriptions → LangX → Cancel subscription.',
      trialEndingCancelWeb:
        'To cancel: LangX on the web → Settings → Subscription → Manage or cancel.',
      trialEndingCancelOther:
        'To cancel, open the subscriptions page of the store you subscribed in.',
      trialEndingButton: 'See my plan',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'Device',

    securityPlace: 'Place',

    securityWhen: 'When',

    securityNotYou:
      "If this wasn't you, change your password now — it signs out every other device.",

    securityButton: 'Change my password',

    security: {
      newSignInTitle: 'New sign-in to your LangX account',

      newSignInBody: 'Somebody signed in to your account from a device we have not seen before.',

      passwordChangedTitle: 'Your LangX password was changed',

      passwordChangedBody: 'The password on your account was just changed.',

      methodLinkedTitle: 'A sign-in method was added to your LangX account',

      methodLinkedBody: 'Google or Apple sign-in was connected to your account.',

      methodUnlinkedTitle: 'A sign-in method was removed from your LangX account',

      methodUnlinkedBody: 'A way of signing in to your account was disconnected.',
    },

    /** Named in the sentence above, so they read as objects, not headings. */
    kind: {
      messages: 'message summaries',
      streak: 'streak reminders',
      profileVisits: 'profile-visit summaries',
      social: 'feed activity',
      wallet: 'token news',
      promotions: 'news and offers',
      all: 'email from LangX',
      v1contact: 'the one message about the new LangX',
    },
    bountySubject: {
      one: 'You earned {count} token for your report',
      other: 'You earned {count} tokens for your report',
    },
    bountyPreheader: 'Thank you for telling us.',
    bountyBody: {
      one: 'We read what you sent and added {count} token to your wallet. Reports like yours are how this app gets fixed — thank you.',
      other:
        'We read what you sent and added {count} tokens to your wallet. Reports like yours are how this app gets fixed — thank you.',
    },
    bountyButton: 'Open my wallet',
    bountyText: {
      one: '{count} token has been added to your wallet for the report you sent: {url}',
      other: '{count} tokens have been added to your wallet for the report you sent: {url}',
    },

    /*
     * A suspension notice is a receipt, not a preference — it is sent
     * directly rather than through `notify.ts`, so it carries no
     * unsubscribe footer and nobody can switch it off. The reporter is
     * never named: see `docs/community-guidelines.md`.
     */
    suspendedSubject: 'Your LangX account has been suspended',
    suspendedPreheader: 'A report about your account was reviewed',
    suspendedUntilBody:
      'A report about your account was reviewed by a person, and your account is suspended until {until}. Until then you cannot use LangX, and your profile is hidden from discovery and search.',
    suspendedPermanentBody:
      'A report about your account was reviewed by a person, and your account has been suspended permanently. Your profile is hidden from discovery and search.',
    suspendedReason: 'Reason: {reason}',
    suspendedAppeal:
      'If you think this is wrong, you can appeal from the app — up to three times — or reply to this email.',
    suspendedText:
      'Your LangX account is suspended. {detail} {reason} You can appeal from the app, up to three times.',
    suspensionUpdatedSubject: 'Your LangX suspension has been updated',
    suspensionUpdatedPreheader: 'We looked at your appeal',
    suspensionUpdatedShortened: 'We read your appeal. Your suspension now ends on {until}.',
    suspensionUpdatedLifted:
      'We read your appeal. Your suspension has been lifted — you can use LangX again.',
    suspensionUpdatedText: 'Your LangX suspension has been updated. {detail}',
    suspensionUpdatedKept: 'We read your appeal. Your suspension stays as it is.',
    suspensionUpdatedReplyLabel: 'Our reply:',
    suspensionUpdatedAppealAgain: 'If you have more to say, you can appeal again from the app.',

    /*
     * A note an operator wrote to one person, from the panel, put in their
     * inbox as well as their @langx thread. Only the envelope is here — the
     * words are the operator's, in whatever language they wrote them.
     */
    officialNoteSubject: 'A message from LangX',
    officialNotePreheader: 'A note from the LangX team',
    officialNoteInApp: 'The same message is in your @langx chat in the app.',

    /*
     * The v1 loyalty gift. Only the envelope is here — the letter itself is
     * `lifetimeGift` below, which the @langx message uses word for word. One
     * piece of news, told once, in whichever place the reader opens first.
     */
    lifetimeGiftSubject: '{plan}, for life',
    lifetimeGiftButton: 'See your plan',
    /*
     * A gift of months of Pro, and the note a week before it ends. Only the
     * envelopes — the letters are `proGift` below, which @langx says word for
     * word. `{date}` arrives already written out in the reader's language.
     */
    proGiftSubject: '🎁 LangX Pro, on us',
    proGiftButton: 'Open LangX',
    proGiftEndingSubject: '⏳ Your Pro gift ends on {date}',
    proGiftEndingButton: 'See your plan',
  },

  /**
   * The v1 loyalty gift, in three paragraphs — the @langx message and the
   * email both say exactly this.
   *
   * Split into three keys rather than one because plural selection reads a
   * single `count`, and the letter carries three different numbers: what
   * they finished v1 with, what it converted to, and what the wallet holds
   * now. Each paragraph inflects on its own number, and `{carried}` is
   * phrased as "of them" so it never needs a noun after it.
   *
   * `count` is passed but never printed: the visible `{total}` and
   * `{balance}` are the same numbers already run through `toLocaleString`,
   * because eleven thousand tokens written `11579` reads like a serial
   * number. So `count` selects the form and the placeholder carries the
   * digits — a translator changing one must keep the other.
   *
   * The threshold is deliberately not named. Writing "over nine thousand"
   * tells somebody who came back with nine thousand exactly how narrowly
   * they missed something they can never now earn.
   */
  lifetimeGift: {
    intro: 'Congratulations — you have {plan}, for life.',
    earned: {
      one: 'You finished v1 with {total} token. That is what earned it: the gift went to the accounts that built the old LangX. It never expires, and there is nothing to pay.',
      other:
        'You finished v1 with {total} tokens. That is what earned it: the gift went to the accounts that built the old LangX. It never expires, and there is nothing to pay.',
    },
    wallet: {
      one: 'Your old balance came across at a hundred v1 tokens to one, so {carried} of them are in your new wallet. It holds {balance} token today.',
      other:
        'Your old balance came across at a hundred v1 tokens to one, so {carried} of them are in your new wallet. It holds {balance} tokens today.',
    },
  },

  /**
   * Months of Pro, given — by us, for a streak, or for friends who came.
   *
   * One letter in three short paragraphs: why (`intro*`, by who gave it),
   * what Pro opens with `andMore` on the line under the list, and until when.
   * @langx writes it and the mail repeats it; the intro is the first line, so
   * it is also the push preview and has to stand on its own. `count` is the
   * number of months and selects the plural; `{date}` is already formatted in
   * the reader's language and timezone.
   *
   * `perks` names what Pro opens without a number: the limits are config, and
   * a figure written here would go stale the day one changes.
   *
   * `introReferral` names `{friends}` as a number — the configured count of
   * invitees per gift, three today — and is written for that number.
   *
   * The reminders are information, not an offer: they say when it ends and
   * where the plan screen is, and never "subscribe now". A sales letter is
   * marketing and would need a consent these do not ask for.
   */
  proGift: {
    introAdmin: {
      one: '🎁 {count} month of LangX Pro, on us. Thanks for being here!',
      other: '🎁 {count} months of LangX Pro, on us. Thanks for being here!',
    },
    introAdminWeeks: {
      one: '🎁 {count} week of LangX Pro, on us. Thanks for being here!',
      other: '🎁 {count} weeks of LangX Pro, on us. Thanks for being here!',
    },
    introReferral: {
      one: '🎉 {friends} friends you invited are talking on LangX. {count} month of Pro is yours!',
      other:
        '🎉 {friends} friends you invited are talking on LangX. {count} months of Pro are yours!',
    },
    /**
     * "Give a week, get a week" (`flags.giveAWeek`): one friend, counted in
     * weeks. `Referral` is the inviter's letter and gives no number for the
     * friend, whose length is config of its own; `Invited` is the friend's.
     */
    introReferralWeeks: {
      one: '🎉 A friend you invited is talking on LangX. {count} week of Pro is yours, and they get Pro too!',
      other:
        '🎉 A friend you invited is talking on LangX. {count} weeks of Pro are yours, and they get Pro too!',
    },
    introInvitedWeeks: {
      one: '🎉 Your first real conversation on LangX! You came with a friend’s invite, so {count} week of Pro is yours.',
      other:
        '🎉 Your first real conversation on LangX! You came with a friend’s invite, so {count} weeks of Pro are yours.',
    },
    introStreak: {
      one: '🔥 {days} days in a row, that’s amazing! To say thanks, here’s {count} month of Pro on us.',
      other:
        '🔥 {days} days in a row, that’s amazing! To say thanks, here are {count} months of Pro on us.',
    },
    introStreakWeeks: {
      one: '🔥 {days} days in a row, we love to see it! Here’s {count} week of Pro on us, to say thanks.',
      other:
        '🔥 {days} days in a row, we love to see it! Here’s {count} weeks of Pro on us, to say thanks.',
    },
    /** A gift code typed into the paywall; `{code}` is the code as stored, upper case. */
    /** A paying subscriber's gift to somebody they talk to; `{name}` is the giver's short name. */
    introPartner: {
      one: '🎁 {name} gave you {count} week of LangX Pro. Say thanks in your chat!',
      other: '🎁 {name} gave you {count} weeks of LangX Pro. Say thanks in your chat!',
    },
    introCode: {
      one: '🎟️ Code {code} worked: {count} month of LangX Pro is yours.',
      other: '🎟️ Code {code} worked: {count} months of LangX Pro are yours.',
    },
    perks:
      'Now open for you:\n💬 unlimited new conversations\n🌍 unlimited translations\n👀 who viewed you, and browsing unseen\n✨ standing out in Discover, gender and city filters',
    andMore: '…and more.',
    until: 'Enjoy it until {date}. 💛',
    untilPaying:
      'Your subscription carries on as usual — and if it ever ends, Pro stays until {date}.',
    reminderWeek:
      '⏳ Heads-up: your Pro gift ends on {date}. Your plan options are in Settings → Subscription.',
    reminderDay: '⏳ Your Pro gift ends tomorrow, {date}.',
    ended: 'Your Pro gift has ended. Thanks for practising with us — see you in the chats! 💛',
    /**
     * The Pro Week's own reminders and goodbye — the same information as the
     * three above, naming the week rather than "your Pro gift", and saying
     * where the plan screen is in the day's note too, since a week is usually
     * only long enough for that one. No offer, for the reason above.
     */
    reminderWeekWelcome:
      '⏳ Heads-up: your Pro week ends on {date}. Your plan options are in Settings → Subscription.',
    reminderDayWelcome:
      '⏳ Your Pro week ends tomorrow, {date}. Your plan options are in Settings → Subscription.',
    endedWelcome:
      'Your Pro week has ended. Thanks for practising with us — see you in the chats! 💛',
    /**
     * Added to a gift's reminder and to its goodbye when languages added
     * during it pause on the free plan (`languagesPauseOnFree`). What changes
     * and that nothing is removed; never a reason to buy, for the reason above.
     */
    languagesPauseSoon:
      '🌍 The languages you added during it pause in Discover once you’re back on the free plan. They stay on your profile.',
    languagesPaused:
      '🌍 The languages you added during it are paused in Discover now that you’re on the free plan. They stay on your profile.',
  },

  /**
   * Why an account was suspended, in the reader's language.
   *
   * The app has these words too, in its own catalogue. They are here
   * rather than shared because the two catalogues are deliberately
   * separate — see the note at the top of this file — and a suspension
   * email that named the reason in English would be the one sentence of
   * the mail that the reader most needs to understand.
   */
  reportReason: {
    spam: 'Spam',
    scam: 'Scam or asking for money',
    harassment: 'Harassment',
    hateSpeech: 'Hate speech',
    inappropriateContent: 'Inappropriate content',
    fakeProfile: 'Fake profile',
    /** `{count}` is `MINIMUM_AGE`. */
    underage: { one: 'Under {count}', other: 'Under {count}' },
    other: 'Something else',
  },
  /**
   * What the official accounts say for themselves.
   *
   * Here rather than in the app's catalogue because these are messages: they
   * are written into a conversation by the server and read back like anything
   * else somebody sent, so the app has no idea they were ever translated.
   * Chosen with `localeFor` — the reader's native language, the rule all
   * server-worded text follows.
   */
  official: {
    welcome:
      'Hey, welcome to LangX! 👋 So glad you’re here.\n\nThe best bit starts in Discover: find someone learning your language who speaks the one you’re after, say hi, and the practice takes care of itself. You pick up tokens along the way.\n\nThis is where news about LangX lands, so it’s worth keeping an eye on. And LangX is open source — it gets better because people tell us things. If something breaks, or you think of something we should build, Settings → About → Feedback comes straight to us. We read all of it. And if you know someone who’d like it here, Settings → Share & invite gets you both some tokens.',
    /**
     * Appended to the welcome only when the person finished onboarding in
     * the app — a browser has no store to send them to. `{store}` is a
     * brand name and stays in English in every locale.
     */
    welcomeRate:
      'One more thing, if you feel like it: rating LangX on the {store} genuinely helps people find us. No pressure at all.',
    /**
     * The last line of the welcome, after a blank line and after the store
     * ask when there is one. A sign-off rather than an instruction: the
     * message before it is all doors to open, and somebody should be left
     * with a person wishing them well rather than a fourth thing to do.
     */
    welcomeClosing: 'Enjoy your practice — and good luck with it. 💛',
    /**
     * For somebody who was on v1, in place of `welcome`.
     *
     * Deliberately says nothing about tokens carried over or a frozen streak:
     * a `precreatedFromV1` row with nothing staged behind it carried neither,
     * and one message has to be true for both halves of that cohort. What is
     * true for all of them is the badge.
     */
    welcomeBack:
      'Hey — welcome back. 👋 You were here for the first LangX, and there’s a badge on your profile that says so. Only people who came from v1 have it, and nobody new ever will.',
    welcomeBackWhatsNew:
      'A lot has moved. Corrections are their own thing now, you earn tokens for helping people, and Discover looks for someone learning your language who speaks the one you’re after. Same idea, with room to do it properly this time — have a wander.',
    /** The sign-off, last and after a blank line, as `welcomeClosing` is. */
    welcomeBackClosing:
      'This is where news about LangX lands, so it’s worth keeping an eye on. If something’s missing or broken, Settings → About → Feedback comes straight to us. Good to have you back. 💛',
    /**
     * The poll that follows the welcome — see `official/heardAbout.ts`. The
     * option ids are fixed there; these are only their words, so a count
     * adds up across every language. Brand names stay as they are.
     */
    heardAbout: {
      question:
        'Quick question, and then I’ll leave you to it: how did you hear about LangX? Tap the one that fits — it tells us where to find more people like you.',
      store: 'App Store or Google Play',
      search: 'Google or another search engine',
      ai: 'ChatGPT or another AI',
      friend: 'A friend',
      tiktokInstagram: 'TikTok or Instagram',
      youtube: 'YouTube',
      appList: 'An app list or review site',
      other: 'Somewhere else',
    },
    /**
     * Thanking somebody for a report we acted on, sent from the panel beside
     * the tokens. It says the report was looked into and never what was
     * decided: the outcome belongs to the person it is about, and the reporter
     * is kept out of it in the other direction too.
     */
    reportReward: {
      one: 'Thank you for your report. We looked into it and added {count} token to your wallet for helping keep LangX a good place to learn. The person you reported is never told who sent it.',
      other:
        'Thank you for your report. We looked into it and added {count} tokens to your wallet for helping keep LangX a good place to learn. The person you reported is never told who sent it.',
    },
    /**
     * Thanking a moderator for a decision an operator reviewed, beside the
     * tokens. It names neither the decision nor the person it was about.
     */
    moderatorReward: {
      one: 'Thank you for moderating. An operator reviewed one of your decisions and added {count} token to your wallet.',
      other:
        'Thank you for moderating. An operator reviewed one of your decisions and added {count} tokens to your wallet.',
    },
    /** Beside an operator's token gift. Says who it is from and nothing about why. */
    adminGift: {
      one: 'A small thank-you from the LangX team: we added {count} token to your wallet. Happy practising! 🎁',
      other:
        'A small thank-you from the LangX team: we added {count} tokens to your wallet. Happy practising! 🎁',
    },
    /**
     * The other end of the suspension mail, which named the date. A timed
     * suspension that ran its course, only: a lifted one was told by the
     * appeal mail, and a permanent one never ends. The second paragraph is
     * the ladder, said once and plainly — the rung above a suspension is the
     * last one — and where to write if they think the rung was wrong.
     */
    suspensionEnded:
      'Your suspension has ended and your account is open again. 👋 Your profile is back in Discover and search, and your chats are where you left them.\n\nPlease help keep LangX a good place to learn — another confirmed report could close the account for good. If you think something went wrong, Settings → About → Feedback reaches a person.',
    assistantOffline:
      'I can’t answer messages right now. If it can wait, try again later — if it can’t, write to {email} and a person will read it.',
    /**
     * Both ceilings say this — the one on a conversation and the one on the
     * day's spend. Which was reached is an operational detail, and the
     * answer is the same either way.
     *
     * The second half is the part that matters. Somebody who came to report
     * harassment and got a limit must not read it as "reporting is closed":
     * the assistant is a way to reach those flows, never the only one.
     */
    assistantLimit:
      'I can’t answer any more just now — try me again in a few hours.\n\nNothing is waiting on me: you can report someone from their profile, send a bug or an idea from Settings, and {email} always reaches a person.',
    assistantError: 'Something went wrong on my side. Try sending that again in a moment.',
    assistantRefusal:
      'I can’t help with that one. If I have got it wrong, {email} reaches a person.',
  },
  /**
   * The reply the operator panel offers for a bug report or an idea, ready
   * to edit and send from @langx — in the thread and by mail. A draft, not a
   * send: the panel shows it in a box and nothing goes until someone presses
   * the button. `issue` is added only once a real issue exists; the prefilled
   * form is ours to press, not theirs to follow.
   */
  feedbackReply: {
    bug: 'Hi! Thanks for reporting this — we read it, and we’re looking into it.',
    feature: 'Hi! Thanks for the idea — we read it, and it’s on our list.',
    copilot:
      'Hi! Thanks for reporting this Copilot answer — we read it, and reports like yours help us make Copilot better.',
    modApplication:
      'Hi! Thanks for applying to be a moderator — we read every answer, and we’ll write back here once we’ve decided.',
    issue: 'You can follow it here: {url}',
  },
  cards: {
    /*
     * The words on a badge's share card that are not the badge's own name:
     * the pill above it and the day it was earned. The same words the app's
     * badge sheet uses (`badgesV3.newBadge`, `badgesV3.earnedOn`), so the card
     * and the screen it was shared from agree.
     */
    badgeKicker: 'New badge',
    badgeEarnedOn: 'Earned {date}',
  },
  /**
   * A badge's name, for the push and the evening letter that announce it.
   * The same words the app's badge shelf uses (`badges.*`, `badgesV3.unit.*`
   * in the mobile catalogue): `BADGES` in `@langx/shared` carries an English
   * label, which used to be dropped into every language's sentence.
   * `{formatted}` is the threshold in the reader's own digits.
   */
  badgeNames: {
    /**
     * The v3 kinds' names, keyed `<kind>_<threshold>` like the app's
     * `badgesV3.name.*`: the shelf names each patch rather than counting it.
     * The unit words below stay as the fallback for a threshold with no name.
     */
    v3: {
      languages_2: 'Two Threads',
      languages_3: 'Braid',
      languages_5: 'Five Strands',
      calls_1: 'Tin-Can Line',
      calls_10: 'Long Line',
      calls_50: 'Switchboard',
      echo_100: 'Ripple',
      echo_1000: 'Wave',
      echo_5000: 'Tide',
      testimonials_1: 'Quilt Square',
      testimonials_5: 'Patchwork',
      testimonials_20: 'Quilt',
      guide_3: 'Darning',
      guide_10: 'Mending',
      guide_50: 'Weaver',
      openers_10: 'Open Door',
      openers_50: 'Porch Light',
      openers_200: 'Open House',
    },
    firstCorrection: 'First correction',
    streakDays: {
      one: '{formatted} day',
      other: '{formatted} days',
    },
    corrections: {
      one: '{formatted} correction',
      other: '{formatted} corrections',
    },
    messagesSent: {
      one: '{formatted} message',
      other: '{formatted} messages',
    },
    tokensEarned: {
      one: '{formatted} token earned',
      other: '{formatted} tokens earned',
    },
    memberDays: {
      one: '{formatted} day a member',
      other: '{formatted} days a member',
    },
    earlyAdopter: 'Early Adopter',
    languages: {
      one: '{formatted} language',
      other: '{formatted} languages',
    },
    calls: {
      one: '{formatted} call',
      other: '{formatted} calls',
    },
    echo: {
      one: '{formatted} review',
      other: '{formatted} reviews',
    },
    testimonials: {
      one: '{formatted} partner',
      other: '{formatted} partners',
    },
    guide: {
      one: '{formatted} person',
      other: '{formatted} people',
    },
    openers: {
      one: '{formatted} reply',
      other: '{formatted} replies',
    },
  },
} as const

export type ServerMessages = typeof en
