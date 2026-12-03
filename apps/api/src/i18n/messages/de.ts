import type { Localized } from '@langx/shared'
import type { ServerMessages } from './en'

export const de: Localized<ServerMessages> = {
  push: {
    streakTitle: { one: '{count} Tag Serie! 🔥', other: '{count} Tage Serie! 🔥' },
    streakBody: 'Öffne LangX heute, damit sie weiterläuft.',
    streakRepairTitle: 'Mach mit deiner Serie weiter',
    streakRepairBody: 'Eine Reparatur füllt gestern auf, und deine Serie läuft weiter.',
    echoTitle: {
      one: '1 Karte ist dran',
      other: '{count} Karten sind dran',
    },
    echoBody: 'Ein paar Minuten jetzt, und sie bleiben sitzen.',
    profileVisitsTitle: {
      one: '1 Person hat dein Profil angesehen',
      other: '{count} Personen haben dein Profil angesehen',
    },
    profileVisitsBody: 'Tippe, um zu sehen, wer.',
    badgeOneTitle: 'Neues Abzeichen: {label} 🏅',
    badgeManyTitle: {
      one: 'Du hast 1 neues Abzeichen 🏅',
      other: 'Du hast {count} neue Abzeichen 🏅',
    },
    badgeBody: 'Stark. Weiter so.',
    meetingTitle: 'Dein Sprachaustausch ist in einer Stunde',
    meetingBody: 'Tippe, um das Gespräch zu öffnen.',
    callIncomingVoice: 'Eingehender Sprachanruf',
    callIncomingVideo: 'Eingehender Videoanruf',
    bountyTitle: {
      one: '{count} Token für deinen Hinweis 🎉',
      other: '{count} Token für deinen Hinweis 🎉',
    },
    bountyBody: 'Wir haben gelesen, was du geschickt hast – es hat sich gelohnt.',
    reportRewardTitle: {
      one: '{count} Token, weil du LangX sicher hältst 🛡️',
      other: '{count} Token, weil du LangX sicher hältst 🛡️',
    },
    reportRewardBody: 'Wir haben uns deine Meldung angesehen. Danke.',
    moderatorRewardTitle: {
      one: '{count} Token fürs Moderieren von LangX 🛡️',
      other: '{count} Token fürs Moderieren von LangX 🛡️',
    },
    moderatorRewardBody: 'Ein Operator hat eine deiner Entscheidungen geprüft. Danke.',
    adminGiftTitle: {
      one: '{count} Token von LangX 🎁',
      other: '{count} Token von LangX 🎁',
    },
    adminGiftBody: 'Ein kleines Dankeschön vom LangX-Team.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'Füge ein Foto hinzu',
      addPhotoBody: 'Profile mit Gesicht bekommen mehr Antworten.',
      awayTitle: 'Die Leute sind noch da',
      awayBody: 'Neue Leute zum Üben.',
      awayLongTitle: 'Wir sind da, wenn du willst',
      awayLongBody: 'Deine Serie und deine Token warten.',
      limitReachedTitle: 'Du stößt immer wieder an die Limits',
      limitReachedBody: 'Ein Tarif hebt sie auf.',
      trialEndingTitle: 'Deine Gratiswoche endet in zwei Tagen',
      trialEndingBody: 'Behalten ist ein Tipp.',
      winBackTitle: 'Dein Tarif ist ausgelaufen',
      winBackBody: 'Alles, was du erstellt hast, ist noch da.',
      tokensWaitingTitle: { one: '{count} Token wartet', other: '{count} Token warten' },
      tokensWaitingBody: 'Öffne dein Wallet.',
      blackFridayTitle: 'Black Friday: {percent}% Rabatt auf Pro',
      blackFridayBody: 'Auf deinen ersten Monat oder dein erstes Jahr, bis 31. Dezember.',
      inviteFriendTitle: 'Lade jemanden ein',
      inviteFriendBody: 'Ihr bekommt beide Token.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} folgt dir jetzt',

      followBody: 'Tippe, um das Profil zu sehen.',

      correctionTitle: '{name} hat deinen Satz korrigiert',

      correctionBody: 'Tippe, um die Korrektur zu lesen.',

      answerTitle: '{name} hat deinen Satz aufgenommen',

      answerBody: 'Tippe zum Anhören.',

      commentTitle: '{name} hat deinen Beitrag kommentiert',

      commentBody: 'Tippe, um ihn zu lesen.',

      commentReplyTitle: '{name} hat auf deinen Kommentar geantwortet',

      commentReplyBody: 'Tippe, um die Antwort zu lesen.',

      testimonialTitle: '{name} hat eine Bewertung auf deinem Profil hinterlassen',

      testimonialBody: 'Tippe, um sie zu lesen.',

      likesTitle: { one: 'Dein Beitrag hat 1 Like', other: 'Dein Beitrag hat {count} Likes' },

      likesBody: 'Jemandem gefällt dein Beitrag.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        one: 'Die gestrige Ausschüttung brachte dir 1 Token',
        other: 'Die gestrige Ausschüttung brachte dir {count} Token',
      },

      poolBody: 'Tippe, um dein Wallet zu öffnen.',

      giftTitle: 'Dein stündliches Geschenk ist bereit',

      giftBody: 'Öffne das Wallet und hol es dir.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'Deine Zahlung ist fehlgeschlagen',
    billingEndedTitle: 'Dein Tarif ist beendet',
    billingBody: 'Tippe, um deinen Tarif zu prüfen.',
    billingTrialEndingTitle: 'Dein kostenloser Test endet am {date}',
    billingTrialEndingBody: 'Tippe, um deinen Tarif zu sehen und wie du kündigst.',
    lifetimeGiftTitle: '{plan}, auf Lebenszeit 🎉',
    lifetimeGiftBody: {
      one: 'Dein {total} Token aus v1 hat es verdient.',
      other: 'Deine {total} Token aus v1 haben es verdient.',
    },
    securityBody: 'Öffne LangX, falls du das nicht warst.',
    securityBodyDevice: 'Von {device}. Öffne LangX, falls du das nicht warst.',
    security: {
      newSignInTitle: 'Neue Anmeldung bei deinem Konto',
      passwordChangedTitle: 'Dein Passwort wurde geändert',
      methodLinkedTitle: 'Anmeldemethode hinzugefügt',
      methodUnlinkedTitle: 'Anmeldemethode entfernt',
    },
  },

  email: {
    ignore: 'Wenn du das nicht angefordert hast, kannst du diese E-Mail ignorieren.',
    orPaste: 'Oder füge diesen Link ein: {url}',

    deleteSubject: 'Bestätige die Löschung deines LangX-Kontos',
    deletePreheader: 'Ein letzter Schritt, um dein LangX-Konto zu löschen',
    deleteBody: {
      one: 'Du hast die Löschung deines LangX-Kontos angefordert. Bestätige unten, dann wird es zur Löschung vorgemerkt — du hast {count} Tag, es dir anders zu überlegen: melde dich einfach wieder an.',
      other:
        'Du hast die Löschung deines LangX-Kontos angefordert. Bestätige unten, dann wird es zur Löschung vorgemerkt — du hast {count} Tage, es dir anders zu überlegen: melde dich einfach wieder an.',
    },
    deleteButton: 'Mein Konto löschen',
    deleteText: 'Bestätige die Löschung deines LangX-Kontos: {url}',
    deleteInvalid: 'Dieser Link ist abgelaufen oder wurde bereits verwendet.',
    deleteConfirmTitle: 'LangX-Konto löschen',
    deleteConfirmBody: {
      one: 'Damit wird dein Konto zur Löschung vorgemerkt. Eine Anmeldung binnen {count} Tag bricht das ab.',
      other:
        'Damit wird dein Konto zur Löschung vorgemerkt. Eine Anmeldung binnen {count} Tagen bricht das ab.',
    },
    deleteConfirmButton: 'Ja, mein Konto löschen',
    deleteDoneTitle: 'Dein Konto ist zur Löschung vorgemerkt',
    deleteDoneBody: {
      one: 'Melde dich binnen {count} Tag an, und alles ist wieder da.',
      other: 'Melde dich binnen {count} Tagen an, und alles ist wieder da.',
    },
    deleteDonePurge: 'Die Daten werden am {date} entfernt.',

    verifySubject: 'Bestätige deine LangX-E-Mail',
    verifyPreheader: 'Bestätige deine E-Mail, um LangX fertig einzurichten',
    verifyBody: 'Bestätige, dass dies deine E-Mail-Adresse ist, um dein Konto fertig einzurichten.',
    verifyButton: 'E-Mail bestätigen',
    verifyText: 'Bestätige deine LangX-E-Mail: {url}',

    resetSubject: 'Setze dein LangX-Passwort zurück',
    resetPreheader: 'Setze dein LangX-Passwort zurück',
    resetBody:
      'Jemand hat für dieses Konto eine Passwortzurücksetzung angefordert. Wenn du das warst:',
    resetButton: 'Passwort zurücksetzen',
    resetText: 'Setze dein LangX-Passwort zurück: {url}',
    magicLinkSubject: 'Dein LangX-Anmeldelink',
    magicLinkPreheader: 'Tippe, um dich bei LangX anzumelden',
    magicLinkBody: {
      one: 'Tippe auf den Button, um dich anzumelden. Der Link funktioniert einmal und läuft in {count} Minute ab.',
      other:
        'Tippe auf den Button, um dich anzumelden. Der Link funktioniert einmal und läuft in {count} Minuten ab.',
    },
    magicLinkButton: 'Bei LangX anmelden',
    magicLinkText: {
      one: 'Bei LangX anmelden (einmal gültig, läuft in {count} Minute ab): {url}',
      other: 'Bei LangX anmelden (einmal gültig, läuft in {count} Minuten ab): {url}',
    },

    existingSubject: 'Du hast bereits ein LangX-Konto',
    existingPreheader: 'Du hast bereits ein LangX-Konto',
    existingBody:
      'Jemand hat versucht, sich mit dieser E-Mail zu registrieren, aber dafür gibt es bereits ein Konto. Setze dein Passwort zurück oder melde dich mit Google oder Apple über diese Adresse an.',
    existingButton: 'Passwort zurücksetzen',
    existingText: 'Du hast bereits ein LangX-Konto. Setze dein Passwort hier zurück: {url}',

    existingLinkBody: {
      one: 'Jemand hat versucht, sich mit dieser E-Mail zu registrieren, aber du hast hier bereits ein Konto, mit deinem Profil darauf. Tippe, um dich anzumelden — es gibt kein Passwort zu merken. Der Link funktioniert einmal und läuft in {count} Minute ab.',
      other:
        'Jemand hat versucht, sich mit dieser E-Mail zu registrieren, aber du hast hier bereits ein Konto, mit deinem Profil darauf. Tippe, um dich anzumelden — es gibt kein Passwort zu merken. Der Link funktioniert einmal und läuft in {count} Minuten ab.',
    },
    existingLinkText: {
      one: 'Du hast bereits ein LangX-Konto. Melde dich hier an (einmal gültig, läuft in {count} Minute ab): {url}',
      other:
        'Du hast bereits ein LangX-Konto. Melde dich hier an (einmal gültig, läuft in {count} Minuten ab): {url}',
    },

    whyThisMail: 'Du bekommst das wegen deiner LangX-Benachrichtigungseinstellungen.',
    unsubscribeLink: 'Diese E-Mails abstellen',
    unsubscribeText: 'Diese E-Mails abstellen: {url}',
    managePrefs: 'Alle Benachrichtigungseinstellungen',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'Hol dir die App',
    getAppScan: 'Scanne mit deinem Handy oder öffne',
    getAppPlatforms: 'iPhone · Android · Browser',
    /** The one button a streak email has. */
    openChats: 'Nachricht senden',

    digestSubject: {
      one: '1 ungelesene Nachricht auf LangX',
      other: '{count} ungelesene Nachrichten auf LangX',
    },
    digestPreheader: 'Da wartet jemand auf deine Antwort',
    digestBody: {
      one: '{names} hat dir geschrieben, während du weg warst.',
      other: 'Du hast {count} ungelesene Nachrichten, von {names}.',
    },
    digestMore: {
      one: 'Und eine weitere Unterhaltung.',
      other: 'Und {count} weitere Unterhaltungen.',
    },
    digestButton: 'Lesen und antworten',

    visitsSubject: {
      one: 'Diese Woche hat 1 Person dein Profil angesehen',
      other: 'Diese Woche haben {count} Personen dein Profil angesehen',
    },
    visitsPreheader: 'Dein Profil bekommt Aufmerksamkeit',
    visitsBody: {
      one: 'In der letzten Woche hat 1 Person dein Profil angesehen.',
      other: 'In der letzten Woche haben {count} Personen dein Profil angesehen.',
    },
    visitsNames: 'Darunter: {names}.',
    visitsLocked: 'Upgrade, um zu sehen, wer es war.',
    visitsButton: 'Ansehen, wer da war',

    badgeOneSubject: 'Neues Abzeichen: {label}',
    badgeManySubject: { one: 'Du hast 1 neues Abzeichen', other: 'Du hast {count} neue Abzeichen' },
    badgeBody: 'Es steht jetzt in deinem Profil, für alle sichtbar.',
    badgeButton: 'Abzeichen ansehen',

    unsubscribeTitle: 'Diese E-Mails abstellen?',
    unsubscribeBody:
      '{kind} bekommst du dann nicht mehr per E-Mail. Mitteilungen auf dem Telefon bleiben davon unberührt.',
    unsubscribeConfirm: 'Abstellen',
    unsubscribeAll: 'Oder jede E-Mail von LangX abstellen',
    unsubscribedTitle: 'Erledigt — nichts mehr davon.',
    unsubscribedBody:
      'Du kannst sie jederzeit in LangX unter Einstellungen → Mitteilungen wieder einschalten.',
    unsubscribeInvalid:
      'Dieser Link ist ungültig. Öffne LangX und ändere es unter Einstellungen → Mitteilungen.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: 'Dein {month} bei LangX',

    newsletterPreheader: 'Der Monat in Zahlen — deine und die aller',

    newsletterYours: 'Dein Monat',

    newsletterEverybody: 'Der Monat aller',

    newsletterQuiet:
      'Du warst diesen Monat still — keine Nachrichten, keine Korrekturen. Die Leute unten waren es nicht, und sie sind noch da.',

    newsletterMessages: 'Gesendete Nachrichten',

    newsletterCorrections: 'Gegebene Korrekturen',
    newsletterPosts: 'Geteilte Beiträge',

    newsletterTokens: 'Verdiente Token',

    newsletterStreak: 'Serie heute',

    newsletterNewMembers: 'Neue Mitglieder',

    newsletterMessagesSent: 'Gesendete Nachrichten',

    newsletterCorrectionsMade: 'Gemachte Korrekturen',

    newsletterTokensGiven: 'Verteilte Token',

    newsletterButton: 'LangX öffnen',

    newsletterSeeMonth: 'Deinen Monat ansehen',

    /** The day's replies to somebody's posts, in one letter. */

    feedDigestSubject: {
      one: 'Heute 1 Antwort auf das, was du gepostet hast',
      other: 'Heute {count} Antworten auf das, was du gepostet hast',
    },

    feedDigestPreheader: 'Man hat auf das geantwortet, was du gepostet hast',

    feedDigestBody: {
      one: 'Jemand hat heute auf etwas geantwortet, das du gepostet hast.',
      other: 'Du hast heute {count} Antworten auf das bekommen, was du gepostet hast.',
    },

    feedDigestCorrections: { one: '1 Korrektur', other: '{count} Korrekturen' },

    feedDigestAnswers: { one: '1 Aufnahme', other: '{count} Aufnahmen' },

    feedDigestComments: { one: '1 Kommentar', other: '{count} Kommentare' },

    feedDigestMore: { one: 'Und 1 weiterer Beitrag.', other: 'Und {count} weitere Beiträge.' },

    feedDigestButton: 'Antworten lesen',

    feedDigestPhoto: 'Dein Foto',

    feedDigestVideo: 'Dein Video',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'Leute, mit denen du üben könntest',

    matchesPreheader: 'Neue Leute, deren Sprachen zu deinen passen',

    matchesBody: '{names} sprechen die Sprachen, die du lernst — und lernen deine.',

    matchesButton: 'Sieh, wer hier ist',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody:
      'Sie liegen schon in deiner Wallet. Der Pool wird jede Nacht unter allen aufgeteilt, die am Tag davor jemandem geholfen haben.',

    walletButton: 'Wallet öffnen',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      one: 'Morgen ein Gespräch',
      other: 'Morgen {count} Gespräche',
    },

    meetingsPreheader: 'Was morgen ansteht',

    meetingsBody: {
      one: 'Du hast für morgen ein Gespräch zugesagt.',
      other: 'Du hast für morgen {count} Gespräche zugesagt.',
    },

    meetingsButton: 'Chats öffnen',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'Füge ein Foto hinzu, damit man dich findet',

      addPhotoBody:
        'Profile mit Gesicht bekommen deutlich mehr Antworten. Es dauert zehn Sekunden und du kannst es jederzeit ändern.',

      addPhotoButton: 'Foto hinzufügen',

      streakBrokeSubject: {
        one: 'Deine {count}-Tage-Serie ist gerissen',
        other: 'Deine {count}-Tage-Serie ist gerissen',
      },

      streakBrokeBody:
        'Gestern hat gefehlt. Eine Reparatur aus dem Store setzt den Tag zurück und die Serie läuft weiter.',

      streakBrokeButton: 'Gestern reparieren',

      awaySubject: 'Es wird weiter geübt, auch ohne dich',

      awayBody:
        'Eine Woche ist vergangen. Es gibt neue Leute zum Reden, und deine Sprachen sind dieselben.',

      awayButton: 'Schauen, wer da ist',

      awayLongSubject: 'Danach schreiben wir nicht mehr',

      awayLongBody:
        'Ein Monat ist lang. Dein Konto, deine Serie und deine Token sind noch da, falls du sie willst — und das ist das Letzte, was wir dazu sagen.',

      awayLongButton: 'LangX öffnen',

      limitReachedSubject: 'Du stößt an die kostenlosen Limits',

      limitReachedBody:
        'Du hast in den letzten Tagen dreimal ein Tageslimit erreicht. Ein Tarif hebt sie auf — mehr Gespräche und mehr Übersetzungen, jeden Tag.',

      limitReachedButton: 'Tarife ansehen',

      trialEndingSubject: 'Deine Gratiswoche endet in zwei Tagen',

      trialEndingBody:
        'Danach fällt dein Konto auf den kostenlosen Tarif zurück. Alles, was du erstellt hast, bleibt; die Limits kommen wieder. Behalten ist ein Tipp.',

      trialEndingButton: 'Tarif behalten',

      winBackSubject: 'Dein Tarif ist vor einer Woche ausgelaufen',

      winBackBody:
        'Nichts wurde weggenommen — deine Serie, deine Token und alles Geschriebene liegen, wo du sie gelassen hast. Aufgehört haben nur die bezahlten Limits.',

      winBackButton: 'Tarife ansehen',

      tokensWaitingSubject: {
        one: '{count} Token wartet auf dich',
        other: '{count} Token warten auf dich',
      },

      tokensWaitingBody:
        'Token kaufen Streak-Freezes, Tagesreparaturen, Rahmen und Titel. Deine liegen seit zwei Wochen da.',

      tokensWaitingButton: 'Wallet öffnen',

      blackFridaySubject:
        'Black Friday: {percent}% Rabatt auf deinen ersten Monat oder dein erstes Jahr Pro',

      blackFridayBody:
        'Bis zum 31. Dezember kostet dein erster Monat oder dein erstes Jahr Pro {percent}% weniger. Danach verlängert es sich zum normalen Preis, und du kannst jederzeit kündigen.',

      blackFridayButton: 'Angebot ansehen',

      inviteFriendSubject: 'Zu zweit übt es sich besser',

      inviteFriendBody:
        'Lade jemanden ein — ihr bekommt beide Token, wenn er dazukommt. Dein Einladungslink steht in den Einstellungen.',

      inviteFriendButton: 'Einladungslink holen',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'Willkommen bei LangX',

    welcomePreheader: 'Dein erstes Gespräch ist einen Tipp entfernt',

    welcomeTitle: 'Willkommen, {name}',

    welcomeBody: 'Dein Profil ist unter {handle} online. Das machen die meisten zuerst:',

    welcomeStep1: 'Finde jemanden, der deine Lernsprache spricht, und sag Hallo.',

    welcomeStep2:
      'Teile etwas aus deinem Tag im Feed — und bitte um eine Korrektur, wenn du magst.',

    welcomeStep3: 'Komm morgen wieder — zwei Tage hintereinander starten eine Serie.',

    welcomeButton: 'Jemanden zum Üben finden',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'Bestätige deine E-Mail-Adresse',

    verifyReminderPreheader: 'Ein Tipp und dein Konto ist bereit',

    verifyReminderBody:
      'Deinem LangX-Konto fehlt nur eines: der Nachweis, dass diese Adresse dir gehört. Der Link unten erledigt das.',

    verifyReminderText: 'Bestätige deine E-Mail-Adresse: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'Tarif: {tier}',

    billing: {
      paymentFailedTitle: 'Deine LangX-Zahlung ist fehlgeschlagen',

      paymentFailedBody:
        'Der Store konnte die Zahlung für dein Abo nicht einziehen. Er versucht es erneut; dein Tarif bleibt vorerst aktiv.',

      paymentFailedButton: 'Meinen Tarif prüfen',

      planEndedTitle: 'Dein LangX-Tarif ist beendet',

      planEndedBody:
        'Dein Abo ist beendet und dein Konto ist zurück im kostenlosen Tarif. Alles, was du erstellt hast, ist noch da.',

      planEndedButton: 'Tarife ansehen',
      trialEndingTitle: 'Dein LangX-Pro-Test endet am {date}',
      trialEndingBody:
        'Wenn du ihn behältst, berechnet der Store, in dem du abonniert hast, am {date} den gewählten Tarif zu dem Preis, den er dir angezeigt hat, und verlängert ihn, bis du kündigst. Kündigst du vorher, zahlst du nichts; Pro bleibt bis zum {date}.',
      trialEndingCancelAppStore:
        'Kündigen auf iPhone oder iPad: Einstellungen → dein Name → Abonnements → LangX → Abo kündigen. Apple verlangt das mindestens einen Tag vor Ende des Tests.',
      trialEndingCancelPlayStore:
        'Kündigen auf Android: Google Play → dein Profilbild → Zahlungen & Abos → Abos → LangX → Kündigen.',
      trialEndingCancelWeb:
        'Kündigen: LangX im Web → Einstellungen → Abo → Verwalten oder kündigen.',
      trialEndingCancelOther:
        'Zum Kündigen öffne die Abo-Seite des Stores, in dem du abonniert hast.',
      trialEndingButton: 'Meinen Tarif ansehen',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'Gerät',

    securityPlace: 'Ort',

    securityWhen: 'Zeitpunkt',

    securityNotYou:
      'Warst du das nicht, ändere sofort dein Passwort — das meldet alle anderen Geräte ab.',

    securityButton: 'Passwort ändern',

    security: {
      newSignInTitle: 'Neue Anmeldung bei deinem LangX-Konto',

      newSignInBody: 'Jemand hat sich von einem uns unbekannten Gerät bei deinem Konto angemeldet.',

      passwordChangedTitle: 'Dein LangX-Passwort wurde geändert',

      passwordChangedBody: 'Das Passwort deines Kontos wurde soeben geändert.',

      methodLinkedTitle: 'Deinem LangX-Konto wurde eine Anmeldemethode hinzugefügt',

      methodLinkedBody: 'Die Anmeldung mit Google oder Apple wurde mit deinem Konto verbunden.',

      methodUnlinkedTitle: 'Aus deinem LangX-Konto wurde eine Anmeldemethode entfernt',

      methodUnlinkedBody: 'Eine Möglichkeit, dich anzumelden, wurde entfernt.',
    },

    kind: {
      messages: 'Nachrichtenübersichten',
      streak: 'Streak-Erinnerungen',
      profileVisits: 'Übersichten zu Profilbesuchen',
      social: 'Feed-Aktivität',
      wallet: 'Token-Neuigkeiten',
      promotions: 'Neues und Angebote',
      all: 'E-Mails von LangX',
      v1contact: 'die eine Nachricht über das neue LangX',
    },
    bountySubject: {
      one: 'Du hast {count} Token für deinen Hinweis bekommen',
      other: 'Du hast {count} Token für deinen Hinweis bekommen',
    },
    bountyPreheader: 'Danke, dass du es uns gesagt hast.',
    bountyBody: {
      one: 'Wir haben deinen Hinweis gelesen und dir {count} Token gutgeschrieben. So wird diese App besser – danke.',
      other:
        'Wir haben deinen Hinweis gelesen und dir {count} Token gutgeschrieben. So wird diese App besser – danke.',
    },
    bountyButton: 'Geldbörse öffnen',
    bountyText: {
      one: 'Für deinen Hinweis wurden dir {count} Token gutgeschrieben: {url}',
      other: 'Für deinen Hinweis wurden dir {count} Token gutgeschrieben: {url}',
    },

    suspendedSubject: 'Dein LangX-Konto wurde gesperrt',
    suspendedPreheader: 'Eine Meldung zu deinem Konto wurde geprüft',
    suspendedUntilBody:
      'Eine Person hat eine Meldung zu deinem Konto geprüft, und dein Konto ist bis zum {until} gesperrt. Bis dahin kannst du LangX nicht nutzen, und dein Profil ist aus Entdecken und der Suche ausgeblendet.',
    suspendedPermanentBody:
      'Eine Person hat eine Meldung zu deinem Konto geprüft, und dein Konto wurde dauerhaft gesperrt. Dein Profil ist aus Entdecken und der Suche ausgeblendet.',
    suspendedReason: 'Grund: {reason}',
    suspendedAppeal:
      'Wenn das aus deiner Sicht falsch ist, kannst du bis zu dreimal Einspruch erheben — in der App — oder auf diese Mail antworten.',
    suspendedText:
      'Dein LangX-Konto ist gesperrt. {detail} {reason} Du kannst bis zu dreimal Einspruch erheben, in der App.',
    suspensionUpdatedSubject: 'Deine LangX-Sperre wurde aktualisiert',
    suspensionUpdatedPreheader: 'Wir haben deinen Einspruch angesehen',
    suspensionUpdatedShortened:
      'Wir haben deinen Einspruch gelesen. Deine Sperre endet jetzt am {until}.',
    suspensionUpdatedLifted:
      'Wir haben deinen Einspruch gelesen. Die Sperre ist aufgehoben — du kannst LangX wieder nutzen.',
    suspensionUpdatedText: 'Deine LangX-Sperre wurde aktualisiert. {detail}',
    suspensionUpdatedKept: 'Wir haben deinen Einspruch gelesen. Die Sperre bleibt, wie sie ist.',
    suspensionUpdatedReplyLabel: 'Unsere Antwort:',
    suspensionUpdatedAppealAgain:
      'Wenn du noch etwas sagen möchtest, kannst du in der App erneut Einspruch erheben.',
    officialNoteSubject: 'Eine Nachricht von LangX',
    officialNotePreheader: 'Eine Nachricht vom LangX-Team',
    officialNoteInApp: 'Dieselbe Nachricht findest du auch in deinem @langx-Chat in der App.',
    lifetimeGiftSubject: '{plan}, auf Lebenszeit',
    lifetimeGiftButton: 'Meinen Tarif ansehen',
    proGiftSubject: '🎁 LangX Pro, von uns geschenkt',
    proGiftButton: 'LangX öffnen',
    proGiftEndingSubject: '⏳ Dein Pro-Geschenk endet am {date}',
    proGiftEndingButton: 'Meinen Tarif ansehen',
  },

  lifetimeGift: {
    intro: 'Glückwunsch – {plan} gehört dir auf Lebenszeit.',
    earned: {
      one: 'Du hast v1 mit {total} Token beendet. Das hat es verdient: Das Geschenk ging an die Konten, die das alte LangX aufgebaut haben. Es läuft nie ab, und es gibt nichts zu bezahlen.',
      other:
        'Du hast v1 mit {total} Token beendet. Das hat es verdient: Das Geschenk ging an die Konten, die das alte LangX aufgebaut haben. Es läuft nie ab, und es gibt nichts zu bezahlen.',
    },
    wallet: {
      one: 'Dein altes Guthaben kam im Verhältnis hundert v1-Token zu eins herüber, also liegen {carried} davon in deiner neuen Brieftasche. Heute hält sie {balance} Token.',
      other:
        'Dein altes Guthaben kam im Verhältnis hundert v1-Token zu eins herüber, also liegen {carried} davon in deiner neuen Brieftasche. Heute hält sie {balance} Token.',
    },
  },
  proGift: {
    introAdmin: {
      one: '🎁 {count} Monat LangX Pro, von uns geschenkt. Danke, dass du dabei bist!',
      other: '🎁 {count} Monate LangX Pro, von uns geschenkt. Danke, dass du dabei bist!',
    },
    introAdminWeeks: {
      one: '🎁 {count} Woche LangX Pro, von uns geschenkt. Danke, dass du dabei bist!',
      other: '🎁 {count} Wochen LangX Pro, von uns geschenkt. Danke, dass du dabei bist!',
    },
    introReferral: {
      one: '🎉 {friends} Freunde, die du eingeladen hast, unterhalten sich jetzt auf LangX. {count} Monat Pro gehört dir!',
      other:
        '🎉 {friends} Freunde, die du eingeladen hast, unterhalten sich jetzt auf LangX. {count} Monate Pro gehören dir!',
    },
    introReferralWeeks: {
      one: '🎉 Jemand, den du eingeladen hast, unterhält sich jetzt auf LangX. {count} Woche Pro gehört dir – und Pro gibt es für euch beide!',
      other:
        '🎉 Jemand, den du eingeladen hast, unterhält sich jetzt auf LangX. {count} Wochen Pro gehören dir – und Pro gibt es für euch beide!',
    },
    introInvitedWeeks: {
      one: '🎉 Dein erstes echtes Gespräch auf LangX! Du bist über eine Einladung gekommen, deshalb gehört dir {count} Woche Pro.',
      other:
        '🎉 Dein erstes echtes Gespräch auf LangX! Du bist über eine Einladung gekommen, deshalb gehören dir {count} Wochen Pro.',
    },
    introStreak: {
      one: '🔥 {days} Tage am Stück, unglaublich! Als Dankeschön schenken wir dir {count} Monat Pro.',
      other:
        '🔥 {days} Tage am Stück, unglaublich! Als Dankeschön schenken wir dir {count} Monate Pro.',
    },
    introStreakWeeks: {
      one: '🔥 {days} Tage am Stück, stark! Als kleines Dankeschön schenken wir dir {count} Woche Pro.',
      other:
        '🔥 {days} Tage am Stück, stark! Als kleines Dankeschön schenken wir dir {count} Wochen Pro.',
    },
    introPartner: {
      one: '🎁 {name} hat dir {count} Woche LangX Pro geschenkt. Sag im Chat Danke!',
      other: '🎁 {name} hat dir {count} Wochen LangX Pro geschenkt. Sag im Chat Danke!',
    },
    introCode: {
      one: '🎟️ Code {code} hat geklappt: {count} Monat LangX Pro gehört dir.',
      other: '🎟️ Code {code} hat geklappt: {count} Monate LangX Pro gehören dir.',
    },
    perks:
      'Jetzt für dich freigeschaltet:\n💬 unbegrenzt neue Unterhaltungen\n🌍 unbegrenzte Übersetzungen\n👀 sehen, wer dich angesehen hat, und unsichtbar stöbern\n✨ in Entdecken hervorstechen, nach Geschlecht und Stadt filtern',
    andMore: '…und mehr.',
    until: 'Viel Spaß damit bis zum {date}. 💛',
    untilPaying:
      'Dein Abo läuft ganz normal weiter – und falls es einmal endet, bleibt Pro bis zum {date}.',
    reminderWeek:
      '⏳ Kurzer Hinweis: Dein Pro-Geschenk endet am {date}. Deine Tarifoptionen findest du unter Einstellungen → Abo.',
    reminderDay: '⏳ Dein Pro-Geschenk endet morgen, am {date}.',
    ended:
      'Dein Pro-Geschenk ist abgelaufen. Danke fürs Üben mit uns – wir sehen uns in den Chats! 💛',
    reminderWeekWelcome:
      '⏳ Kurzer Hinweis: Deine Pro-Woche endet am {date}. Deine Tarifoptionen findest du unter Einstellungen → Abo.',
    reminderDayWelcome:
      '⏳ Deine Pro-Woche endet morgen, am {date}. Deine Tarifoptionen findest du unter Einstellungen → Abo.',
    endedWelcome:
      'Deine Pro-Woche ist vorbei. Danke fürs Üben mit uns – wir sehen uns in den Chats! 💛',
    languagesPauseSoon:
      '🌍 Die Sprachen, die du in dieser Zeit hinzugefügt hast, pausieren in Entdecken, sobald du wieder im kostenlosen Tarif bist. Sie bleiben in deinem Profil.',
    languagesPaused:
      '🌍 Die Sprachen, die du in dieser Zeit hinzugefügt hast, pausieren jetzt in Entdecken, weil du wieder im kostenlosen Tarif bist. Sie bleiben in deinem Profil.',
  },
  reportReason: {
    spam: 'Spam',
    scam: 'Betrug oder Bitte um Geld',
    harassment: 'Belästigung',
    hateSpeech: 'Hassrede',
    inappropriateContent: 'Unangemessener Inhalt',
    fakeProfile: 'Fake-Profil',
    underage: { one: 'Unter {count}', other: 'Unter {count}' },
    other: 'Etwas anderes',
  },
  official: {
    welcome:
      'Hey, willkommen bei LangX! 👋 Schön, dass du da bist.\n\nDas Beste beginnt in Entdecken: Finde jemanden, der deine Sprache lernt und die spricht, die du lernst, sag Hallo — den Rest macht das Üben von allein. Unterwegs sammelst du Tokens.\n\nHier landen die Neuigkeiten zu LangX, also schau ruhig mal rein. Und LangX ist Open Source: Es wird besser, weil Leute uns Dinge sagen. Wenn etwas kaputt ist oder dir einfällt, was wir bauen sollten — Einstellungen → Info → Feedback kommt direkt bei uns an. Wir lesen alles. Und wenn du jemanden kennst, dem es hier gefallen würde: Über Einstellungen → Teilen und einladen bekommt ihr beide Tokens.',
    welcomeRate:
      'Noch eine Kleinigkeit, wenn du magst: Eine Bewertung für LangX im {store} hilft wirklich dabei, dass uns Leute finden. Ganz ohne Druck.',
    welcomeClosing: 'Viel Freude beim Üben — und viel Erfolg dabei. 💛',
    welcomeBack:
      'Hey — schön, dass du wieder da bist. 👋 Du warst beim ersten LangX dabei, und auf deinem Profil steht jetzt ein Abzeichen, das genau das sagt. Nur wer aus v1 kommt, hat es, und niemand Neues wird es je bekommen.',
    welcomeBackWhatsNew:
      'Es hat sich viel getan. Korrekturen sind inzwischen eine eigene Sache, für das Helfen bekommst du Tokens, und Entdecken sucht jemanden, der deine Sprache lernt und die spricht, die du willst. Dieselbe Idee, diesmal mit Platz, sie richtig umzusetzen — schau dich in Ruhe um.',
    welcomeBackClosing:
      'Hier landen die Neuigkeiten zu LangX, es lohnt sich also, ab und zu reinzuschauen. Wenn etwas fehlt oder kaputt ist: Einstellungen → Info → Feedback kommt direkt bei uns an. Schön, dich wieder hier zu haben. 💛',
    heardAbout: {
      question:
        'Kurze Frage, dann lasse ich dich in Ruhe: Wie bist du auf LangX gestoßen? Tipp auf das, was passt — so wissen wir, wo wir mehr Leute wie dich finden.',
      store: 'App Store oder Google Play',
      search: 'Google oder eine andere Suchmaschine',
      ai: 'ChatGPT oder eine andere KI',
      friend: 'Durch Freunde',
      tiktokInstagram: 'TikTok oder Instagram',
      youtube: 'YouTube',
      appList: 'Eine App-Liste oder Bewertungsseite',
      other: 'Woanders',
    },
    reportReward: {
      one: 'Danke für deine Meldung. Wir haben sie uns angesehen und dir {count} Token gutgeschrieben, weil du hilfst, LangX zu einem guten Ort zum Lernen zu machen. Die gemeldete Person erfährt nie, wer sie gemeldet hat.',
      other:
        'Danke für deine Meldung. Wir haben sie uns angesehen und dir {count} Token gutgeschrieben, weil du hilfst, LangX zu einem guten Ort zum Lernen zu machen. Die gemeldete Person erfährt nie, wer sie gemeldet hat.',
    },
    moderatorReward: {
      one: 'Danke fürs Moderieren. Ein Operator hat eine deiner Entscheidungen geprüft und dir {count} Token gutgeschrieben.',
      other:
        'Danke fürs Moderieren. Ein Operator hat eine deiner Entscheidungen geprüft und dir {count} Token gutgeschrieben.',
    },
    adminGift: {
      one: 'Ein kleines Dankeschön vom LangX-Team: Wir haben dir {count} Token gutgeschrieben. Viel Spaß beim Üben! 🎁',
      other:
        'Ein kleines Dankeschön vom LangX-Team: Wir haben dir {count} Token gutgeschrieben. Viel Spaß beim Üben! 🎁',
    },
    suspensionEnded:
      'Deine Sperre ist abgelaufen und dein Konto ist wieder offen. 👋 Dein Profil ist wieder in Entdecken und in der Suche zu sehen, und deine Chats sind da, wo du sie gelassen hast.\n\nBitte hilf mit, LangX einen guten Ort zum Lernen zu halten — eine weitere bestätigte Meldung kann das Konto dauerhaft schließen. Wenn du denkst, dass etwas schiefgelaufen ist, erreicht Einstellungen → Info → Feedback einen Menschen.',
    assistantOffline:
      'Ich kann gerade nicht auf Nachrichten antworten. Wenn es Zeit hat, versuch es später noch einmal — wenn nicht, schreib an {email}, dort liest ein Mensch mit.',
    assistantLimit:
      'Mehr kann ich gerade nicht beantworten — versuch es in ein paar Stunden noch einmal.\n\nNichts hängt an mir: Du kannst jemanden über sein Profil melden, einen Fehler oder eine Idee über die Einstellungen schicken, und unter {email} erreichst du jederzeit einen Menschen.',
    assistantError: 'Bei mir ist etwas schiefgelaufen. Versuch es gleich noch einmal.',
    assistantRefusal:
      'Dabei kann ich nicht helfen. Falls ich das falsch verstanden habe, erreichst du unter {email} einen Menschen.',
  },
  feedbackReply: {
    bug: 'Hallo! Danke für deine Meldung — wir haben sie gelesen und schauen sie uns an.',
    feature: 'Hallo! Danke für die Idee — wir haben sie gelesen, und sie steht auf unserer Liste.',
    copilot:
      'Hallo! Danke, dass du diese Copilot-Antwort gemeldet hast — wir haben sie gelesen, und Meldungen wie deine helfen uns, Copilot besser zu machen.',
    modApplication:
      'Hallo! Danke für deine Bewerbung als Moderator — wir lesen jede Antwort und melden uns hier, sobald wir entschieden haben.',
    issue: 'Hier kannst du den Stand verfolgen: {url}',
  },
  cards: {
    badgeKicker: 'Neues Abzeichen',
    badgeEarnedOn: 'Verdient am {date}',
  },
  badgeNames: {
    v3: {
      languages_2: 'Zwei Fäden',
      languages_3: 'Zopf',
      languages_5: 'Fünf Stränge',
      calls_1: 'Dosentelefon',
      calls_10: 'Lange Leitung',
      calls_50: 'Vermittlung',
      echo_100: 'Kräuseln',
      echo_1000: 'Welle',
      echo_5000: 'Flut',
      testimonials_1: 'Quiltquadrat',
      testimonials_5: 'Patchwork',
      testimonials_20: 'Quilt',
      guide_3: 'Stopfen',
      guide_10: 'Flicken',
      guide_50: 'Weber',
      openers_10: 'Offene Tür',
      openers_50: 'Verandalicht',
      openers_200: 'Offenes Haus',
    },
    firstCorrection: 'Erste Korrektur',
    streakDays: {
      one: '{formatted} Tag',
      other: '{formatted} Tage',
    },
    corrections: {
      one: '{formatted} Korrektur',
      other: '{formatted} Korrekturen',
    },
    messagesSent: {
      one: '{formatted} Nachricht',
      other: '{formatted} Nachrichten',
    },
    tokensEarned: {
      one: '{formatted} Token verdient',
      other: '{formatted} Token verdient',
    },
    memberDays: {
      one: '{formatted} Tag dabei',
      other: '{formatted} Tage dabei',
    },
    earlyAdopter: 'Nutzer der ersten Stunde',
    languages: {
      one: '{formatted} Sprache',
      other: '{formatted} Sprachen',
    },
    calls: {
      one: '{formatted} Anruf',
      other: '{formatted} Anrufe',
    },
    echo: {
      one: '{formatted} Wiederholung',
      other: '{formatted} Wiederholungen',
    },
    testimonials: {
      one: '{formatted} Partner',
      other: '{formatted} Partner',
    },
    guide: {
      one: '{formatted} Person',
      other: '{formatted} Personen',
    },
    openers: {
      one: '{formatted} Antwort',
      other: '{formatted} Antworten',
    },
  },
}
