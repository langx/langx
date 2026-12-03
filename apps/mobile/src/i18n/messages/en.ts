/**
 * English — the catalogue every other locale is typed against.
 *
 * Adding a key here without adding it to the seven files beside it is a
 * typecheck failure, which is the point: a screen that silently falls back to
 * English is unreadable to exactly the person it was translated for.
 *
 * Two conventions worth knowing before editing:
 *
 * - A value with a `count` in it is an object of CLDR plural categories, not a
 *   string with a number glued on. English needs `one` and `other`; Russian
 *   and Arabic need more, and a translator can only supply them if the shape
 *   allows it.
 * - Placeholders are `{name}`, substituted by `translate`. Never build a
 *   sentence by concatenating a translated fragment with a value — word order
 *   is not a constant across languages, and the fragment that reads fine after
 *   a number in English lands before it in Turkish.
 *
 * One shape to avoid: a group whose only key is `other`. `Plural` is detected
 * structurally, so such a group would be mistaken for a plural.
 */
export const en = {
  common: {
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    show: 'Show',
    hide: 'Hide',
    /** Without it, for anywhere an icon is already beside the word. */
    backPlain: 'Back',
    clear: 'Clear',
    cancel: 'Cancel',
    ok: 'OK',
    save: 'Save',
    tryAgain: 'Try again',
    retry: 'Try again in a moment.',
    /** The offline banner, and the only place the app says this at all. */
    offline: 'No internet connection',
    checking: 'Checking…',
    oneMoment: 'One moment…',
    skip: 'Skip for now',
    continue: 'Continue',
    done: 'Done',
    reset: 'Reset',
    any: 'Any',
    send: 'Send',
    remove: 'Remove',
    block: 'Block',
    report: 'Report',
    edit: 'Edit',
    enable: 'Enable',
    update: 'Update',
    close: 'Close',
    /** Read aloud in place of the dash a number shows when it did not load. */
    notLoaded: 'Couldn’t load',
  },

  tabs: {
    discover: 'Discover',
    chats: 'Chats',
    echo: 'Echo',
    feed: 'Feed',
    me: 'Me',
    home: 'Home',
    people: 'People',
    posts: 'Posts',
  },

  /**
   * Home, the redesign’s first tab, behind `flags.v3Home`. Its Pro card
   * and invite card reuse `me.proBody`, `me.inviteBody` and `me.invite`, so
   * the two places that describe Pro and invites cannot drift apart.
   */
  home: {
    greetingMorning: 'Good morning, {name}',
    greetingAfternoon: 'Good afternoon, {name}',
    greetingEvening: 'Good evening, {name}',
    subtitle: 'One thing first, then the rest of today.',
    waitingTitle: '{name} is waiting',
    yourTurn: 'Your turn',
    replyTo: 'Reply to {name}',
    sessionTitle: 'Your call with {name}',
    sessionAt: 'At {time}',
    sessionOpen: 'Open the chat',
    streakTitle: { one: 'Keep your {count}-day streak', other: 'Keep your {count}-day streak' },
    streakBody: 'Today has not counted yet.',
    streakEcho: 'Review your cards',
    streakChats: 'Write to someone',
    echoTitle: { one: '{count} card ready', other: '{count} cards ready' },
    echoBody: 'A few minutes in Echo keeps them fresh.',
    echoStart: 'Start a review',
    todayTitle: 'Today’s three',
    todayCount: '{done} of {total} done',
    todayCorrect: 'Help with a sentence',
    todayNotYet: 'Not yet',
    streakDays: { one: '{count}-day streak', other: '{count}-day streak' },
    streakNext: {
      one: '{count} day to your {day}-day reward',
      other: '{count} days to your {day}-day reward',
    },
    peopleTitle: 'Today’s people',
    seeAll: 'See all',
    sayHello: 'Say hello',
    proTitle: 'Go further with Pro',
    proButton: 'See what Pro adds',
    inviteTitle: 'Learn with a friend',
    guestTitle: 'Make LangX yours',
    guestBody:
      'With an account you can write to people, keep a streak and save what you learn in Echo.',
    /**
     * Venus's card among Home's product cards, the line under her name while
     * today's video waits to be watched to its end; any other time the card
     * keeps her own line. (Named for the streak row, where it was first.)
     */
    streakRow: {
      venusReady: 'Today’s video is ready',
    },
    /** Home's product cards under the streak, one for each product page; no heading over them. */
    products: {
      /** Copilot's card. Its page's title, `copilot.label`, carries the "Beta" the card's own line says. */
      copilot: 'Copilot',
      /** The Transparency card's line: `GET /public/stats`'s member total, in the reader's digits. */
      members: { one: '{amount} member', other: '{amount} members' },
    },
  },

  composer: {
    removeAttachment: 'Remove attachment',
    preparingUpload: 'Preparing…',
    uploadingPercent: 'Uploading… {percent}%',
    /*
     * The same two waits, for a 64pt square rather than a chat bubble. The
     * sentence does not fit there: it wraps, and where it wraps changes with
     * the digit count, so the label re-lays-out on every tick and lands on
     * the video badge underneath. A percentage on its own says the same
     * thing and holds still.
     */
    percentOnly: '{percent}%',
    percentPending: '…',
    attachMedia: 'Attach photos or videos',
    attachMenu: 'Attach',
    emojiSuggestion: 'Replace with {emoji}',
    attachLibrary: 'Photo or video',
    attachCamera: 'Take a photo',
    attachVoice: 'Voice note',
    /**
     * The v3 thread's tray: the short word under each glyph. A screen reader
     * hears the row's long name instead (`attachCamera`, `chat.sendMeeting`…).
     */
    trayCamera: 'Camera',
    trayTime: 'Time',
    trayQuiz: 'Quiz',
    trayPhrases: 'Phrases',
    trayStarred: 'Starred',
    /** After Correct, Translate and Echo over the field: whose message they take. */
    onLatest: "On {name}'s last message",
  },

  media: {
    playVideo: 'Play video',
    unavailable: 'No longer available',
    sourceTitle: 'Add a photo',
    sourceCamera: 'Take a photo',
    sourceLibrary: 'Choose from library',
    cameraTitle: 'Camera',
    cameraPermission: 'LangX needs permission to use your camera.',
  },
  /** v3's drawn faces, worn until a photo replaces them. */
  avatar: {
    default: {
      /** A face in the picker, to a screen reader. */
      tile: 'Drawn face {index}',
      pickTitle: 'Pick a drawn face',
      pickBody:
        'It stands in until you add a photo. Everyone who sees your profile sees this face.',
      useThis: 'Use this face',
      pickFailed: 'That face didn’t save. Try again.',
      seeAll: { one: 'See all {count} face', other: 'See all {count} faces' },
      changeFace: 'Change drawn face',
      nudgeTitle: 'Add a photo of you',
      nudgeBody:
        'We drew this face so your profile isn’t blank. It’s a stand-in: a photo shows people who they’re talking to.',
      nudgeAdd: 'Add your photo',
      nudgePick: 'Pick another drawn face',
      nudgeDismiss: 'Not now',
      othersSee: 'What others see on your profile',
    },
  },
  photo: {
    open: 'Open photo',
    close: 'Close photo',
    previous: 'Previous photo',
    next: 'Next photo',
    counter: '{index} / {total}',
    save: 'Save',
    saved: 'Saved',
    saveFailed: 'Couldn’t save it',
    saveDenied:
      'LangX needs permission to add photos and videos to your library. You can allow it in Settings.',
  },
  /**
   * A photo or a video sent to be seen once, or once and replayed once, and
   * the camera that shoots it. The bubble says what a tap will do for the
   * person it was sent to, and what has been done for the person who sent it.
   */
  viewOnce: {
    modeHeading: 'How they see it',
    modeOnceBody: 'Gone once they open it.',
    modeReplayBody: 'They can open it one more time.',
    modeKeepBody: 'Stays in the chat like any photo.',
    tapToClose: 'Tap anywhere to close',
    photo: 'Photo',
    video: 'Video',
    tapToView: 'Tap to view',
    tapToReplay: 'Tap to replay',
    opened: 'Opened',
    replayed: 'Replayed',
    screenshotBlocked: 'Screenshot blocked',
    sentOnce: 'View once',
    sentReplay: 'Replay allowed',
    modeOnce: 'View once',
    modeReplay: 'Allow replay',
    modeKeep: 'Keep in chat',
    send: 'Send',
    retake: 'Retake',
    hideOptions: 'Hide options',
    showOptions: 'Show options',
    viewfinder: 'Camera view',
    viewfinderHint: 'Pinch to zoom. Double-tap to switch camera.',
    zoomedIn: 'Zoomed in',
    notZoomed: 'Not zoomed',
    hint: 'Tap for photo, hold for video',
    close: 'Close camera',
    flip: 'Switch camera',
    flash: 'Flash',
    gallery: 'Choose from library',
    shutter: 'Take photo',
    recording: 'Recording',
    gone: 'This has already been opened.',
    openFailed: 'Couldn’t open it. Try again.',
    onlyRecipient: 'Only the person you sent it to can open it.',
    report: 'Report',
    cameraPermission: 'LangX needs permission to use your camera.',
    microphonePermission: 'LangX needs your microphone to record a video with sound.',
    cameraUnavailable:
      'The camera isn’t available here. Choose a photo or video from your library instead.',
    captureFailed: 'Couldn’t take that. Try again.',
    filters: 'Filters',
    filterOriginal: 'Original',
    filterWarm: 'Warm',
    filterCool: 'Cool',
    filterMono: 'Mono',
    filterVivid: 'Vivid',
    filterFilm: 'Film',
    filterFailed: 'Couldn’t add the filter. Try again.',
    playFailed: 'This video can’t be played on this device.',
  },
  tips: {
    chatsCoachCorrect: 'Long-press any message, then Correct.',
    composerCorrect: 'Hold a message to correct it',
    composerReply: 'Swipe a message to reply',
    composerStar: 'Hold to star or translate',
    composerVoice: 'Tap the mic, hear it back, then send',
    chatStar: 'Hold a message, tap More…, then Star to keep it somewhere you can find it again.',
    chatTranslate: 'Hold a message to translate it, without leaving the conversation.',
    chatVoice:
      'Tap the microphone for a voice note — you can play it back before you send it, and hearing a word is half of learning it.',
    chatsSwipe: 'Swipe a chat sideways to pin or archive it.',
    chatsPin: 'Pin the chats you come back to and they stay at the top.',
    chatsUnreplied: 'The Unreplied tab is everyone still waiting on you.',
    discoverSearch: 'Looking for someone in particular? Search their handle.',
    feedCorrect: 'Fixing one sentence takes a moment and is the most useful thing you can do here.',
    feedPronounce:
      'Cannot say a word? Post it and tick Pronunciation needed — someone will record it.',
    dismiss: 'Dismiss this tip',
    section: 'Tips',
    show: 'Show tips',
    showBody:
      'Short hints while you learn your way around. Turning them back on brings the dismissed ones back.',
    chatCorrect:
      'Hold any message to correct it — corrections are the most useful thing you can send.',
    chatSwipeReply: 'Swipe a message to the right to reply to it.',
    discoverFilters: 'Use the filters to narrow by level, age or country.',
    feedAsk: 'Stuck on a sentence? Post it and tick Correction needed.',
    chatEcho:
      'Hold a message and choose Add to Echo. It comes back tomorrow, then in three days, then in a week.',
    chatAttach:
      'The + beside the composer can ask for a correction, propose a time to talk, or send a quiz.',
    chatsStarred: 'The star in the header opens every message you have starred, from every chat.',
    discoverActive: 'Sort by Active to see who has been around lately.',
    feedEcho: 'Hold a post to keep its sentence in Echo.',
    feedSlowTake:
      'Answering a pronunciation ask? Add a slow take too — that is the one people learn from.',
    composerEcho: 'Hold a message to keep it in Echo',
    echoAgain: 'Forgot one? Tap Again and it comes back in ten minutes, not days. Nothing is lost.',
    echoAutoplay:
      'The speaker in the session header plays each card as it appears. Tap it to turn that off.',
    echoTyping:
      'Once a card has settled in, every other review asks you to write it rather than just recall it.',
    echoArchive:
      'Know a card cold? Archive it from All cards. It keeps everything and stops coming back.',
    echoOwn:
      'Write a card of your own from All cards. Leave the meaning empty and it is translated for you.',
    echoRecord: 'Open a card to add a picture, or to record it in your own voice.',
    chatDoubleTap: 'Double-tap a message to send it a ❤️. Double-tap again to take it back.',
    chatWords: 'Hold their message, tap More…, then Words — tap any word to see what it means.',
    chatReplyPart:
      'Long message? Hold it, tap More…, then Reply to part to answer just one sentence.',
    chatPin: 'Hold a message, tap More…, then Pin to keep it at the top of the chat.',
    chatPhrase:
      'Hold their message, tap More…, then Save as a phrase. Your phrases are under the ⋯ at the top.',
    chatSchedule: 'Hold the send button to send a message later instead of now.',
    chatFormat: 'Write ||like this|| to hide words until they are tapped — handy for quiz answers.',
    chatPlaybackSpeed: 'Tap 1× beside a voice note to hear it at half speed.',
    chatThreadMenu:
      'The ⋯ at the top of a chat has search, your saved phrases, and every photo and voice note.',
    chatEdit: 'Made a typo? Hold your message, tap More…, then Edit. It works for two days.',
    composerSchedule: 'Hold Send to send it later',
    composerDoubleTap: 'Double-tap a message for ❤️',
    chatsHold: 'Hold a chat, or tap its ⋯, to pin, archive, mute or delete it.',
    chatsArchived: 'Archived chats wait in the Archived tab and stay out of your unread count.',
    discoverBoosted: 'Wondering about the Boosted row? Tap What is this? beside it.',
    discoverFollow: 'Open a profile and tap Follow to see that person’s posts in your feed.',
    feedLikedBy: 'Tap the number of likes to see who liked a post.',
    feedCommentReply:
      'In the comments you can reply to one person directly. Hold a comment for more.',
    feedReport: 'Something wrong with a post? Hold it to report it.',
    echoPacks: 'Open Packs for ready-made words in the language you are learning.',
    echoLeaderboard: 'Leaderboard shows who has answered the most cards.',
    echoPostToFeed:
      'Not sure how a card sounds? Open it and choose Post to the feed — someone may record it for you.',
    echoSelect: 'In All cards you can search, or use Select cards to handle several at once.',
    chatCall:
      'Tap the phone at the top of a chat for a voice or video call. It unlocks after a few messages from them.',
    chatViewOnce:
      'Tap + then Take a photo. Before sending, pick View once, Allow replay or Keep in chat.',
    chatLocation:
      'Tap + then Share location. Approximate area shows roughly where you are; Exact location shows the spot.',
    chatReadAloud: 'Hold a message and choose Read aloud to hear how it sounds.',
    chatTranscript: 'Tap Show text under a voice note to read what was said.',
    chatReview:
      'Enjoying the exchange? Write a review from the ⋯ at the top — it shows on their profile.',
    chatsOnlyKnown: 'Too many new chats? Settings → Privacy → Only people I talk to can write.',
    discoverHidden: 'Need a break from new people? Turn on Hidden mode in Settings → Privacy.',
    discoverLocalTime:
      'Profiles show the other person’s local time — worth a look before you write or call.',
    meRecap: 'In the first days of each month, your recap shows up here, ready to share.',
    meInvite:
      'Settings → Share & invite has your link. You both earn tokens once your friend has a real conversation with someone.',
    meGiftCode: 'Got a gift code? Tap Have a gift code? on the Pro screen.',
    meCalls: 'Rather not get calls? Turn off Allow calls in Settings → Privacy.',
    feedMoment: 'Share a photo, a video or a line from your day — no question needed.',
  },
  tour: {
    announcement: '{title}. {body}',
    progress: 'Step {current} of {total}',
    next: 'Next',
    done: 'Got it',
    skip: 'Skip',
    discoverPairTitle: 'Matched both ways',
    discoverPairBody:
      'Everyone on this screen speaks the language you are learning and is learning one you speak. Tap the pair to change it.',
    discoverSortsTitle: 'Four ways to look',
    discoverSortsBody:
      'For you is matched to your languages, Active is who has just been here, Nearby uses your location once you share it, and New is who has just joined.',
    discoverCardTitle: 'Start here',
    discoverCardBody:
      'Open anyone to read their profile. Saying hello first is how almost every exchange on LangX begins.',
    tabChatsTitle: 'Where replies land',
    tabEchoTitle: 'Echo',
    tabEchoBody: 'Keep a sentence from any chat and it comes back until you know it.',
    tabChatsBody:
      'Every conversation you start lives here, and the ones still waiting on you sit in their own tab.',
    tabChatsGuestBody:
      'Conversations live here. You can read and browse without an account — messaging is the one thing that needs one.',
    tabFeedTitle: 'Share and learn',
    tabFeedBody:
      'The Feed is one timeline: share a moment from your day, or tick Correction needed or Pronunciation needed on a post — and help someone else with theirs.',
  },
  theme: {
    section: 'Appearance',
    label: 'Theme',
    light: 'Light',
    dark: 'Dark',
    autoSystem: 'Auto (system)',
  },

  messageActions: {
    reply: 'Reply',
    correct: 'Correct',
    translate: 'Translate',
    speak: 'Read aloud',
    copy: 'Copy',
    delete: 'Delete',
    edit: 'Edit',
    star: 'Star',
    unstar: 'Unstar',
    pin: 'Pin',
    unpin: 'Unpin',
    report: 'Report',
    correctedCannotEdit: 'Corrected — can’t be edited',
    share: 'Share',
    savePhrase: 'Save as a phrase',
    saveMedia: 'Save to device',
    echo: 'Add to Echo',
    unecho: 'Remove from Echo',
    replyPart: 'Reply to part',
    correctPart: 'Correct part',
    words: 'Words',
    romanize: 'Show in Latin letters',
    forward: 'Forward',
  },

  /**
   * Echo — the review tab.
   *
   * Nothing on a *card* is here. A card's front, back and example are a
   * sentence somebody said in French or Russian, and they are data: they
   * never pass through `t()` and they are never translated into the eight.
   */
  echo: {
    title: 'Echo',
    due: { one: '{count} card due', other: '{count} cards due' },
    allCaughtUp: 'Nothing due right now',
    review: 'Review',
    allLanguages: 'All',

    // Capture: from a chat bubble, from a post, or written by hand.
    added: 'Added to Echo',
    alreadyAdded: 'Already in Echo',
    removed: 'Removed from Echo',
    addToEcho: 'Add echo',
    removeFromEcho: 'Remove from Echo',
    /** The chip at the end of a translation line, where the word is met. */
    bubbleAdd: '+ Echo',
    bubbleAdded: 'In Echo',
    addFailedTitle: 'Could not add this card',
    removeFailedTitle: 'Could not remove this card',
    /**
     * A ceiling, not a paywall — the number is the same on every plan, so
     * this alert offers nothing to buy and must never open the upgrade screen.
     */
    limitTitle: 'Daily Echo limit reached',
    limitBody: {
      one: 'You can keep {count} card a day. It resets tomorrow.',
      other: 'You can keep {count} cards a day. It resets tomorrow.',
    },

    // The tab.
    fromYourChats: 'From your chats',
    fromAPost: 'From a post',
    fromYourself: 'Written by you',
    seeAllCards: 'See all cards',
    emptyTitle: 'Nothing to review yet',
    emptyBody:
      'Press and hold a message in a chat, then choose Add to Echo. It comes back tomorrow, then in three days, then in a week.',
    emptyAction: 'Go to Chats',

    // The tab, drawn as a stage: the tile in the middle is the button, and
    // every list it used to carry is a row at the bottom.
    readyTitle: 'Ready when you are',
    /** Under the number on the tile, uppercase, so the two read as one. */
    tileDue: 'cards due',
    readySub: 'Tap to start reviewing',
    /** `{time}` is already short — `3h`, `4d`. */
    nextIn: 'The next card comes back in {time}',
    statToday: 'Today',
    statWeek: 'This week',
    statCards: 'Cards',
    allCards: 'All cards',
    allCardsSub: 'From your chats, from posts, and your own',
    leaderboard: 'Leaderboard',
    leaderboardSub: 'Who has answered the most cards',
    packsSub: 'Ready-made words for what you are learning',
    packsBlurb:
      'Ready-made words for the languages you are learning. Take a handful and they join the same schedule as the cards you keep yourself.',
    packsEmptyTitle: 'No packs yet',
    packsEmptyBody:
      'Packs follow the languages you are learning. Add one to your profile and whatever we have for it turns up here.',
    /** Under the number on the pack's tile, so the two read as one line. */
    packTileSub: 'of {total} started',
    statWords: 'Words',
    statYours: 'Yours',
    statReviews: 'Reviews',
    cardSource: 'Where it came from',
    removeCard: 'Remove card',

    // Every card.
    cards: 'Cards',
    cardCount: { one: '{count} card', other: '{count} cards' },
    cardsEmptyTitle: 'No cards yet',
    cardsEmptyBody:
      'Sentences you keep from chats and posts collect here, along with the ones you write yourself.',
    /** Not "delete": the card stays, with its recordings and its schedule. */
    archiveCard: 'Archive this card',
    archiveCards: 'Archive',
    unarchive: 'Put it back',
    activeTab: 'Cards',
    archived: 'Archived',
    archivedEmptyTitle: 'Nothing archived yet',
    archivedEmptyBody:
      'Cards you already know go here. They keep everything and stop coming back, until you put one back.',
    selectCards: 'Select cards',
    selectedCount: { one: '{count} selected', other: '{count} selected' },
    archivedToast: { one: '{count} card archived', other: '{count} cards archived' },
    restoredToast: { one: '{count} card is back', other: '{count} cards are back' },
    searchPlaceholder: 'Search your cards',
    searchNoneTitle: 'Nothing matches',
    searchNoneBody: 'No card has that in its sentence, its meaning or its example.',
    /** When the card comes back. `{time}` is already short: `10m`, `4d`. */
    dueIn: 'Due in {time}',
    dueNow: 'Due now',
    remove: 'Remove',
    removeTitle: 'Remove this card?',
    removeBody: 'Its schedule goes with it. The message itself stays where it is.',
    editTitle: 'Edit card',
    editFront: 'Sentence',
    editBack: 'What it means',
    editBackIn: 'How to say it in {language}',
    edited: 'Card updated',
    editFailedTitle: 'Could not save this card',
    cardMenu: 'Card options',
    newTitle: 'New card',
    cardLanguage: 'Language',
    backHint: 'Leave the meaning empty and it will be translated for you.',
    reviewWhich: 'Which language?',
    cardPhoto: 'Picture',
    addPhoto: 'Add a picture',
    replacePhoto: 'Replace the picture',
    removePhoto: 'Remove the picture',
    cardAudio: 'Recording',
    recordIt: 'Say it yourself',
    removeAudio: 'Remove the recording',

    // The session.
    sessionProgress: '{done} of {total}',
    /** Where the answer goes, on a card whose back is empty or the sentence again. */
    noMeaningYet: 'No meaning on this card yet.',
    show: 'Show answer',
    again: 'Again',
    hard: 'Hard',
    good: 'Good',
    easy: 'Easy',
    play: 'Play',
    /**
     * One button under the takes, repeating whichever was pressed last.
     * A card can hold three — a person's recording and two synthesised
     * readings — and finding the one just heard among them is what this
     * saves. Same words as `chat.playAgain`, which is the same act.
     */
    playAgain: 'Play again',
    /** So a recording by a person is never mistaken for anything else. */
    /* A machine reading, and the label says so — there is nobody to credit. */
    /* Over the rows a pack would add next, under its Start button. */
    packNext: 'Up next',
    /**
     * The switch in the session header. The label is the state, because
     * that is what a screen reader wants from a switch: the icon says it to
     * everybody else.
     */
    autoplayOn: 'Autoplay on',
    autoplayOff: 'Autoplay off',
    /**
     * The words on that switch in the v3 header: the speaker icon shows the
     * state, so the visible label is only the name and stays short in every
     * locale. Screen readers keep `autoplayOn` / `autoplayOff`.
     */
    autoplay: 'Autoplay',
    voiceFemale: 'Synthesised · female',
    voiceMale: 'Synthesised · male',
    voiceSynthesised: 'Synthesised',
    /** The server voice, on a card of the member's own. */
    readAloud: 'Read it aloud',
    readAloudFailedTitle: 'Could not read this card aloud',
    readAloudLimitBody: {
      one: 'You can have {count} card read aloud a day. It resets tomorrow.',
      other: 'You can have {count} cards read aloud a day. It resets tomorrow.',
    },
    spokenBy: 'Spoken by {name}',
    /** On an answer, when the card that asked has no recording yet. */
    keepOnCard: 'Keep on my card',
    /** On an answer already kept: said, not offered, so nothing is greyed out. */
    audioAlreadyKept: 'On your card',
    audioKept: 'Kept on your card',
    /** On a correction, when the card that asked is the viewer's own. */
    keepCorrection: 'Keep this as my sentence',
    correctionKept: 'Your card now says this',
    seeCard: 'See the card',
    cardTitle: 'Card',
    nextReview: 'Next review',
    sessionEmptyTitle: 'Nothing due',
    sessionEmptyBody: 'Come back later, or keep a sentence from one of your chats.',
    doneTitle: 'Session complete',
    doneReviewed: 'Reviewed',
    doneRemembered: 'Remembered',
    doneAgain: 'Again',
    doneBody: 'Echo brings these back when they are due.',
    saveFailedTitle: 'Your review did not save',
    saveFailedBody: 'Your answers are still here. Try again.',
    offlineSession: 'Offline. Your answers are saved and sent when you are back.',
    packs: 'Packs',
    packsFor: 'Start from a pack',
    packBlurb:
      'A curated set to start from. Every card joins the same queue as the ones you keep yourself.',
    packStart: 'Start',
    packContinue: 'Continue',
    packAllStarted: 'All started',
    packMissing: 'This pack is no longer available.',
    packFinished: 'Every card in this pack is already yours.',
    packStarted: {
      one: '{count} card added',
      other: '{count} cards added',
    },
    packProgress: '{done} of {total} started',
    /** A Chinese pack's name: the HSK level it is, which is how learners measure themselves. */
    packHsk: 'HSK {level}',
    /**
     * A Japanese pack's name: the JLPT level it is, `{level}` being the number
     * after the N — "JLPT N5". The exam's own name in every locale, as HSK is.
     */
    packJlpt: 'JLPT N{level}',
    producePrompt: 'Write it in {language}',
    produceHint: 'Type the phrase',
    check: 'Check',
    yourAnswer: 'You wrote',
    verdictExact: 'Exactly right',
    verdictClose: 'Right, give or take an accent',
    verdictWrong: 'Not quite',
    /*
     * "What is this?" in the header, and what it opens.
     *
     * The intervals named here are the real ladder a card climbs on Good —
     * `SRS_RULES`' two learning steps, then 1, 3, 8, 20, 50, 125 and 313 days
     * against a 365-day ceiling — and not a rounder set that would read
     * better: the session draws the same numbers on its grade buttons, and an
     * explainer that disagreed with them would be teaching the wrong thing
     * about the screen it sits on.
     *
     * The row names the first five and then `aboutStepMore` says the rest in
     * words, because five numbers on their own read as "five reviews and then
     * it is over". Nothing is ever over: a card has no retired state, and at
     * the top of the ladder it still comes back about once a year.
     *
     * The claim in `aboutProof` is deliberately the narrow one. Spacing and
     * retrieval practice are what a century of memory research actually
     * supports; "the best way to learn a language" is not, and writing it
     * would be a promise the schedule cannot keep.
     */
    aboutOpen: 'What is this?',
    aboutTitle: 'How Echo works',
    aboutBody:
      'Echo brings a sentence back just before you would forget it. Remember it, and the next wait is longer.',
    aboutWithout: 'Without review',
    aboutWith: 'With Echo',
    aboutChart:
      'Two lines over one week. Without review, what you remember falls away to almost nothing. With Echo, each review lifts it back and the falling gets slower every time.',
    aboutLadder: 'The waits are real',
    aboutStep10m: '10 minutes',
    aboutStep1d: '1 day',
    aboutStep3d: '3 days',
    aboutStep8d: '8 days',
    aboutStep20d: '20 days',
    aboutStepMore: 'then months, then once a year',
    aboutRecall: 'Being asked beats reading it again.',
    aboutLittle: 'Ten minutes a day beats an hour once a week.',
    aboutYours: 'Your own sentences, out of your own chats.',
    aboutForgot: 'Forget one and it comes back sooner. Nothing is lost.',
    aboutProof:
      'Spacing and self-testing: the two best-proven findings in memory research, since the 1880s.',
    aboutClose: 'Got it',
    audioFull: 'This card already holds as many recordings as it can keep.',
    postToFeed: 'Post to the feed',
    /*
     * The redesign's tab and done screen, behind `flags.v3Home`. The words
     * beside a figure are plurals with no `{count}` in them: the figure is
     * drawn apart from the word, and the word still has to agree with it.
     */
    subtitle: 'Lines from your chats come back just before you’d forget them.',
    dueUnit: { one: 'card due', other: 'cards due' },
    /** Under the due count: a review now fills Home's Today's three's Echo ring. */
    closesRing: 'Closes today’s third ring',
    /** The same, with `TOKEN_RULES.award.echoSession` when a session there pays. */
    closesRingTokens: {
      one: 'Closes today’s third ring · +{count} token',
      other: 'Closes today’s third ring · +{count} tokens',
    },
    aboutMinutes: { one: 'about {count} minute', other: 'about {count} minutes' },
    /** A grade tile read aloud: its word and, in full, when the card comes back. */
    gradeInMinutes: {
      one: '{grade}, back in {count} minute',
      other: '{grade}, back in {count} minutes',
    },
    gradeInHours: { one: '{grade}, back in {count} hour', other: '{grade}, back in {count} hours' },
    gradeInDays: { one: '{grade}, back in {count} day', other: '{grade}, back in {count} days' },
    byPartner: 'By partner',
    fromPartner: 'From {name}',
    partnerDue: { one: '{count} due', other: '{count} due' },
    andMore: { one: 'and {count} more', other: 'and {count} more' },
    reviewFrom: {
      one: 'Review {count} card from {name}',
      other: 'Review {count} cards from {name}',
    },
    cardsKept: { one: 'card kept', other: 'cards kept' },
    reviewedWeek: { one: 'reviewed this week', other: 'reviewed this week' },
    emptyLine: 'No cards yet. Hold a message in a chat and choose Add to Echo.',
    rememberedCount: { one: '{count} remembered', other: '{count} remembered' },
    tokensEarned: { one: '+{count} token', other: '+{count} tokens' },
    streakKept: 'Streak kept · day {day}',
    /** `{total}` is `TOKEN_RULES.caps.echoSessionsPerDay`, the sessions a day that pay. */
    sessionOf: 'Session {done} of {total} today',
    sessionsAllDone: {
      one: 'Today’s session is done',
      other: 'All {count} of today’s sessions are done',
    },
    sessionsEarn: {
      one: 'Your first session each day earns tokens.',
      other: 'Your first {count} sessions each day earn tokens.',
    },
    oneMore: 'One more session',
    sourceOpensChat: 'Opens your chat at this message',
    sourceOpensPost: 'Opens the post',
    newNote:
      'It joins the same schedule as the cards you keep from chats. Add a picture or say it yourself from Edit, once it is saved.',
  },

  conversationPicker: {
    forwardTitle: 'Forward to…',
    sendProfileTitle: 'Send profile to…',
    searchPlaceholder: 'Search your chats',
    empty: 'No chats to send to yet.',
    noMatches: 'No chats match that.',
    forwarded: 'Forwarded',
    sent: 'Sent',
  },

  messageMeta: {
    sent: 'Sent',
    delivered: 'Delivered',
    read: 'Read',
    edited: 'Edited',
    you: 'You',
    attachment: 'Attachment',
    photo: 'Photo',
    message: 'Message',
    sending: 'Sending',
    video: 'Video',
    sticker: 'Sticker',
    location: 'Location',
    phrase: 'Phrase',
    meeting: 'Meeting',
    quiz: 'Quiz',
    call: 'Call',
    gift: 'Gift',
    correction: 'Correction',
    forwarded: 'Forwarded',
  },

  /**
   * The suggestion chips. Stored as the slug, shown in the reader's language —
   * so two people with the same interest still match on `music` whatever their
   * screens say. An interest with no entry here falls back to its slug, which
   * is what a profile carrying an older suggestion will show.
   */
  interests: {
    music: 'Music',
    films: 'Films',
    books: 'Books',
    cooking: 'Cooking',
    travel: 'Travel',
    football: 'Football',
    fitness: 'Fitness',
    gaming: 'Gaming',
    art: 'Art',
    photography: 'Photography',
    history: 'History',
    science: 'Science',
    technology: 'Technology',
    nature: 'Nature',
    animals: 'Animals',
    fashion: 'Fashion',
    business: 'Business',
    politics: 'Politics',
    languages: 'Languages',
    teaching: 'Teaching',
  },

  gender: {
    female: 'Female',
    male: 'Male',
    other: 'Non-binary / other',
    shortOther: 'Non-binary',
    undisclosed: 'Prefer not to say',
  },

  level: {
    absoluteBeginner: 'Absolute beginner',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    fluent: 'Fluent',
    shortAbsoluteBeginner: 'New',
    shortBeginner: 'Beginner',
    shortIntermediate: 'Intermediate',
    shortFluent: 'Fluent',
  },

  period: {
    all: 'All time',
    year: 'This year',
    month: 'This month',
    week: 'This week',
  },

  /**
   * Ages and durations. Separate from `common` because these are the entries
   * most likely to need a plural category English does not have.
   */
  format: {
    now: 'now',
    minutes: '{count} min',
    hours: '{count} h',
    daysShort: '{count} d',
    minutesCompact: '{count}m',
    hoursCompact: '{count}h',
    daysCompact: '{count}d',
    days: { one: '{count} day', other: '{count} days' },
    messages: { one: '{count} message', other: '{count} messages' },
    corrections: { one: '{count} correction', other: '{count} corrections' },
    accountAgeToday: 'today',
    accountAgeDays: { one: '{count} day ago', other: '{count} days ago' },
    accountAgeMonths: { one: '{count} month ago', other: '{count} months ago' },
    accountAgeYears: { one: '{count} year ago', other: '{count} years ago' },
  },

  errors: {
    signInFailed: 'Sign in failed',
    signUpFailed: 'Sign up failed',
    googleSignInFailed: 'Google sign-in failed',
    appleSignInFailed: 'Apple sign-in failed',
    facebookSignInFailed: 'Facebook sign-in failed',
    discordSignInFailed: 'Discord sign-in failed',
    resetFailed: 'Could not reset password',
    invalidCredentials:
      'That does not match an account. Sign in with your email or username — or email yourself a sign-in link, which also works if you had an account in the previous app. Google and Apple work too.',
    attachmentUnsupported:
      'That format isn’t supported. Use a JPEG, PNG or WebP image, or an MP4 or MOV video.',
    attachmentTooLarge: 'That file is too large to send.',
    videoTooLong: {
      one: 'Videos can be up to one second long.',
      other: 'Videos can be up to {count} seconds long.',
    },
    tooManyAttachments: {
      one: 'You can attach one file.',
      other: 'You can attach up to {count} files.',
    },
    userExists:
      'An account already exists for that email. Sign in, email yourself a sign-in link, reset your password, or continue with Google or Apple.',
    emailNotVerified: 'Verify your email address first — check your inbox.',
    passwordTooShort: 'That password is too short.',
    invalidEmail: 'That does not look like an email address.',
    disposableEmail: 'That address is from a temporary email service. Use one you’ll keep.',
    /** Never names the number: the rule is the server's, and it can change. */
    signUpLimitReached:
      'Too many accounts were created from this network today. Try again tomorrow.',
    invalidToken: 'That link is no longer valid.',
    captchaFailed: 'We couldn’t check that you’re human. Try again.',
    uploadFailed: 'Upload failed',
    loadFailed: 'Could not load this. Check your connection and try again.',
    /** A write that never reached a server: the one failure the reader can place. */
    offlineAction: 'That didn’t go through — you’re offline.',
    actionFailed: 'That didn’t go through. Try again.',
  },

  location: {
    useMyLocation: 'Use my location',
    deniedTitle: 'Location is off for LangX',
    openSettings: 'Open settings',
    failedTitle: 'Could not read your location',
    noCountry: 'We could not tell which country that is.',
    countryUpdated: 'Country updated.',
    denied: 'LangX needs location permission to do this. You can grant it in your device settings.',
    disabled: 'Location services are turned off on this device.',
    unavailable: 'Could not get a location right now. Try again in a moment.',
    unavailableTitle: 'Location unavailable',
    /**
     * The guide screen, which is the one place the instructions live. Discover
     * and the alerts name the reason and link here rather than repeating the
     * steps: an iOS path, an Android path, a device-wide switch and a browser
     * that has none of them is four sets of words, and four copied into three
     * screens drift apart on the first change.
     */
    guide: {
      title: 'Location permission',
      rowTitle: 'Location permission',
      rowBody: 'Where to turn it on, and what to do if your phone stopped asking.',
      grantedTitle: 'Location is on',
      grantedBody:
        'LangX can read a rough position while you are using it. You can take that back in your device settings whenever you like.',
      askableTitle: 'LangX needs your location',
      askableBody:
        'Nearby sorts people by roughly how far away they are. Nothing precise is stored, and nobody sees more than a rough distance.',
      allow: 'Allow location',
      blockedTitle: 'Your device will not ask again',
      blockedBody:
        'Location was declined for LangX, so the app can no longer bring up the permission dialog. You can still grant it in your device settings.',
      iosStep1: 'Open Settings',
      iosStep2: 'Find LangX in the list',
      iosStep3: 'Tap Location and choose “While Using the App”',
      androidStep1: 'Open Settings',
      androidStep2: 'Go to Apps → LangX',
      androidStep3: 'Tap Permissions → Location',
      androidStep4: 'Choose “Allow only while using the app”',
      servicesOffTitle: 'Location is off on this device',
      servicesOffBodyIos:
        'LangX has permission, but Location Services is switched off for the whole phone. Turn it back on in Settings → Privacy & Security → Location Services.',
      servicesOffBodyAndroid:
        'LangX has permission, but location is switched off for the whole device. Turn it back on in Settings → Location.',
      webTitle: 'Your browser decides this one',
      webBody:
        'Location permission belongs to the browser here, not to LangX. Look for the location icon in the address bar, or allow location in this site’s settings.',
      howTo: 'How to turn it on',
    },
  },

  /**
   * The screen a suspended account gets instead of the app.
   *
   * Never names who reported them — nothing in the product does, and this is
   * the screen where the temptation would be greatest.
   */
  suspended: {
    title: 'Your account is suspended',
    untilBody:
      'A report about your account was reviewed by a person. You cannot use LangX until {until}, and your profile is hidden from Discover and search.',
    permanentBody:
      'A report about your account was reviewed by a person, and your account is suspended permanently. Your profile is hidden from Discover and search.',
    reasonLabel: 'Reason',
    appealTitle: 'Appeal',
    appealBody: {
      one: 'You have {count} appeal left. A person reads every appeal, and the answer arrives by email and here.',
      other:
        'You can appeal up to {count} more times. A person reads every appeal, and the answer arrives by email and here.',
    },
    appealPlaceholder: 'Tell us what we got wrong.',
    appealTooShort: {
      one: 'At least {count} character.',
      other: 'At least {count} characters.',
    },
    send: 'Send appeal',
    sending: 'Sending…',
    sent: 'Appeal sent',
    sentBody:
      'Your appeal has been sent. A person will read it and write back — you can send another once it is answered.',
    failed: 'That could not be sent. Try again in a moment.',
    alreadyAppealed: 'You cannot send another appeal right now.',
    replyTitle: 'Our reply',
    noAppealsLeft: 'You have used every appeal on this suspension.',
    checkAgain: 'Check again',
    signOut: 'Sign out',
    contact: 'Anything else: {email}',
  },

  gate: {
    maintenanceTitle: 'Back shortly',
    maintenanceBody: 'LangX is briefly unavailable while we finish some work.',
    maintenanceUntil: '{message}\n\nExpected back: {until}',
    updateTitle: 'Update to continue',
    updateBody:
      'This version of LangX is no longer supported. Update to the latest one to keep using it.',
  },

  /**
   * The soft side of the version story: an over-the-air update that has landed
   * in the background, and a store release newer than this build. `gate.*` is
   * the hard side — the screen that stops a build too old to run at all.
   */
  update: {
    downloaded: 'A new version is ready.',
    restart: 'Restart now',
    bannerTitle: 'A new version is out',
    bannerBody: 'Update to get the latest LangX.',
    dismiss: 'Dismiss',
  },

  intro: {
    slide1Title: 'Speak yours, practise theirs',
    slide1Body:
      'Everyone here is native in a language you are learning, and learning one you already speak. That is the only way you get matched.',
    slide2Title: 'Correct, and be corrected',
    slide2Body:
      'Fix someone’s sentence and they see exactly what changed. Corrections are unlimited on every plan — teaching is the point.',
    slide3Title: 'Show up, and it adds up',
    slide3Body:
      'Opening the app each day keeps your streak alive. Earn tokens for talking and teaching, and spend them on a streak freeze or a look for your profile.',
    getStarted: 'Get started',
    skip: 'Skip',
    next: 'Next',
    done: 'Done',
    correctionFrom: 'Correction from a partner',
    correctionBefore: 'I am agree with you.',
    correctionAfter: 'I agree with you.',
  },

  welcome: {
    title: 'Practise with someone who is learning yours',
    subtitle:
      'Have a look first — you can pick your languages and see who is here before you sign up for anything.',
    browse: 'Look around first',
    line2: 'Correct and be corrected',
    line3: 'Show up daily and it adds up',
    /** Screen-reader name for the row of example exchanges. */
    pairsLabel: 'Language exchanges',
    createAccount: 'Create an account',
    haveAccount: 'I already have an account',
    guestFailed: 'Could not start',
  },
  auth: {
    confirmPassword: 'Confirm password',
    passwordsDoNotMatch: 'The two passwords are different.',
    passwordTooShort: { one: 'At least {count} character.', other: 'At least {count} characters.' },
    passwordRule: { one: 'At least {count} character', other: 'At least {count} characters' },
    welcomeBackSubtitle: 'Sign in to pick up where you left off.',
    resetBody: "Enter the email you signed up with and we'll send you a reset link.",
    welcomeBack: 'Welcome back',
    email: 'Email',
    password: 'Password',
    forgotPassword: 'Forgot password?',
    signIn: 'Sign in',
    signingIn: 'Signing you in…',
    signUp: 'Sign up',
    continueWithGoogle: 'Continue with Google',
    continueWithApple: 'Continue with Apple',
    continueWithFacebook: 'Continue with Facebook',
    continueWithDiscord: 'Continue with Discord',
    emailOrHandle: 'Email or username',
    or: 'or',
    noAccount: 'Don’t have an account? ',
    justLooking: 'Just looking?',
    haveAccount: 'Already have an account? ',
    createAccount: 'Create your account',
    minimumAge: {
      one: 'You must be {count}+ to use LangX.',
      other: 'You must be {count}+ to use LangX.',
    },
    acceptTerms: 'I have read and agree to the',
    acceptTermsAnd: ' and the ',
    acceptTermsLabel: 'Terms and privacy policy',
    backToSignIn: 'Back to sign in',
    goToSignIn: 'Go to sign in',
    checkEmailTitle: 'Check your email',
    checkEmailBody:
      'We sent a verification link to\n{email}\n\nTap it and the app opens, signed in.',
    resendEmail: 'Resend email',
    resent: 'Sent — resend again',
    resetTitle: 'Reset your password',
    sendResetLink: 'Send reset link',
    captchaChecking: 'Checking you’re human…',
    resetSentBody: 'If an account exists for {email}, a reset link is on its way.',
    linkExpiredTitle: 'Link expired',
    linkExpiredBody:
      'This reset link is no longer valid. Request a new one from the sign-in screen.',
    requestNewLink: 'Request a new link',
    signInWithLink: 'Email me a sign-in link',
    signInLinkTitle: 'Sign in with a link',
    signInLinkBody:
      'Enter your email or username and we will send you a link that signs you in — no password needed.',
    sendSignInLink: 'Send sign-in link',
    /** `{count}` here, below and in `signInLinkNote` is `MAGIC_LINK_TTL_MINUTES`. */
    signInLinkSentBody: {
      one: 'If an account exists for {email}, a sign-in link is on its way. It works once and expires in {count} minute.',
      other:
        'If an account exists for {email}, a sign-in link is on its way. It works once and expires in {count} minutes.',
    },
    signInLinkExpiredBody: {
      one: 'That sign-in link has already been used or has expired. Ask for a new one and tap it within {count} minute.',
      other:
        'That sign-in link has already been used or has expired. Ask for a new one and tap it within {count} minutes.',
    },
    openLinkTitle: 'Sign in to LangX',
    openLinkBody:
      'You followed a sign-in link. Tap the button to finish signing in on this device.',
    openLinkButton: 'Sign in',
    openInApp: 'Open in the LangX app',
    verifyLinkTitle: 'Confirm your email',
    verifyLinkBody:
      'You followed a verification link. Tap the button to finish setting up your account on this device.',
    verifyLinkButton: 'Confirm email',
    verifying: 'Confirming your email…',
    setNewPassword: 'Set a new password',
    newPassword: 'New password',
    updatePassword: 'Update password',
    verifiedTitle: 'Email verified',
    verifiedBody: 'You can sign in now.',
    verificationFailedTitle: 'Verification failed',
    verificationFailedBody: 'That link is invalid or has expired. Sign in and request a new one.',
    signInWithCode: 'Sign in with a code from another device',
    signInLinkNote: {
      one: 'It works once and expires in {count} minute. It also works if you had an account in the previous app.',
      other:
        'It works once and expires in {count} minutes. It also works if you had an account in the previous app.',
    },
  },

  onboarding: {
    stepOf: 'Step {step} of {total}',
    levelsTitle: 'How far along are you?',
    levelsBody: '1 is an absolute beginner, 4 is fluent.',
    pickALevel: 'Choose a level',
    birthDate: 'Date of birth',
    birthDatePlaceholder: 'Choose a date',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    languagesTitle: 'Which languages do you speak?',
    languagesBody:
      'Your native language is what you can teach; what you’re learning is who you’ll match with.',
    native: 'Native',
    learning: 'Learning',
    upToCount: { one: 'Up to {count}', other: 'Up to {count}' },
    cannotBeBoth: 'A language can’t be both',
    aboutYouBody: 'Just the basics — you can change all of this later.',
    aboutYouTitle: 'About you',
    displayName: 'Display name',
    /** Under the display name while it still holds the one the account was made with. */
    nameFromSignUp: 'From your sign-up. Change it if you like.',
    aboutYouOptional: 'About you (optional)',
    tooYoung: {
      one: 'LangX is for people aged {count} and over.',
      other: 'LangX is for people aged {count} and over.',
    },
    photo: {
      picker: { title: 'Or pick another drawn face', keep: 'Keep this face' },
    },
    photoTitle: 'Put a face to it',
    photoBody:
      'We drew you a face. A real photo makes people far more likely to say hello — and the bio is optional too.',
    drawnFace: 'Drawn for you. It stays until a photo replaces it.',
    photoUnavailable: 'Photos unavailable',
    photoPermission: 'LangX needs access to your photos to set a picture.',
    photoUploadFailed: 'That picture did not upload. You can try again or skip.',
    addPhoto: 'Add a photo',
    changePhoto: 'Change photo',
    uploading: 'Uploading…',
    bioPrompt: 'Something for a stranger to open with.',
    username: 'Username',
    namePlaceholder: 'Alex',
    gender: 'Gender',
    handleBody: 'Letters, numbers and underscores. This is how people find you.',
    handleTitle: 'Choose a username',
    handlePlaceholder: 'alex',
    handleReserved: '@{handle} is reserved for you',
    handleReservedBody: 'Your username from the old LangX. You can claim it back, once.',
    handleAvailable: '@{handle} is available ✓',
    handleTaken: '@{handle} is taken',
    handleCheckFailed: 'Could not check that username. Tap to try again.',
    startUsing: 'Start using LangX',
    profileFailed: 'Could not create your profile. Try again.',
    doneTitle: 'You’re in',
    doneHandle: '@{handle} is yours.',
    doneReady: 'Your profile is ready.',
    whatNext: 'What happens next',
    whatNextBody:
      'Discover shows people who speak what you are learning. Say hello to one of them.',
    /** `whatNextBody` in the redesign, where Discover is the People tab (`flags.v3Home`). */
    whatNextBodyPeople: 'People shows who speaks what you are learning. Say hello to one of them.',
    findSomeone: 'Find someone to talk to',
    sayHelloTo: 'Say hello to {name}',
    inviteCodeToggle: 'Have an invite code?',
    inviteCodeLabel: 'Invite code',
    inviteCodePlaceholder: 'their username',
    inviteCodeFound: 'You were invited by {name}.',
    inviteCodeUnknown: 'We could not find that one — you can continue anyway.',
    genderNotSaying: 'Not saying',
    genderNote:
      'Choosing “{option}” keeps you out of gender-filtered searches. You can set this once.',
  },

  welcomeBack: {
    restoringTitle: 'Restoring your profile',
    restoringBody:
      'Your LangX account is coming back — your languages, your photos and your streak. This can take a moment; please stay on this screen.',
    startExploring: 'Start exploring',
    title: 'Welcome back',
    subtitle: 'Here is what came with you.',
    handleTitle: '@{handle}',
    handleBody: 'Your username is yours again — nobody else could claim it.',
    handleBodyChoose:
      'The old LangX named you this. Nobody else can take it — but you can pick your own.',
    handleChoose: 'Pick my own username',
    conversations: {
      one: '{count} conversation restored',
      other: '{count} conversations restored',
    },
    conversationsBody:
      'Threads where the other person came back too. The rest arrive if and when they do.',
    tokensCarried: { one: '{count} token', other: '{count} tokens' },
    tokensCarriedBody:
      '{carried} carried over from your old balance, plus {bonus} for coming back.',
    tokensBonus: { one: '{count} token', other: '{count} tokens' },
    tokensBonusBody: 'A welcome-back bonus to start with. Earn more by talking and by correcting.',
    streak: {
      one: '{count}-day streak, still going',
      other: '{count}-day streak, still going',
    },
    streakBody: 'It came back alive, not as a record. Show up tomorrow to keep it.',
    tierForLife: '{plan}, for life',
    proBody:
      'For what you built in v1. It never expires and there is nothing to pay — thank you for being here first.',
  },

  notifications: {
    replyAction: 'Reply',
    replyPlaceholder: 'Write a reply',
    markAsRead: 'Mark as read',
    replyFailed: 'Reply not sent',
    messages: 'Messages',
    messagesBody: 'When somebody writes to you. By email only if you have been away a while.',
    streak: 'Streak reminder',
    streakBody:
      'In the evening, if your streak is about to break, or broke the day before. The warning comes by email only when no phone is signed in.',
    badges: 'Badges',
    badgesBody: 'When you earn one. A round-up in the evening, not a buzz each time.',
    profileVisits: 'Profile visits',
    profileVisitsBody:
      'Once a day, how many people looked at your profile. A summary by email each week.',
    meetings: 'Meetings',
    meetingsBody:
      'An hour before a call you both agreed to. The evening mail says what tomorrow holds.',
    social: 'The feed and the people on it',
    socialBody: 'Follows, comments, corrections and recordings on your posts, and likes.',
    wallet: 'Tokens',
    walletBody: 'The daily pool paying out, and your hourly gift.',
    promotions: 'News and offers',
    promotionsBody: 'Occasional word about what is new. One tap to stop.',
    echo: 'Echo',
    echoBody: 'Cards due, once in the evening.',
    /** The two halves of every kind above; the row title, so no kind name in it. */
    channel: { push: 'Push', email: 'Daily email' },
    emailUnverified: 'Verify your email address to turn this on.',
    primingTitle: 'Turn on notifications?',
    primingBody:
      'When someone messages you, a nudge at {hour}:00 if your streak is about to break, and once a day how many people viewed your profile.',
    notNow: 'Not now',
    microphonePermission: 'LangX needs microphone access to record a voice message.',
    /**
     * The one place that explains notification permission, exactly as
     * `location.guide` is for location. Four states, because "turn it on" is
     * wrong advice for three of them.
     */
    guide: {
      title: 'Notification permission',
      rowTitle: 'Notification permission',
      rowBody: 'Where to turn notifications on, and what to do if your phone stopped asking.',
      grantedTitle: 'Notifications are on',
      grantedBody:
        'This phone can receive notifications from LangX. Which ones you get is the list on the previous screen, and you can take the permission back in your device settings whenever you like.',
      askableTitle: 'LangX cannot notify you yet',
      askableBody:
        'A message arriving, a nudge if your streak is about to break, and once a day how many people looked at your profile. Nothing is sent while you are reading a chat.',
      allow: 'Allow notifications',
      blockedTitle: 'Your device will not ask again',
      blockedBody:
        'Notifications were declined for LangX, so the app can no longer bring up the permission dialog. You can still turn them on in your device settings.',
      iosStep1: 'Open Settings',
      iosStep2: 'Find LangX in the list',
      iosStep3: 'Tap Notifications and turn on “Allow Notifications”',
      androidStep1: 'Open Settings',
      androidStep2: 'Go to Apps → LangX',
      androidStep3: 'Tap Notifications',
      androidStep4: 'Turn on “All LangX notifications”',
      silencedTitle: 'Silenced on this phone',
      silencedBody:
        'Your device allows notifications, but they are switched off for this phone in LangX. Turn “Notifications on this phone” back on, one screen up — your other devices are unaffected either way.',
      webTitle: 'No push in a browser',
      webBody:
        'Notifications reach you on the LangX app for iPhone or Android. This page has nothing to switch on here.',
      openSettings: 'Open settings',
    },
  },

  corrections: {
    findSentence: 'Find a sentence to correct',
    listCaption: 'In chats and on posts, newest first',
    openChatHint: 'Opens the chat at this message',
    openPostHint: 'Opens the post',
    emptyTitle: 'No corrections yet',
    emptyBody:
      'Hold a message in a chat and choose Correct, or fix a sentence someone posted in the feed — it is the most useful thing you can do here.',
    combinedTitle: 'Your writing',
    tabCorrections: 'Corrections',
    tabPosts: 'Posts',
    forName: 'For {name}',
    /**
     * Somebody else's corrections. Only the ones written on posts are here —
     * the profile tile that opens this counts chat corrections and
     * pronunciation recordings too, and neither is a stranger's to read. The
     * note says so, rather than leaving a list that quietly disagrees with the
     * number that led to it.
     */
    publicNote: 'Corrections written on posts. What was corrected in a chat stays in that chat.',
    publicEmptyTitle: 'No post corrections yet',
    publicEmptyBody: '@{handle} has not corrected a post here yet.',
    publicPostsEmptyTitle: 'No posts yet',
    publicPostsEmptyBody: '@{handle} has not posted here yet.',
  },
  myPosts: {
    emptyTitle: 'Nothing posted yet',
    emptyBody: 'Share a moment or ask about a sentence — everything you post appears here.',
  },
  discover: {
    pickTitle: 'Nobody open',
    pickBody: 'Pick somebody from the list and their profile opens here.',
    boosted: 'Boosted',
    boostedWhat: 'What is this?',
    boostedExplainTitle: 'Boosted profiles',
    boostedExplainBody:
      'People on Pro are shown here. The order turns through the day, so everyone takes a turn at the front — a photo, a few words about you, and a recent visit are what put you there. They are matched to your languages exactly as the list below is — nothing about the pairing changes, and anyone can switch it off in Settings.',
    boostedSeePlans: 'See the plans',
    nameAge: '{name}, {age}',
    languagesA11y: 'Choose which of your languages to search with',
    searchHandles: 'Search by name or username',
    searchPlaceholder: 'Name or username',
    searchNone: 'No account with that name or username.',
    sortLabel: 'Sort',
    forYou: 'For you',
    title: 'Discover',
    active: 'Active',
    nearby: 'Nearby',
    new: 'New',
    filters: 'Filters ✦',
    filtersWithCount: 'Filters · {count}',
    locationOffTitle: 'Location sharing is off',
    locationOffBody:
      'Nearby needs to know roughly where you are. Nothing precise is stored, and nobody sees more than a rough distance.',
    turnOn: 'Turn it on',
    turningOn: 'Turning on…',
    /* Only when a radius filter drew the circle. Without one there is no
       circle to widen, which is what `nobodySharing*` says instead. */
    nobodyNearbyTitle: 'Nobody within {radius} km',
    nobodyNearbyBody:
      'Only people who have turned on location sharing appear here. Try a wider radius, or one of the other tabs.',
    nobodySharingTitle: 'Nobody to place yet',
    nobodySharingBody:
      'Nearby can only show people who have turned on location sharing. Try one of the other tabs.',
    nearbyNeedsPermissionTitle: 'Nearby needs your location',
    nearbyNeedsPermissionBody:
      'Location permission has not been granted, so there is nothing to sort by distance.',
    nearbyServicesOffTitle: 'Location is off on this device',
    nearbyServicesOffBody: 'Nearby cannot work until location is switched back on.',
    nearbyUnavailableTitle: 'Could not find you',
    nearbyUnavailableBody: 'No position came back just now. Try again in a moment.',
    emptyTitle: 'Nobody here yet',
    emptyBody:
      'People whose languages match yours in both directions show up here. Try loosening the filters.',
    /** People's allowance line (`flags.v3Home`): both numbers come from `/me/quota`. */
    chatsLeft: {
      one: 'New chats left today: {count} of {total}',
      other: 'New chats left today: {count} of {total}',
    },
    chatsLeftNote: 'Replies never count.',
    newOnLangx: 'New on LangX',
    helloNewcomer: 'Say hello to {name}, new on LangX',
    /** Only where the card carries `repliesWithinDay`: never a rate or a count. */
    repliesWithinDay: 'Usually replies within a day',
    changeFilters: 'Change filters',
  },

  filters: {
    learns: 'Learns',
    learnsBody: 'Which of the languages you speak they should be learning.',
    title: 'Filters',
    speaks: 'Speaks',
    city: 'City',
    cityNeedsLocation: 'Only people who share their location have a city, so this narrows to them.',
    cityPlaceholder: 'Istanbul',
    gender: 'Gender',
    age: 'Age',
    country: 'Country',
    distance: 'Distance',
    /* Says which sort it reaches, because it reaches exactly one: everywhere
       else this control would be a setting with nothing to set. */
    distanceBody: 'Caps how far Nearby looks. Without it, Nearby just goes from closest outwards.',
    distanceKm: '{km} km',
    practiseBody:
      'Which of your own languages you want to practise. Everyone here already speaks it natively.',
    onlyMyGender: 'Only my gender',
    onlyMyGenderBody: 'Show only people who are {gender}, like you.',
    onlyMyGenderMissing: 'Add your own gender to your profile to use this.',
    theirLevel: 'Their level in your language',
    theirLevelBody:
      'How well they already speak what you teach. Higher means an easier conversation, lower means someone who needs you more.',
    ageRange: '{min} — {max}',
    ageRangeOpen: '{min} — {max}+',
    ageScaleOpen: '{max}+',
    /** The age slider's two handles, each its own control for a screen reader. */
    ageYoungest: 'Youngest age',
    ageOldest: 'Oldest age',
    showResults: 'Show results',
    showResultsWithCount: 'Show results · {count}',
  },

  chats: {
    /** The in-app banner: a face, a name and one line that is never the body. */
    someone: 'Someone',
    bannerA11y: 'New message from {name}',
    preview: { image: '📷 Photo', audio: '🎤 Voice message', correction: '✍️ Correction' },
    delete: 'Delete',
    deleteTitle: 'Delete this chat?',
    deleteBody: 'It stays on their side, and comes back here if they write again.',
    deleted: 'Chat deleted',
    /*
     The car's second line, "3 new", which no other surface draws: CarPlay has
     no badge and Swift has no plural rules, so the phrase is written here and
     carried in the App Group blob the way the widgets' labels are.
    */
    unreadNew: { one: '{count} new', other: '{count} new' },
    tab_all: 'All',
    tab_unreplied: 'Unreplied',
    tab_archived: 'Archived',
    filterPicker: 'Chat filter',
    pin: 'Pin',
    unpin: 'Unpin',
    archive: 'Archive',
    unarchive: 'Unarchive',
    mute: 'Mute',
    unmute: 'Unmute',
    /** Read aloud for the bell-off mark on a muted row. */
    muted: 'Muted',
    /** Read aloud for the reply arrow on a thread that was read and not answered. */
    awaitingReply: 'Waiting for your reply',
    unrepliedEmptyTitle: 'Nothing waiting on you',
    unrepliedEmptyBody: 'Every chat has had your reply.',
    archivedEmptyTitle: 'No archived chats',
    archivedEmptyBody: 'Archived chats stay here until you bring them back.',
    pickTitle: 'No conversation open',
    pickBody: 'Pick one from the list and it opens here.',
    emptyTitle: 'No chats yet',
    emptyBody: {
      one: 'Message someone from Discover. On the free plan you can start {count} new chat a day — replying to messages you receive is always unlimited.',
      other:
        'Message someone from Discover. On the free plan you can start {count} new chats a day — replying to messages you receive is always unlimited.',
    },
    goToDiscover: 'Go to Discover',
    youPrefix: 'You:',
    starredMessages: 'Starred messages',
    /** The redesign's first-week coach card; its line is `tips.chatsCoachCorrect`. */
    coachCorrectTitle: 'Correct a sentence',
    coachShowMe: 'Show me',
    /** The redesign's list: the colour blocks of people who wrote last, then `othersTitle`. */
    waitingTitle: 'Waiting on you',
    othersTitle: 'Other chats',
    /** The redesign's empty list: one line, and `findSomeone` goes to People. */
    emptyLine: 'No chats yet. Find someone in People and say hello.',
    findSomeone: 'Find someone',
    /** The redesign's header button into the archive, and the archive's own title. */
    archivedChats: 'Archived chats',
    backToChats: 'Back to chats',
  },

  presence: {
    online: 'Online',
    lastSeenNow: 'Last seen just now',
    lastSeenMinutes: {
      one: 'Last seen {count} minute ago',
      other: 'Last seen {count} minutes ago',
    },
    lastSeenHours: { one: 'Last seen {count} hour ago', other: 'Last seen {count} hours ago' },
    lastSeenDays: { one: 'Last seen {count} day ago', other: 'Last seen {count} days ago' },
    lastSeenMonths: { one: 'Last seen {count} month ago', other: 'Last seen {count} months ago' },
    lastSeenYears: { one: 'Last seen {count} year ago', other: 'Last seen {count} years ago' },
    /** After the presence in a chat header: the other person's clock, when it is not the reader's. */
    theirTime: '{time} local time',
    /** The same line read aloud, where the "·" between the halves would be spoken as a symbol. */
    withTheirTimeAccessibility: '{presence}. Local time {time}.',
  },
  chat: {
    newChatStarts: 'This chat starts with your first message.',
    pickFirstLine: 'Pick a first line',
    waveHello: 'Say hi with Venus',
    meetingLede: 'They can accept or decline. Each of you sees it in your own time.',
    meetingDay: 'Day',
    meetingTime: 'Time',
    meetingNoteHint: {
      one: 'They see this on the card. Up to {count} character.',
      other: 'They see this on the card. Up to {count} characters.',
    },
    /** The card at the foot of the thread in which somebody first wrote back. */
    firstReplyTitle: '{name} wrote back',
    firstReplyBody: {
      one: 'Replies stay free on every plan. {plan} removes the limit of {count} new chat a day.',
      other:
        'Replies stay free on every plan. {plan} removes the limit of {count} new chats a day.',
    },
    /** Shown where the composer would be, on an account that takes no messages. */
    channelOnly: 'This account posts news and announcements. You can’t reply to it.',
    /** In place of the composer, when the other person's account is suspended. */
    suspendedOnly: 'This account is suspended. You can’t send it messages.',
    /** In place of the composer, when the other person deleted their account. */
    deletedOnly: 'This account was deleted. You can’t send it messages.',
    sendingAttachment: 'Sending…',
    title: 'Chat',
    typing: 'typing…',
    notSentRetry: 'Not sent — tap to try again',
    notSentTapRetry: 'Not sent · Tap to retry',
    editing: 'Editing',
    correcting: 'Correcting',
    partsReplyTitle: 'Which part are you replying to?',
    partsCorrectTitle: 'Which sentence are you correcting?',
    wordsTitle: 'Tap a word',
    askingCorrection: 'Asking to be corrected',
    askingCorrectionHint: 'Write it your way; they get a Correct button.',
    askingPronunciation: 'Asking how it sounds',
    askingPronunciationHint: 'Write the phrase; they can reply with a voice note.',
    askCorrection: 'Ask me to be corrected',
    askPronunciation: 'Ask how to say it',
    askBadgeCorrection: 'Correction wanted',
    askBadgePronunciation: 'Wants to hear it',
    askAnswerCorrect: 'Correct it',
    askAnswerSay: 'Say it',
    sendTranslatedOn: 'Also send in {language}',
    sendTranslatedOff: 'Stop sending a translation',
    sendTranslatedBanner: 'Sending in {language} too',
    sendTranslatedHint: 'Write in your own language; both go.',
    sendTranslatedFailed: 'Could not translate that, so it went as written.',
    phraseCard: 'Phrase',
    meetingCard: 'Proposed time',
    quizCard: 'Quiz',
    pollThanks: 'Thanks!',
    stickers: 'Stickers',
    stickersHint: 'Tap a sticker to send it.',
    stickerBuy: 'Unlock for {price} tokens',
    /** `stickerBuy` with the token icon in `{price}` instead of the word. */
    stickerUnlock: 'Unlock for {price}',
    quizAddOption: 'Add an option',
    sendQuiz: 'Ask a quiz',
    quizQuestion: 'Question',
    quizOption: 'Option {number}',
    quizCorrect: 'Which one is right?',
    quizNeedsOptions: 'Fill in at least two options and mark the right one.',
    meetingAccept: 'Accept',
    meetingDecline: 'Decline',
    meetingCancel: 'Withdraw',
    meetingAccepted: 'Accepted',
    meetingDeclined: 'Declined',
    meetingCancelled: 'Withdrawn',
    meetingAddToCalendar: 'Add to calendar',
    meetingSummary: 'LangX with {name}',
    meetingCalendarFailed: 'Could not add this to a calendar from here.',
    meetingCalendarAdded: 'Added to your calendar',
    meetingCalendarPermissionTitle: 'Calendar access',
    meetingCalendarPermission:
      'LangX needs permission to add the session. You can turn it on in Settings.',
    meetingCalendarNone: 'There is no calendar on this device to add it to.',
    meetingYourTime: '{time} your time',
    meetingTheirTime: '{time} theirs',
    unsupportedMessage: 'Update the app to see this message.',
    sendPhrase: 'Save a phrase',
    sendMeeting: 'Propose a time',
    sendLocation: 'Share location',
    locationSheetTitle: 'Share your location with {name}?',
    locationSheetBody:
      'Approximate shows only your area, to about a kilometre. Exact shows {name} precisely where you are right now.',
    locationApproximate: 'Approximate area',
    locationApproximateAt: 'Approximate: {place}',
    locationExact: 'Exact location',
    locationCard: 'Location',
    locationCardApproximate: 'Approximate location',
    locationOpenInMaps: 'Open in Maps',
    phraseTerm: 'Word or phrase',
    phraseMeaning: 'What it means',
    phraseExample: 'Example (optional)',
    phraseSaved: 'Phrase saved.',
    phraseDeck: 'Saved phrases',
    phraseDeckEmpty: 'Nothing saved here yet.',
    deckExport: 'Export',
    deckExportFailed: 'Could not save that file from here.',
    deckExportCount: {
      one: 'Export {count} phrase',
      other: 'Export {count} phrases',
    },
    deckExportNote: 'One file with every card in this list. It opens in Anki.',
    allPhrasesSub: 'From every conversation, in one list',
    phraseSendNote:
      'It is sent to your chat, so the other person sees it too, and it joins your saved phrases.',
    phraseTermHint: 'The word or phrase you want to keep.',
    phraseMeaningHint: 'In your own words. This is what makes it stick.',
    meetingNote: 'Note (optional)',
    meetingWhenLabel: 'When',
    meetingLength: 'How long',
    meetingPast: 'Pick a time that has not passed.',
    meetingFailed: 'Could not update that meeting.',
    /** Long press on the send button: when the message should go instead of now. */
    scheduleTitle: 'Send later',
    scheduleTheirMorning: 'In their morning ({time} their time)',
    schedulePick: 'Pick a time',
    scheduleConfirm: 'Schedule',
    scheduleFailed: 'Could not schedule that message.',
    scheduleTooMany: {
      one: 'Only {count} message can wait in a conversation at a time.',
      other: 'Up to {count} messages can wait in a conversation at a time.',
    },
    scheduledFor: 'Sends {time}',
    scheduledSending: 'Sending…',
    scheduledNotSent: 'Could not be sent',
    scheduledDismiss: 'Dismiss',
    scheduledCancel: 'Cancel this scheduled message',
    translating: 'Translating…',
    writeMessage: 'Write a message…',
    writeCorrection: 'Write the correction…',
    yourCorrection: 'Your correction',
    correctionFrom: 'Correction from {name}',
    rewardChip: '{amount} · {reason}',
    rewardCorrected: 'you corrected {name}',
    rewardBothWrote: 'you both wrote',
    rewardBothAmount: { one: '+{count} for both', other: '+{count} for both' },
    rewardStreak: { one: '{count}-day streak', other: '{count}-day streak' },
    celebrateStreakBody: {
      one: 'You have practised on LangX {count} day in a row.',
      other: 'You have practised on LangX {count} days in a row.',
    },
    celebrateStreakNote: { one: 'token for reaching it', other: 'tokens for reaching it' },
    rewardAnnounceJoin: '{said}. {next}',
    rewardLabel: { one: '{count} token: {reason}', other: '{count} tokens: {reason}' },
    rewardBothLabel: {
      one: '{count} token each for you and {name}: you both wrote',
      other: '{count} tokens each for you and {name}: you both wrote',
    },
    them: 'them',
    tokensPerMessage: {
      one: '+{count} token / message',
      other: '+{count} tokens / message',
    },
    voiceMessage: 'Voice message',
    voiceNeedsEmptyComposer: 'Send the attachment first — a voice note goes on its own.',
    playbackRate: '{rate}×',
    playbackSpeed: 'Playback speed: {rate}×',
    playVoiceMessage: 'Play voice message',
    pauseVoiceMessage: 'Pause voice message',
    voiceMessageUnavailable: 'This voice message will not play on this device.',
    mediaLockedTitle: 'Not yet',
    mediaLocked: {
      one: 'Photos, voice notes and locations unlock after one more message from them.',
      other: 'Photos, voice notes and locations unlock after {count} more messages from them.',
    },
    speaking: 'Reading aloud…',
    playAgain: 'Play again',
    speakUnavailable: 'Couldn’t read that aloud',
    speakFailed: 'Try again in a moment.',
    romanizing: 'Writing it in Latin letters…',
    romanizeUnavailable: 'Couldn’t show it in Latin letters',
    romanizeFailed: 'Try again in a moment.',
    speakLimit: {
      one: 'You’ve used today’s {count} reading. It resets {window}.',
      other: 'You’ve used today’s {count} readings. They reset {window}.',
    },
    /**
     * When a chat allowance comes back: the rolling window the server counts
     * in (`QUOTA_WINDOW_MS`), in hours. `{window}` in `chat.speakLimit`; a
     * phrase of its own because that sentence is already plural on the readings.
     */
    limitWindow: { one: 'in {count} hour', other: 'in {count} hours' },
    showText: 'Show text',
    transcribing: 'Writing it out…',
    transcriptEmpty: 'No words heard in this note.',
    transcriptUnavailable: 'Couldn’t write that out',
    transcriptFailed: 'Try again in a moment.',
    transcriptLimit: 'You’ve used today’s transcripts. They reset in 24 hours.',
    copied: 'Copied',
    couldNotSend: 'Could not send',
    mediaQuota:
      'You’ve reached today’s limit for photos, videos and voice messages. It is a fair-use limit, the same for everyone, and it frees up again through the day.',
    attachmentFailed: 'That attachment could not be sent. Try again.',
    photosTitle: 'Photos',
    dropToAttach: 'Drop to attach',
    photosPermission: 'LangX needs permission to open your photo library.',
    microphoneTitle: 'Microphone',
    translationUnavailable: 'Translation unavailable',
    translationQuota: 'You’ve reached today’s translation limit. Pro has unlimited translations.',
    /**
     * The ceiling every plan shares, under Pro's unlimited. Says "fair use" and
     * when it resets — `{count}` is the rolling window in hours — and never a
     * plan or a price: it is not followed by the paywall.
     */
    translationFairUse: {
      one: 'You’ve reached the fair-use limit for translations, which is there to stop automated use. It resets within {count} hour.',
      other:
        'You’ve reached the fair-use limit for translations, which is there to stop automated use. It resets within {count} hours.',
    },
    translationFailed: 'Could not translate that message right now.',
    wordTranslationFailed: 'Could not translate that word right now.',
    wordSeePlans: 'See the plans',
    sayHello: 'Say hello to {name}…',
    /** Above a first message's composer when the profile says this hello is free (`freeHello`). */
    newcomerHelloFree: 'New on LangX — this hello won’t count toward your new chats.',
    /** The conversation-starter chips above an empty or quiet thread's composer. */
    topicsShuffle: 'Other topics',
    topicChip: 'Conversation starter: {topic}',
    topics: {
      weekendPlans: 'What do you usually do on weekends?',
      morningRoutine: 'What does a normal morning look like for you?',
      favoriteSeason: 'Which season do you like most where you live?',
      hometown: 'What’s your hometown like?',
      perfectDay: 'What would your perfect day look like?',
      morningOrNight: 'Are you a morning person or a night owl?',
      weatherToday: 'What’s the weather like where you are today?',
      neighborhood: 'What do you like most about where you live now?',
      smallJoy: 'What’s a small thing that made you happy this week?',
      dreamTrip: 'If you could travel anywhere tomorrow, where would you go?',
      bestPlaceVisited: 'What’s the most beautiful place you’ve ever been?',
      visitorMustSee: 'What should a visitor to your city not miss?',
      travelSurprise: 'What surprised you most on a trip abroad?',
      nextTrip: 'Is there a trip you’re looking forward to?',
      travelStyle: 'Do you prefer cities, beaches or mountains?',
      souvenir: 'What’s the best thing you’ve brought home from a trip?',
      comfortFood: 'What do you like to eat after a long day?',
      dishToTry: 'Which dish from your country should I try first?',
      breakfast: 'What’s a typical breakfast where you live?',
      streetFood: 'What’s your favorite street food?',
      signatureDish: 'Is there a dish you cook really well?',
      coffeeOrTea: 'Coffee or tea — and how do you take it?',
      foreignFood: 'Which food from another country do you love?',
      favoriteCelebration: 'What’s your favorite celebration of the year, and how do you spend it?',
      localCustom: 'Is there a custom where you live that surprises visitors?',
      childhoodGame: 'What game did you play most as a kid?',
      favoriteSong: 'Which song in your language should I listen to?',
      greetings: 'How do people usually greet each other where you live?',
      holidayFood: 'What do people eat on holidays where you live?',
      popularSport: 'Which sport do people follow most where you live?',
      childhoodShow: 'Which cartoon or TV show did you grow up with?',
      musicLately: 'What have you been listening to lately?',
      untranslatableWord: 'What’s a word in your language that has no translation?',
      whyLearning: 'What made you start learning a new language?',
      hardestPart: 'What’s the hardest part of learning a language for you?',
      favoriteWord: 'What’s your favorite word in your own language?',
      funnyMistake: 'What’s the funniest mistake you’ve made in another language?',
      localSaying: 'Is there a saying in your language that you love?',
      firstPhrase: 'What was the first phrase you learned in a new language?',
      practiceMethod: 'How do you practice a language outside of conversations?',
      hardestSound: 'Which sound is the hardest for you to pronounce?',
      slang: 'What’s a slang word people your age use all the time?',
      tongueTwister: 'Do you know a tongue twister in your language?',
      everydayWord: 'Can you teach me a word you use every day?',
      freeTime: 'What do you enjoy doing in your free time?',
      recentBook: 'What’s the last book you really enjoyed?',
      filmToRecommend: 'Which film or series would you recommend to me?',
      newSkill: 'Is there something you’d like to learn this year?',
      sportsYouPlay: 'Do you play any sport, or just watch?',
      games: 'Do you play any games — video, board or card?',
      makeThings: 'Do you like making things — drawing, music, crafts?',
      channelToRecommend: 'Is there a podcast or channel you’d recommend?',
      pets: 'Do you have a pet, or would you like one?',
      whatYouDo: 'What do you do for work or study?',
      dreamJob: 'If you could have any job, what would it be?',
      learnedRecently: 'What’s something interesting you learned recently?',
      favoriteSubject: 'What was your favorite subject at school?',
      focusTips: 'What helps you focus when you have a lot to do?',
      favoriteTeam: 'Do you follow a football team? Which one?',
      stayActive: 'How do you like to stay active?',
      favoriteArtist: 'Is there an artist whose work you really love?',
      lastPhoto: 'What’s the last photo you took that you were proud of?',
      localHistory: 'What’s an interesting bit of history from where you live?',
      scienceFact: 'What’s a science fact that never stops amazing you?',
      favoriteApp: 'Which app or gadget could you not live without?',
      natureSpot: 'Where do you go when you want to be out in nature?',
      favoriteAnimal: 'Which animal do you find the most fascinating?',
      localStyle: 'What do people usually wear where you live?',
      businessIdea: 'If you could start any business, what would it be?',
      bestTeacher: 'Who was the best teacher you ever had, and why?',
      superpower: 'If you could have one superpower, what would it be?',
      overnightLanguage:
        'If you could speak one more language perfectly overnight, which would it be?',
      timeTravel: 'If you could visit any moment in history, which would you choose?',
    },
    pinnedMessage: 'Pinned message',
    goToPinned: 'Go to the pinned message',
    /** The v3 pinned strip's line under "Pinned message": its author, then the message. */
    pinnedPreview: '{name}: {text}',
    /** The pinned strip's ✕: a pin belongs to the conversation, so it goes for both. */
    unpinHint: 'Takes the pin off for both of you',
    backToLatest: 'Back to latest',
    jumpToNew: {
      one: 'Jump to {count} new message',
      other: 'Jump to {count} new messages',
    },
    jumpToNewest: 'Jump to the newest message',
    /** Above the first message that was unread when the thread was opened. */
    newMessages: 'New messages',
    replyingToYourself: 'Replying to yourself',
    replyingTo: 'Replying to {name}',
    deleted: 'This message was deleted',
    goToQuoted: 'Go to the quoted message',
    /** A hidden `||spoiler||` in a message, read out before it is tapped open. */
    spoiler: 'Spoiler, tap to reveal',
    deleteTitle: 'Delete message',
    deleteBothSides: 'This cannot be undone.',
    deleteOwnSide: 'It stays on their device.',
    deleteForEveryone: 'Delete for everyone',
    deleteForMe: 'Delete for me',
    actionFailed: 'That did not go through',
    viewProfile: 'View profile',
    media: 'Photos and voice notes',
    allPhrases: 'All saved phrases',
    phraseScopeMine: 'Mine',
    phraseScopeAll: 'Everything',
    allPhrasesEmpty: 'Save a phrase in any conversation and it will show up here.',
    phraseScopePicker: 'Mine, or every card in my conversations',
    phraseFrom: 'From {name}',
  },

  chatMedia: {
    title: 'Media',
    tabVisual: 'Photos & video',
    tabAudio: 'Voice notes',
    emptyVisual: 'Photos and video you send each other will collect here.',
    emptyAudio: 'Voice notes from this chat will collect here.',
    tabPicker: 'Photos and video, or voice notes',
  },

  chatSearch: {
    open: 'Search',
    placeholder: 'Search this chat',
    hint: 'Find a message by any word in it.',
    none: 'No messages with “{term}”.',
  },

  messageMenu: {
    more: 'More…',
    backToFirstPage: 'Back to the first page',
    reactWith: 'React with {emoji}',
    moreReactions: 'More reactions',
    emojiSearch: 'Search emoji',
    emojiNoResults: 'No emoji found',
    emojiGroups: {
      recent: 'Recent',
      smileys: 'Smileys',
      people: 'People',
      nature: 'Animals & nature',
      food: 'Food & drink',
      travel: 'Travel & places',
      activities: 'Activities',
      objects: 'Objects',
      symbols: 'Symbols',
      flags: 'Flags',
    },
  },

  day: {
    today: 'Today',
    yesterday: 'Yesterday',
  },

  starred: {
    lede: 'Only you see your stars. Tap one to open it in its chat.',
    goToChats: 'Go to Chats',
    rowLabel: '{name}: {what}. Open in chat',
    title: 'Starred',
    emptyTitle: 'Nothing starred yet',
    emptyBody: 'Hold a message and choose Star to keep it here.',
  },

  activity: {
    fillInDay: 'Fill in {day}',
    fillInTitle: 'Fill in {day}?',
    fillIt: 'Fill it in',
    filled: 'Day filled in',
    fillFailed: 'Could not fill that day',
    noRepairsTitle: 'No repairs left',
    notEnoughTokensTitle: 'Not enough tokens',
    notEnoughTokensBody: 'Filling a day costs {price}. You have {balance}.',
    /**
     * The *second* number decides the plural — "from 1 to 2 days", "from 6 to
     * 1 day" — so `count` is `after` and `before` is only interpolated.
     */
    streakChange: {
      one: 'Your streak goes from {before} to {count} day.',
      other: 'Your streak goes from {before} to {count} days.',
    },
    noStreakChange: 'It fills the square, but does not change your streak.',
    balanceChange: '{streakLine}\nYour balance goes {before} → {after}.',
    perMonth: {
      one: 'You can fill in {count} day a month.',
      other: 'You can fill in {count} days a month.',
    },
    weeksAgo: { one: '{count} week ago', other: '{count} weeks ago' },
  },

  /**
   * The moderator's own screens. Read by members we picked, in their own
   * language — unlike the operator panel, which is English by design.
   */
  moderation: {
    title: 'Moderation',
    lead: 'Open reports you can decide. The LangX team reviews every decision, with the reason you give.',
    empty: 'No open reports right now. Thank you for looking.',
    aboutPost: 'Post',
    aboutComment: 'Comment',
    aboutReview: 'Review',
    aboutProfile: 'Profile',
    warnedTag: 'Warned',
    reported: 'Reported person',
    details: 'What the reporter wrote',
    noDetails: 'No details given.',
    content: 'What was reported',
    thread: 'Their latest messages',
    fromReported: 'Reported person',
    fromReporter: 'Reporter',
    deleted: 'Deleted',
    files: {
      one: '{count} file',
      other: '{count} files',
    },
    history: 'Before this report',
    earlierWarnings: {
      one: 'Warned {count} time before',
      other: 'Warned {count} times before',
    },
    otherOpen: {
      one: '{count} other open report',
      other: '{count} other open reports',
    },
    suspendedNow: 'Suspended right now',
    hideHeading: 'Hide what was reported',
    hidePost: 'Hide the post',
    unhidePost: 'Show the post again',
    hideComment: 'Hide the comment',
    unhideComment: 'Show the comment again',
    hideReview: 'Hide the review',
    unhideReview: 'Show the review again',
    warnHeading: 'Warn from @langx',
    warnLead:
      'A prepared message in English, sent from @langx and by email. You cannot change the words.',
    sendWarning: 'Send this warning',
    warned: 'Warning sent',
    alreadyWarned: 'This report already has a warning',
    suspendHeading: 'Suspend',
    days: {
      one: '{count} day',
      other: '{count} days',
    },
    note: 'Why? The team reads this',
    notePlaceholder: 'What you saw that breaks the rules',
    noteMin: {
      one: 'At least {count} character',
      other: 'At least {count} characters',
    },
    suspend: {
      one: 'Suspend for {count} day',
      other: 'Suspend for {count} days',
    },
    confirmSuspend: {
      one: 'Suspend them for {count} day?',
      other: 'Suspend them for {count} days?',
    },
    suspended: 'Suspended',
    dismissHeading: 'Nothing wrong here',
    dismiss: 'Dismiss the report',
    confirmDismiss: 'Dismiss this report?',
    dismissed: 'Dismissed',
    done: 'Done',
    gone: 'This report has already been decided.',
    failed: "That didn't work. Try again.",
  },

  report: {
    messageQuestion: 'Why are you reporting this message?',
    profileQuestion: 'Why are you reporting this profile?',
    postQuestion: 'Why are you reporting this post?',
    spam: 'Spam',
    scam: 'Scam or asking for money',
    harassment: 'Harassment',
    hateSpeech: 'Hate speech',
    hateSpeechHint:
      'Attacks based on who someone is, including sexual orientation and gender identity',
    inappropriateContent: 'Inappropriate content',
    fakeProfile: 'Fake profile',
    /** `{count}` is `MINIMUM_AGE`; `reportReasonLabel` passes it to every reason. */
    underage: { one: 'Under {count}', other: 'Under {count}' },
    other: 'Something else',
    details: 'What happened?',
    detailsPlaceholder: 'Optional. Anything that helps us understand.',
    threadNotice:
      'If you have messaged each other, whoever reviews this also sees your latest messages together, up to this report.',
    submit: 'Send report',
    messageSent: 'Reported. Thank you — we look at every one.',
    profileSent: 'Report sent. We will look into it.',
    failed: 'Could not report',
    tooSoon: 'You just sent a report. Wait a couple of minutes before sending another.',
    commentQuestion: 'Why are you reporting this comment?',
    testimonialQuestion: 'Why are you reporting this review?',
  },

  /**
   * The notification centre. Its own namespace rather than a corner of
   * `notifications` above: that one is the settings switches, and three of its
   * keys are words this one also needs.
   */
  inbox: {
    title: 'Notifications',
    bell: 'Notifications',
    unread: 'Unread',
    markAllRead: 'Mark all read',
    emptyTitle: 'Nothing yet',
    emptyBody: 'Follows, comments, corrections, recordings and likes on what you post land here.',
    follow: '{name} followed you',
    postComment: '{name} commented on your post',
    postCorrection: '{name} corrected your sentence',
    pronunciationAnswer: '{name} recorded your sentence',
    like: '{name} liked your post',
    /** `{count}` is how many *others*, so it is never zero. */
    likeOthers: {
      one: '{name} and {count} other liked your post',
      other: '{name} and {count} others liked your post',
    },
    postCommentOthers: {
      one: '{name} and {count} other commented on your post',
      other: '{name} and {count} others commented on your post',
    },
    postCorrectionOthers: {
      one: '{name} and {count} other corrected your sentence',
      other: '{name} and {count} others corrected your sentence',
    },
    pronunciationAnswerOthers: {
      one: '{name} and {count} other recorded your sentence',
      other: '{name} and {count} others recorded your sentence',
    },
    commentReply: '{name} replied to your comment',
    commentReplyOthers: {
      one: '{name} and {count} other replied to your comment',
      other: '{name} and {count} others replied to your comment',
    },
    testimonial: '{name} wrote a review on your profile',
    badgeEarned: 'You earned a new badge',
    walletPool: {
      one: "Yesterday's pool paid you {count} token",
      other: "Yesterday's pool paid you {count} tokens",
    },
    profileVisits: {
      one: '{count} person looked at your profile',
      other: '{count} people looked at your profile',
    },
    /**
     * What a folded row says about the days behind it.
     *
     * Deliberately naming nothing — days for a visit round-up or a pool
     * payout, badges for a badge. One line for three kinds beats three that
     * differ only in a noun nobody reads.
     */
    earlier: {
      one: '+{count} more',
      other: '+{count} more',
    },
  },
  feed: {
    pickTitle: 'No post open',
    pickBody: 'Pick one from the feed and it opens here.',
    topTag: 'Top',
    postLanguage: 'Language to post in',
    posting: 'Posting…',
    correctionSent: 'Correction sent. Thank you.',
    noCorrections: 'No corrections yet',
    corrections: { one: '{count} correction', other: '{count} corrections' },
    topCorrection: 'Top correction ·',
    yourCorrection: 'Your correction',
    sending: 'Sending…',
    sendCorrection: 'Send correction',
    youCorrected: 'You corrected this',
    correctThis: 'Correct this',
    likes: { one: '{count} like', other: '{count} likes' },
    like: 'Like',
    unlike: 'Unlike',
    likedBy: 'Liked by',
    likersEmptyTitle: 'No likes yet',
    likersEmptyBody: 'Be the first to say this helped.',
    recordVoice: 'Record a voice note',
    photoAttached: 'Photo attached',
    videoAttached: 'Video attached',
    voiceAttached: 'Voice note attached',
    photosPermission: 'LangX needs access to your photos and videos to attach one.',
    attachmentFailed: 'The attachment did not upload. Try again.',
    mediaQuota: 'You have reached today’s attachment limit.',
    correctionsEmptyTitle: 'No corrections yet',
    correctionsEmptyBody: 'Be the first to correct this sentence.',
    title: 'Feed',
    post: 'Post',
    comment: 'Comment',
    comments: { one: '{count} comment', other: '{count} comments' },
    addComment: 'Add a comment',
    commentPlaceholder: 'Say something…',
    allComments: 'Comments',
    showMoreComments: 'Show more comments',
    commentsEmptyBody: 'Be the first to say something.',
    answers: {
      one: '{count} recording',
      other: '{count} recordings',
    },
    noAnswers: 'No recordings yet',
    answerThis: 'Record',
    normalTake: 'Normal speed',
    slowTake: 'Said slowly',
    addSlowTake: 'Add a slow take',
    stopRecording: 'Stop',
    recordAgain: 'Record again',
    sendAnswer: 'Send recording',
    answerSent: 'Recording sent. Thank you.',
    youAnswered: 'You recorded this',
    answersEmptyTitle: 'No recordings yet',
    answersEmptyBody: 'Be the first to say it out loud.',
    needRecording: 'Record it once before sending.',
    alreadyCorrected: 'You have already corrected this one.',
    /**
     * Superseded by `notAsking` and the reason keys, and no longer shown by
     * this build. Kept while installed builds that do show it are in use —
     * an unused key is harmless, a missing one in an OTA is not.
     */
    wrongPostKind: 'That post is asking for something else.',
    deletePost: 'Delete post',
    deleteComment: 'Delete comment',
    deleteCorrection: 'Delete correction',
    deleteAnswer: 'Delete recording',
    deleteConfirmTitle: 'Delete this?',
    deletePostConfirmBody:
      'Its corrections, recordings and comments go too. Tokens people earned stay theirs.',
    deleted: 'Deleted.',
    correctionPlaceholder: 'Rewrite the sentence the way you would say it…',
    startFromOriginal: 'Start from the original',
    correctionReward: {
      one: '+{count} token',
      other: '+{count} tokens',
    },
    voiceNote: 'Voice note',
    top: 'Top',
    newPost: '+ Post',
    emptyTitle: 'Nothing here yet',
    emptyBody: 'Share something from your day, or ask for help with a sentence.',
    /**
     * A card's badge: the state of somebody else's post, in the third person.
     * The same English as the composer's chips (`askCorrection` below), and
     * separate keys on purpose — several languages word "this post needs" and
     * "I need" differently. Chat's `askBadge*` are a third pair.
     */
    badgeCorrection: 'Correction needed',
    badgePronunciation: 'Pronunciation needed',
    /** A screen-reader hint on a card's words, which open the post. */
    openPost: 'Opens the post',
    viewPost: 'View post',
    notAsking: 'This post isn’t asking for that.',
    needsText: 'Asking for help needs the sentence you are asking about.',
    askNeedsLearning: 'Asking for help works in a language you’re learning — pick one above.',
    needsSomething: 'Write something, or add a photo or a video.',
    languageNotYours: 'You can post in a language you speak or are learning.',
    postLimit: 'You have posted a lot today. Try again tomorrow.',
    postFailed: 'Couldn’t post that — try again shortly.',
    correctionsTitle: 'Corrections',
    recordingsTitle: 'Recordings',
    reply: 'Reply',
    replyingTo: 'Replying to {name}',
    cancelReply: 'Cancel reply',
    commentRemoved: 'Comment removed',
    reportComment: 'Report comment',
    commentOptions: 'Comment options',
    /** The replies a thread is not showing yet; never zero when it is drawn. */
    viewReplies: { one: 'View {count} more reply', other: 'View {count} more replies' },
    composeTitle: 'New post',
    captionPlaceholder: 'Say something in {language}…',
    postedPlain: 'Posted.',
    postedPronunciation: 'Posted. Somebody will say it for you.',
    postedBoth: 'Posted. Somebody will correct it and say it for you.',
    askPronunciationHint: 'Somebody native will record it for you, at normal speed and slowly.',
    askSectionTitle: 'Ask for help (optional)',
    /** The composer's chips: first-person intent. See `badgeCorrection`. */
    askCorrection: 'Correction needed',
    askPronunciation: 'Pronunciation needed',
    addMedia: 'Add a photo or video',
    postLanguageRequired:
      'Add a language you speak or are learning to your profile, and you can post in it.',
    postedCorrection: 'Posted. Somebody will correct it.',
    askCorrectionHint:
      'Somebody native will fix it — usually within the hour. Corrections are unlimited on every plan.',
    /** v3's Posts cards (`flags.v3Home`): the chip saying which of the two a card is. */
    askChip: 'Ask',
    momentChip: 'Moment',
    askNatural: 'Is this natural?',
    askPronounce: 'How do you pronounce this?',
    /** An ask's one big button: the correction box, or the post when it asks for a recording. */
    helpName: 'Help {name}',
  },

  modApplication: {
    title: 'Become a moderator',
    intro:
      'A few questions so we can get to know you. We read every application ourselves, and we write back either way.',
    questions: {
      why: 'Why do you want to be a moderator?',
      experience: 'Have you moderated a community before? Tell us about it.',
      situation: 'Someone reports a member for rude messages. What would you do first?',
      time: 'How much time could you give to it each week?',
    },
    tooShort: {
      one: 'A little more — at least one character.',
      other: 'A little more — at least {count} characters.',
    },
    send: 'Send application',
    sending: 'Sending…',
    sent: 'Application sent. We’ll write back.',
    notEligible: 'You can’t apply from this account right now.',
    failed: 'That didn’t go. Try again in a moment.',
  },
  profile: {
    proBadge: 'Pro member',
    modBadge: 'Moderator',
    /** The sheet behind the PRO badge on somebody's profile. */
    proSheetTitle: 'What’s {plan}?',
    proSheetBody: '{name} has {plan}. Here’s what it adds to the free plan:',
    modSheetTitle: 'What’s a moderator?',
    modSheetBody:
      '{name} is a moderator — a member who helps keep LangX kind. Here’s what they do:',
    modSheetReportsTitle: 'Review reports',
    modSheetReportsBody: 'They read what members report and decide what happens next.',
    modSheetSuspendTitle: 'Warn and suspend',
    modSheetSuspendBody: {
      one: 'A warning, or a pause of up to {count} day.',
      other: 'A warning, or a pause of up to {count} days.',
    },
    modSheetHideTitle: 'Hide posts and comments',
    modSheetHideBody: 'Anything that breaks the community rules.',
    modSheetReviewed: 'Every decision a moderator makes is reviewed by the LangX team.',
    modSheetApply: 'Want to become a mod?',
    modSheetRequirement: {
      one: 'Applying takes a {count}-day streak.',
      other: 'Applying takes a {count}-day streak.',
    },
    modSheetStreakNow: {
      one: 'You’re on day {count}.',
      other: 'You’re on day {count}.',
    },
    modSheetSent: 'Your application is in — we’ll write back.',
    modSheetYours: 'You’re a moderator too.',
    /** Screen-reader label for the tick beside @langx and @copilot. */
    official: 'Official account',
    suspendedTag: 'Suspended',
    deletedTag: 'Account deleted',
    previewTitle: 'Preview',
    previewNote:
      'This is your profile as other people see it — your privacy settings are already applied.',
    teaches: 'Teaches',
    learns: 'Learns',
    openChat: 'Open your chat',
    follow: 'Follow',
    following: 'Following',
    followers: { one: '{count} follower', other: '{count} followers' },
    followingCount: { one: '{count} following', other: '{count} following' },
    followersTitle: 'Followers',
    /**
     * The third stat tile, where the badge count used to be. A percentile
     * rather than "#41,205": a rank is only worth reading at the very top of a
     * board, and a percentile stays legible as the app grows.
     *
     * The number alone, with `rankLabel` under it — the tile is the same shape
     * as the two beside it, and "Top" was a word doing the work the small
     * print already does. It stays a key rather than becoming `${n}%` in the
     * component because Turkish writes the sign first: %12, not 12%.
     */
    rankLabel: 'This week',
    rankValue: '{percent}%',
    badgeStrip: { one: '{count} badge earned', other: '{count} badges earned' },
    followingTitle: 'Following',
    followersEmptyTitle: 'No followers yet',
    followersEmptyBody: 'Corrections are how people find each other here.',
    followingEmptyTitle: 'Not following anyone yet',
    followingEmptyBody: 'Follow someone and their posts appear in your feed.',
    followFailed: 'That did not work. Try again.',
    notFound: 'Profile not found.',
    interests: 'Interests',
    sendMessage: 'Send a message',
    newChatsRefused: '{name} isn’t taking new chats right now.',
    sendFailed: 'Could not send the message.',
    blockConfirm: 'Block {name}? Neither of you will appear in the other’s lists.',
    blocked: '{name} is blocked.',
    people: 'People',
    dayStreak: { one: '{count} day streak', other: '{count} day streak' },
  },

  me: {
    languages: 'Languages',
    viewersTitle: 'Who viewed your profile',
    viewersLocked: {
      one: '{count} person looked — see who with {plan}',
      other: '{count} people looked — see who with {plan}',
    },
    viewersCount: { one: '{count} person', other: '{count} people' },
    proTitle: '✦ Go further',
    proBody: 'Unlimited new chats, advanced filters, who viewed you, incognito, nearby and more.',
    newChatsLeft: 'New chats left today:',
    editProfile: 'Edit profile',
    settings: 'Settings',
    scan: 'Scan a code',
    corrections: 'Corrections',
    wallet: 'Wallet',
    previewProfile: 'Preview my profile',
    previewProfileBody: 'See your profile the way other people do',
    shareProfile: 'Share my profile',
    shareMessage: 'Practise languages with me on LangX: {url}',
    badges: 'Badges',
    invite: 'Invite a friend',
    inviteBody: 'Earn tokens when they have a real conversation on LangX',
    dayStreak: 'Day streak',
    followsTitle: 'Followers and following',
    nextBadge: 'Next: {label}',
    hiddenFromOthers: 'Hidden from others',
    /*
     * The redesign's Me tab, behind `flags.v3Home`. The labels under its three
     * numbers are plurals with no `{count}` in them: the figure is drawn above
     * the word, and the word still has to agree with it.
     */
    languagesLine: '{speaks} · learning {learns}',
    newHere: 'New here',
    correctionsGiven: { one: 'Correction given', other: 'Corrections given' },
    posts: { one: 'Post', other: 'Posts' },
    cardsReviewed: { one: 'Card reviewed', other: 'Cards reviewed' },
    streakTitle: 'Your streak',
    streakLongest: { one: 'Longest {count} day', other: 'Longest {count} days' },
    freezesBanked: { one: '{count} freeze banked', other: '{count} freezes banked' },
    nextBadgeKicker: 'Next badge',
    nextBadgeProgress: '{current} of {total}',
    /** A new account's checklist, in place of numbers it does not have yet. */
    firstWeekTitle: 'Your first week',
    firstWeekBody: { one: '{count} small step to go', other: '{count} small steps to go' },
    firstWeekRing: '{done}/{total}',
    firstHello: 'Say hello to someone',
    firstHelloBody: 'Find a partner in People',
    firstHelloDone: 'Done · you said hello to {name}',
    firstCorrection: 'Get your first correction',
    firstCorrectionBody: 'Tap + in a chat and ask to be corrected',
    firstEcho: 'Add an Echo card',
    firstEchoBody: 'Keep a line from any chat',
    firstWeekFoot: 'Your streak, numbers and badges show up here as they start.',
  },

  /**
   * "How LangX works", behind the link at the foot of the Me tab. Each topic
   * describes what the app does today, and the rules are
   * `docs/community-guidelines.md`'s list — change one, change the other.
   */
  howItWorks: {
    title: 'How LangX works',
    featuresSection: 'Learning features',
    gotIt: 'Got it',
    whatTitle: 'What is LangX',
    whatBody:
      'A place to practise a language with the people who speak it. Everyone you are matched with is native in a language you are learning and is learning one you speak — you teach yours, they teach theirs, and both of you get better.',
    whatBody2:
      'Nobody here is a paid teacher. Everybody is learning something, and everybody is the expert in their own language.',
    helpTitle: 'How to help your partner learn',
    helpBody: 'A good partner is not a perfect one — just someone who makes it easy to keep going.',
    helpTakeTurns: 'Take turns: some of the time in their language, some in yours.',
    helpCorrect: 'Correct one or two things at a time, not every mistake in a message.',
    helpSimple: 'Write simply, and slow down when they ask you to.',
    helpQuestions: 'Ask questions. A reply is easier to write than a first message.',
    helpPatient: 'Be patient. You are learning too.',
    rulesTitle: 'Unacceptable behaviour',
    rulesLead:
      'LangX is for practising a language. Any of these can get an account suspended or removed for good.',
    rulesHarassment: 'Harassment, or keeping on after someone has stopped replying',
    rulesHate: 'Hate speech and slurs',
    rulesSexual: 'Sexual content and unwanted advances — LangX is not a dating app',
    rulesMinors: 'Anything that sexualises a minor',
    rulesImpersonation: 'Pretending to be someone else, or lying about your age',
    rulesPrivate: 'Posting someone else’s private information',
    rulesSpam: 'Spam, scams, advertising, and asking for money',
    rulesTopics:
      'Politics and religion are not off limits — a language is not much use if you can only talk about the weather. Hostility towards a person is.',
    rulesBlock:
      'Blocking works at once, and the other person is not told. Reporting sends it to us.',
    rulesAccept: 'I understand',
    rulesRead: 'Read the full guidelines',
    holdTitle: 'Hold a message',
    holdBody:
      'Press and hold any message to see what you can do with it. Reply, correct, translate, copy, or keep it in Echo — what is offered depends on the message and who sent it.',
    correctTitle: 'Correct and be corrected',
    correctBody:
      'Hold your partner’s message and choose Correct. Fix what is wrong and send it: they see exactly what changed. Corrections are unlimited on every plan.',
    translateTitle: 'Translate a message',
    translateBody:
      'Hold a message and choose Translate. The translation appears under it, in your own language, without leaving the chat. If you speak more than one, pick which in Settings.',
    voiceTitle: 'Voice notes',
    voiceBody:
      'Tap the microphone to record. Play it back before you send it — hearing a word is half of learning it.',
    echoTitle: 'Keep it in Echo',
    echoBody:
      'Hold a message and choose Add to Echo. The sentence comes back in the Echo tab just before you would forget it, until you know it.',
    feedTitle: 'The Feed',
    feedBody:
      'Share a photo, a video or a sentence. Want help with it? Tick Correction needed or Pronunciation needed and someone native will answer. Then do the same for somebody else.',
    streakTitle: 'Streaks and tokens',
    streakBody:
      'Opening LangX each day keeps your streak alive. Talking and teaching earn tokens, which you can spend on a streak freeze or a new look for your profile.',
    discoverTitle: 'Find a partner',
    discoverBody:
      'Everyone in Discover speaks a language you are learning and is learning one you speak. For you is matched to your languages, Active is who has just been around, Nearby uses your location once you share it, and New is who has just joined. Open a profile and say hello — that is how almost every exchange here begins.',
    plusTitle: 'The + button',
    plusBody:
      'Tap + beside the message box. As well as photos and voice notes, you can ask to be corrected, ask how something is said and get a voice note back, save a phrase with what it means, propose a time to talk, or send a quiz with one right answer.',
    sendTranslationTitle: 'Write in their language',
    sendTranslationBody:
      'Tap + and choose to also send in your partner’s language. Write in yours and both go, so they read you without guessing. This one comes with {plan}.',
  },

  editProfile: {
    countryUnknown: 'Not set',
    countryHint: 'From your connection',
    title: 'Edit profile',
    displayName: 'Display name',
    aboutYou: 'About you',
    languageWithLevel: '{language} · {level}',
    aboutYouPlaceholder: 'What do you like talking about?',
    country: 'Country',
    gender: 'Gender',
    genderOnce: {
      one: 'You can change this once a day.',
      other: 'You can change this once every {count} days.',
    },
    genderCooldown: 'You can change this again on {date}.',
    usernameEvery: {
      one: 'You can change this once a day.',
      other: 'You can change this once every {count} days.',
    },
    usernameCooldown: 'You can change this again on {date}.',
    pronouns: 'Pronouns',
    pronounsPlaceholder: 'she/her, they/them, o…',
    pronounsHint: 'Optional, and shown on your profile. Write them however your language does.',
    genderConfirmTitle: 'Set your gender?',
    genderConfirmBody: {
      one: 'Your profile will say {gender}. You can change it again in {count} day.',
      other: 'Your profile will say {gender}. You can change it again in {count} days.',
    },
    languages: 'Languages',
    holdPhotoHint:
      'Hold a photo and drag it to change the order. Let go without moving it to remove it.',
    photoPosition: 'Photo {position} of {count}',
    movePhotoEarlier: 'Move earlier',
    movePhotoLater: 'Move later',
    photoOrderFailed: 'Could not save the new photo order.',
    removePhotoTitle: 'Remove photo',
    removePhotoBody: 'Remove this photo from your profile?',
    photoPreparing: 'Preparing photo…',
    photoUploading: 'Uploading photo, {percent}%',
    photoRetry: 'That photo didn’t upload. Tap to try again, or press and hold to remove it.',
    photoRetryShort: 'Retry',
    photoLimit: { one: 'You can add {count} photo.', other: 'You can add up to {count} photos.' },
    photosTrimmed: {
      one: 'Your gallery holds {count} photo, so not all of those were added.',
      other: 'Your gallery holds {count} photos, so not all of those were added.',
    },
    photoUpdated: 'Photo updated.',
    saved: 'Profile saved.',
    saveFailed: 'Could not save your profile.',
    storageUnconfigured: 'Photo storage is not configured on this server yet.',
    uploadRetry: 'Could not upload that image. Try again.',
    interestsUpTo: 'Interests · up to {max}',
  },

  /**
   * The languages screen. Its own block rather than more of `editProfile`,
   * because it is its own screen — and because every sentence here exists to
   * answer a control that would otherwise dim without a word.
   */
  languages: {
    title: 'Your languages',
    nativeSection: 'Native',
    nativeBody: 'The languages you grew up with. People learning them find you this way.',
    learningSection: 'Learning',
    learningBody: 'What you are learning. The first one leads your profile.',
    addNative: 'Add a native language',
    addLearning: 'Add a language you are learning',
    pickNativeTitle: 'Native language',
    pickLearningTitle: 'Language you are learning',
    replaceTitle: 'Change {language}',
    replaceBody: 'Pick the language that takes its place.',
    startsAtNew: 'It starts at the first level. You can change that afterwards.',
    alreadyInList: 'You already have {language}.',
    overlapRefused: 'A language cannot be both native and one you are learning.',
    moveUp: 'Move {language} up',
    moveDown: 'Move {language} down',
    reorder: 'Reorder {language}',
    removeTitle: 'Remove {language}?',
    removeBody: 'It comes off your profile straight away.',
    lastNative: 'You need at least one native language. Change this one rather than removing it.',
    lastLearning:
      'You need at least one language you are learning. Change this one rather than removing it.',
    capReached: {
      one: 'Your plan holds {count} language in this list.',
      other: 'Your plan holds {count} languages in this list.',
    },
    capReachedShort: {
      one: 'Your plan holds {count} language.',
      other: 'Your plan holds {count} languages.',
    },
    capUpgrade: {
      one: '{plan} holds {count} language.',
      other: '{plan} holds {count} languages.',
    },
    capOverGrandfathered:
      'You already have more than your plan holds. You can change these or remove them, but not add another.',
    changeHint: 'Tap a language to change it.',
    allLanguages: 'All languages, A to Z',
    levelGroup: 'Your {language} level',
    /**
     * Under a language added during a gift of Pro that has ended: still on the
     * profile, not searched with in Discover until Pro is back.
     */
    pausedNote: 'Paused in Discover on the free plan. It counts again with Pro.',
    saveFailed: 'That did not save. Nothing changed.',
  },

  legal: {
    community: 'Community guidelines',
    privacy: 'Privacy policy',
    terms: 'Terms & conditions',
    cookies: 'Cookie policy',
    dataDeletion: 'Delete my data',
    security: 'Security',
    /** Under the v3 list: every row leaves the app. */
    opensInBrowser: 'Each one opens in the browser.',
  },
  /**
   * The words every product page shares — Venus, Copilot, LangX Token and
   * Transparency (`components/product/`). A page's own words are in its own
   * namespace; only what all four say the same way is here.
   */
  productPage: {
    /** The heading over the questions at the foot of every product page. */
    questions: 'Questions and answers',
    /** Read before each step of a page's how-to, so the step is heard as one item. */
    step: 'Step {step} of {total}',
    /** Said after a page's link out to the product's own site. */
    opensInBrowser: 'Opens in your browser',
  },
  feedback: {
    bugTitle: 'Report a bug',
    featureTitle: 'Request a feature',
    bugRowBody: 'Something broken? Tell us, and earn tokens for it.',
    featureRowBody: 'Something missing? Tell us what you would use.',
    bugIntro:
      'Tell us what happened, what you expected instead, and how to make it happen again. The more exactly you describe it, the sooner it is fixed.',
    featureIntro:
      'Tell us what you would like to be able to do, and what you would use it for. Why it matters to you is the part that decides what gets built.',
    reward:
      'If we confirm it, you earn tokens for it — how many depends on how much it turns out to be worth.',
    bugPlaceholder: 'What happened, and what you expected…',
    featurePlaceholder: 'What you would like, and what you would use it for…',
    hint: 'A screenshot or a screen recording helps more than anything else. We answer by email, and what you write may be opened as a public issue on GitHub — without your name on it.',
    send: 'Send',
    sending: 'Sending…',
    sent: 'Thank you. We read every one of these and answer by email.',
    failed: 'That did not send. Try again in a moment.',
    tooMany: 'You have sent a few of these already. Try again in an hour.',
    tooShort: {
      one: 'A little more — at least one character.',
      other: 'A little more — at least {count} characters.',
    },
  },
  kitchen: {
    title: 'Our Kitchen',
    intro: 'Where LangX is made, and everyone who makes it.',
    dataCredit: 'Place names from GeoNames, licensed under CC BY 4.0.',
    footer: 'Built in the open, by the people who use it.',
    contributors: 'Contributors',
    fundamentals: 'Everyone who has contributed',
    backers: 'Our backers',
    support: 'Support us',
    joinDiscord: 'Join us on Discord',
    patron: 'Be a patron',
    sponsor: 'Sponsor us on GitHub',
    followX: 'Follow us on X',
    token: 'LangX Token',
    tokenWebsite: 'Token website',
    litepaper: 'Litepaper',
    about: 'About us',
    website: 'Website',
    insights: 'Insights',
    backlog: 'Backlog',
    releases: 'Release notes',
    issues: 'Issues',
    contributing: 'Contributing',
    status: 'Status page',
    social: 'Social',
    blog: 'Blog',
    licenses: 'Licenses',
    codeOfConduct: 'Code of conduct',
    moreContributors: '+{count}',
  },
  /**
   * The Transparency page (`screens/TransparencyScreenV3.tsx`): the project's
   * code, and the public numbers of `GET /public/stats` and nothing else.
   * Every sentence was checked against the code, and each number is named
   * for exactly what it counts (`publicStatsSchema`). A correction made in a
   * chat is a message, so "corrections" here are the feed's alone; a streak
   * is only reset once it is three days stale, so the streak count is "on a
   * streak", never "today". "End-to-end encrypted" appears once, in the
   * question that answers it with a plain no (`transparencyWords.test.ts`).
   */
  transparency: {
    page: {
      title: 'Transparency',
      tagline: 'LangX is made in the open: the code is public, and so are the numbers.',
      factOpenSource: 'Open source',
      factOpenNumbers: 'Open numbers',
      factTotals: 'Totals only',
      /** The hero's note: from when the server counted, not from when the answer arrived. */
      countedNow: 'Counted just now',
      countedMinutes: { one: 'Counted {count} minute ago', other: 'Counted {count} minutes ago' },
      countedHours: { one: 'Counted {count} hour ago', other: 'Counted {count} hours ago' },
      countedDays: { one: 'Counted {count} day ago', other: 'Counted {count} days ago' },
      openTitle: 'Open source',
      openIntro:
        'The app, the server and the code that counts these numbers are one public repository, under the BSD-3 licence.',
      readCode: 'Read the code',
      contribute: 'Contribute',
      numbersTitle: 'The numbers',
      /** `{count}` is `PUBLIC_STATS_TTL_MS` in minutes. */
      numbersIntro: {
        one: 'Counted from LangX’s own database, at most once every {count} minute.',
        other: 'Counted from LangX’s own database, at most once every {count} minutes.',
      },
      /** One total read as one item: its name, the number, then what it counts. */
      totalA11y: '{label}: {amount}. {hint}',
      members: 'Members',
      membersHint: 'Accounts that exist now. Guests and accounts being deleted are not counted.',
      messages: 'Messages',
      messagesHint: 'Sent in chats, corrections made in a chat included. Calls are not counted.',
      corrections: 'Post corrections',
      correctionsHint: 'Corrections written on feed posts.',
      languages: 'Languages',
      languagesHint: 'Different languages members are learning.',
      daysTitle: { one: 'The last {count} day', other: 'The last {count} days' },
      /** The switch's name for a screen reader. */
      daysPick: 'Number to show',
      /** The switch's three segments, a third of a phone each; the line under it names each in full. */
      dayMembers: 'Members',
      dayMessages: 'Messages',
      dayCorrections: 'Corrections',
      sumMembers: { one: '{amount} new member', other: '{amount} new members' },
      sumMessages: { one: '{amount} message', other: '{amount} messages' },
      sumCorrections: { one: '{amount} post correction', other: '{amount} post corrections' },
      /** The chart for a screen reader. `{total}` is one of the three lines above. */
      chartA11y: {
        one: '{total} over the last {count} day, one column a day',
        other: '{total} over the last {count} days, one column a day',
      },
      daysCaption: 'One column a day, by UTC day. The last is today so far.',
      languagesTitle: 'Languages',
      learning: 'Most learned',
      native: 'Most spoken natively',
      languageRow: { one: '{language}: {amount} member', other: '{language}: {amount} members' },
      noLanguages: 'No languages listed yet.',
      streaksTitle: 'Streaks',
      longest: 'Longest streak',
      longestBody: 'The longest that anyone with an account today has had.',
      longestValue: { one: '{amount} day', other: '{amount} days' },
      active: 'On a streak',
      activeBody: 'Members whose streak has not ended yet — not only those who came today.',
      activeValue: { one: '{amount} member', other: '{amount} members' },
      /** Venus's row under the streaks, one line for each side of `flags.venusStories`. */
      venusBody: 'LangX’s cat has a short video for your streak days.',
      venusBodySoon: 'LangX’s cat is getting short videos for your streak days.',
      trustTitle: 'Your data and your safety',
      auditTitle: 'The rules are in the code',
      auditBody:
        'Limits, plan checks and token rules can all be read, and each one is enforced on the server — knowing a rule does not get anyone around it.',
      dataTitle: 'Your data is yours',
      /** `{count}` is `ACCOUNT_DELETION_GRACE_DAYS`. */
      dataBody: {
        one: 'Export everything the app holds about you, or delete your account: it is gone for good {count} day later.',
        other:
          'Export everything the app holds about you, or delete your account: it is gone for good {count} days later.',
      },
      boundedTitle: 'This page has limits',
      boundedBody: 'Totals and days only, never a person. The smallest group is a whole language.',
      securityTitle: 'Found a hole?',
      securityBody: 'Report it privately, not in a public issue. You hear back within a week.',
      securityLink: 'Security policy',
      supportTitle: 'Support LangX',
      /**
       * The rating row's words. Store rules: ask for a rating and a few words,
       * never for a number of stars, and offer nothing for it.
       */
      rateTitle: 'Rate and review LangX',
      rateBody: 'A rating and a few words from you help others find us.',
      /** The button, beside five drawn stars: the verb alone, since the title names LangX. */
      rateAction: 'Rate',
      proTitle: 'Go Pro',
      proBody: 'Pro is what pays for the servers and keeps LangX going.',
      proTitleMember: 'You are on Pro',
      proBodyMember: 'Thank you. Pro is what pays for the servers and keeps LangX going.',
      qReal: 'Are the numbers real?',
      aReal:
        'Yes. They are counted from LangX’s own database by code anyone can read — the same code that answers this page. Nobody types them in, and none of them is rounded.',
      qRevenue: 'Why is there no revenue here?',
      aRevenue:
        'Because a number that has been published cannot be taken back. Revenue, subscriptions, conversion, retention and where members come from would hand our plans to anyone who asked, so they are never on this page.',
      qGuests: 'Are guests counted?',
      aGuests:
        'No. A guest is someone looking around without an account, and counting them would inflate every number. Members, languages and streaks count only accounts that exist now — no guests, and no account waiting to be deleted.',
      qUpdates: 'How often does it update?',
      /** `{count}` is `PUBLIC_STATS_TTL_MS` in minutes. */
      aUpdates: {
        one: 'At most once every {count} minute: the numbers are counted again on the first visit after that, not on a clock. A copy kept on the way to you can be as old again, which is why the top of the page says when they were counted.',
        other:
          'At most once every {count} minutes: the numbers are counted again on the first visit after that, not on a clock. A copy kept on the way to you can be as old again, which is why the top of the page says when they were counted.',
      },
      qMine: 'Is my data on this page?',
      aMine:
        'Only inside the totals. You are one of the members, and one in each language you list, but the page holds no names, no profiles and no messages, and its smallest group is a whole language — nothing on it narrows down to you.',
      qOpen: 'Is LangX really open source?',
      aOpen:
        'Yes. The app, the server and the code behind this page are in one public repository under the BSD-3 licence: anyone can read it, run their own copy and build on it, as long as the licence’s notice goes with it.',
      qSafe: 'If the code is public, is it safe?',
      aSafe:
        'Public code is not the weak point, because nothing depends on it being secret. Every limit and permission is checked on the server, so reading how it works does not get anyone around it, and no password or key is ever in the code.',
      /** The one place the phrase may appear: the question, answered with a plain no. */
      qE2E: 'Are my messages end-to-end encrypted?',
      aE2E: 'No. Messages are kept on LangX’s servers in a form LangX can read: when a conversation is reported, moderators read the messages that led up to it. What protects them is that only the two people in a conversation can open it — the server checks that on every request and every live update, and again after a block — and that everything between the app and the server travels over HTTPS.',
      qExport: 'Can I export or delete my data?',
      /** `{settings}` › `{account}` is where both are. `{count}` is `ACCOUNT_DELETION_GRACE_DAYS`. */
      aExport: {
        one: 'Yes, both, in {settings} › {account}. {exportData} gives you one file with everything the app holds about you. {deleteAccount}, once you confirm it, hides your account at once and removes it for good after {count} day; signing back in before then cancels it. Messages you sent stay in the other person’s chat, with their words removed.',
        other:
          'Yes, both, in {settings} › {account}. {exportData} gives you one file with everything the app holds about you. {deleteAccount}, once you confirm it, hides your account at once and removes it for good after {count} days; signing back in before then cancels it. Messages you sent stay in the other person’s chat, with their words removed.',
      },
      qContribute: 'How do I contribute?',
      /** `{contribute}` and `{issues}` are the names of the two rows above. */
      aContribute:
        'Start with {contribute}, above: it shows how to run LangX on your own computer and what a change needs before you send it. {issues} lists what is open.',
      qSupport: 'How can I support LangX?',
      aSupport:
        'Going Pro helps most: the subscription is what pays for the servers and keeps LangX going. You can also sponsor us on GitHub, become a patron, or join us on Discord — the links are above.',
      qVulnerability: 'I found a vulnerability. What do I do?',
      /** `{policy}` is the name of the row above that opens the security policy. */
      aVulnerability:
        'Thank you. Report it privately by email, not in a public issue — {policy}, above, has the address. You hear back within a week, and a report that is accepted is fixed in the next security update.',
      /** The link out to the web page that draws the same numbers. */
      linkTitle: 'The same numbers, on the web',
    },
  },
  streak: {
    title: 'Your streak',
    historyBody: 'Every day of the last two months, and what counted',
    leaderboardBody: 'Who has the longest run right now, and ever',
    /** The streak page's row into LangX Token's page, beside History, Leaderboard and Venus. */
    tokenBody: 'Tokens your milestones earn, and how to spend them',
    protectTitle: 'Protect your streak',
    protectBody: {
      one: 'A freeze covers the next day you miss. A day already missed can be bought back on the map above, up to {count} day after you miss it.',
      other:
        'A freeze covers the next day you miss. A day already missed can be bought back on the map above, up to {count} days after you miss it.',
    },
    longest: 'Longest',
    missed: 'Missed',
    bought: 'Filled in with tokens',
    openedOnly: 'Opened the app',
    checkedInUnknownTime: 'Checked in',
    checkedInAt: {
      one: 'Checked in at {time} · {count} action',
      other: 'Checked in at {time} · {count} actions',
    },
    emptyTitle: 'Nothing here yet',
    emptyBody: 'Send a message or write a correction, and today becomes your first day.',
    legendMissed: 'Missed · tap to fill in',
    /** Two partners who have both written, day after day: the pair flame's words. */
    daysTogether: { one: '{count} day together', other: '{count} days together' },
    /*
     * The redesign's streak screen, behind `flags.v3Home`. Its rows reuse
     * `tokens.history`, `leaderboard.streakTitle` and the two bodies above, a
     * rung's title is `format.days`, and a reached rung says `common.done`.
     * The number itself is drawn beside `heroUnit`, so the unit is a plural.
     */
    heroUnit: { one: 'day streak', other: 'day streak' },
    heroLongest: { one: 'Longest {count}', other: 'Longest {count}' },
    weekA11y: { one: 'This week: {count} day done', other: 'This week: {count} days done' },
    freezes: 'Freezes: {banked} of {max}',
    freezeBody: 'A freeze covers the next day you miss.',
    freezesFull: 'Your bank is full. One is used the next time you miss a day.',
    /** The freeze's button; `{amount}` is the number and the token icon, `protectA11y` says it. */
    protectShort: 'Protect · {amount}',
    protectA11y: {
      one: 'Buy a streak freeze for {count} token',
      other: 'Buy a streak freeze for {count} tokens',
    },
    freezeShort: { one: 'You have {count} token.', other: 'You have {count} tokens.' },
    repairTitle: '{day} · Missed',
    repairBody: {
      one: 'Buy it back and your streak is {count} day again.',
      other: 'Buy it back and your streak is {count} days again.',
    },
    repairButton: {
      one: 'Buy a day back · {count} token',
      other: 'Buy a day back · {count} tokens',
    },
    /** `repairButton` with the token icon in `{amount}` instead of the word. */
    repairShort: 'Buy a day back · {amount}',
    milestones: 'Milestones',
    rungTokens: '+{amount}',
    rungWeeksOfPro: {
      one: '+{amount} and a week of Pro',
      other: '+{amount} and {count} weeks of Pro',
    },
    rungMonthsOfPro: {
      one: '+{amount} and a month of Pro',
      other: '+{amount} and {count} months of Pro',
    },
    rungToGo: { one: '{count} to go', other: '{count} to go' },
    rungProgress: { one: '{done} of {count} day', other: '{done} of {count} days' },
    noStreakTitle: 'No streak yet',
    noStreakBody: 'A day counts when you open LangX or practise. Today can be day one.',
    /*
     * The redesign's streak history (`StreakHistoryScreenV3`). Its legend
     * reuses `checkedInUnknownTime`, `openedOnly`, `bought` and `missed`, so a
     * square and the row under it say the same words. A screen reader hears
     * the map as its four legend lines with their counts, not square by square.
     */
    dayByDay: 'Day by day',
    mapA11y: {
      one: 'Activity map, the last {count} day',
      other: 'Activity map, the last {count} days',
    },
    legendA11y: '{state}: {days}',
  },
  settings: {
    scanBody: 'Sign in on a computer, or open a friend’s profile',
    subscriptionBody: 'Your plan, renewal and how to manage it',
    shareSection: 'Share & invite',
    shareBody: 'Your profile link, QR code and referral invite',
    privacyBody: 'Who can find you, and what they see',
    notificationsBody: 'What reaches you, by push and by email',
    /** Headings over the groups on the v3 Privacy and Notifications pages (`flags.v3Home`). */
    findYouHeading: 'Who can find you',
    whatTheySeeHeading: 'What they see',
    callsLocationHeading: 'Calls and location',
    whatReachesYouHeading: 'What reaches you',
    appearanceSection: 'Appearance',
    appearanceBody: 'Theme, app icon, language and tips',
    accountBody: 'How you sign in, devices, blocked people, your data',
    signInMethods: 'Sign-in methods',
    signInMethodsBody: 'How you get into your account',
    signInIdentifiers: 'You can sign in with either of these:',
    signInPasswordTitle: 'Password',
    signInPasswordSet: 'Set',
    signInPasswordNotSet: 'Not set',
    signInSetPassword: 'Set a password',
    signInSetPasswordBody: 'So you can get in without Google or Apple.',
    signInSetPasswordSaved: 'Password set.',
    signInSetPasswordFailed: 'Could not set your password. Try again.',
    signInPasswordAlready: 'This account already has a password.',
    username: 'Username',
    usernameBody: { one: 'Change it once a day', other: 'Change it once every {count} days' },
    usernameTitle: 'Change your username',
    usernameIntro: 'You are @{handle}. Pick the username you want instead.',
    usernameIntroV1:
      'When you joined the old LangX it named you @{handle}. You never picked that, so you can pick one now.',
    usernameHint: 'Letters, numbers and underscores. This is how people find you.',
    usernameEvery: {
      one: 'You can change this once a day. Links and QR codes with your old username keep working until you change it again.',
      other:
        'You can change this once every {count} days. Links and QR codes with your old username keep working until you change it again.',
    },
    usernameSave: 'Change username',
    usernameSaved: 'You are @{handle} now.',
    usernameFailed: 'Could not change your username. Try again.',
    usernameReserved: '@{handle} belongs to another account from the old LangX.',
    usernameCooldown: 'You are @{handle}. You can change it again on {date}.',
    usernameConfirmTitle: 'Change your username?',
    usernameConfirmBody: {
      one: 'You will be @{handle}. You can change it again in {count} day, not before.',
      other: 'You will be @{handle}. You can change it again in {count} days, not before.',
    },
    password: 'Password',
    passwordBody: 'Set or change it',
    changePassword: 'Change password',
    currentPassword: 'Current password',
    changePasswordSaved: 'Password changed.',
    changePasswordFailed: 'Could not change your password. Try again.',
    currentPasswordWrong: 'That is not your current password.',
    signInConnected: 'Connected accounts',
    signInConnectedSince: 'Connected {date}',
    signInNoneConnected: 'Nothing connected',
    signInOnlyProvider:
      'This is your only way in. Set a password so you are not locked out if you lose access to it.',
    aboutSection: 'About',
    aboutBody: 'Legal, community and the intro',
    search: 'Search settings',
    searchNone: 'No setting matches that.',
    appIconSection: 'App icon',
    appIcon: 'Home screen icon',
    appIconBody: 'Pick which one sits on your home screen.',
    appIcon_default: 'Classic',
    appIcon_dark: 'Night',
    appIcon_split: 'Split',
    appIcon_pro: 'Pro',
    appIcon_newYear: '2026',
    appIcon_contrast: 'Contrast',
    appIcon_paperCut: 'Paper Cut',
    appIcon_feltStitch: 'Running Stitch',
    appIcon_wovenReed: 'Woven Reed',
    appIcon_linocut: 'Linocut',
    appIcon_iznikTile: 'Iznik Tile',
    appIcon_lacquerGold: 'Gold Lacquer',
    appIcon_stainedGlass: 'Stained Glass',
    appIcon_nightHoop: 'Night Hoop',
    appIcon_indigoDye: 'Indigo Dye',
    appIcon_marquetry: 'Marquetry',
    appIcon_mosaic: 'Mosaic',
    appIcon_origamiFold: 'Origami Fold',
    appIcon_enamelPin: 'Enamel Pin',
    appIconChanged: 'Icon changed.',
    appIconFailed: 'Could not change the icon',
    appIconOnHomeScreen: 'On your home screen',
    appIconFreeBody: 'Yours on any plan.',
    appIconProBody: 'Part of {plan}. Tap one to see what {plan} includes.',
    appIconProBodyOwned: 'Included with your {plan} plan.',
    appIconFootnote:
      'The icon changes on this device only. Your phone shows a short notice each time it changes.',
    appIconTileCurrent: '{icon}, current',
    appIconTilePro: '{icon}, comes with {plan}',
    appIconSheetTitle: '{icon} comes with {plan}',
    appIconSheetCount: { one: '{count} {plan} icon', other: '{count} {plan} icons' },
    appIconSheetCountBody: {
      one: 'On top of the {count} free one',
      other: 'On top of the {count} free ones',
    },
    appIconSeePro: 'See {plan}',
    appIconNotNow: 'Not now',
    // The app's name under its icon, as the home screen prints it. Not translated.
    appIconAppName: 'LangX',
    showWeekChart: 'Show this week’s chart',
    showWeekChartBody: 'Which days you sent messages and corrections, on your profile.',
    voiceCredits: 'Voices and licences',
    moderators: 'Moderators',
    moderatorsBody:
      'Members who help keep LangX safe. The LangX team reviews every decision they make.',
    moderatorsEmpty: 'No moderators yet.',
    voiceCreditsBody:
      'Messages are read aloud by open-source voice models. Most ask nothing of us; the ones below are licensed on the condition that we credit the people who recorded them.',
    voiceCreditsEngines: 'The engines are Kokoro-82M and Piper, both open source.',
    legalSection: 'Legal',
    linkDeviceBody: 'Approve a sign-in, and see where you are signed in.',
    hiddenMode: 'Hidden mode',
    hiddenModeBody:
      'Stay out of sight of new people. Everything with the people you already talk to stays the same.',
    hideFromDiscover: 'Hide me from Discover',
    hideFromDiscoverBody:
      'Nobody will find you — not in Discover, not on the leaderboards, not in other people’s follower or like lists, and not by searching your username. Your posts stay in the Feed.',
    boost: 'Boost my profile',
    boostBody:
      'Show me in the Boosted strip at the top of Discover, to people whose languages match mine. On with Pro.',
    boostHidden: 'Your profile can’t be boosted while it’s hidden from Discover.',
    incognito: 'Browse incognito',
    incognitoBody: 'You won’t appear in their viewers.',
    hideOnline: 'Hide when I’m online',
    hideOnlineBody: 'Hides your green dot and when you were last here. You can still see theirs.',
    refuseNewChats: 'Only people I talk to can write',
    refuseNewChatsBody:
      'Nobody new can send you a first message. You can still write to anyone, and they can reply.',
    allowCalls: 'Allow calls',
    allowCallsBody:
      'Voice and video calls with people you chat with. Off, nobody can call you and you can’t call anyone.',
    hideCity: 'Hide my city',
    hideCityBody:
      'Your city and time zone are worked out from your location. This keeps both off your profile; distance and country are unaffected.',
    shareLocation: 'Share rough location',
    shareLocationBody: 'Others see a distance bucket, never a point.',
    shareUsage: 'Share usage data',
    shareUsageBody:
      'Which screens and buttons get used, and a recording of the screen with every word and picture blanked out — never what you write. It shows us where people get stuck.',
    activityMap: 'Show my activity map',
    activityMapBody: 'The squares on your profile. Your streak stays visible either way.',
    updateLocation: 'Update my location',
    locationUpdated: 'Last updated {time} ago',
    updating: 'Updating…',
    privacyFailed: 'Couldn’t save that setting',
    appLanguage: 'App language',
    translateTo: 'Translate into',
    translateToBody: 'Which of your languages a translated message is shown in',
    translateToScreenBody:
      'Messages you translate are shown in this language. Only your native languages are offered.',
    translateToFirst: 'Your first language — the default',
    languageAuto: 'Device ({name})',
    blockedPeople: 'Blocked people',
    showIntro: 'Show intro again',
    showTour: 'Replay the tour',
    showTourBody: 'Walk through the Discovery screen again, one step at a time.',
    rateApp: 'Rate LangX',
    exportData: 'Export my data',
    exportDataPreparing: 'Preparing your file…',
    exportDataFailed: 'Couldn’t export your data',
    exportDataSaved: 'Saved your data as {file}',
    deleteAccount: 'Delete account',
    deleteAccountBody: {
      one: 'Signing back in within {count} day cancels it.',
      other: 'Signing back in within {count} days cancels it.',
    },
    deleteConfirmTitle: 'Delete your account',
    deleteExplain: {
      one: 'Your profile, messages and photos are scheduled for deletion. Sign back in within {count} day and everything comes back; after that it is gone for good.',
      other:
        'Your profile, messages and photos are scheduled for deletion. Sign back in within {count} days and everything comes back; after that it is gone for good.',
    },
    deleteTypeHandle: 'Type your handle, {handle}, to continue.',
    deleteCheckEmail: 'Check {email}. The link in that message is what schedules the deletion.',
    deleteNothingYet: 'Nothing has happened to your account yet.',
    deleted: {
      one: 'Account deleted. Signing back in within {count} day cancels it.',
      other: 'Account deleted. Signing back in within {count} days cancels it.',
    },
    deleteFailed: 'Could not delete',
    signOut: 'Sign out',
    signOutConfirm: 'You will need to sign in again on this device.',
    licence: '· BSD-3 · open source',
    title: 'Settings',
    privacySection: 'Privacy',
    subscriptionSection: 'Subscription',
    currentPlan: 'Current plan',
    renewsOn: 'Renews on',
    endsOn: 'Ends on',
    giftUntil: 'Gift · until {date}',
    lifetime: 'Lifetime',
    plan: 'Plan',
    manageSubscription: 'Manage or cancel',
    upgrade: 'See the plans',
    notificationsSection: 'Notifications',
    pushThisDevice: 'Notifications on this device',
    pushThisDeviceBody: 'Turn these off here and your other devices keep receiving them.',
    accountSection: 'Account',
    translationsLeft: {
      one: '{count} free translation left today',
      other: '{count} free translations left today',
    },
    whatYouHave: 'What you have',
    usageChats: 'New chats left today',
    usageTranslations: 'Translations',
    /** Spoken for a usage row, where the screen shows "3 / 5": a slash read aloud is "slash". */
    usageA11y: '{title}: {left} of {total}',
    whatPlanAdds: 'What {plan} adds',
    appIconAll: 'All icons',
    translateExampleLabel: 'Example',
    /** The same sentence in every locale: the example card shows two locales' copies of it, one as the translation of the other. */
    translateExample: 'Hi! Yesterday I cooked dinner for my family.',
    signInConnect: 'Connect',
    signInDisconnect: 'Disconnect',
    signInDisconnectConfirm:
      'Disconnect {provider}? You will no longer be able to sign in with it.',
    signInLastMethod: 'Your only way in — set a password before disconnecting it.',
    signInLinked: 'Connected.',
    signInUnlinked: 'Disconnected.',
    signInLinkFailed: 'Could not connect. Try again.',
    signInUnlinkFailed: 'Could not disconnect. Try again.',
    // Shown when the server wants a recent sign-in before a way in is removed.
    signInUnlinkSignInAgain: 'For your safety, sign out and back in, then try again.',
    exportPhrases: 'Export every phrase',
    exportPhrasesBody: 'Every card you have saved, from every conversation, as one file.',
  },

  deletion: {
    today: 'Your account is being deleted today.',
    tomorrow: 'Your account will be deleted tomorrow.',
    inDays: {
      one: 'Your account will be deleted in {count} day.',
      other: 'Your account will be deleted in {count} days.',
    },
    untilThen: 'Until then nobody can find you or see your profile.',
    keepIt: 'Keep it',
    whyTitle: 'Why are you leaving?',
    whyBody:
      'Optional. Once your account is deleted, your answer is kept with nothing that links it back to you — it only tells us what to fix.',
    whyNote: 'Anything to add? (optional)',
    whyNotePlaceholder: 'Please leave out names and contact details.',
    whySkip: 'Skip',
    reasonNotEnoughPartners: 'Not enough language partners',
    reasonUnwantedMessages: 'Unwanted or inappropriate messages',
    reasonFoundPartnerElsewhere: 'I found a partner or another app',
    reasonTooManyNotifications: 'Too many notifications',
    reasonPrivacyConcerns: 'Privacy concerns',
    reasonBugsOrProblems: 'Bugs or technical problems',
    reasonTakingABreak: 'Taking a break',
    reasonOther: 'Something else',
    keeping: 'Wait…',
  },

  store: {
    streakFreeze: 'Streak freeze',
    streakFreezeBody: 'Covers the next day you miss · {banked}/{max} banked',
    streakFreezeBodyCount: {
      one: 'Covers the next day you miss · {count} freeze banked',
      other: 'Covers the next day you miss · {count} freezes banked',
    },
    ownedAccessibility: '{title}, owned',
    locked: 'Locked',
    lockedAccessibility: '{title}, locked',
    lockedStreak: { one: '{current} of {threshold} day', other: '{current} of {threshold} days' },
    lockedNeeds: 'Buy {title} first',
    lockedCorrections: {
      one: '{current} of {threshold} correction',
      other: '{current} of {threshold} corrections',
    },
    frameKind: 'Profile frame',
    stickerKind: 'Sticker pack',
    titleKind: 'Title',
    repairDay: 'Buy a day back',
    repairDayBody: 'Fills in a day you missed · {left} left this month',
    bought: '{title} is yours',
    notEnoughTitle: 'Not enough tokens',
    notEnoughBody: '{title} costs {price}. You have {balance}.',
    buyFailed: 'Could not buy that',
    equipFailed: 'Could not change that',
    frames: 'Profile frames',
    stickers: 'Sticker packs',
    titles: 'Titles',
    wear: 'Wear',
    owned: 'Owned',
    wearing: 'Wearing',
    price: { one: '{count} token', other: '{count} tokens' },
    buyAccessibility: 'Buy {title} for {price}',
  },

  /**
   * The redesign's token store: its home, the collections and a frame's
   * sheet (`WalletStoreScreenV3`, `StoreCollectionScreenV3`,
   * `FrameDetailSheet`). Prices are counts of tokens beside the token mark;
   * the words here never name a currency.
   */
  storeHome: {
    featuredKicker: 'Featured collection',
    framesTitle: 'Crafted frames',
    framesBody: {
      one: '{count} frame, from cut paper to leaded glass',
      other: '{count} frames, from cut paper to leaded glass',
    },
    seeAll: { one: 'See {count}', other: 'See all {count}' },
    packsKicker: 'For your chats',
    packsBody: {
      one: '{count} pack to send in any chat',
      other: '{count} packs to send in any chat',
    },
    auroraGate: {
      one: 'Aurora Glass gate: longest streak {streak} of {streakGoal} day, corrections {corrections} of {correctionsGoal}',
      other:
        'Aurora Glass gate: longest streak {streak} of {streakGoal} days, corrections {corrections} of {correctionsGoal}',
    },
    withinReach: 'Within reach',
    leftAfter: { one: '{amount} left after', other: '{amount} left after' },
    leftAfterBuying: { one: '{amount} left after buying', other: '{amount} left after buying' },
    buy: 'Buy',
    /** The drawing's "New this week": what is next on your own ladders. */
    upNext: 'Up next',
    after: 'After {title}',
    afterA11y: '{title}, {price}. Opens after you own {needs}',
    tileA11y: '{title}, {price}',
    collections: 'Collections',
    collectionsTabs: 'Store collections',
    frames: 'Frames',
    titles: 'Titles',
    stickers: 'Stickers',
    ownedOf: { one: '{owned} of {count} owned', other: '{owned} of {count} owned' },
    toCollect: { one: '{count} to collect', other: '{count} to collect' },
    allOwned: { one: 'Owned', other: 'All {count} owned' },
    gated: 'Gated',
    streakSection: 'For your streak',
    rarityCommon: 'Common',
    rarityRare: 'Rare',
    rarityEpic: 'Epic',
    rarityLegendary: 'Legendary',
    inChats: 'How your partners see you in Chats',
    details: 'Details',
    detailsA11y: 'Details about {title}',
    buyFor: 'Buy for {amount}',
    buyTitle: 'Buy {title}',
    moreTokens: { one: '{amount} more token needed', other: '{amount} more tokens needed' },
    /** `moreTokens` with the token icon in `{amount}` instead of the word. */
    moreNeeded: '{amount} more needed',
    opensAfter: 'Opens after you own {title}',
    notYet: 'Not unlocked yet',
    youHave: 'You have {amount}',
    afterGates: 'once both are done',
    othersSee: 'Others see it on',
    onProfile: 'Your profile',
    onChats: 'Chats',
    onDiscover: 'Discover',
    backToFrames: 'Back to frames',
    gateIntro: 'Tokens can’t open this one. Your streak and your corrections do.',
    gateStreak: { one: '{amount}-day streak', other: '{amount}-day streak' },
    gateCorrections: { one: '{amount} correction', other: '{amount} corrections' },
    gateProgress: '{current} / {threshold}',
    gateStreakMet: 'Longest {amount}',
    gateCorrectionsMet: '{amount} given',
    gateStreakLeft: {
      one: 'Your longest so far. {amount} more day.',
      other: 'Your longest so far. {amount} more days.',
    },
    gateCorrectionsLeft: {
      one: '{amount} more. Each one you give counts.',
      other: '{amount} more. Each one you give counts.',
    },
    /** A frame's one line about its art, by the id's second half. */
    frameAbout: {
      slate: 'Cut paper, like a festival banner',
      washi: 'Torn strips of patterned tape',
      bronze: 'Felt and thread, stitched by hand',
      lino: 'A carved print, inked in moss green',
      sky: 'Reed woven over and under',
      silver: 'Folded paper, with a branch of red leaves',
      indigo: 'Cloth dyed deep blue around a resist',
      mint: 'Green enamel and a laurel, rimmed in gold',
      mosaic: 'Two rows of small glazed tiles',
      ember: 'Tulips painted under the glaze',
      gold: 'Red berries and golden leaves on black lacquer',
      seal: 'A carved seal on a fret border',
      violet: 'Lines drawn with a reed pen',
      marquetry: 'Woods inlaid piece by piece',
      midnight: 'A night sky stitched in a hoop',
      aurora: 'Leaded glass, with hello in nine languages around you',
    },
  },

  gift: {
    title: 'Hourly gift',
    body: 'A small gift every hour, for free. Most hold a handful of tokens; a few hold more.',
    ready: 'Ready to open',
    nextIn: 'Next one in {minutes} min',
    shakeHint: 'Shake your phone to open it',
    tapHint: 'Tap to open it',
    opening: 'Opening…',
    revealedZero: 'Empty this time. Another one in an hour.',
    failed: 'Could not open the gift',
    done: 'Done',
    openAccessibility: 'Open the hourly gift',
    tokensUnit: { one: 'token', other: 'tokens' },
    anotherInAnHour: 'Another one in an hour.',
    /** The word on the v3 box itself, under the gift glyph. */
    openLabel: 'Open',
    /** Under the v3 stage: the plain truth about what is inside. */
    someEmpty: 'Some gifts are empty. Another one in an hour.',
  },

  wallet: {
    title: 'Wallet',
    balance: 'Balance',
    earnedSpent: '{earned} earned · {spent} spent',
    streakFreezes: 'Streak freezes',
    itemsOwned: 'Items owned',
    storeTitle: 'Store',
    historyBody: 'What you earned and spent, day by day',
    leaderboardBody: 'Who earned the most this week, month and year',
    poolBody: 'How the nightly share is worked out',
    storeBody: 'Streak freezes, missed days and cosmetics',
    /** The hero's bar: the nearest frame or title the balance is saving for. */
    nextRung: { one: '{amount} token to {title}', other: '{amount} tokens to {title}' },
    /** `nextRung` for the redesign, where `{amount}` is the number and the token icon. */
    nextRungShort: '{amount} to {title}',
    nextRungReady: 'Enough for {title}',
    /** "1 of 2" freezes banked, "2 of 23" items owned. */
    countOf: '{current} of {total}',
    giftOpen: 'Open',
    /**
     * A price on the redesign's store, with its digits grouped for the
     * reader ("1,000 tokens") — `store.price` prints the bare count.
     */
    price: { one: '{amount} token', other: '{amount} tokens' },
    disclaimer:
      'Tokens are in-app points. They cannot be bought, traded, withdrawn or used to unlock a paid plan — only streak freezes, missed days and cosmetics. There is no chain, no contract and no market.',
  },

  tokens: {
    intro:
      'Earned by messaging and by correcting other people. Teaching is weighted higher than talking.',
    poolTitle: 'Daily pool',
    shareAmount: '+{count}',
    noShareYet: 'No share yet — the pool pays out after your first full day.',
    firstShareAt: 'Your first share lands {when}.',
    poolCap: "Cap {cap} a day. Your share moves with everyone else's.",
    poolPaidAt: 'Paid every night at {hour}:00 UTC.',
    history: 'History',
    historyEmpty: 'Nothing yet. Send a message, or correct someone.',
    historyMore: 'Show more',
    ledgerSpent: '−{count}',
    shareForDay: 'Your share for {day}',
    todaySoFar: 'Today so far',
    activityScore: { one: '{count} activity', other: '{count} activity' },
    todayBreakdown: '{messages}, {corrections}, {partners}.',
    poolParticipants: { one: '{n} active that day', other: '{n} active that day' },
    poolShareOfPool: '{percent} of the daily pool',
    poolActiveToday: { one: '{n} active today', other: '{n} active today' },
    /** The v3 pool's three tiles under today's counts, and its way to the ledger. */
    todayMessages: { one: 'message', other: 'messages' },
    todayCorrections: { one: 'correction', other: 'corrections' },
    todayPeople: { one: 'person', other: 'people' },
    seeHistory: 'See your history',
    /**
     * LangX Token's page (`TokenScreenV3`, built by `lib/tokenPage.ts`). Held
     * to `docs/token-messaging-brief.md` word for word: an in-app point that
     * is earned and spent here and nowhere else. Every number arrives from
     * `TOKEN_RULES` or the catalogue as `{amount}`, never typed, and
     * `tokenPage.test.ts` keeps the brief's banned words off every line —
     * the negations the brief itself uses are named there one by one.
     */
    page: {
      title: 'LangX Token',
      tagline: 'Points you earn by talking and teaching, and spend inside LangX.',
      factPoints: 'In-app points',
      factBought: 'Can’t be bought',
      factTraded: 'Can’t be traded',
      yours: 'Yours',
      walletBody: 'Your balance, history and store',
      /** The "today" row while today's counts have not arrived. */
      todayFallback: 'Your day so far, and the daily pool',
      /** Your place on this week's board, in your digits. */
      rank: '#{rank}',
      rankBody: 'Spending never moves you down.',
      rankNone: 'Earn tokens this week to be on the board.',
      /** A guest's line in place of "Yours": the sign-up bonus they would start with. */
      guestTitle: { one: 'Start with {amount} token', other: 'Start with {amount} tokens' },
      guestBody: 'Create an account to earn tokens and spend them.',
      earn: 'How you earn',
      messagesBody: 'Up to {perDay} a day, and {perPartner} with any one person.',
      correctionsBody:
        'Teaching counts more than talking. Up to {perPartner} a day on one person’s sentences.',
      pronunciationBody: 'Record a sentence for someone who asked how it sounds.',
      mutualTitle: 'Two-way conversations',
      mutualBody: 'Once a conversation, when you have both written. You both earn it.',
      echoBody: 'A finished review session, up to {perDay} a day.',
      streakBody: {
        one: 'A bonus at milestones, from {first} to {last} day in a row.',
        other: 'A bonus at milestones, from {first} to {last} days in a row.',
      },
      /** The brief's wording: the invitee's total, and when — never "for joining". */
      inviteBody:
        'Once a friend you invite has a real conversation. With the bonus every new account gets, they start with {amount}.',
      pool: 'The daily pool',
      poolIntro: {
        one: 'On top of that, {amount} token is shared out every day.',
        other: 'On top of that, {amount} tokens are shared out every day.',
      },
      poolTakePart: 'Take part',
      poolTakePartBody:
        'Conversations, corrections, messages and the people you talk to all count.',
      poolShared: 'The pool is shared',
      poolSharedBody: 'By how active each person was that day.',
      poolArrives: 'Your share arrives',
      poolArrivesBody: 'In your wallet at {hour}:00 UTC, up to {cap} each.',
      spend: 'Spend them on',
      freezeBody: 'Covers the next day you miss.',
      freezeKeep: { one: 'Keep one at a time.', other: 'Keep up to {amount} at a time.' },
      repairTitle: 'A missed day back',
      repairWindow: {
        one: 'Fill in a day you missed, from the last {amount} day.',
        other: 'Fill in a day you missed, from the last {amount} days.',
      },
      repairMonthly: { one: 'One a month.', other: 'Up to {amount} a month.' },
      titlesBody: {
        one: '{amount} title to wear on your profile',
        other: '{amount} titles to wear on your profile',
      },
      /**
       * Giving a sticker pack, drawn only while `flags.stickerGifts` is on. A
       * gift is a pack bought for someone, never tokens sent to them, so the
       * brief's "not transferable" stays true — and the body says as much.
       */
      giftTitle: 'A gift for someone',
      giftBody:
        'Buy someone you talk to a sticker pack, from {amount}. They get the pack, not tokens.',
      giftWeekly: { one: 'One a week.', other: 'Up to {amount} a week.' },
      venusTitle: 'Venus’s pack',
      venusBody: {
        one: '{amount} sticker, free for everyone',
        other: '{amount} stickers, free for everyone',
      },
      /** The readout where a price would be, on a pack that costs nothing. */
      free: 'Free',
      not: 'What it isn’t',
      notSale: 'Not for sale',
      notSaleBody: 'No one can buy it, with money or anything else.',
      notCash: 'Not cash',
      notCashBody: 'It can’t be sold, swapped for money or sent to anyone.',
      notCrypto: 'Not a cryptocurrency',
      notCryptoBody: 'There’s no chain and no market. It stays in LangX.',
      notPro: 'Not a way to pay for Pro',
      notProBody: 'Pro is a subscription. Tokens don’t unlock any part of it.',
      faq: {
        crypto: 'Is it a cryptocurrency?',
        /** The brief's one-line version, as an answer. */
        cryptoAnswer:
          'No. It’s a point you earn and spend inside LangX. It can’t be bought, sold, traded, staked or withdrawn, and it never will be.',
        price: 'Does it have a price? Can I buy it?',
        priceAnswer:
          'No. There’s no price and no way to buy tokens, with money or anything else. You earn them.',
        send: 'Can I sell tokens or send them to someone?',
        sendAnswer:
          'No. They can’t be sold, swapped for money or sent to anyone. You spend them in the store, and nowhere else.',
        spend: 'What can I spend them on?',
        spendAnswer:
          'Streak freezes, missed days, profile frames, titles and sticker packs, all in the store. Nothing else.',
        pro: 'Can tokens pay for Pro?',
        proAnswer: 'No. Pro is a subscription, and tokens unlock no part of it.',
        day: 'How much can I earn a day?',
        dayAnswer:
          'There’s no single daily total. Messages count up to {messages} a day, Echo sessions up to {sessions} a day, and a pool share is at most {cap}. Corrections have no total, only {corrections} a day on any one person’s sentences.',
        rank: 'Does spending lower my rank?',
        rankAnswer: 'No. Leaderboards count what you earned, so spending never moves you down.',
        before: 'I used LangX before. Did my tokens come with me?',
        beforeAnswer:
          'Yes. Your balance comes over divided by {divisor}, to fit the new app, so less than {divisor} comes to nothing. You also get a bonus of {bonus} for coming back.',
      },
      /** The link out to token.langx.io, in the reader's language where the site has it. */
      link: 'Every rule, explained',
    },
  },

  /** One per `TOKEN_KINDS`; `kindKey()` builds the key from the kind itself. */
  invite: {
    title: 'Invite a friend',
    body: 'Share your link. When someone you invited signs up and has a real conversation with someone, you both earn tokens.',
    code: 'Your invite code',
    share: 'Share the link',
    copy: 'Copy the link',
    copied: 'Link copied',
    shareMessage: 'Practise languages with me on LangX: {url}',
    howTitle: 'How it works',
    step1: 'Send your link to somebody learning your language.',
    /**
     * `count` picks the form and `{activation}` shows the same number in the
     * reader's digits ("1,000"); `shared.inviteBody` does the same with
     * `{total}`.
     */
    step2: {
      one: 'They sign up and have a real conversation — somebody other than you writes back. That is when you earn {activation} token.',
      other:
        'They sign up and have a real conversation — somebody other than you writes back. That is when you earn {activation} tokens.',
    },
    step3:
      'If they ever start a paid plan, you earn {subscription} more. {max} in total, per person.',
    step4:
      'They earn too: {invitee} more at that same moment, so with the sign-up bonus they start with {total}.',
    totalsInvited: {
      one: 'invited',
      other: 'invited',
    },
    totalsActivated: {
      one: 'active',
      other: 'active',
    },
    totalsEarned: {
      one: 'token',
      other: 'tokens',
    },
    statusPending: 'No conversation yet',
    statusActivated: 'Active',
    statusSubscribed: 'Subscribed',
    emptyTitle: 'Nobody yet',
    emptyBody: 'Share your link and whoever joins will show up here.',
    disclaimer:
      'Tokens are in-app points. Nothing is paid for signing up — an invite earns only once the person you invited has a real conversation with somebody other than you.',
    monthlyLimit: {
      one: 'Invites earn you tokens for up to {count} friend a month.',
      other: 'Invites earn you tokens for up to {count} friends a month.',
    },
    /**
     * "Give a week, get a week" (`flags.giveAWeek`): the hero the screen
     * leads with while the switch is on. `count` is the weeks each side gets
     * (`PRO_GIFT_RULES.giveAWeek`, one length for both) everywhere but
     * `weekCap`, where it is the inviter's yearly cap. The `Give` pair is
     * what a subscriber or a lifetime sees: the friend's week, and no promise
     * of Pro they already have. `weekUnit` follows the figure on the tile.
     */
    weekTitle: {
      one: 'Give a week of Pro, get a week',
      other: 'Give {count} weeks of Pro, get {count} weeks',
    },
    weekTitleGive: {
      one: 'Give a friend a week of Pro',
      other: 'Give a friend {count} weeks of Pro',
    },
    weekUnit: {
      one: 'week of Pro each',
      other: 'weeks of Pro each',
    },
    weekUnitGive: {
      one: 'week of Pro for your friend',
      other: 'weeks of Pro for your friend',
    },
    weekWhen: 'When a friend you invite has a real conversation with someone',
    weekCap: {
      one: 'You can earn up to {count} week a year.',
      other: 'You can earn up to {count} weeks a year.',
    },
    weekAddsOn: 'Yours is added to the end of the Pro you have now.',
    /** The v3 page's heading over the people the link brought in. */
    peopleTitle: 'People you invited',
  },

  tokenKind: {
    message: 'Messages',
    correction: 'Corrections',
    streak: 'Streak bonus',
    dailyPool: 'Pool share',
    adjustment: 'Adjustment',
    legacyTokenConversion: 'v1 balance',
    welcomeBack: 'Welcome back bonus',
    signupBonus: 'Signup bonus',
    spend: 'Spent',
    pronunciation: 'Pronunciation',
    referral: 'Invite bonus',
    referralSubscription: 'Invite subscription bonus',
    referralWelcome: 'Invite welcome bonus',
    gift: 'Hourly gift',
    bounty: 'Bug bounty',
    reportReward: 'Report reward',
    moderatorReward: 'Moderator reward',
    adminGift: 'Gift from LangX',
    proMonthly: 'Pro monthly gift',
    echo: 'Echo session',
  },

  stickerPack: {
    taglinePaper: 'Hellos and quick replies, cut from coloured paper.',
    taglineStarter:
      'Pip, a little speech bubble, says the everyday ones: hello, I am listening, thank you.',
    taglinePractice: 'Felt badges for the practice itself: slower, again, we got there.',
    taglinePixel: 'Fuse-bead sprites for levelling up together.',
    taglineMargin: 'A teacher’s red pen on lined paper: insert, strike, swap, and a gold star.',
    taglinePolyglot: 'Hello, thank you and good luck, on stamps in twelve languages.',
    taglineDesk: 'Stationery for the desk where homework together happens.',
    taglineNightowl: 'For chatting across time zones, when it is morning for one of you.',
    taglineQalam: 'Ink and the tools of writing, from a reed pen to a wax seal.',
    taglineTable: 'Twelve dishes you would describe to a partner from somewhere else.',
    taglineVenus:
      'LangX’s own cat, free for everyone: sixty stickers for hello, thanks, lol and good night.',
    count: {
      one: '{count} sticker',
      other: '{count} stickers',
    },
    everyChat: 'Works in every chat',
    yoursToKeep: 'Yours to keep',
    inThePack: 'In the pack',
    tapToPreview: 'Tap one to see it big',
    previewAccessibility: 'Preview the {name} sticker',
    inAChat: 'In a chat',
    chatTheirs: 'I passed my speaking test today!',
    chatMine: 'So proud of you. Tell me everything!',
    chatNote: 'Whoever you send one to sees it, even if they do not have the pack.',
    sentByYou: 'You sent the {name} sticker',
    sentByThem: 'Your partner sent the {name} sticker',
    afterBuying: '{balance} now · {after} after',
    shortBy: '{balance} now · {missing} to go',
    buy: 'Buy {title}',
    free: 'Free for everyone. Send them from any chat.',
    owned: 'Yours. Send them from any chat.',
    addToWhatsApp: 'Add to WhatsApp',
    addToWhatsAppFailed: 'WhatsApp did not open. Try again in a moment.',
    addToTelegram: 'Add to Telegram',
    seePack: 'See the pack',
  },

  /**
   * What paying for Pro brings beyond the plan, on the plan page, behind
   * `flags.proPerks`: the monthly tokens and a week of Pro to give a chat
   * partner. Drawn only for a plan bought in a store and past its free week.
   */
  proPerks: {
    monthlyTitle: { one: '{amount} token every month', other: '{amount} tokens every month' },
    monthlyBody: 'Added to your wallet at the start of each month while you pay for Pro.',
    giftTitle: 'Give a week of Pro',
    giftBody: 'Once a month, give somebody you talk to Pro. It costs you nothing.',
    giftUsed: 'This month’s gift is given. The next one opens on {date}.',
    giftButton: 'Choose a partner',
    pickTitle: 'Who gets Pro?',
    pickNote: 'People you talk to. Your own plan does not change.',
    empty: 'Nobody to give to yet. A gift goes to somebody you talk to.',
    stateKeepTalking: 'Keep talking a little longer',
    stateAlreadyPro: 'Already has Pro',
    stateUnavailable: 'Can’t be given a gift',
    rowAccessibility: '{name}, {state}',
    confirmTitle: {
      one: 'Give {name} {count} week of Pro?',
      other: 'Give {name} {count} weeks of Pro?',
    },
    confirmBody: 'We’ll tell them it’s from you. Nothing is charged, to you or to them.',
    confirm: 'Give Pro',
    sent: '{name} has Pro now. We told them it’s from you.',
    sentPending: 'Your gift to {name} is on its way.',
    failedTitle: 'Couldn’t give the gift',
    refusalKeepTalking: 'Talk a little longer first, then try again.',
    refusalAlreadyPro: 'They already have Pro.',
    refusalMonthly: 'This month’s gift is already given.',
    refusalNotPaying: 'Only a Pro plan you pay for can give Pro.',
    refusalUnavailable: 'A gift can’t be given to this person.',
    refusalGeneric: 'Something went wrong. Try again in a moment.',
  },

  /**
   * Giving a sticker pack to a chat partner, behind `flags.stickerGifts`:
   * the pack page's button, the picker, the confirmation and the row the
   * gift leaves in the thread. "Give", never "gift" as the verb on a button —
   * the store's hourly gift box already owns that word.
   */
  stickerGift: {
    give: 'Give this pack',
    giveAccessibility: 'Give {title} to someone you talk to',
    pickTitle: 'Who gets {title}?',
    pickNote: 'Gifts go to people you have been talking to.',
    sendsLeft: {
      one: '{count} gift left this week',
      other: '{count} gifts left this week',
    },
    weeklyUsed: 'You have given this week’s gift. You can give another next week.',
    empty: 'Nobody to give it to yet. Gifts go to people you have been talking to.',
    stateKeepTalking: 'Keep talking. Gifts open up as you get to know each other.',
    stateOwns: 'Already has this pack',
    stateUnavailable: 'Cannot get a gift right now',
    rowAccessibility: '{name}, {state}',
    confirmTitle: 'Give {title} to {name}?',
    honesty:
      'The pack becomes theirs. A gift cannot be returned, passed on or refunded, and the tokens are not given back.',
    confirm: 'Give for {price}',
    sent: '{name} has {title} now',
    failedTitle: 'The gift did not go through',
    refusalKeepTalking: 'Keep talking a little longer, then try again.',
    refusalOwns: 'They already have this pack.',
    refusalWeekly: 'You have given this week’s gift.',
    refusalTokens: 'You do not have enough tokens for this pack.',
    refusalUnavailable: 'This person cannot get a gift right now.',
    refusalGeneric: 'Something went wrong. Try again in a moment.',
    cardFromThem: '{name} gave you a sticker pack',
    cardFromMe: 'You gave {name} a sticker pack',
    cardYours: 'It is yours. Send them from any chat.',
    cardTheirs: 'They can send them from any chat now.',
    cardAccessibility: '{headline}: {title}',
    seePack: 'See the pack',
  },

  stickerName: {
    paperHola: '¡Hola!',
    paperCrane: 'Paper crane',
    paperNice: 'Nice!',
    paperGotit: 'Got it',
    paperCafe: 'Café?',
    paperCay: 'Çay?',
    paperSent: 'Sent!',
    paperMerci: 'Merci',
    paperOnesec: 'One sec',
    paperBook: 'New word',
    paperFixed: 'Fixed it',
    paperNight: 'Good night',
    starterWave: 'Wave',
    starterListen: 'Listening',
    starterThinking: 'Thinking',
    starterCorrect: 'Correct',
    starterPronounce: 'Say it',
    starterConfused: 'Confused',
    starterBook: 'Book',
    starterBulb: 'Light bulb',
    starterClock: 'Clock',
    starterHeart: 'Heart',
    starterParty: 'Party',
    starterSparkles: 'Sparkles',
    practiceSlower: 'Slower, please',
    practiceAgain: 'Again',
    practiceSwap: 'Switch languages',
    practiceSprout: 'Sprout',
    practiceSteps: 'Step by step',
    practiceSummit: 'Summit',
    practiceRocket: 'Rocket',
    practiceTrophy: 'Trophy',
    practiceStar: 'Star',
    practiceThinking: 'Thinking',
    practiceHourglass: 'Hourglass',
    practiceBullseye: 'Bullseye',
    pixelLevelup: 'Level up',
    pixelCoin: 'Extra life',
    pixelCheckpoint: 'Checkpoint',
    pixelFlame: 'Flame',
    pixelKey: 'Key',
    pixelSave: 'Save',
    pixelPotion: 'Potion',
    pixelShield: 'Shield',
    pixelThumb: 'Thumbs up',
    pixelController: 'Controller',
    pixelSlime: 'Slime',
    pixelGhost: 'Ghost',
    marginCaret: 'Insert here',
    marginStrike: 'Cross it out',
    marginSwap: 'Swap these',
    marginCircle: 'Look again',
    marginSquiggle: 'Not quite',
    marginTick: 'Correct',
    marginSp: 'Spelling?',
    marginNice: 'Nice!',
    marginClose: 'So close!',
    marginRedpen: 'Red pen',
    marginTape: 'Fixed it',
    marginGoldstar: 'Gold star',
    polyglotAnnyeong: 'Annyeong (Korean hello)',
    polyglotNamaste: 'Namaste (Hindi hello)',
    polyglotPrivet: 'Privet (Russian hi)',
    polyglotKonnichiwa: 'Konnichiwa (Japanese hello)',
    polyglotShukran: 'Shukran (Arabic thank you)',
    polyglotDanke: 'Danke (German thank you)',
    polyglotGrazie: 'Grazie (Italian thank you)',
    polyglotXiexie: 'Xièxie (Chinese thank you)',
    polyglotKalimera: 'Kaliméra (Greek good morning)',
    polyglotSuerte: '¡Suerte! (Spanish good luck)',
    polyglotBonnechance: 'Bonne chance (French good luck)',
    polyglotKolaygelsin: 'Kolay gelsin (Turkish, may it come easy)',
    deskFlashcard: 'Flashcard',
    deskHighlighter: 'Highlighter',
    deskSticky: 'Sticky note',
    deskNotebook: 'Spiral notebook',
    deskPencil: 'Pencil',
    deskHeadphones: 'Headphones',
    deskDictionary: 'Dictionary',
    deskTimer: 'Tomato timer',
    deskCoffee: 'Coffee mug',
    deskLamp: 'Desk lamp',
    deskPlant: 'Succulent',
    deskWashi: 'Washi tape',
    nightowlOwl: 'Owl',
    nightowlMoon: 'Moon',
    nightowlGm: 'Good morning',
    nightowlGn: 'Good night',
    nightowlTwoclocks: 'Two clocks',
    nightowlGlobe: 'Globe',
    nightowlPlane: 'Plane',
    nightowlLatecall: 'Late call',
    nightowlYawn: 'Yawn',
    nightowlSnooze: 'Snooze',
    nightowlCandle: 'Candle',
    nightowlShootingstar: 'Shooting star',
    qalamReed: 'Reed pen',
    qalamDivit: 'Pen case',
    qalamInkpot: 'Inkwell',
    qalamDrop: 'Ink drop',
    qalamDots: 'Measuring dots',
    qalamEbru: 'Marbled paper',
    qalamBrush: 'Brush on ink stone',
    qalamSeal: 'Seal',
    qalamNib: 'Dip nib',
    qalamBlot: 'Oops, a blot',
    qalamQuill: 'Quill',
    qalamWax: 'Wax seal',
    tableSimit: 'Simit',
    tableDumplings: 'Dumplings',
    tableTacos: 'Tacos',
    tableCroissant: 'Croissant',
    tableSushi: 'Sushi',
    tableSamosa: 'Samosas',
    tableArepa: 'Arepa',
    tablePho: 'Phở',
    tableBaklava: 'Baklava',
    tableMochi: 'Mochi',
    tablePaella: 'Paella',
    tableCheers: "Tea's up",
    venusHi: 'Hi',
    venusLove: 'Love',
    venusLol: 'Laughing',
    venusOk: 'OK',
    venusNo: 'No',
    venusSorry: 'Sorry',
    venusCrying: 'Crying',
    venusShocked: 'Shocked',
    venusThinking: 'Thinking',
    venusCelebrate: 'Celebrate',
    venusProud: 'Proud in her bag',
    venusBlink: 'Slow blink',
    venusSquint: 'Suspicious squint',
    venusBlep: 'Blep',
    venusTyping: 'Typing…',
    venusBoop: 'Boop',
    venusSleepy: 'Sleepy',
    venusDiva: 'Diva in a hoodie',
    venusThanks: 'Thanks!',
    venusMorning: 'Good morning!',
    venusGoodnight: 'Good night',
    venusPractise: 'Let’s practise!',
    venusHello: 'Hello!',
    venusHola: '¡Hola!',
    venusOla: 'Olá!',
    venusBonjour: 'Bonjour!',
    venusHallo: 'Hallo!',
    venusMerhaba: 'Merhaba!',
    venusPrivet: 'Привет!',
    venusMarhaban: 'مرحبا',
    venusHamsi: 'Favourite fish',
    venusTreat: 'The treat tube',
    venusEmptybowl: 'The “empty” bowl',
    venusChicken: 'Boiled chicken',
    venusKnockoff: 'Knocked it off',
    venusBoxhide: 'Hiding in a box',
    venusBellyup: 'Belly up',
    venusZoomies: 'Zoomies',
    venusMeantit: 'I meant to do that',
    venusYuck: 'Yuck',
    venusNotes: 'On your notes',
    venusKnead: 'Making biscuits',
    venusStartle: 'Startled',
    venusHunt: 'Ready to pounce',
    venusGift: 'A gift for you',
    venusGroom: 'Busy grooming',
    venusOffended: 'Offended',
    venusWasntme: 'Wasn’t me',
    venusShy: 'Shy',
    venusListening: 'Listening',
    venusWelldone: 'Well done!',
    venusMissyou: 'Miss you',
    venusOops: 'Oops!',
    venusGracias: '¡Gracias!',
    venusObrigada: 'Obrigada!',
    venusMerci: 'Merci!',
    venusDanke: 'Danke!',
    venusTesekkurler: 'Teşekkürler!',
    venusSpasibo: 'Спасибо!',
    venusShukran: 'شكرا',
  },

  cosmetics: {
    stickersPaper: 'Paper Talk',
    stickersPixel: 'Pixel stickers',
    stickersPractice: 'Practice stickers',
    stickersStarter: 'Starter stickers',
    stickersMargin: 'Margin Notes',
    stickersPolyglot: 'Polyglot stickers',
    stickersDesk: 'Study Desk',
    stickersNightowl: 'Night Owl',
    stickersQalam: 'Qalam stickers',
    stickersTable: 'Shared Table',
    stickersVenus: 'Venus',
    frameSlate: 'Papel Picado',
    frameWashi: 'Washi Tape',
    frameBronze: 'Running Stitch',
    frameLino: 'Linocut',
    frameSky: 'Woven Reed',
    frameSilver: 'Origami Fold',
    frameIndigo: 'Indigo Dye',
    frameMint: 'Enamel Pin',
    frameMosaic: 'Mosaic',
    frameEmber: 'Iznik Tile',
    frameGold: 'Khokhloma',
    frameSeal: 'Seal and Fret',
    frameViolet: 'Qalam',
    frameMarquetry: 'Marquetry',
    frameMidnight: 'Night Hoop',
    frameAurora: 'Aurora Glass',
    titleBeginner: 'Beginner',
    titleLearner: 'Learner',
    titleHelper: 'Helper',
    titleTutor: 'Tutor',
    titleMentor: 'Mentor',
    titleLinguist: 'Linguist',
    titlePolyglot: 'Polyglot',
    titleScholar: 'Scholar',
    titleMaster: 'Master',
    titleLegend: 'Legend',
    titleBadgeLabel: 'Title: {title}',
  },

  leaderboard: {
    title: 'Leaderboard',
    periodPicker: 'Leaderboard period',
    emptyTitle: 'Nothing here yet',
    emptyBody: 'Send messages and write corrections — be the first to earn tokens this period.',
    week: 'Week',
    month: 'Month',
    year: 'Year',
    badges: 'Badges',
    pays: { one: 'Pays {amount} token', other: 'Pays {amount} tokens' },
    /** `pays` with the token icon in `{amount}` instead of the word. */
    paysShort: 'Pays {amount}',
    you: 'You',
    streakTitle: 'Leaderboard',
    metricCurrent: 'Now',
    metricLongest: 'Longest',
    streakPicker: 'Streak ranking',
    streakEmptyTitle: 'No streaks yet',
    streakEmptyBody: 'Show up on two days in a row and you are on this board.',
    echoEmptyTitle: 'No reviews this period',
    echoEmptyBody: 'Answer a few cards and you are on this board for the period.',
    cardsUnit: {
      one: 'card',
      other: 'cards',
    },
    /** Over the v3 board: which period it ranks, and what the number at the end is. */
    columnWeek: 'This week',
    columnMonth: 'This month',
    columnYear: 'This year',
    columnTokens: 'Tokens earned',
    columnNow: 'Right now',
    columnEver: 'Longest ever',
    columnDays: 'Days in a row',
    /** Under "You" on the token board's pinned row: the period it ranks. */
    placeWeek: 'Your place this week',
    placeMonth: 'Your place this month',
    placeYear: 'Your place this year',
    /** A row, read aloud. `amount` is `count` formatted for the locale; `name` may be "You". */
    rowTokens: { one: '{rank}. {name}, {amount} token', other: '{rank}. {name}, {amount} tokens' },
    rowDays: {
      one: '{rank}. {name}, {amount} day in a row',
      other: '{rank}. {name}, {amount} days in a row',
    },
  },

  badges: {
    earned: 'Earned · {month}',
    earnedLabel: 'Earned',
    locked: 'Locked',
    firstCorrection: 'First correction',
    streakDays: { one: '{formatted} day', other: '{formatted} days' },
    messagesSent: { one: '{formatted} message', other: '{formatted} messages' },
    tokensEarned: { one: '{formatted} token earned', other: '{formatted} tokens earned' },
    memberDays: { one: '{formatted} day a member', other: '{formatted} days a member' },
    corrections: { one: '{formatted} correction', other: '{formatted} corrections' },
    /**
     * The only badge whose wording ignores `threshold` — there is no number in
     * it. `origin.v1` is the only member of its kind, so this names it rather
     * than switching. Keep every translation under 40 characters: the label
     * goes straight into the share card's headline, which caps there.
     */
    earlyAdopter: 'Early Adopter',
    earnedOf: '{earned} of {total} earned',
    /**
     * Only somebody else's page can be empty: your own is the whole catalogue,
     * locked rows and all. Theirs is the earned half of it, which for a new
     * account is nothing at all — and a blank screen under a tile that said
     * "0 Badges" is the tile not working, as far as anyone tapping it knows.
     */
    emptyTitle: 'No badges yet',
    emptyBody: '@{handle} has not earned one yet. They are given for showing up and for helping.',
    /** The empty shelf's way back to the profile it was opened from. */
    emptyBack: 'Back to @{handle}',
  },
  badgesV3: {
    newCount: {
      one: '{count} new',
      other: '{count} new',
    },
    newChip: 'New',
    nextKicker: 'Next to earn',
    of: '{current} of {total}',
    toGo: '{amount} to go.',
    /**
     * Frames with two counts in them. Each count is a plural of its own,
     * `milestoneDays` and `milestoneTokens`, filled in by `milestoneCounts`:
     * one plain string cannot agree with both.
     */
    streakReward: 'The {days} streak milestone adds {tokens}.',
    noTokens: 'The badge itself pays no tokens.',
    milestonePays: 'The badge itself pays nothing; the {days} streak milestone adds {tokens}.',
    milestoneDays: {
      one: '{formatted}-day',
      other: '{formatted}-day',
    },
    milestoneTokens: {
      one: '+{formatted} token',
      other: '+{formatted} tokens',
    },
    earnedOn: 'Earned {date}',
    earned: 'Earned',
    locked: 'Locked',
    nextOnLadder: 'Next on this ladder',
    tierTop: '{tier} · top tier',
    tierLocked: 'Locked · {tier}',
    tierLine: '{tier} · {amount}',
    howEarned: "How it's earned",
    whatsLeft: "What's left",
    thisLadder: 'This ladder',
    allEarned: {
      one: 'All {count} earned',
      other: 'All {count} earned',
    },
    sheetKicker: '{family} · {position} of {total}',
    share: 'Share badge',
    newBadge: 'New badge',
    nextAt: '{name} is next, at {amount}.',
    ladderDone: 'That is the top of this ladder.',
    a11yEarned: '{name}, earned. {detail}',
    a11yEarnedNew: '{name}, earned. {detail}. New',
    a11yNext: '{name}, next. {detail}',
    a11yLocked: '{name}, locked. {detail}',
    progressLabel: '{name} progress',
    shelfList: '{family} badges',
    actionCorrect: 'Find a post to correct',
    actionWrite: 'Open your chats',
    actionEcho: 'Practise in Echo',
    unit: {
      streak: {
        one: '{formatted} day',
        other: '{formatted} days',
      },
      correction: {
        one: '{formatted} correction',
        other: '{formatted} corrections',
      },
      messages: {
        one: '{formatted} message',
        other: '{formatted} messages',
      },
      tokens: {
        one: '{formatted} token',
        other: '{formatted} tokens',
      },
      veteran: {
        one: '{formatted} day',
        other: '{formatted} days',
      },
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
    goal: {
      streak: {
        one: 'Keep a {formatted}-day streak',
        other: 'Keep a {formatted}-day streak',
      },
      correction: {
        one: 'Write {formatted} correction',
        other: 'Write {formatted} corrections',
      },
      messages: {
        one: 'Send {formatted} message',
        other: 'Send {formatted} messages',
      },
      tokens: {
        one: 'Earn {formatted} in all',
        other: 'Earn {formatted} in all',
      },
      veteran: {
        one: 'Be a member for {formatted} day',
        other: 'Be a member for {formatted} days',
      },
      origin: 'Be on LangX v1',
      languages: {
        one: 'Practise {formatted} language',
        other: 'Practise {formatted} languages',
      },
      calls: {
        one: 'Have {formatted} call',
        other: 'Have {formatted} calls',
      },
      echo: {
        one: 'Review {formatted} Echo card',
        other: 'Review {formatted} Echo cards',
      },
      testimonials: {
        one: 'Hear from {formatted} partner',
        other: 'Hear from {formatted} partners',
      },
      guide: {
        one: 'Correct {formatted} person',
        other: 'Correct {formatted} people',
      },
      openers: {
        one: 'Give {formatted} first reply',
        other: 'Give {formatted} first replies',
      },
    },
    note: {
      streak: 'Your longest streak counts, so a missed day never takes a badge back.',
      correction: 'Post corrections, chat corrections and pronunciation answers all count.',
      messages: 'Every message you send counts.',
      tokens: 'Everything you have ever earned counts. Spending never takes one back.',
      veteran: 'Counted from the day you joined.',
      origin: 'For the people who were here for LangX v1.',
      languages:
        'Languages you practise in Echo or write posts in count, besides the ones you speak natively.',
      calls: 'A call counts once it lasts 5 minutes or more, whoever placed it.',
      echo: 'Each review counts, whatever the grade.',
      testimonials: 'A partner who wrote about you counts once. One you hid still counts.',
      guide:
        'Correct someone you have not corrected before: a post they wrote, a pronunciation post you answer, or a message they sent you. The same person twice counts once.',
      openers: 'A first message you answered within a day counts.',
    },
    family: {
      streak: {
        title: 'Streak',
        body: 'Your longest streak counts.',
      },
      correction: {
        title: 'Corrections',
        body: 'Corrections you write: posts, chat and pronunciation.',
      },
      messages: {
        title: 'Messages',
        body: 'Messages you send.',
      },
      tokens: {
        title: 'Tokens earned',
        body: 'All you have earned. Spending never takes one back.',
      },
      veteran: {
        title: 'Member',
        body: 'Time since you joined.',
      },
      origin: {
        title: 'Early Adopter',
        body: 'You were on LangX v1.',
      },
      languages: {
        title: 'Languages',
        body: 'Languages you practise, besides your own.',
      },
      calls: {
        title: 'Calls',
        body: 'Calls that last 5 minutes or more.',
      },
      echo: {
        title: 'Echo reviews',
        body: 'Every Echo card you review.',
      },
      testimonials: {
        title: 'Kind words',
        body: 'Partners who wrote about you.',
      },
      guide: {
        title: 'People you helped',
        body: 'Different people you corrected.',
      },
      openers: {
        title: 'First replies',
        body: 'First messages you answered within a day.',
      },
    },
    tier: {
      cotton: 'Cotton',
      twill: 'Twill',
      applique: 'Appliqué',
      satin: 'Satin',
      silver: 'Silver',
      gold: 'Gold',
      bullion: 'Bullion',
      woven: 'Woven',
    },
    name: {
      streak_7: 'Candle',
      streak_30: 'Lantern',
      streak_100: 'Campfire',
      streak_180: 'Bonfire',
      streak_365: 'Sunrise',
      streak_730: 'High Sun',
      streak_1095: 'Golden Sun',
      correction_1: 'Pencil',
      correction_10: 'Ink Nib',
      correction_100: 'Tick',
      correction_1000: 'Open Book',
      correction_5000: 'Owl',
      correction_10000: 'Reading Owl',
      correction_25000: 'Wise Owl',
      messages_100: 'Hello',
      messages_1000: 'Chatter',
      messages_10000: 'Long Talk',
      messages_50000: 'Many Voices',
      tokens_10000: 'Spool',
      tokens_50000: 'Two Spools',
      tokens_250000: 'Golden Spool',
      veteran_365: 'First Ring',
      veteran_730: 'Second Ring',
      veteran_1095: 'Third Ring',
      origin_v1: 'Early Adopter',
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
    profilePinned: 'Pinned badges',
    pin: 'Pin to profile',
    unpin: 'Unpin',
    change: 'Change',
    pinnedRow: 'Your badges on your profile',
    pinFull: 'Pinning this replaces {name}.',
  },

  shared: {
    missingTitle: 'Nothing here',
    missingBody: 'No LangX profile answers to @{handle}.',
    ctaBody: '{name} practises languages on LangX. Join to say hello.',
    ctaLabel: 'Open LangX',
    inviteBody: {
      one: '{name} invited you. Sign up and have a real conversation with someone, and you start with {total} token; {name} earns {activation} — up to {max} if you ever go paid. Free to join.',
      other:
        '{name} invited you. Sign up and have a real conversation with someone, and you start with {total} tokens; {name} earns {activation} — up to {max} if you ever go paid. Free to join.',
    },
  },

  shareProfile: {
    title: 'Share my profile',
    qrAccessibility: 'QR code for @{handle}',
    copied: 'Link copied',
    scanBody:
      'Anyone who scans this lands on your profile — in the app if they have it, in the browser if not.',
  },

  share: {
    cardTitle: 'Share as a picture',
    /* Under the streak's number on the card, so the unit agrees with it. */
    cardStreakCaption: { one: 'day streak on LangX', other: 'day streak on LangX' },
    cardBadgeCaption: 'badge earned on LangX',
    /*
     * The profile card: the pill on it, from Share profile or from Invite,
     * and the line under it on the card's page.
     */
    cardProfileHeadline: 'Practise languages with me',
    cardInviteHeadline: 'Learn a language with me',
    cardProfileCaption: 'Find me on LangX',
    cardBody: 'Pick where it is going — the card is drawn to fit.',
    shapeStory: 'Instagram / TikTok story',
    shapeSquare: 'Instagram post',
    shapeWide: 'X / Twitter',
    justTheLink: 'Just the link',
    cardFailed: 'Could not make the picture. Sharing the link instead.',
    action: 'Share',
    copied: 'Link copied',
    copiedText: 'Text copied',
    profile: 'Share profile',
    sendInChat: 'Send in a chat',
    profileMessage: 'Meet {name} on LangX: {url}',
    postMessage: '“{excerpt}” — {language} practice on LangX: {url}',
    streak: 'Share my streak',
    streakMessage: {
      one: '🔥 {count}-day streak on LangX. Practise with me: {url}',
      other: '🔥 {count}-day streak on LangX. Practise with me: {url}',
    },
    leaderboardMessage: {
      week: 'I’m #{rank} on LangX this week. Practise with me: {url}',
      month: 'I’m #{rank} on LangX this month. Practise with me: {url}',
      year: 'I’m #{rank} on LangX this year. Practise with me: {url}',
      all: 'I’m #{rank} on LangX, all time. Practise with me: {url}',
    },
    badge: 'Share the {label} badge',
    badgeMessage: 'I earned the “{label}” badge on LangX. Practise with me: {url}',
    postMessageNoText: 'A {language} moment on LangX: {url}',
  },

  linkDevice: {
    title: 'Sign in on another device',
    body: 'Enter the code shown on the other screen, or scan it there.',
    warning:
      'Only approve a code you are looking at yourself. Anyone who gets it in gains full access to your account.',
    approve: 'Approve',
    deny: 'Deny',
    approved: 'Sign-in approved.',
    denied: 'Sign-in denied.',
    failed: 'That code is no longer valid.',
    waitingForDevice: 'Waiting for the other device to finish signing in…',
    thisDevice: 'this device',
    signOutDevice: 'Sign out',
    signOutOthers: 'Sign out everywhere else',
    signedOutDevice: 'Signed out.',
    unknownDevice: 'Unknown device',
    devicesTitle: 'Devices',
    approveTitle: 'Approve a sign-in',
    scan: 'Scan',
    typeCodePlaceholder: 'Type the code',
    whereSignedIn: 'Where you are signed in',
  },

  scan: {
    title: 'Scan a code',
    body: 'Point the camera at the sign-in code on your computer, or at a friend’s profile code.',
    permissionTitle: 'Camera access needed',
    permissionBody: 'LangX needs the camera to read a code. Nothing is recorded.',
    allow: 'Allow the camera',
    openSettings: 'Open Settings',
    unknown: 'That is not a LangX code.',
    webOnly:
      'Scanning needs your phone’s camera. Open LangX on your phone and tap Scan a code in Settings.',
    typeInstead: 'Type the code instead',
  },

  qrSignIn: {
    qrAccessibility: 'QR code for signing in',
    expired: 'The code expired.',
    failed: 'Could not start. Try again.',
    webOnly: 'This is for signing in on a computer. You are already on your phone.',
    bodyScan:
      'On a phone where you are already signed in, open {path} and point it here. Or type the code.',
    scanPath: 'Me → Settings → Scan a code',
    orEnterCode: 'Or enter this code',
    expiresIn: 'Expires in {time}',
    newCode: 'Get a new code',
  },

  viewers: {
    title: 'Who viewed your profile',
    seeWho: 'See who they are',
    emptyTitle: 'No visitors yet',
    emptyBody: 'Filling in your profile helps.',
    /** A visitor without an account: no name exists, so the row says what it is. */
    guest: 'Guest',
    weekSummary: {
      one: '{count} visit in the last week.',
      other: '{count} visits in the last week.',
    },
    seeWhoWith: 'See who with {plan}',
    unlockBody: 'Names and profiles, plus incognito browsing for you.',
    weekPeople: {
      one: '{count} person in the last week.',
      other: '{count} people in the last week.',
    },
    /** Visits by the same person that day; shown only from the second one. */
    repeat: '×{count}',
  },

  /**
   * Reviews one person leaves on another's profile. The code says
   * "testimonial" and the screens say "review" — see `packages/shared`'s
   * `testimonials.ts`. Nothing here names how a pair unlocks them.
   */
  /**
   * Calls: the buttons in a chat's header, the screen a call is on, the line it
   * leaves when it closes, and the row it leaves in the thread.
   *
   * `row.*` is worded per reader — see `lib/calls/callLabels.ts`. A caller is
   * told "no answer" whether the call rang out or was declined, on purpose.
   * `locked` follows `chat.mediaLocked`, because it is the same gate.
   */
  calls: {
    call: 'Call',
    beta: 'Beta',
    feedback: 'Feedback',
    feedbackBody: 'Calls are new. Tell us what broke, or what you’d want.',
    channel: 'Calls',
    ongoingChannel: 'Calls in progress',
    speaker: 'Speaker',
    voiceCall: 'Voice call',
    videoCall: 'Video call',
    incomingVoice: 'Incoming voice call',
    incomingVideo: 'Incoming video call',
    calling: 'Calling…',
    ringing: 'Ringing…',
    connecting: 'Connecting…',
    reconnecting: 'Reconnecting…',
    reconnectingHint: 'Hold on. The call picks up again by itself.',
    answer: 'Answer',
    answerNoCamera: 'Answer without camera',
    decline: 'Decline',
    cancel: 'Cancel',
    hangUp: 'Hang up',
    mute: 'Mute',
    unmute: 'Unmute',
    cameraOn: 'Turn camera on',
    cameraOff: 'Turn camera off',
    flipCamera: 'Switch camera',
    minimize: 'Hide call',
    returnToCall: 'Return to call',
    peerMuted: '{name} is muted',
    peerCameraOff: 'Camera off',
    /** Over the feedback choices on a call's closing screen, in v3. */
    howWasIt: 'How was it?',
    /** The short words under a v3 call tile; the tile is read aloud by the full label. */
    tile: {
      camera: 'Camera',
      flip: 'Switch',
    },
    ended: 'Call ended',
    noAnswer: 'No answer',
    busy: '{name} can’t take a call right now',
    unreachable: '{name} can’t be reached right now. They’ll see that you called.',
    failed: 'The call couldn’t connect',
    connectionLost: 'The connection was lost',
    maxDuration: 'The call reached its time limit',
    cooldown: '{name} hasn’t answered. You can call again once they write or call you back.',
    inProgress: 'You’re already in a call',
    unavailable: 'Calls aren’t available right now',
    unavailableThem: '{name} can’t be called',
    tooMany: 'Too many calls. Try again later.',
    refusedThem: '{name} has calls switched off',
    refusedYou: 'You have calls switched off. You can turn them on in Settings → Privacy.',
    lockedShort: 'Calls aren’t unlocked here yet',
    locked: {
      one: 'Calls unlock after one more message from them.',
      other: 'Calls unlock after {count} more messages from them.',
    },
    micNeeded: 'LangX needs your microphone for calls. Allow it, then try again.',
    cameraNeeded:
      'LangX needs your camera for video calls. Allow it, or answer without the camera.',
    cameraBlocked: 'LangX can’t use your camera. Allow it, then try again.',
    callNow: 'Call now',
    callBack: 'Call back',
    callAgain: 'Call again',
    row: {
      outgoingVoice: 'Outgoing voice call',
      outgoingVideo: 'Outgoing video call',
      incomingVoice: 'Incoming voice call',
      incomingVideo: 'Incoming video call',
      missedVoice: 'Missed voice call',
      missedVideo: 'Missed video call',
      noAnswer: 'No answer',
      declined: 'Declined',
      failed: 'Couldn’t connect',
      /** The row read aloud: its title, then its detail or its spoken length. */
      spoken: '{title}, {detail}',
    },
    /** A call’s length as a screen reader says it — see `spokenCallLength`. */
    length: {
      hours: {
        one: '{count} hour',
        other: '{count} hours',
      },
      minutes: {
        one: '{count} minute',
        other: '{count} minutes',
      },
      seconds: {
        one: '{count} second',
        other: '{count} seconds',
      },
      pair: '{first}, {second}',
    },
  },

  testimonials: {
    title: 'Reviews',
    sectionTitle: { one: 'Reviews · {count}', other: 'Reviews · {count}' },
    seeAll: 'See all ›',
    write: 'Write a review',
    editMine: 'Edit your review',
    yours: 'Your review',
    edited: 'edited',
    more: 'More options',
    sheetTitle: 'Review for {name}',
    sheetBody: 'Shows on their profile for everyone in the app.',
    placeholder: 'What is practising together like?',
    minHint: {
      one: 'At least {count} character',
      other: 'At least {count} characters',
    },
    tooShort: {
      one: 'Write at least {count} character',
      other: 'Write at least {count} characters',
    },
    guidelines: 'Community guidelines apply. You can edit or delete your review later.',
    publish: 'Publish',
    delete: 'Delete review',
    deleteConfirmTitle: 'Delete your review?',
    deleteConfirmBody: 'It comes off their profile straight away.',
    published: 'Your review is on their profile.',
    saved: 'Review updated.',
    deleted: 'Review deleted.',
    failed: 'Could not save your review. Try again.',
    removedError: 'Moderators removed this review, so it can no longer be edited.',
    cardTitle: 'Review {name}',
    cardBody: 'How’s practice going? Your review shows on their profile.',
    cardDismiss: 'Close',
    cardDone: 'Your review is on their profile',
    received: 'Received',
    written: 'Written',
    hiddenTag: 'Hidden',
    hide: 'Hide from profile',
    show: 'Show on profile',
    hiddenToast: 'Hidden from your profile. Nobody visiting it sees it now.',
    shownToast: 'Back on your profile.',
    removedTag: 'Removed by moderators',
    receivedEmptyTitle: 'Your reviews will live here',
    receivedEmptyBody:
      'Partners you practise with can leave a few words on your profile. Keep the conversations going.',
    /** Somebody else's full list, with nothing on it yet. */
    profileEmptyTitle: 'No reviews yet',
    profileEmptyBody: 'When partners leave a few words on this profile, they show up here.',
    writtenEmptyTitle: 'Say thanks in writing',
    writtenEmptyBody:
      'Had a great practice partner? A short review on their profile helps others find them.',
    meRowBody: 'What partners say about you, and what you wrote',
    /** The empty lists' one button: the people who could write one are in Chats. */
    emptyAction: 'Go to Chats',
    /**
     * The chip under the title on somebody's full list: whose reviews these
     * are, and how many. `amount` is `count` formatted for the locale.
     */
    onProfile: { one: 'On {name}’s profile · {amount}', other: 'On {name}’s profile · {amount}' },
  },

  blocked: {
    title: 'Blocked people',
    unblock: 'Unblock',
    unblockConfirm: 'Unblock {name}? You will both be visible again.',
    unblocked: '{name} is unblocked.',
    emptyText: 'Nobody is blocked. Neither of you appear in the other’s lists while a block is on.',
  },

  paywall: {
    screenTitle: 'Plans',
    restorePurchases: 'Restore purchases',
    unlimitedChats: 'Unlimited new chats',
    unlimitedChatsBody: '{count} a day on the free plan.',
    welcomePack: 'A welcome pack',
    welcomePackBody: 'Profile frames, titles and two streak freezes to start with.',
    advancedFilters: 'Advanced filters',
    boostedProfile: 'Boosted profile',
    boostedProfileBody: 'Shown above the Discover list to people whose languages match yours.',
    sendTranslation: 'Send in their language',
    sendTranslationBody: 'Write in yours; they get it in theirs too.',
    deckExport: 'Take your phrases with you',
    deckExportBody:
      'Export one conversation’s saved phrases, or every card you have saved, as a file. It opens in Anki.',
    advancedFiltersBody: 'Search for a specific gender, and by city.',
    translationQuota: 'Unlimited translations',
    translationQuotaBody: '{count} a day on the free plan.',
    learningLanguages: 'More languages at once',
    learningLanguagesBody: {
      one: 'Learn {count} language at a time.',
      other: 'Learn {count} languages side by side, not one.',
    },
    whoViewed: 'Who viewed you',
    whoViewedBody: 'Not just the count — see who they are.',
    incognito: 'Incognito browsing',
    incognitoBody: 'Look at profiles without leaving a trace.',
    nearby: 'Nearby',
    nearbyBody:
      'Sort people by distance. Your location is rounded; others see only a rough distance.',
    copilot: 'More Copilot answers',
    copilotBody:
      'Help composing and understanding messages as you write them. {count} a day on the free plan.',
    quotaNotice: {
      one: 'You’ve used today’s new chat. You can still reply to everything you receive, with no limit.',
      other:
        'You’ve used today’s {count} new chats. You can still reply to everything you receive, with no limit.',
    },
    manageNotice: 'You’re on {plan}. Manage or cancel it in your store account.',
    lifetimeNotice: 'You have {plan} for life. Nothing renews and nothing is charged.',
    giftNotice:
      'You have {plan} as a gift until {date}. Subscribe to keep it after that — nothing is charged before you choose to.',
    includedIn: 'Included in {plan}',
    currentPlan: 'Your current plan',
    purchaseFailed: 'That purchase did not go through. Nothing was charged.',
    purchaseUnavailable: 'Purchasing is unavailable on this device.',
    nothingToRestore: 'Nothing to restore on this device.',
    noPlans: 'No plans are available right now.',
    notSetUp: 'Purchasing is not set up on this platform yet.',
    legal:
      'Subscriptions renew automatically until cancelled. Cancel any time from your Apple or Google account — cancelling stops the next renewal and keeps access until the current period ends.',
    /** The same promise for a purchase made on the web, which no Apple or Google account holds. */
    legalWeb:
      'Subscriptions renew automatically until cancelled. Cancel any time in Settings → Subscription → Manage or cancel — cancelling stops the next renewal and keeps access until the current period ends.',
    trialTerms: {
      one: '{count} day free, then {price} {period}',
      other: '{count} days free, then {price} {period}',
    },
    trialWeeks: {
      one: '{count} week free, then {price} {period}',
      other: '{count} weeks free, then {price} {period}',
    },
    perMonth: 'a month',
    perYear: 'a year',
    perLifetime: 'once',
    terms: 'Terms',
    privacy: 'Privacy',
    monthly: 'Monthly',
    yearly: 'Yearly',
    lifetime: 'One-off',
    headline: 'Go further with {plan}',
    savePercent: 'Save {percent}%',
    freeMonths: {
      one: '{count} month free',
      other: '{count} months free',
    },
    billingPeriod: 'Billing period',
    startTrial: {
      one: 'Start your free week',
      other: 'Start your {count} free weeks',
    },
    continueFree: 'Continue free',
    ownedHeadline: 'Everything in {plan} is yours',
    trialHeadlineWeeks: {
      one: 'Try {plan} free for a week',
      other: 'Try {plan} free for {count} weeks',
    },
    trialHeadlineDays: {
      one: 'Try {plan} free for {count} day',
      other: 'Try {plan} free for {count} days',
    },
    andMore: {
      one: 'And {count} more',
      other: 'And {count} more',
    },
    showLess: 'Show less',
    /**
     * A price and what it is per — "$6.66 a month" — in the order the language
     * says them; Turkish puts the period first. `{period}` is one of `perMonth`,
     * `perYear` or `perLifetime`.
     */
    pricePerPeriod: '{price} {period}',
    lifetimeDetail: 'One payment, nothing renews',
    timelineTitle: 'How your free trial works',
    timelineToday: 'Today: full access',
    timelineTodayBody: 'Everything in {plan} unlocks. Nothing to pay today.',
    timelineCancel: 'Cancel anytime',
    timelineCancelBody: 'Cancel at least a day before {date} and you won’t be charged.',
    timelineStarts: '{date}: your plan starts',
    timelineStartsBody: '{price} {period} from then on, until you cancel.',
    cancelAnytime: 'Cancel anytime',
    renewsSummary: '{price} {period}. Cancel anytime.',
    subscribe: 'Subscribe',
    startFreeTrial: 'Start your free trial',
    eula: 'Terms of Use (EULA)',
    planMark: 'LangX {plan}',
    heroChats: 'Meet as many {language} speakers as you like',
    heroChatsAny: 'Start as many new chats as you like',
    heroViewers: 'See who viewed your profile',
    heroFilters: 'Find exactly who you’re looking for',
    heroNearby: 'Find partners near you',
    chatLimitToday: {
      one: 'You’ve started {count} new chat in the last day. The next one opens at {time}.',
      other: 'You’ve started {count} new chats in the last day. The next one opens at {time}.',
    },
    chatLimitTomorrow: {
      one: 'You’ve started {count} new chat in the last day. The next one opens tomorrow at {time}.',
      other:
        'You’ve started {count} new chats in the last day. The next one opens tomorrow at {time}.',
    },
    viewersWeek: {
      one: '{count} person viewed your profile in the last week.',
      other: '{count} people viewed your profile in the last week.',
    },
    featurePartOf: '{feature} is part of {plan}.',
    freePromise: 'Replies and corrections stay free on every plan.',
    compareHeading: 'Compare',
    compareNewChats: 'New chats a day',
    compareTranslations: 'Translations a day',
    compareLanguages: 'Languages you learn',
    compareCopilot: 'Copilot answers a day',
    compareUnlimited: 'Unlimited',
    compareSoon: 'Soon',
    /** Beside a beta feature's name on the paywall, in its comparison row and on the plan page. One phrasing everywhere, the website and the docs included. */
    betaTag: 'Beta',
    compareIncluded: 'Included',
    compareNotIncluded: 'Not included',
    yearlyBadge: '{perMonth} · {saving}',
  },

  proWelcome: {
    titlePurchase: 'You’re Pro now',
    titleTrial: 'Your free Pro week has started',
    titleGift: {
      one: '{count} month of Pro, on us 🎁',
      other: '{count} months of Pro, on us 🎁',
    },
    titleGiftOpen: 'Pro, on us 🎁',
    titleReferral: {
      one: 'Your invites earned you {count} month of Pro',
      other: 'Your invites earned you {count} months of Pro',
    },
    titleStreak: {
      one: 'Your streak earned you {count} month of Pro',
      other: 'Your streak earned you {count} months of Pro',
    },
    titleMerge: 'Fluent and Polyglot are now one plan: Pro',
    body: 'Everything is unlocked. A few things to try first:',
    bodyMerge: 'Whichever you had, you now have all of it. A few things to try first:',
    andMore: 'and more',
    start: 'Start exploring',
  },

  /**
   * The Pro Week, behind `flags.proWeek`: seven days of Pro at sign-up, the
   * moment that replaces the end-of-onboarding paywall, the line Pro features
   * wear during it, and the recap on its last day. Never "free trial" — that
   * is the store's, and a purchase. `{date}` is a day and a month in the
   * reader's language; `{count}` in `startsBody` and `recapExtended` is the
   * streak that earns the second week, from `PRO_WEEK_RULES`.
   */
  proWeek: {
    startsTitle: 'Your Pro week starts now',
    startsBody: {
      one: 'Pro is yours until {date}. Practise {count} day in a row and it stays a second week.',
      other:
        'Pro is yours until {date}. Practise {count} days in a row and it stays a second week.',
    },
    yoursUntil: 'Pro · yours until {date}',
    recapEnds: 'Your Pro week ends {date}',
    recapEnded: 'Your Pro week has ended',
    recapLead: 'What you did with Pro that the free plan doesn’t do:',
    recapChats: {
      one: '{count} new chat past the free daily limit',
      other: '{count} new chats past the free daily limit',
    },
    recapTranslated: {
      one: '{count} message sent with a translation',
      other: '{count} messages sent with a translation',
    },
    recapLanguages: {
      one: 'Matched on {count} more language — it pauses on the free plan',
      other: 'Matched on {count} more languages — they pause on the free plan',
    },
    recapExtended: {
      one: '{count} day in a row kept Pro a second week.',
      other: '{count} days in a row kept Pro a second week.',
    },
    recapQuiet: 'Everything Pro opened stays open if you keep it.',
    keep: 'Keep Pro',
    storeFreeWeek: 'The store’s free week is still yours to start.',
  },

  /**
   * "Have a gift code?" under the paywall's button, and the small sheet it
   * opens. A code gives months of Pro — time, never money off, so none of
   * this says "discount". The errors answer the API's `reason` one to one.
   */
  giftCode: {
    link: 'Have a gift code?',
    title: 'Redeem a gift code',
    body: 'A gift code gives you months of LangX Pro. Type it as you got it — capitals don’t matter.',
    label: 'Gift code',
    redeem: 'Redeem',
    close: 'Close',
    pending: 'Your code worked. Pro will switch on in a few minutes.',
    unknown: 'We couldn’t find that code. Check the spelling and try again.',
    inactive: 'That code isn’t active any more.',
    expired: 'That code has expired.',
    exhausted: 'That code has been used up.',
    used: 'You’ve already used this code.',
    lifetime: 'You already have Pro for life, so there’s nothing to add.',
    official: 'This account can’t redeem gift codes.',
    unavailable: 'Gift codes aren’t available right now.',
    rateLimited: 'Too many tries. Wait a while, then try again.',
    failed: 'Something went wrong. Please try again.',
  },

  pickers: {
    searchCountries: 'Search countries',
    noCountryMatch: 'No country matches “{query}”',
    searchLanguages: { one: 'Search {count} language', other: 'Search {count} languages' },
  },

  weekly: {
    messages: 'Messages',
    summary: 'This week: {messages} and {corrections}.',
  },

  /*
   The Apple Watch app, whose words cannot come from `t()` at runtime: they are
   drawn by Swift on a second device. `scripts/generate-xcstrings.ts` copies
   the keys listed in `src/i18n/nativeKeys.ts` out of these catalogues into an
   Apple string catalogue the watch target compiles. So this block is still the
   one source of truth â it simply reaches the watch by a different road.
  */
  watch: {
    complication: 'Watch face',
    showsUnread: 'Unread',
    showsStreak: 'Streak',
    /*
     The Wear tile's two words, and the tile's alone. The app's own screen
     lists recent conversations and borrows `tabs.chats` and
     `chats.emptyTitle` for its title and empty state; a tile answers "how
     many are waiting", which is still this question.
    */
    unread: 'Unread',
    nothingUnread: 'Nothing unread',
    openOnPhone: 'Open LangX on your phone',
    phoneNotReachable: 'Phone not reachable',
    reply: 'Reply',
    sending: 'Sending…',
    sent: 'Sent',
    notSent: 'Not sent',
    loading: 'Loading…',
  },

  /*
   The widget gallery: the name under each widget and the line under that.

   These are the only widget strings that exist. Everything a widget *draws*
   is a word the app already wrote into the snapshot, which is how three
   families ship in eight languages without a catalogue — but the gallery is
   drawn by WidgetKit before the snapshot is read, so these eight have to
   travel the same road the watch's words do.
  */

  /*
   What the Shortcuts app, the Action Button and the Control Centre call these
   actions. Drawn by Apple rather than by us, so they travel the same road the
   watch's words do — `nativeKeys.ts`, then the generator, then a catalogue the
   app target now carries for the first time.
  */
  intents: {
    openEcho: 'Open Echo',
    openEchoDetail: 'Go straight to the cards due today.',
    openChats: 'Open my messages',
    openChatsDetail: 'Go straight to the chat list.',
    openConversation: 'Open a chat',
    openConversationDetail: 'Go straight to the conversation with somebody you are talking to.',
    conversationType: 'Conversation',
    conversationParameter: 'Chat with',
  },
  widget: {
    faceDetail: 'Your streak, or what is waiting, on the watch face.',
    streakName: 'Streak',
    streakDetail: 'Your run of days. Dim until today counts.',
    todayName: 'Today',
    todayDetail: 'Streak, unread and cards due, in one row.',
    activityName: 'Activity',
    activityDetail: 'Your practice, one square a day.',
    glanceName: 'Glance',
    glanceDetail: 'Streak and unread, for the Lock Screen and StandBy.',
    exchangeStartsIn: 'Starts in',
    exchangeEndsIn: 'Ends in',
  },
  recap: {
    meTitle: 'Your {month} recap',
    meBody: 'Your month on LangX, ready to share.',
    messages: {
      one: '{count} message',
      other: '{count} messages',
    },
    echoReviews: {
      one: '{count} Echo card reviewed',
      other: '{count} Echo cards reviewed',
    },
    quiet: 'A quiet month. The next one has already started.',
    share: 'Share my month',
    cardCaption: 'my month on LangX',
    shareMessage: 'My {month} on LangX: {messages}, {reviews}. Practise with me: {url}',
    failed: 'Could not load the recap.',
    /**
     * "Your Year": the same story over twelve months, where a month's words
     * would be wrong. Everything not here is shared with the month.
     */
    year: {
      meTitle: 'Your {year} recap',
      meBody: 'Your year on LangX, ready to share.',
      quiet: 'A quiet year. The next one starts with one message.',
      share: 'Share my year',
      cardCaption: 'my year on LangX',
      introKicker: 'Your year',
      introLine: 'A year of two languages. Here’s yours.',
      activeDaysLine: {
        one: '{count} active day this year.',
        other: '{count} active days this year.',
      },
      activeDaysOnlyLine: {
        one: 'day you practised this year.',
        other: 'days you practised this year.',
      },
      cardKicker: 'My year',
    },
    /**
     * The full-screen story `recap.tsx` plays, one number per slide. A slide's
     * line follows its big numeral, so each is the rest of that sentence.
     */
    story: {
      close: 'Close',
      next: 'Next',
      previous: 'Previous',
      slideOf: '{index} of {total}',
      introKicker: 'Your month',
      introLine: 'A month of two languages. Here’s yours.',
      introHint: 'Tap to go on',
      messagesKicker: 'You talked',
      messagesLine: {
        one: 'message in your language exchanges',
        other: 'messages in your language exchanges',
      },
      people: {
        one: 'with {count} person',
        other: 'with {count} people',
      },
      correctionsKicker: 'You gave back',
      correctionsLine: {
        one: 'sentence you corrected for someone learning your language',
        other: 'sentences you corrected for people learning your language',
      },
      echoKicker: 'You remembered',
      echoLine: {
        one: 'Echo card reviewed — a word that’s yours now',
        other: 'Echo cards reviewed — words that are yours now',
      },
      streakKicker: 'You kept showing up',
      streakLine: {
        one: 'day streak, and it’s still going.',
        other: 'day streak, and it’s still going.',
      },
      activeDaysLine: {
        one: '{count} active day this month.',
        other: '{count} active days this month.',
      },
      activeDaysOnlyLine: {
        one: 'day you practised this month.',
        other: 'days you practised this month.',
      },
      justLink: 'Just send the link',
      shareSlide: 'Share this slide',
    },
    /**
     * The words on the recap share card and on the story's last slide, which
     * shows the same numbers. The server draws the card, so in Arabic these
     * carry no Latin word: satori reverses one inside a right-to-left line.
     */
    card: {
      kicker: 'My month',
      people: {
        one: 'in two languages, with {count} person',
        other: 'in two languages, with {count} people',
      },
      languages: '{native} → learning {learning}',
      messages: {
        one: 'message sent',
        other: 'messages sent',
      },
      corrections: {
        one: 'sentence corrected',
        other: 'sentences corrected',
      },
      echoReviews: {
        one: 'Echo card reviewed',
        other: 'Echo cards reviewed',
      },
      activeDays: {
        one: 'day active',
        other: 'days active',
      },
      currentStreak: {
        one: 'day streak, still going',
        other: 'day streak, still going',
      },
      tokens: {
        one: 'token earned',
        other: 'tokens earned',
      },
    },
  },
  /**
   * Copilot, the AI helper in a v3 chat: Check my sentence and Say it from
   * the button beside send, Explain from a message's long-press menu. Every
   * answer is drawn blue under `label`, and nothing it writes is sent unless
   * the person sends it themselves.
   */
  copilot: {
    /** On every Copilot answer and on its consent sheet. Blue, never green: green is a person’s correction. The "AI can be wrong" disclosure is `consentWrong`, not this. */
    label: 'Copilot · Beta',
    /** Copilot cannot answer here at all — switched off, or not for this account. */
    off: 'Copilot is off.',
    consentTitle: 'Before you use Copilot',
    consentBody:
      'Copilot is an AI helper. It can check a sentence before you send it, help you say something in the language you are learning, explain a message or a correction, and suggest replies.',
    /**
     * Names the provider: App Review asks who receives the data, not just that
     * someone does. Version 2 of the sheet: Explain now sends one message the
     * other person wrote, which version 1 did not mention.
     */
    consentSends:
      'When you ask, the text you asked about goes to Anthropic, the company that runs the AI model, with your languages and levels. To explain a message, that is the one message you picked, which the other person wrote. For reply ideas, it includes the last few messages in the chat.',
    consentNever: 'Your name, email, photos and voice notes are never sent.',
    consentWrong:
      'AI can be wrong. Its answers are marked Copilot, and nothing reaches the other person unless you send it yourself.',
    consentAccept: 'Turn on Copilot',
    consentDecline: 'Not now',
    /** Screen-reader name of the blue button beside send, which opens the two-row menu. */
    button: 'Copilot',
    menuCheck: 'Check my sentence',
    /** `language` is the one they are learning, named in the app's language. */
    menuSayIt: 'Say it in {language}',
    /** Replaces the draft with Copilot's sentence. Nothing is sent. */
    useThis: 'Use this',
    keepMine: 'Keep mine',
    /** Check found nothing to change. */
    looksGood: 'Looks good.',
    close: 'Close',
    /** The row in a message's long-press menu. */
    explainAction: 'Explain',
    explainTitle: 'Explained',
    /** Above the options; tapping one puts it in the message, it does not send. */
    sayItTitle: 'Ways to say it',
    /** Screen-reader words while an answer is being written. */
    loading: 'Copilot is writing…',
    /** Today's allowance, on the card and the sheet. */
    left: { one: '{count} left today', other: '{count} left today' },
    /** At 0 left: when the next answer frees up, as a time of day. */
    moreAt: 'More at {time}',
    /** On the card above the composer, after the allowance: a quiet link to the Copilot page. */
    whatIsThis: 'What is this?',
    errQuota: 'You’ve used today’s Copilot answers. More at {time}.',
    /** The same, when the server did not say when. */
    errQuotaNoTime: 'You’ve used today’s Copilot answers.',
    errBusy: 'Copilot is busy. Try again later.',
    errNoAnswer: 'Copilot couldn’t answer that.',
    errNetwork: 'Couldn’t reach Copilot.',
    /** The chip above an empty composer when their newest message is unanswered, and the heading over the ideas. */
    replyIdeas: 'Reply ideas',
    /** Screen-reader name of that chip. */
    replyIdeasA11y: 'Ask Copilot for reply ideas',
    /** Screen-reader hint on each idea: tapping fills the draft, it does not send. */
    replyIdeaHint: 'Puts it in your message. Nothing is sent.',
    /** Screen-reader words for the header above the ideas. */
    replyIdeasCount: { one: '{count} reply idea', other: '{count} reply ideas' },
    /** The small action in the corner of every Copilot answer. */
    report: 'Report',
    reportA11y: 'Report this answer',
    reportTitle: 'Report this answer?',
    /**
     * The confirm sheet: what always goes to the team. Says the answer can quote
     * its subject — a Check answer is the draft, corrected — so the switch below
     * is not mistaken for the only way the words leave.
     */
    reportBody:
      'The LangX team will see this answer, which can quote the words it was about, and which Copilot help wrote it. Nothing is sent to the other person.',
    /** Off until switched on; the draft it would send is shown under it. */
    reportIncludeQuestion: 'Also send what you wrote',
    /** Explain and Reply ideas: no draft to offer, and nothing of the chat beyond what the answer quotes. */
    reportChatNotSent: 'Nothing else from your chat is sent with it.',
    reportSend: 'Send report',
    reportSent: 'Thanks — the team will look at it.',
    /** The row on the Privacy page, for an account Copilot is on for. */
    settingsTitle: 'Copilot',
    settingsOnBody: 'On. Your text goes to the AI provider only when you tap a Copilot button.',
    /** Under the row while consent is not given: Copilot asks before it is used. */
    settingsOffStateBody: 'Off. Copilot asks for your permission before it is used.',
    settingsOffTitle: 'Turn off Copilot?',
    /** Turning it off withdraws consent on the server. */
    settingsOffBody:
      'Nothing more of yours goes to the AI provider. Copilot asks again the next time you use it.',
    settingsOffConfirm: 'Turn off',
    settingsOffDone: 'Copilot is off.',
    /** Under the switch on the Privacy page: opens the Copilot page. */
    settingsAbout: 'What Copilot does',
    /**
     * The Copilot page (`screens/CopilotScreenV3.tsx`), shown to everybody,
     * whether Copilot is on for them or not. Every sentence here was checked
     * against the code it describes, and says what copilot.langx.io says.
     * Numbers arrive as params from `PLAN_LIMITS` and `COPILOT_RULES`; the
     * names of buttons arrive as params from the keys the chat itself uses,
     * so the page names what the person will see there.
     */
    page: {
      /** Under "Copilot · Beta", the page's name. The site's opening line. */
      tagline: 'An AI helper inside your chats. It never sends a word for you.',
      /** Under the tagline, for everybody: the beta is on both plans, and Pro is more answers. */
      allowance: 'Answers a day: {free} on the free plan, {pro} with Pro.',
      /** The page's one action, when Copilot answers this person. Opens the Chats tab. */
      tryIt: 'Try it in a chat',
      /**
       * The action for a guest where Copilot is on: a quota and a consent need
       * an account. In the hero, and again as the button at the page's foot.
       */
      signUp: 'Sign up to try it',
      helpsTitle: 'What it does',
      helpsIntro: 'One tap asks one question. Nothing is asked in the background.',
      /** Say it's name where no language is named; the chat's menu row is `menuSayIt`. */
      sayIt: 'Say it',
      checkBody:
        'Before you send, it checks your sentence and gives one reason for what it changes.',
      sayItBody: {
        one: 'Write it in your own language and get up to {count} way to say it in the one you are learning.',
        other:
          'Write it in your own language and get up to {count} ways to say it in the one you are learning.',
      },
      explainBody:
        'Hold their message or a correction to see what it means, or what changed and why.',
      replyIdeasBody: {
        one: 'When their message is waiting, get up to {count} short reply to change and send yourself.',
        other:
          'When their message is waiting, get up to {count} short replies to change and send yourself.',
      },
      /**
       * The worked examples under each help. Drawn by the page, never written
       * by the AI, and labelled so. The learner's sentences are in a language
       * the reader is learning — Spanish here, English in the other seven —
       * and the reasons are in the reader's own, as Copilot writes them.
       */
      example: {
        label: 'Illustration, not a real answer',
        /** What is in the message box, not sent. */
        draft: 'Your draft',
        partner: 'Your partner',
        checkDraft: 'Me gusta mucho los perros.',
        checkFixed: 'Me gustan mucho los perros.',
        checkReason: 'With a plural like “los perros”, the verb is “gustan”.',
        sayItAsked: 'Can we talk tomorrow instead?',
        sayItOption1: '¿Y si mejor hablamos mañana?',
        sayItGloss1: 'casual',
        sayItOption2: '¿Podríamos hablar mañana?',
        sayItGloss2: 'more polite',
        explainOriginal: 'Ayer yo voy al cine.',
        explainCorrected: 'Ayer fui al cine.',
        explainAnswer:
          '“Ayer” (yesterday) puts it in the past, so “voy” (I go) becomes “fui” (I went).',
        replyTheirs: '¿Y tú qué haces este finde?',
        replyIdea1: 'Voy a la playa con unos amigos.',
        replyIdea2: 'Todavía no lo sé. ¿Y tú?',
      },
      whenTitle: 'When it helps',
      /** Each moment is a question, and its line names the help that answers it. */
      whenCheck: 'Not sure a sentence is right?',
      whenCheckBody: 'Ask “{check}” before you send it.',
      whenSayIt: 'Know what to say, but not how?',
      whenSayItBody: 'Write it in your language and ask “{sayIt}”.',
      whenExplain: 'Lost in a message or a correction?',
      whenExplainBody: 'Hold it and choose “{explain}”.',
      whenReplyIdeas: 'Stuck for a reply?',
      whenReplyIdeasBody: 'Tap “{replyIdeas}”, then make one your own.',
      howTitle: 'How to use it',
      step1: 'Open a chat',
      step1Body: 'Copilot works inside a conversation you already have.',
      step2: 'Tap the help you want',
      step2Body:
        'Type, then tap the blue button beside Send for “{check}” or “{sayIt}”. Hold their message or a correction for “{explain}”. When their message is waiting, “{replyIdeas}” sits above the empty box.',
      step3: 'Agree, the first time',
      step3Body: 'A sheet says what is sent and to whom. Nothing is sent before you agree.',
      step4: 'Read it, then decide',
      step4Body: 'Use it, change it or close it. Only Send sends, and only you press it.',
      trustTitle: 'You stay in charge',
      trustPartner: 'Your partner never sees it',
      trustPartnerBody: 'Answers show on your screen, never in the chat.',
      trustSend: 'Nothing is sent for you',
      trustSendBody: '“{useThis}” and a reply idea only fill your message box.',
      trustOff: 'You can turn it off',
      /** The path to the switch, from the names its screens carry: Settings → Privacy → Copilot. */
      trustOffBody:
        '{settings} → {privacy} → {copilot}. Nothing more of yours goes to the AI provider.',
      trustReport: 'You can report an answer',
      trustReportBody:
        'Tap “{report}” on any answer. The LangX team sees it; your partner does not.',
      /** The official @copilot account, which does not take messages yet (`OFFICIAL_WRITABLE`). */
      accountTitle: 'The Copilot account',
      /** The grey badge on its card, drawn only while it is closed. */
      accountSoon: 'Coming soon',
      accountClosed:
        'A chat of its own, for questions about the app. It takes no messages yet; for now, Copilot works inside your chats with people.',
      /** Once `OFFICIAL_WRITABLE.copilot` is true: what the assistant behind it answers. */
      accountOpen: 'A chat of its own, for questions about the app, a bug or an idea.',
      faq: {
        personQ: 'Is Copilot a person or a tutor?',
        personA:
          'Neither. It is an AI helper inside a chat with a real person. You tap one of its helps, and it answers that one question.',
        wrongQ: 'Can it be wrong?',
        wrongA:
          'Yes, in any language. Read each answer as a suggestion, keep your own words when you prefer them, and tap “{report}” on an answer that is wrong.',
        partnerQ: 'Can my partner see that I used it?',
        partnerA:
          'No. Your partner sees none of your Copilot answers. What you send is your own message, whether or not Copilot helped.',
        allowanceQ: 'How many answers do I get?',
        /** Rolling, not daily: each answer comes back a day after it was used (`QUOTA_WINDOW_MS`). */
        allowanceA:
          '{free} a day on the free plan and {pro} with Pro, shared by all its helps. Each one comes back a day after you used it, not all at midnight. An answer counts only when Copilot writes a new one: a question asked recently, or one it could not answer, costs nothing.',
        sentQ: 'What is sent to the AI?',
        /** Followed by the consent sheet's own two sentences, `consentSends` and `consentNever`. */
        sentA: 'Nothing until you agree, and then only when you ask.',
        languagesQ: 'Which languages does it work in?',
        languagesA:
          'It explains in the language your app is set to. “{check}” reads the language you wrote in, “{sayIt}” writes in the language you are learning, and reply ideas come in the language of the chat.',
        hiddenQ: 'Why don’t I see it?',
        hiddenA:
          'It works inside a conversation you already have, and its button shows once you type. It is not in chats with accounts that take no messages, such as @langx, and it needs an account with a verified email. As a beta, it can also be switched off for everyone.',
        accountQ: 'Can I chat with @copilot?',
        accountClosedA:
          'Not yet. The @copilot account is coming soon. For now it takes no messages, and Copilot works inside your chats with people.',
        accountOpenA: 'Yes. Write to @copilot as you would to anyone, and ask it about the app.',
      },
      /** The link card at the foot, over copilot.langx.io. */
      siteTitle: 'Every detail, on Copilot’s own site',
    },
  },
  /**
   * Venus's daily streak story (`flags.venusStories`): the full-screen player
   * that opens when the day's streak counts. `playerA11y` names the video by
   * the streak day it is for, a label rather than a count, so it is no plural.
   */
  venus: {
    /**
     * Her page (`/venus`). The words about the videos come in two sets, one
     * for each side of `flags.venusStories`; the "Soon" keys are the ones
     * shown while it is off. No count of days is written anywhere: how many
     * videos there are is whatever the bucket's manifest holds.
     */
    page: {
      title: 'Venus',
      tagline: 'LangX’s own cat. Her stickers are free for everyone.',
      factVideos: 'Streak videos',
      factVideosSoon: 'Videos coming soon',
      factFree: 'Free',
      watchIntro: 'Watch the introduction',
      whoTitle: 'Who she is',
      whoBody: 'Venus is LangX’s cat and mascot. Her stickers say the rest.',
      doesTitle: 'What she does',
      videosTitle: 'A video for your day',
      videosBody:
        'Once your day counts, Venus has a short video for it. It opens by itself the first time, and you can watch it again all day.',
      comebackTitle: 'A welcome back',
      comebackBody:
        'Start again after a streak ends, and your first day back has a video of its own.',
      keepTitle: 'Days you reach stay open',
      keepBody:
        'Every day up to your longest streak stays here to watch again. Days you have not reached yet are locked.',
      videosSoonTitle: 'Videos are on the way',
      videosSoonBody:
        'Venus is getting short videos for your streak days. Until then, her stickers work in every chat.',
      archiveTitle: 'Her videos',
      archiveIntro: 'Days up to your longest streak are open. Tap one to watch it again.',
      /** The archive's button; the count is every day it will show, locked ones too. */
      showAll: { one: 'Show {count} day', other: 'Show all {count} days' },
      showFewer: 'Show fewer',
      stickersTitle: 'Her stickers',
      stickersIntro: {
        one: '{count} sticker in every account. It works in every chat.',
        other: '{count} stickers in every account. They work in every chat.',
      },
      linkTitle: 'More about Venus on langx.io',
      qWho: 'Who is Venus?',
      aWho: 'LangX’s cat and mascot. Her sticker pack comes with every account, so she is in your sticker keyboard from the start.',
      qWhenSoon: 'When do the videos come?',
      aWhenSoon:
        'They are not out yet. When they are, you will find them here and on your streak page.',
      qWhen: 'When does a new video come?',
      aWhen:
        'As soon as your day counts. A day counts when you open LangX or practise. The video opens by itself the first time, and stays on your streak page for the rest of the day. A very long streak can go past the last day she has a video for.',
      qMissed: 'Can I watch days I missed?',
      aMissed:
        'Any day up to your longest streak, from this page. Days you have not reached yet stay locked until you get there.',
      qBreaks: 'What if my streak breaks?',
      aBreaks:
        'The days you reached stay open here. When you start again, your first day back has a welcome-back video.',
      qShare: 'Can I share a video?',
      aShare:
        'Yes. When a video ends, share it to your story or send it to a friend, or save it. In a browser that cannot share a file, it downloads instead.',
      qLanguage: 'Are the videos in my language?',
      aLanguage: 'Yes. They play in the language LangX is set to.',
      qFree: 'Are her stickers free?',
      aFree: {
        one: 'Yes. Its {count} sticker comes with every account, from the start.',
        other: 'Yes. All {count} come with every account, from the start.',
      },
      qOtherApps: 'Can I use her stickers in other apps?',
      aOtherAppsBoth:
        'The buttons above add her stickers to WhatsApp and Telegram. In LangX, every one works in every chat.',
      aOtherAppsWhatsApp:
        'If WhatsApp is on your phone, the button above adds her stickers to it. In LangX, every one works in every chat.',
      /**
       * Where the WhatsApp button is not drawn — the web, or a phone without
       * WhatsApp — while the phone app does have it.
       */
      aOtherAppsWhatsAppPhone:
        'On a phone with WhatsApp, this page in the LangX app has a button that adds her stickers to WhatsApp. In LangX, every one works in every chat.',
      aOtherAppsTelegram:
        'The button above adds her stickers to Telegram. In LangX, every one works in every chat.',
      /**
       * Where the WhatsApp button is not drawn — the web, or a phone without
       * WhatsApp — while the phone app does have it.
       */
      aOtherAppsTelegramWhatsAppPhone:
        'The button above adds her stickers to Telegram. On a phone with WhatsApp, this page in the LangX app has one for WhatsApp too. In LangX, every one works in every chat.',
      aOtherAppsChats: 'Not from the app yet. In LangX, every one works in every chat.',
    },
    /**
     * The strip of her days on the streak page, and the cover tiles it shares
     * with her page. `day` is a label for which day a video is for, not a
     * count, so it is no plural.
     */
    strip: {
      title: 'Venus’s videos',
      seeAll: 'See all',
      linkBody: 'LangX’s cat, and what she does for your streak',
      today: 'Today',
      day: 'Day {day}',
      todayNew: 'Today’s video, day {day}, not watched yet',
      todayA11y: 'Today’s video, day {day}',
      lockedA11y: 'Day {day}, locked until your streak gets there',
      watchDay: 'Watch day {day}',
    },
    playerA11y: 'Venus, day {day}',
    tapForSound: 'Tap for sound',
    play: 'Play',
    pause: 'Pause',
    share: 'Share',
    downloaded: 'Video downloaded',
    shareFailed: 'Couldn’t share the video. Try again.',
    watchAgain: 'Watch today’s video',
    /** The panel when the video ends: the streak, the day, and what to do with it. */
    endStreak: { one: '{count}-day streak', other: '{count}-day streak' },
    endTitle: 'Day {day} with Venus',
    endBody: 'Put it in your story, or send it to a friend.',
    shareVideo: 'Share video',
    /** The same button in a browser that cannot share a file, where it downloads instead. */
    downloadVideo: 'Download video',
    replay: 'Watch again',
  },
} as const

export type EnMessages = typeof en
