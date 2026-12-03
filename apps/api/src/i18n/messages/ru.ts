import type { Localized } from '@langx/shared'
import type { ServerMessages } from './en'

export const ru: Localized<ServerMessages> = {
  push: {
    /**
     * Russian splits at 1, at 2–4, and at 5+ — and again at 21, 22–24, 25+,
     * which is why this is a plural entry and not a string with a number in
     * front of it.
     */
    streakTitle: {
      one: 'Серия из {count} дня! 🔥',
      few: 'Серия из {count} дней! 🔥',
      many: 'Серия из {count} дней! 🔥',
      other: 'Серия из {count} дня! 🔥',
    },
    streakBody: 'Открой LangX сегодня, чтобы её сохранить.',
    streakRepairTitle: 'Вернись к своей серии',
    streakRepairBody: 'Починка заполнит вчерашний день, и серия продолжится.',
    echoTitle: {
      one: '{count} карточка ждёт',
      few: '{count} карточки ждут',
      many: '{count} карточек ждут',
      other: '{count} карточки ждут',
    },
    echoBody: 'Несколько минут сейчас — и они останутся с тобой.',
    profileVisitsTitle: {
      one: '{count} человек посмотрел твой профиль',
      few: 'Твой профиль посмотрели: {count}',
      many: 'Твой профиль посмотрели: {count}',
      other: 'Твой профиль посмотрели: {count}',
    },
    profileVisitsBody: 'Нажми, чтобы увидеть кто.',
    badgeOneTitle: 'Новый значок: {label} 🏅',
    badgeManyTitle: {
      one: 'У тебя {count} новый значок 🏅',
      few: 'У тебя {count} новых значка 🏅',
      many: 'У тебя {count} новых значков 🏅',
      other: 'У тебя {count} новых значка 🏅',
    },
    badgeBody: 'Отличная работа. Так держать.',
    meetingTitle: 'Языковой обмен через час',
    meetingBody: 'Нажми, чтобы открыть беседу.',
    callIncomingVoice: 'Входящий аудиозвонок',
    callIncomingVideo: 'Входящий видеозвонок',
    bountyTitle: {
      one: '{count} токен за твоё сообщение 🎉',
      few: '{count} токена за твоё сообщение 🎉',
      many: '{count} токенов за твоё сообщение 🎉',
      other: '{count} токена за твоё сообщение 🎉',
    },
    bountyBody: 'Мы прочитали твоё сообщение — оно того стоило.',
    reportRewardTitle: {
      one: '{count} токен за помощь в защите LangX 🛡️',
      few: '{count} токена за помощь в защите LangX 🛡️',
      many: '{count} токенов за помощь в защите LangX 🛡️',
      other: '{count} токена за помощь в защите LangX 🛡️',
    },
    reportRewardBody: 'Мы рассмотрели твою жалобу. Спасибо.',
    moderatorRewardTitle: {
      one: '{count} токен за модерацию LangX 🛡️',
      few: '{count} токена за модерацию LangX 🛡️',
      many: '{count} токенов за модерацию LangX 🛡️',
      other: '{count} токена за модерацию LangX 🛡️',
    },
    moderatorRewardBody: 'Оператор проверил одно из твоих решений. Спасибо.',
    adminGiftTitle: {
      one: '{count} токен от LangX 🎁',
      few: '{count} токена от LangX 🎁',
      many: '{count} токенов от LangX 🎁',
      other: '{count} токена от LangX 🎁',
    },
    adminGiftBody: 'Небольшое спасибо от команды LangX.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'Добавь фото',
      addPhotoBody: 'Профили с лицом получают больше ответов.',
      awayTitle: 'Люди всё ещё здесь',
      awayBody: 'Новые собеседники.',
      awayLongTitle: 'Мы здесь, когда захочешь',
      awayLongBody: 'Серия и токены ждут.',
      limitReachedTitle: 'Ты часто упираешься в лимиты',
      limitReachedBody: 'Тариф снимает их.',
      trialEndingTitle: 'Бесплатная неделя заканчивается через два дня',
      trialEndingBody: 'Продлить — одно касание.',
      winBackTitle: 'Твой тариф закончился',
      winBackBody: 'Всё созданное на месте.',
      tokensWaitingTitle: {
        one: 'Ждёт {count} токен',
        few: 'Ждут {count} токена',
        many: 'Ждут {count} токенов',
        other: 'Ждут {count} токена',
      },
      tokensWaitingBody: 'Открой кошелёк.',
      blackFridayTitle: 'Чёрная пятница: скидка {percent}% на Pro',
      blackFridayBody: 'На первый месяц или год, до 31 декабря.',
      inviteFriendTitle: 'Пригласи знакомого',
      inviteFriendBody: 'Токены получите оба.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} подписался на тебя',

      followBody: 'Нажми, чтобы открыть профиль.',

      correctionTitle: '{name} исправил твою фразу',

      correctionBody: 'Нажми, чтобы прочитать исправление.',

      answerTitle: '{name} озвучил твою фразу',

      answerBody: 'Нажми, чтобы послушать.',

      commentTitle: '{name} прокомментировал твой пост',

      commentBody: 'Нажми, чтобы прочитать.',

      commentReplyTitle: '{name} ответил на твой комментарий',

      commentReplyBody: 'Нажми, чтобы прочитать ответ.',

      testimonialTitle: 'Новый отзыв в твоём профиле от {name}',

      testimonialBody: 'Нажми, чтобы прочитать.',

      likesTitle: {
        one: 'Твой пост получил {count} лайк',
        few: 'Твой пост получил {count} лайка',
        many: 'Твой пост получил {count} лайков',
        other: 'Твой пост получил {count} лайка',
      },

      likesBody: 'Кому-то понравился твой пост.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        one: 'Вчерашний пул принёс тебе {count} токен',
        few: 'Вчерашний пул принёс тебе {count} токена',
        many: 'Вчерашний пул принёс тебе {count} токенов',
        other: 'Вчерашний пул принёс тебе {count} токена',
      },

      poolBody: 'Нажми, чтобы открыть кошелёк.',

      giftTitle: 'Почасовой подарок готов',

      giftBody: 'Открой кошелёк и забери.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'Платёж не прошёл',
    billingEndedTitle: 'Твой тариф закончился',
    billingBody: 'Нажми, чтобы проверить тариф.',
    billingTrialEndingTitle: 'Бесплатный пробный период закончится {date}',
    billingTrialEndingBody: 'Нажми, чтобы посмотреть тариф и как отменить подписку.',
    lifetimeGiftTitle: '{plan} — навсегда 🎉',
    lifetimeGiftBody: {
      one: 'Это заслужил твой {total} токен из v1.',
      few: 'Это заслужили твои {total} токена из v1.',
      many: 'Это заслужили твои {total} токенов из v1.',
      other: 'Это заслужили твои {total} токена из v1.',
    },
    securityBody: 'Если это не ты, открой LangX.',
    securityBodyDevice: 'С устройства {device}. Если это не ты, открой LangX.',
    security: {
      newSignInTitle: 'Новый вход в аккаунт',
      passwordChangedTitle: 'Пароль изменён',
      methodLinkedTitle: 'Добавлен способ входа',
      methodUnlinkedTitle: 'Удалён способ входа',
    },
  },

  email: {
    ignore: 'Если запрос был не от тебя, просто проигнорируй это письмо.',
    orPaste: 'Или вставь эту ссылку: {url}',

    deleteSubject: 'Подтверди удаление аккаунта LangX',
    deletePreheader: 'Ещё один шаг для удаления аккаунта LangX',
    deleteBody: {
      one: 'Мы получили запрос на удаление твоего аккаунта LangX. Подтверди ниже, и он будет поставлен в очередь на удаление — у тебя есть {count} день, чтобы передумать: просто войди снова.',
      few: 'Мы получили запрос на удаление твоего аккаунта LangX. Подтверди ниже, и он будет поставлен в очередь на удаление — у тебя есть {count} дня, чтобы передумать: просто войди снова.',
      many: 'Мы получили запрос на удаление твоего аккаунта LangX. Подтверди ниже, и он будет поставлен в очередь на удаление — у тебя есть {count} дней, чтобы передумать: просто войди снова.',
      other:
        'Мы получили запрос на удаление твоего аккаунта LangX. Подтверди ниже, и он будет поставлен в очередь на удаление — у тебя есть {count} дня, чтобы передумать: просто войди снова.',
    },
    deleteButton: 'Удалить аккаунт',
    deleteText: 'Подтверди удаление аккаунта LangX: {url}',
    deleteInvalid: 'Срок действия ссылки истёк или она уже использована.',
    deleteConfirmTitle: 'Удаление аккаунта LangX',
    deleteConfirmBody: {
      one: 'Аккаунт будет поставлен в очередь на удаление. Вход в течение {count} дня отменяет его.',
      few: 'Аккаунт будет поставлен в очередь на удаление. Вход в течение {count} дней отменяет его.',
      many: 'Аккаунт будет поставлен в очередь на удаление. Вход в течение {count} дней отменяет его.',
      other:
        'Аккаунт будет поставлен в очередь на удаление. Вход в течение {count} дней отменяет его.',
    },
    deleteConfirmButton: 'Да, удалить аккаунт',
    deleteDoneTitle: 'Аккаунт поставлен в очередь на удаление',
    deleteDoneBody: {
      one: 'Войди в течение {count} дня — и всё вернётся.',
      few: 'Войди в течение {count} дней — и всё вернётся.',
      many: 'Войди в течение {count} дней — и всё вернётся.',
      other: 'Войди в течение {count} дней — и всё вернётся.',
    },
    deleteDonePurge: 'Данные удаляются {date}.',

    verifySubject: 'Подтверди почту в LangX',
    verifyPreheader: 'Подтверди почту, чтобы завершить настройку LangX',
    verifyBody: 'Подтверди, что это твой адрес, чтобы завершить создание аккаунта.',
    verifyButton: 'Подтвердить почту',
    verifyText: 'Подтверди почту в LangX: {url}',

    resetSubject: 'Сброс пароля LangX',
    resetPreheader: 'Сброс пароля LangX',
    resetBody: 'Кто-то запросил сброс пароля для этого аккаунта. Если это твой запрос:',
    resetButton: 'Сбросить пароль',
    resetText: 'Сброс пароля LangX: {url}',
    magicLinkSubject: 'Твоя ссылка для входа в LangX',
    magicLinkPreheader: 'Нажми, чтобы войти в LangX',
    magicLinkBody: {
      one: 'Нажми кнопку, чтобы войти. Ссылка работает один раз и истекает через {count} минуту.',
      few: 'Нажми кнопку, чтобы войти. Ссылка работает один раз и истекает через {count} минуты.',
      many: 'Нажми кнопку, чтобы войти. Ссылка работает один раз и истекает через {count} минут.',
      other: 'Нажми кнопку, чтобы войти. Ссылка работает один раз и истекает через {count} минуты.',
    },
    magicLinkButton: 'Войти в LangX',
    magicLinkText: {
      one: 'Войти в LangX (одноразовая ссылка, истекает через {count} минуту): {url}',
      few: 'Войти в LangX (одноразовая ссылка, истекает через {count} минуты): {url}',
      many: 'Войти в LangX (одноразовая ссылка, истекает через {count} минут): {url}',
      other: 'Войти в LangX (одноразовая ссылка, истекает через {count} минуты): {url}',
    },

    existingSubject: 'У тебя уже есть аккаунт LangX',
    existingPreheader: 'У тебя уже есть аккаунт LangX',
    existingBody:
      'Кто-то попытался зарегистрироваться с этой почтой, но аккаунт для неё уже существует. Чтобы войти, сбрось пароль или войди через Google или Apple с этим адресом.',
    existingButton: 'Сбросить пароль',
    existingText: 'У тебя уже есть аккаунт LangX. Сбрось пароль здесь: {url}',

    existingLinkBody: {
      one: 'Кто-то попытался зарегистрироваться с этой почтой, но у тебя здесь уже есть аккаунт с твоим профилем. Нажми, чтобы войти, — пароль не нужен. Ссылка работает один раз и истекает через {count} минуту.',
      few: 'Кто-то попытался зарегистрироваться с этой почтой, но у тебя здесь уже есть аккаунт с твоим профилем. Нажми, чтобы войти, — пароль не нужен. Ссылка работает один раз и истекает через {count} минуты.',
      many: 'Кто-то попытался зарегистрироваться с этой почтой, но у тебя здесь уже есть аккаунт с твоим профилем. Нажми, чтобы войти, — пароль не нужен. Ссылка работает один раз и истекает через {count} минут.',
      other:
        'Кто-то попытался зарегистрироваться с этой почтой, но у тебя здесь уже есть аккаунт с твоим профилем. Нажми, чтобы войти, — пароль не нужен. Ссылка работает один раз и истекает через {count} минуты.',
    },
    existingLinkText: {
      one: 'У тебя уже есть аккаунт LangX. Войди здесь (одноразовая ссылка, истекает через {count} минуту): {url}',
      few: 'У тебя уже есть аккаунт LangX. Войди здесь (одноразовая ссылка, истекает через {count} минуты): {url}',
      many: 'У тебя уже есть аккаунт LangX. Войди здесь (одноразовая ссылка, истекает через {count} минут): {url}',
      other:
        'У тебя уже есть аккаунт LangX. Войди здесь (одноразовая ссылка, истекает через {count} минуты): {url}',
    },

    whyThisMail: 'Ты получаешь это из-за настроек уведомлений в LangX.',
    unsubscribeLink: 'Отключить эти письма',
    unsubscribeText: 'Отключить эти письма: {url}',
    managePrefs: 'Все настройки уведомлений',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'Скачай приложение',
    getAppScan: 'Отсканируй телефоном или открой',
    getAppPlatforms: 'iPhone · Android · Браузер',
    /** The one button a streak email has. */
    openChats: 'Отправить сообщение',

    digestSubject: {
      one: '{count} непрочитанное сообщение в LangX',
      few: 'Непрочитанных сообщений в LangX: {count}',
      many: 'Непрочитанных сообщений в LangX: {count}',
      other: 'Непрочитанных сообщений в LangX: {count}',
    },
    digestPreheader: 'Ждут твоего ответа',
    /**
     * `one` is 21 and 31 unread too, often from several people, so it takes
     * the other forms' sentence — "{names} написал(а) вам" was one person
     * writing once. The names arrive in the nominative, joined by
     * `Intl.ListFormat`, so they stand after «пишут:», which takes them as
     * they are; «от» wanted the genitive.
     */
    digestBody: {
      one: 'У тебя {count} непрочитанное сообщение — пишут: {names}.',
      few: 'У тебя {count} непрочитанных сообщения — пишут: {names}.',
      many: 'У тебя {count} непрочитанных сообщений — пишут: {names}.',
      other: 'У тебя {count} непрочитанного сообщения — пишут: {names}.',
    },
    digestMore: {
      one: 'И ещё {count} диалог.',
      few: 'И ещё диалогов: {count}.',
      many: 'И ещё диалогов: {count}.',
      other: 'И ещё диалогов: {count}.',
    },
    digestButton: 'Прочитать и ответить',

    visitsSubject: {
      one: 'На этой неделе твой профиль посмотрел {count} человек',
      few: 'На этой неделе твой профиль посмотрели: {count}',
      many: 'На этой неделе твой профиль посмотрели: {count}',
      other: 'На этой неделе твой профиль посмотрели: {count}',
    },
    visitsPreheader: 'Твой профиль замечают',
    visitsBody: {
      one: 'За последнюю неделю твой профиль посмотрел {count} человек.',
      few: 'За последнюю неделю твой профиль посмотрели: {count}.',
      many: 'За последнюю неделю твой профиль посмотрели: {count}.',
      other: 'За последнюю неделю твой профиль посмотрели: {count}.',
    },
    visitsNames: 'Среди них: {names}.',
    visitsLocked: 'Оформи подписку, чтобы увидеть кто.',
    visitsButton: 'Посмотреть, кто заходил',

    badgeOneSubject: 'Новый значок: {label}',
    badgeManySubject: {
      one: 'У тебя {count} новый значок',
      few: 'У тебя {count} новых значка',
      many: 'У тебя {count} новых значков',
      other: 'У тебя {count} новых значка',
    },
    badgeBody: 'Он уже в твоём профиле — его видно всем.',
    badgeButton: 'Посмотреть значки',

    unsubscribeTitle: 'Отключить эти письма?',
    unsubscribeBody:
      'Ты перестанешь получать {kind} на почту. Уведомления на телефоне не изменятся.',
    unsubscribeConfirm: 'Отключить',
    unsubscribeAll: 'Или отключить все письма от LangX',
    unsubscribedTitle: 'Готово — больше не придут.',
    unsubscribedBody: 'Включить обратно можно в любой момент в LangX: Настройки → Уведомления.',
    unsubscribeInvalid:
      'Ссылка недействительна. Открой LangX и измени это в Настройках → Уведомления.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: 'Твой {month} в LangX',

    newsletterPreheader: 'Месяц в цифрах — твоих и общих',

    newsletterYours: 'Твой месяц',

    newsletterEverybody: 'Месяц всех',

    newsletterQuiet:
      'У тебя этот месяц прошёл тихо — ни сообщений, ни исправлений. У тех, кто ниже, — нет, и они всё ещё здесь.',

    newsletterMessages: 'Отправлено сообщений',

    newsletterCorrections: 'Сделано исправлений',
    newsletterPosts: 'Сделано публикаций',

    newsletterTokens: 'Заработано токенов',

    newsletterStreak: 'Серия сегодня',

    newsletterNewMembers: 'Новых участников',

    newsletterMessagesSent: 'Отправлено сообщений',

    newsletterCorrectionsMade: 'Сделано исправлений',

    newsletterTokensGiven: 'Роздано токенов',

    newsletterButton: 'Открыть LangX',

    newsletterSeeMonth: 'Посмотреть свой месяц',

    /** The day's replies to somebody's posts, in one letter. */

    /**
     * `one` is also 21, 31… replies, so every form keeps the number. Neither
     * "ваш пост" nor "ваши посты": the replies may all be to one post or
     * spread over several, and «то, что ты публикуешь» is true of both.
     * «Сегодня» goes with the replies, not the posting — the letter counts the
     * last day's replies to posts of any age.
     */
    feedDigestSubject: {
      one: '{count} ответ за сегодня на то, что ты публикуешь',
      few: '{count} ответа за сегодня на то, что ты публикуешь',
      many: '{count} ответов за сегодня на то, что ты публикуешь',
      other: '{count} ответа за сегодня на то, что ты публикуешь',
    },

    feedDigestPreheader: 'На то, что ты публикуешь, ответили',

    feedDigestBody: {
      one: 'Сегодня на то, что ты публикуешь, пришёл {count} ответ.',
      few: 'Сегодня на то, что ты публикуешь, пришло {count} ответа.',
      many: 'Сегодня на то, что ты публикуешь, пришло {count} ответов.',
      other: 'Сегодня на то, что ты публикуешь, пришло {count} ответа.',
    },

    feedDigestCorrections: {
      one: '{count} исправление',
      few: '{count} исправления',
      many: '{count} исправлений',
      other: '{count} исправления',
    },

    feedDigestAnswers: {
      one: '{count} запись',
      few: '{count} записи',
      many: '{count} записей',
      other: '{count} записи',
    },

    feedDigestComments: {
      one: '{count} комментарий',
      few: '{count} комментария',
      many: '{count} комментариев',
      other: '{count} комментария',
    },

    feedDigestMore: {
      one: 'И ещё {count} пост.',
      few: 'И ещё {count} поста.',
      many: 'И ещё {count} постов.',
      other: 'И ещё {count} поста.',
    },

    feedDigestButton: 'Читать ответы',

    feedDigestPhoto: 'Твоё фото',

    feedDigestVideo: 'Твоё видео',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'Люди, с которыми можно попрактиковаться',

    matchesPreheader: 'Новые люди, чьи языки совпадают с твоими',

    matchesBody: '{names} говорят на языках, которые ты учишь, и учат твой.',

    matchesButton: 'Посмотреть, кто здесь',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody:
      'Они уже в твоём кошельке. Пул каждую ночь делится между всеми, кто накануне кому-то помог.',

    walletButton: 'Открыть кошелёк',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      one: 'Завтра у тебя {count} звонок',
      few: 'Завтра у тебя {count} звонка',
      many: 'Завтра у тебя {count} звонков',
      other: 'Завтра у тебя {count} звонка',
    },

    meetingsPreheader: 'Что у тебя запланировано на завтра',

    /**
     * «Вы договорились» became «у тебя назначен»: «ты договорился» would have
     * had to guess who is reading. The participle agrees with the number —
     * «назначен 21 звонок», but «назначено 2 звонка», «назначено 5 звонков» —
     * and `other`, the fraction form, keeps the genitive singular:
     * «назначено 1,5 звонка».
     */
    meetingsBody: {
      one: 'На завтра у тебя назначен {count} звонок.',
      few: 'На завтра у тебя назначено {count} звонка.',
      many: 'На завтра у тебя назначено {count} звонков.',
      other: 'На завтра у тебя назначено {count} звонка.',
    },

    meetingsButton: 'Открыть чаты',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'Добавь фото — и тебя найдут',

      addPhotoBody:
        'Профили с лицом получают заметно больше ответов. Это десять секунд, и фото можно поменять когда угодно.',

      addPhotoButton: 'Добавить фото',

      streakBrokeSubject: {
        one: 'Серия из {count} дня прервалась',
        few: 'Серия из {count} дней прервалась',
        many: 'Серия из {count} дней прервалась',
        other: 'Серия из {count} дня прервалась',
      },

      streakBrokeBody: 'Вчера пропущено. Починка из магазина вернёт день, и серия продолжится.',

      streakBrokeButton: 'Починить вчера',

      awaySubject: 'Здесь продолжают заниматься и без тебя',

      awayBody: 'Прошла неделя. Появились новые собеседники, а твои языки те же.',

      awayButton: 'Посмотреть, кто здесь',

      awayLongSubject: 'После этого письма мы замолчим',

      awayLongBody:
        'Месяц — долгий срок. Твой аккаунт, серия и токены на месте, если они тебе нужны, и это последнее, что мы об этом скажем.',

      awayLongButton: 'Открыть LangX',

      limitReachedSubject: 'Ты упираешься в бесплатные лимиты',

      limitReachedBody:
        'За последние дни дневной лимит заканчивался у тебя трижды. Тариф снимает их — больше разговоров и больше переводов каждый день.',

      limitReachedButton: 'Посмотреть тарифы',

      trialEndingSubject: 'Бесплатная неделя заканчивается через два дня',

      trialEndingBody:
        'После этого аккаунт вернётся на бесплатный тариф. Всё созданное останется, но лимиты вернутся. Продлить — одно касание.',

      trialEndingButton: 'Сохранить тариф',

      winBackSubject: 'Твой тариф закончился неделю назад',

      winBackBody:
        'Ничего не забрали — серия, токены и всё написанное на месте. Закончились только платные лимиты.',

      winBackButton: 'Посмотреть тарифы',

      tokensWaitingSubject: {
        one: 'Тебя ждёт {count} токен',
        few: 'Тебя ждут {count} токена',
        many: 'Тебя ждут {count} токенов',
        other: 'Тебя ждут {count} токена',
      },

      tokensWaitingBody:
        'За токены покупают заморозки серии, починку дней, рамки и титулы. Твои лежат уже две недели.',

      tokensWaitingButton: 'Открыть кошелёк',

      blackFridaySubject: 'Чёрная пятница: скидка {percent}% на первый месяц или год Pro',

      blackFridayBody:
        'До 31 декабря первый месяц или первый год Pro стоит на {percent}% меньше. Потом подписка продлевается по обычной цене, а отменить её можно в любой момент.',

      blackFridayButton: 'Посмотреть предложение',

      inviteFriendSubject: 'Вдвоём заниматься лучше',

      inviteFriendBody:
        'Пригласи знакомого — токены получите оба, когда он придёт. Ссылка в настройках.',

      inviteFriendButton: 'Взять ссылку',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'Добро пожаловать в LangX',

    welcomePreheader: 'До первого разговора — одно касание',

    welcomeTitle: 'Добро пожаловать, {name}',

    welcomeBody: 'Твой профиль доступен по адресу {handle}. Вот с чего обычно начинают:',

    welcomeStep1: 'Найди того, кто говорит на языке, который ты учишь, и поздоровайся.',

    welcomeStep2: 'Поделись чем-нибудь из своего дня в Ленте — и попроси исправление, если хочешь.',

    welcomeStep3: 'Возвращайся завтра — два дня подряд начинают серию.',

    welcomeButton: 'Найти собеседника',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'Подтверди адрес электронной почты',

    verifyReminderPreheader: 'Одно касание — и аккаунт готов',

    verifyReminderBody:
      'Твоему аккаунту LangX не хватает одного: подтверждения, что этот адрес твой. Ссылка ниже это сделает.',

    verifyReminderText: 'Подтверди адрес электронной почты: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'Тариф: {tier}',

    billing: {
      paymentFailedTitle: 'Платёж LangX не прошёл',

      paymentFailedBody:
        'Магазин не смог списать оплату подписки. Он попробует снова, а твой тариф пока остаётся активным.',

      paymentFailedButton: 'Проверить тариф',

      planEndedTitle: 'Твой тариф LangX закончился',

      planEndedBody:
        'Подписка закончилась, и аккаунт вернулся на бесплатный тариф. Всё созданное тобой на месте.',

      planEndedButton: 'Посмотреть тарифы',
      trialEndingTitle: 'Пробный период LangX Pro закончится {date}',
      trialEndingBody:
        'Если ты его не отменишь, магазин, где оформлена подписка, {date} спишет оплату за выбранный тариф по цене, которую он тебе показал, и будет продлевать подписку, пока ты её не отменишь. Отмени раньше — и ничего не заплатишь; Pro останется до {date}.',
      trialEndingCancelAppStore:
        'Чтобы отменить на iPhone или iPad: Настройки → твоё имя → Подписки → LangX → Отменить подписку. Apple просит сделать это минимум за день до конца пробного периода.',
      trialEndingCancelPlayStore:
        'Чтобы отменить на Android: Google Play → значок профиля → Платежи и подписки → Подписки → LangX → Отменить подписку.',
      trialEndingCancelWeb:
        'Чтобы отменить: LangX в браузере → Настройки → Подписка → Управлять или отменить.',
      trialEndingCancelOther:
        'Чтобы отменить, открой страницу подписок в магазине, где оформлена подписка.',
      trialEndingButton: 'Посмотреть тариф',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'Устройство',

    securityPlace: 'Место',

    securityWhen: 'Когда',

    securityNotYou:
      'Если это не ты, сразу смени пароль — это завершит сеансы на всех остальных устройствах.',

    securityButton: 'Сменить пароль',

    security: {
      newSignInTitle: 'Новый вход в твой аккаунт LangX',

      newSignInBody: 'Кто-то вошёл в твой аккаунт с устройства, которого мы раньше не видели.',

      passwordChangedTitle: 'Пароль LangX изменён',

      passwordChangedBody: 'Пароль твоего аккаунта только что изменили.',

      methodLinkedTitle: 'К твоему аккаунту LangX добавлен способ входа',

      methodLinkedBody: 'К аккаунту подключён вход через Google или Apple.',

      methodUnlinkedTitle: 'Из твоего аккаунта LangX удалён способ входа',

      methodUnlinkedBody: 'Один из способов входа в аккаунт отключён.',
    },

    kind: {
      messages: 'сводки сообщений',
      streak: 'напоминания о стрике',
      profileVisits: 'сводки визитов в профиль',
      social: 'события ленты',
      wallet: 'новости о токенах',
      promotions: 'новости и предложения',
      all: 'письма от LangX',
      v1contact: 'единственное сообщение о новом LangX',
    },
    bountySubject: {
      one: 'Тебе начислен {count} токен за твоё сообщение',
      few: 'Тебе начислено {count} токена за твоё сообщение',
      many: 'Тебе начислено {count} токенов за твоё сообщение',
      other: 'Тебе начислено {count} токена за твоё сообщение',
    },
    bountyPreheader: 'Спасибо за сообщение.',
    bountyBody: {
      one: 'Мы прочитали твоё сообщение и добавили в кошелёк {count} токен. Так это приложение и становится лучше — спасибо.',
      few: 'Мы прочитали твоё сообщение и добавили в кошелёк {count} токена. Так это приложение и становится лучше — спасибо.',
      many: 'Мы прочитали твоё сообщение и добавили в кошелёк {count} токенов. Так это приложение и становится лучше — спасибо.',
      other:
        'Мы прочитали твоё сообщение и добавили в кошелёк {count} токена. Так это приложение и становится лучше — спасибо.',
    },
    bountyButton: 'Открыть кошелёк',
    bountyText: {
      one: 'За твоё сообщение в кошелёк добавлен {count} токен: {url}',
      few: 'За твоё сообщение в кошелёк добавлено {count} токена: {url}',
      many: 'За твоё сообщение в кошелёк добавлено {count} токенов: {url}',
      other: 'За твоё сообщение в кошелёк добавлено {count} токена: {url}',
    },

    suspendedSubject: 'Твой аккаунт LangX заблокирован',
    suspendedPreheader: 'Жалобу на твой аккаунт рассмотрели',
    suspendedUntilBody:
      'Жалобу на твой аккаунт рассмотрел человек, и аккаунт заблокирован до {until}. До этого времени ты не можешь пользоваться LangX, а твой профиль скрыт из поиска и подбора.',
    suspendedPermanentBody:
      'Жалобу на твой аккаунт рассмотрел человек, и аккаунт заблокирован навсегда. Твой профиль скрыт из поиска и подбора.',
    suspendedReason: 'Причина: {reason}',
    suspendedAppeal:
      'Если это ошибка, ты можешь подать апелляцию из приложения — до трёх раз — или ответить на это письмо.',
    suspendedText:
      'Твой аккаунт LangX заблокирован. {detail} {reason} Ты можешь подать апелляцию из приложения, до трёх раз.',
    suspensionUpdatedSubject: 'Блокировка твоего аккаунта LangX изменена',
    suspensionUpdatedPreheader: 'Мы рассмотрели твою апелляцию',
    suspensionUpdatedShortened:
      'Мы прочитали твою апелляцию. Блокировка теперь заканчивается {until}.',
    suspensionUpdatedLifted:
      'Мы прочитали твою апелляцию. Блокировка снята — ты снова можешь пользоваться LangX.',
    suspensionUpdatedText: 'Блокировка твоего аккаунта LangX изменена. {detail}',
    suspensionUpdatedKept: 'Мы прочитали твою апелляцию. Блокировка остаётся в силе.',
    suspensionUpdatedReplyLabel: 'Наш ответ:',
    suspensionUpdatedAppealAgain:
      'Если хочешь что-то добавить, можешь снова подать апелляцию из приложения.',
    officialNoteSubject: 'Сообщение от LangX',
    officialNotePreheader: 'Письмо от команды LangX',
    officialNoteInApp: 'Это же сообщение есть в твоём чате с @langx в приложении.',
    lifetimeGiftSubject: '{plan} — навсегда',
    lifetimeGiftButton: 'Посмотреть тариф',
    proGiftSubject: '🎁 LangX Pro в подарок',
    proGiftButton: 'Открыть LangX',
    proGiftEndingSubject: '⏳ Твой подарок Pro заканчивается {date}',
    proGiftEndingButton: 'Посмотреть тариф',
  },

  lifetimeGift: {
    intro: 'Поздравляем — {plan} теперь твой навсегда.',
    earned: {
      one: 'К концу v1 у тебя был {total} токен. Именно это его и заслужило: подарок достался аккаунтам, которые построили прежний LangX. Он никогда не истекает, и платить ничего не нужно.',
      few: 'К концу v1 у тебя было {total} токена. Именно это его и заслужило: подарок достался аккаунтам, которые построили прежний LangX. Он никогда не истекает, и платить ничего не нужно.',
      many: 'К концу v1 у тебя было {total} токенов. Именно это его и заслужило: подарок достался аккаунтам, которые построили прежний LangX. Он никогда не истекает, и платить ничего не нужно.',
      other:
        'К концу v1 у тебя было {total} токена. Именно это его и заслужило: подарок достался аккаунтам, которые построили прежний LangX. Он никогда не истекает, и платить ничего не нужно.',
    },
    wallet: {
      one: 'Старый баланс перенесён из расчёта сто токенов v1 к одному, так что {carried} из них уже в новом кошельке. Сегодня в нём {balance} токен.',
      few: 'Старый баланс перенесён из расчёта сто токенов v1 к одному, так что {carried} из них уже в новом кошельке. Сегодня в нём {balance} токена.',
      many: 'Старый баланс перенесён из расчёта сто токенов v1 к одному, так что {carried} из них уже в новом кошельке. Сегодня в нём {balance} токенов.',
      other:
        'Старый баланс перенесён из расчёта сто токенов v1 к одному, так что {carried} из них уже в новом кошельке. Сегодня в нём {balance} токена.',
    },
  },
  proGift: {
    introAdmin: {
      one: '🎁 {count} месяц LangX Pro в подарок. Спасибо, что ты с нами!',
      few: '🎁 {count} месяца LangX Pro в подарок. Спасибо, что ты с нами!',
      many: '🎁 {count} месяцев LangX Pro в подарок. Спасибо, что ты с нами!',
      other: '🎁 {count} месяца LangX Pro в подарок. Спасибо, что ты с нами!',
    },
    introAdminWeeks: {
      one: '🎁 {count} неделя LangX Pro в подарок. Спасибо, что ты с нами!',
      few: '🎁 {count} недели LangX Pro в подарок. Спасибо, что ты с нами!',
      many: '🎁 {count} недель LangX Pro в подарок. Спасибо, что ты с нами!',
      other: '🎁 {count} недели LangX Pro в подарок. Спасибо, что ты с нами!',
    },
    introReferral: {
      one: '🎉 {friends} друга по твоему приглашению уже общаются в LangX. {count} месяц Pro — твой!',
      few: '🎉 {friends} друга по твоему приглашению уже общаются в LangX. {count} месяца Pro — твои!',
      many: '🎉 {friends} друга по твоему приглашению уже общаются в LangX. {count} месяцев Pro — твои!',
      other:
        '🎉 {friends} друга по твоему приглашению уже общаются в LangX. {count} месяца Pro — твои!',
    },
    introReferralWeeks: {
      one: '🎉 Человек по твоему приглашению уже общается в LangX. {count} неделя Pro — твоя, и для него тоже есть Pro!',
      few: '🎉 Человек по твоему приглашению уже общается в LangX. {count} недели Pro — твои, и для него тоже есть Pro!',
      many: '🎉 Человек по твоему приглашению уже общается в LangX. {count} недель Pro — твои, и для него тоже есть Pro!',
      other:
        '🎉 Человек по твоему приглашению уже общается в LangX. {count} недели Pro — твои, и для него тоже есть Pro!',
    },
    introInvitedWeeks: {
      one: '🎉 Твой первый настоящий разговор в LangX! Ты здесь по приглашению, поэтому {count} неделя Pro — твоя.',
      few: '🎉 Твой первый настоящий разговор в LangX! Ты здесь по приглашению, поэтому {count} недели Pro — твои.',
      many: '🎉 Твой первый настоящий разговор в LangX! Ты здесь по приглашению, поэтому {count} недель Pro — твои.',
      other:
        '🎉 Твой первый настоящий разговор в LangX! Ты здесь по приглашению, поэтому {count} недели Pro — твои.',
    },
    introStreak: {
      one: '🔥 {days} дней подряд, это невероятно! В благодарность дарим тебе {count} месяц Pro.',
      few: '🔥 {days} дней подряд, это невероятно! В благодарность дарим тебе {count} месяца Pro.',
      many: '🔥 {days} дней подряд, это невероятно! В благодарность дарим тебе {count} месяцев Pro.',
      other:
        '🔥 {days} дней подряд, это невероятно! В благодарность дарим тебе {count} месяца Pro.',
    },
    introStreakWeeks: {
      one: '🔥 {days} дней подряд, вот это настрой! В благодарность дарим тебе {count} неделю Pro.',
      few: '🔥 {days} дней подряд, вот это настрой! В благодарность дарим тебе {count} недели Pro.',
      many: '🔥 {days} дней подряд, вот это настрой! В благодарность дарим тебе {count} недель Pro.',
      other:
        '🔥 {days} дней подряд, вот это настрой! В благодарность дарим тебе {count} недели Pro.',
    },
    introPartner: {
      one: '🎁 {name} дарит тебе {count} неделю LangX Pro. Скажи спасибо в чате!',
      few: '🎁 {name} дарит тебе {count} недели LangX Pro. Скажи спасибо в чате!',
      many: '🎁 {name} дарит тебе {count} недель LangX Pro. Скажи спасибо в чате!',
      other: '🎁 {name} дарит тебе {count} недели LangX Pro. Скажи спасибо в чате!',
    },
    introCode: {
      one: '🎟️ Код {code} сработал: {count} месяц LangX Pro — твой.',
      few: '🎟️ Код {code} сработал: {count} месяца LangX Pro — твои.',
      many: '🎟️ Код {code} сработал: {count} месяцев LangX Pro — твои.',
      other: '🎟️ Код {code} сработал: {count} месяца LangX Pro — твои.',
    },
    perks:
      'Теперь ты можешь:\n💬 начинать сколько угодно новых разговоров\n🌍 переводить без ограничений\n👀 видеть, кто смотрел твой профиль, и заходить незаметно\n✨ выделяться в «Поиске» и фильтровать по полу и городу',
    andMore: '…и не только.',
    until: 'До {date} Pro твой — пользуйся с удовольствием! 💛',
    untilPaying:
      'Твоя подписка продолжается как обычно. А если она когда-нибудь закончится, до {date} у тебя всё равно будет Pro.',
    reminderWeek:
      '⏳ Напоминаем: {date} твой подарок Pro заканчивается. Варианты тарифа — в разделе Настройки → Подписка.',
    reminderDay: '⏳ Завтра, {date}, твой подарок Pro заканчивается.',
    ended:
      'Твой подарок Pro закончился. Спасибо, что практикуешься с нами, — до встречи в чатах! 💛',
    reminderWeekWelcome:
      '⏳ Напоминаем: {date} твоя неделя Pro заканчивается. Варианты тарифа — в разделе Настройки → Подписка.',
    reminderDayWelcome:
      '⏳ Завтра, {date}, твоя неделя Pro заканчивается. Варианты тарифа — в разделе Настройки → Подписка.',
    endedWelcome:
      'Твоя неделя Pro закончилась. Спасибо, что практикуешься с нами, — до встречи в чатах! 💛',
    languagesPauseSoon:
      '🌍 Языки, добавленные за это время, будут приостановлены в «Поиске», когда ты вернёшься на бесплатный тариф. Они останутся в твоём профиле.',
    languagesPaused:
      '🌍 Языки, добавленные за это время, приостановлены в «Поиске»: теперь у тебя бесплатный тариф. Они остаются в твоём профиле.',
  },
  reportReason: {
    spam: 'Спам',
    scam: 'Мошенничество или просьбы о деньгах',
    harassment: 'Домогательства',
    hateSpeech: 'Язык вражды',
    inappropriateContent: 'Неприемлемый контент',
    fakeProfile: 'Фальшивый профиль',
    underage: {
      one: 'Младше {count} года',
      few: 'Младше {count} лет',
      many: 'Младше {count} лет',
      other: 'Младше {count} года',
    },
    other: 'Другое',
  },
  official: {
    welcome:
      'Привет, добро пожаловать в LangX! 👋 Рады, что ты с нами.\n\nСамое интересное начинается в разделе «Поиск»: найди того, кто учит твой язык и говорит на том, который нужен тебе, поздоровайся — дальше практика идёт сама. По пути копятся токены.\n\nСюда приходят новости о LangX, так что заглядывай. И LangX — проект с открытым кодом: он становится лучше потому, что люди нам рассказывают. Если что-то сломалось или есть идея, что нам стоит сделать, «Настройки → О приложении → Обратная связь» попадёт прямо к нам. Мы читаем всё. И если знаешь кого-то, кому здесь понравится, «Настройки → Поделиться и пригласить» принесёт токены вам обоим.',
    welcomeRate:
      'И ещё, если будет настроение: оценка LangX в {store} действительно помогает людям нас найти. Совершенно без обязательств.',
    welcomeClosing: 'Удачной практики — и успехов тебе. 💛',
    welcomeBack:
      'Привет — рады снова тебя видеть. 👋 Ты с нами ещё с первого LangX, и теперь в твоём профиле есть значок, который об этом говорит. Он есть только у тех, кто пришёл из v1, и больше ни у кого не появится.',
    welcomeBackWhatsNew:
      'Многое изменилось. Исправления стали отдельной частью приложения, за помощь другим начисляются токены, а «Обзор» ищет того, кто учит твой язык и говорит на том, который нужен тебе. Идея та же, но теперь есть место сделать её как следует — осмотрись.',
    welcomeBackClosing:
      'Сюда приходят новости о LangX, так что заглядывать стоит. Если чего-то не хватает или что-то сломалось, «Настройки → О приложении → Обратная связь» попадёт прямо к нам. Хорошо, что ты снова с нами. 💛',
    heardAbout: {
      question:
        'Короткий вопрос, и больше не отвлекаю: откуда ты знаешь о LangX? Нажми подходящий вариант — так мы поймём, где искать таких людей, как ты.',
      store: 'App Store или Google Play',
      search: 'Google или другой поисковик',
      ai: 'ChatGPT или другой ИИ',
      friend: 'От друзей',
      tiktokInstagram: 'TikTok или Instagram',
      youtube: 'YouTube',
      appList: 'Подборка приложений или сайт с отзывами',
      other: 'Где-то ещё',
    },
    reportReward: {
      one: 'Спасибо за жалобу. Мы её рассмотрели и добавили в кошелёк {count} токен за то, что ты помогаешь LangX оставаться хорошим местом для учёбы. Тот, на кого подана жалоба, никогда не узнает, кто её отправил.',
      few: 'Спасибо за жалобу. Мы её рассмотрели и добавили в кошелёк {count} токена за то, что ты помогаешь LangX оставаться хорошим местом для учёбы. Тот, на кого подана жалоба, никогда не узнает, кто её отправил.',
      many: 'Спасибо за жалобу. Мы её рассмотрели и добавили в кошелёк {count} токенов за то, что ты помогаешь LangX оставаться хорошим местом для учёбы. Тот, на кого подана жалоба, никогда не узнает, кто её отправил.',
      other:
        'Спасибо за жалобу. Мы её рассмотрели и добавили в кошелёк {count} токена за то, что ты помогаешь LangX оставаться хорошим местом для учёбы. Тот, на кого подана жалоба, никогда не узнает, кто её отправил.',
    },
    moderatorReward: {
      one: 'Спасибо за модерацию. Оператор проверил одно из твоих решений и добавил в кошелёк {count} токен.',
      few: 'Спасибо за модерацию. Оператор проверил одно из твоих решений и добавил в кошелёк {count} токена.',
      many: 'Спасибо за модерацию. Оператор проверил одно из твоих решений и добавил в кошелёк {count} токенов.',
      other:
        'Спасибо за модерацию. Оператор проверил одно из твоих решений и добавил в кошелёк {count} токена.',
    },
    adminGift: {
      one: 'Небольшое спасибо от команды LangX: мы добавили в кошелёк {count} токен. Приятной практики! 🎁',
      few: 'Небольшое спасибо от команды LangX: мы добавили в кошелёк {count} токена. Приятной практики! 🎁',
      many: 'Небольшое спасибо от команды LangX: мы добавили в кошелёк {count} токенов. Приятной практики! 🎁',
      other:
        'Небольшое спасибо от команды LangX: мы добавили в кошелёк {count} токена. Приятной практики! 🎁',
    },
    suspensionEnded:
      'Срок блокировки истёк, и твой аккаунт снова открыт. 👋 Твой профиль снова виден в разделе «Поиск» и в результатах поиска, а чаты остались на своих местах.\n\nПожалуйста, помоги LangX оставаться хорошим местом для учёбы: ещё одна подтверждённая жалоба может закрыть аккаунт навсегда. Если ты считаешь, что произошла ошибка, «Настройки → О приложении → Обратная связь» попадёт к человеку.',
    assistantOffline:
      'Сейчас я не могу отвечать на сообщения. Если это терпит, попробуй позже; если нет — напиши на {email}, там прочитает человек.',
    assistantLimit:
      'Больше я сейчас ответить не могу — попробуй через несколько часов.\n\nОт меня ничего не зависит: пожаловаться на кого-то можно из его профиля, отправить ошибку или идею — из настроек, а на {email} в любое время ответит человек.',
    assistantError: 'На моей стороне что-то сломалось. Попробуй отправить ещё раз через минуту.',
    assistantRefusal:
      'С этим я помочь не могу. Если я тебя неправильно понял, на {email} ответит человек.',
  },
  feedbackReply: {
    bug: 'Привет! Спасибо за сообщение — мы прочитали и разбираемся.',
    feature: 'Привет! Спасибо за идею — мы прочитали и добавили её в список.',
    copilot:
      'Привет! Спасибо за отзыв об этом ответе Copilot — мы прочитали, и такие сообщения помогают нам улучшать Copilot.',
    modApplication:
      'Привет! Спасибо за заявку в модераторы — мы читаем каждый ответ и напишем здесь, когда примем решение.',
    issue: 'Следить можно здесь: {url}',
  },
  cards: {
    badgeKicker: 'Новый значок',
    badgeEarnedOn: 'Получен {date}',
  },
  badgeNames: {
    v3: {
      languages_2: 'Две нити',
      languages_3: 'Коса',
      languages_5: 'Пять прядей',
      calls_1: 'Телефон из банок',
      calls_10: 'Длинная линия',
      calls_50: 'Коммутатор',
      echo_100: 'Рябь',
      echo_1000: 'Волна',
      echo_5000: 'Прилив',
      testimonials_1: 'Лоскут',
      testimonials_5: 'Пэчворк',
      testimonials_20: 'Лоскутное одеяло',
      guide_3: 'Штопка',
      guide_10: 'Починка',
      guide_50: 'Ткач',
      openers_10: 'Открытая дверь',
      openers_50: 'Свет на крыльце',
      openers_200: 'Открытый дом',
    },
    firstCorrection: 'Первое исправление',
    streakDays: {
      one: '{formatted} день',
      few: '{formatted} дня',
      many: '{formatted} дней',
      other: '{formatted} дня',
    },
    corrections: {
      one: '{formatted} исправление',
      few: '{formatted} исправления',
      many: '{formatted} исправлений',
      other: '{formatted} исправления',
    },
    messagesSent: {
      one: '{formatted} сообщение',
      few: '{formatted} сообщения',
      many: '{formatted} сообщений',
      other: '{formatted} сообщения',
    },
    tokensEarned: {
      one: 'заработан {formatted} токен',
      few: 'заработано {formatted} токена',
      many: 'заработано {formatted} токенов',
      other: 'заработано {formatted} токена',
    },
    memberDays: {
      one: '{formatted} день в LangX',
      few: '{formatted} дня в LangX',
      many: '{formatted} дней в LangX',
      other: '{formatted} дня в LangX',
    },
    earlyAdopter: 'Первопроходец',
    languages: {
      one: '{formatted} язык',
      few: '{formatted} языка',
      many: '{formatted} языков',
      other: '{formatted} языка',
    },
    calls: {
      one: '{formatted} звонок',
      few: '{formatted} звонка',
      many: '{formatted} звонков',
      other: '{formatted} звонка',
    },
    echo: {
      one: '{formatted} повторение',
      few: '{formatted} повторения',
      many: '{formatted} повторений',
      other: '{formatted} повторения',
    },
    testimonials: {
      one: '{formatted} партнёр',
      few: '{formatted} партнёра',
      many: '{formatted} партнёров',
      other: '{formatted} партнёра',
    },
    guide: {
      one: '{formatted} человек',
      few: '{formatted} человека',
      many: '{formatted} человек',
      other: '{formatted} человека',
    },
    openers: {
      one: '{formatted} ответ',
      few: '{formatted} ответа',
      many: '{formatted} ответов',
      other: '{formatted} ответа',
    },
  },
}
