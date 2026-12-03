import type { Localized } from '@langx/shared'
import type { ServerMessages } from './en'

export const tr: Localized<ServerMessages> = {
  push: {
    streakTitle: { one: '{count} günlük seri! 🔥', other: '{count} günlük seri! 🔥' },
    streakBody: "Seriyi sürdürmek için bugün LangX'i aç.",
    streakRepairTitle: 'Serine kaldığın yerden devam et',
    streakRepairBody: 'Bir onarım dünü doldurur, serin devam eder.',
    echoTitle: {
      one: '1 kart hazır',
      other: '{count} kart hazır',
    },
    echoBody: 'Şimdi birkaç dakika, sonra aklında kalır.',
    profileVisitsTitle: { one: '1 kişi profiline baktı', other: '{count} kişi profiline baktı' },
    profileVisitsBody: 'Kim olduğunu görmek için dokun.',
    badgeOneTitle: 'Yeni rozet: {label} 🏅',
    badgeManyTitle: { one: '1 yeni rozet kazandın 🏅', other: '{count} yeni rozet kazandın 🏅' },
    badgeBody: 'Güzel iş. Böyle devam.',
    meetingTitle: 'Dil değişiminize bir saat kaldı',
    meetingBody: 'Sohbeti açmak için dokun.',
    callIncomingVoice: 'Gelen sesli arama',
    callIncomingVideo: 'Gelen görüntülü arama',
    bountyTitle: {
      one: 'Bildirimin için {count} jeton 🎉',
      other: 'Bildirimin için {count} jeton 🎉',
    },
    bountyBody: 'Yazdıklarını okuduk, değdi.',
    reportRewardTitle: {
      one: "LangX'i güvende tuttuğun için {count} jeton 🛡️",
      other: "LangX'i güvende tuttuğun için {count} jeton 🛡️",
    },
    reportRewardBody: 'Bildirdiğin şeyi inceledik. Teşekkürler.',
    moderatorRewardTitle: {
      one: 'Moderasyonun için {count} jeton 🛡️',
      other: 'Moderasyonun için {count} jeton 🛡️',
    },
    moderatorRewardBody: 'Bir yönetici kararlarından birini inceledi. Teşekkürler.',
    adminGiftTitle: {
      one: "LangX'ten {count} jeton 🎁",
      other: "LangX'ten {count} jeton 🎁",
    },
    adminGiftBody: 'LangX ekibinden küçük bir teşekkür.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'Bir fotoğraf ekle',
      addPhotoBody: 'Yüzü olan profiller çok daha fazla cevap alıyor.',
      awayTitle: 'İnsanlar hâlâ burada',
      awayBody: 'Pratik yapacak yeni insanlar var.',
      awayLongTitle: 'Sen gelene kadar buradayız',
      awayLongBody: 'Serin ve jetonların bekliyor.',
      limitReachedTitle: 'Ücretsiz sınırlara takılıp duruyorsun',
      limitReachedBody: 'Bir plan bunları kaldırır.',
      trialEndingTitle: 'Ücretsiz haftan iki gün sonra bitiyor',
      trialEndingBody: 'Sürdürmek tek dokunuş.',
      winBackTitle: 'Planın bir hafta önce bitti',
      winBackBody: 'Oluşturduğun her şey hâlâ burada.',
      tokensWaitingTitle: { one: '{count} jeton bekliyor', other: '{count} jeton bekliyor' },
      tokensWaitingBody: 'Cüzdanını aç.',
      blackFridayTitle: "Black Friday: Pro'da %{percent} indirim",
      blackFridayBody: "İlk ay ya da ilk yıl, 31 Aralık'a kadar.",
      inviteFriendTitle: 'Bir arkadaşını davet et',
      inviteFriendBody: 'O katılınca ikiniz de jeton kazanırsınız.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} seni takip etmeye başladı',

      followBody: 'Profiline bakmak için dokun.',

      correctionTitle: '{name} cümleni düzeltti',

      correctionBody: 'Düzeltmeyi okumak için dokun.',

      answerTitle: '{name} cümleni seslendirdi',

      answerBody: 'Dinlemek için dokun.',

      commentTitle: '{name} gönderine yorum yaptı',

      commentBody: 'Okumak için dokun.',

      commentReplyTitle: '{name} yorumuna yanıt verdi',

      commentReplyBody: 'Yanıtı okumak için dokun.',

      testimonialTitle: '{name} profiline bir yorum yazdı',

      testimonialBody: 'Okumak için dokun.',

      likesTitle: { one: 'Gönderin 1 beğeni aldı', other: 'Gönderin {count} beğeni aldı' },

      likesBody: 'Gönderini beğendiler.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        one: 'Dünkü havuz sana 1 jeton ödedi',
        other: 'Dünkü havuz sana {count} jeton ödedi',
      },

      poolBody: 'Cüzdanını açmak için dokun.',

      giftTitle: 'Saatlik hediyen hazır',

      giftBody: 'Cüzdanı aç ve al.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'Ödemen alınamadı',
    billingEndedTitle: 'Planın sona erdi',
    billingBody: 'Planını kontrol etmek için dokun.',
    billingTrialEndingTitle: 'Ücretsiz deneme süren {date} tarihinde bitiyor',
    billingTrialEndingBody: 'Planını ve nasıl iptal edeceğini görmek için dokun.',
    lifetimeGiftTitle: '{plan}, ömür boyu 🎉',
    lifetimeGiftBody: {
      one: 'v1’deki {total} jetonun kazandırdı.',
      other: 'v1’deki {total} jetonun kazandırdı.',
    },
    securityBody: 'Bu sen değilsen LangX’i aç.',
    securityBodyDevice: '{device} üzerinden. Bu sen değilsen LangX’i aç.',
    security: {
      newSignInTitle: 'Hesabına yeni giriş',
      passwordChangedTitle: 'Şifren değiştirildi',
      methodLinkedTitle: 'Yeni giriş yöntemi eklendi',
      methodUnlinkedTitle: 'Bir giriş yöntemi kaldırıldı',
    },
  },

  email: {
    ignore: 'Bunu sen istemediysen bu e-postayı yok sayabilirsin.',
    orPaste: 'Ya da bu bağlantıyı yapıştır: {url}',

    deleteSubject: 'LangX hesabını silmek istediğini onayla',
    deletePreheader: 'LangX hesabını silmek için son bir adım',
    deleteBody: {
      one: 'LangX hesabını silmeyi istedin. Aşağıdan onayla, hesabın silinmek üzere sıraya alınsın — fikrini değiştirmek için {count} günün var, tekrar giriş yapman yeterli.',
      other:
        'LangX hesabını silmeyi istedin. Aşağıdan onayla, hesabın silinmek üzere sıraya alınsın — fikrini değiştirmek için {count} günün var, tekrar giriş yapman yeterli.',
    },
    deleteButton: 'Hesabımı sil',
    deleteText: 'LangX hesabının silinmesini onayla: {url}',
    deleteInvalid: 'Bu bağlantının süresi dolmuş ya da zaten kullanılmış.',
    deleteConfirmTitle: 'LangX hesabını sil',
    deleteConfirmBody: {
      one: 'Bu, hesabını silinmek üzere sıraya alır. {count} gün içinde tekrar giriş yaparsan iptal olur.',
      other:
        'Bu, hesabını silinmek üzere sıraya alır. {count} gün içinde tekrar giriş yaparsan iptal olur.',
    },
    deleteConfirmButton: 'Evet, hesabımı sil',
    deleteDoneTitle: 'Hesabın silinmek üzere sıraya alındı',
    deleteDoneBody: {
      one: '{count} gün içinde tekrar giriş yap, her şey geri gelsin.',
      other: '{count} gün içinde tekrar giriş yap, her şey geri gelsin.',
    },
    deleteDonePurge: 'Veriler {date} tarihinde siliniyor.',

    verifySubject: 'LangX e-posta adresini doğrula',
    verifyPreheader: 'LangX kurulumunu bitirmek için e-postanı doğrula',
    verifyBody: 'Hesabının kurulumunu bitirmek için bu adresin sana ait olduğunu onayla.',
    verifyButton: 'E-postayı doğrula',
    verifyText: 'LangX e-posta adresini doğrula: {url}',

    resetSubject: 'LangX parolanı sıfırla',
    resetPreheader: 'LangX parolanı sıfırla',
    resetBody: 'Bu hesap için bir parola sıfırlama isteği geldi. Bu sensen:',
    resetButton: 'Parolayı sıfırla',
    resetText: 'LangX parolanı sıfırla: {url}',
    magicLinkSubject: 'LangX giriş bağlantın',
    magicLinkPreheader: 'LangX’e girmek için dokun',
    magicLinkBody: {
      one: 'Giriş yapmak için düğmeye dokun. Bağlantı bir kez çalışır ve {count} dakika içinde geçersiz olur.',
      other:
        'Giriş yapmak için düğmeye dokun. Bağlantı bir kez çalışır ve {count} dakika içinde geçersiz olur.',
    },
    magicLinkButton: 'LangX’e gir',
    magicLinkText: {
      one: 'LangX’e gir (bir kez çalışır, {count} dakikada geçersiz olur): {url}',
      other: 'LangX’e gir (bir kez çalışır, {count} dakikada geçersiz olur): {url}',
    },

    existingSubject: 'Zaten bir LangX hesabın var',
    existingPreheader: 'Zaten bir LangX hesabın var',
    existingBody:
      'Biri bu e-posta ile kayıt olmayı denedi ama bu adrese ait bir hesap zaten var. Giriş yapmak için parolanı sıfırla ya da bu adresle Google veya Apple üzerinden giriş yap.',
    existingButton: 'Parolayı sıfırla',
    existingText: 'Zaten bir LangX hesabın var. Parolanı buradan sıfırla: {url}',

    existingLinkBody: {
      one: 'Biri bu e-posta ile kayıt olmayı denedi ama burada zaten bir hesabın var ve profilin onun üzerinde duruyor. Girmek için dokun — hatırlaman gereken bir parola yok. Bağlantı bir kez çalışır ve {count} dakika içinde geçersiz olur.',
      other:
        'Biri bu e-posta ile kayıt olmayı denedi ama burada zaten bir hesabın var ve profilin onun üzerinde duruyor. Girmek için dokun — hatırlaman gereken bir parola yok. Bağlantı bir kez çalışır ve {count} dakika içinde geçersiz olur.',
    },
    existingLinkText: {
      one: 'Zaten bir LangX hesabın var. Buradan gir (bir kez çalışır, {count} dakikada geçersiz olur): {url}',
      other:
        'Zaten bir LangX hesabın var. Buradan gir (bir kez çalışır, {count} dakikada geçersiz olur): {url}',
    },

    whyThisMail: 'Bunu LangX bildirim ayarların yüzünden alıyorsun.',
    unsubscribeLink: 'Bu e-postaları kapat',
    unsubscribeText: 'Bu e-postaları kapat: {url}',
    managePrefs: 'Tüm bildirim ayarları',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'Uygulamayı indir',
    getAppScan: 'Telefonunla tara ya da şu adresi aç:',
    getAppPlatforms: 'iPhone · Android · Tarayıcı',
    /** The one button a streak email has. */
    openChats: 'Mesaj gönder',

    digestSubject: { one: 'LangX’te 1 okunmamış mesaj', other: 'LangX’te {count} okunmamış mesaj' },
    digestPreheader: 'Senden haber bekleyenler var',
    digestBody: {
      one: 'Sen yokken {names} sana yazdı.',
      other: '{names} tarafından yazılmış {count} okunmamış mesajın var.',
    },
    digestMore: { one: 'Bir sohbet daha var.', other: '{count} sohbet daha var.' },
    digestButton: 'Oku ve yanıtla',

    visitsSubject: {
      one: 'Bu hafta 1 kişi profiline baktı',
      other: 'Bu hafta {count} kişi profiline baktı',
    },
    visitsPreheader: 'Profilin ilgi çekiyor',
    visitsBody: {
      one: 'Son bir haftada 1 kişi profiline baktı.',
      other: 'Son bir haftada {count} kişi profiline baktı.',
    },
    visitsNames: 'Aralarında: {names}.',
    visitsLocked: 'Kim olduklarını görmek için yükselt.',
    visitsButton: 'Kimlerin baktığını gör',

    badgeOneSubject: 'Yeni rozet: {label}',
    badgeManySubject: { one: '1 yeni rozet kazandın', other: '{count} yeni rozet kazandın' },
    badgeBody: 'Artık profilinde, bakan herkes görüyor.',
    badgeButton: 'Rozetlerine bak',

    unsubscribeTitle: 'Bu e-postalar kapatılsın mı?',
    unsubscribeBody: '{kind} artık e-postayla gelmeyecek. Telefonundaki bildirimler etkilenmez.',
    unsubscribeConfirm: 'Kapat',
    unsubscribeAll: 'Ya da LangX’ten gelen tüm e-postaları kapat',
    unsubscribedTitle: 'Tamam — artık gelmeyecek.',
    unsubscribedBody: 'İstediğin zaman LangX’te Ayarlar → Bildirimler’den geri açabilirsin.',
    unsubscribeInvalid:
      'Bu bağlantı geçerli değil. LangX’i açıp Ayarlar → Bildirimler’den değiştir.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: 'LangX’te {month} ayın',

    newsletterPreheader: 'Ay, rakamlarla: senin ve herkesin',

    newsletterYours: 'Senin ayın',

    newsletterEverybody: 'Herkesin ayı',

    newsletterQuiet:
      'Bu ay sessizdin — mesaj yok, düzeltme yok. Aşağıdakiler sessiz değildi ve hâlâ buradalar.',

    newsletterMessages: 'Gönderilen mesaj',

    newsletterCorrections: 'Yapılan düzeltme',
    newsletterPosts: 'Paylaşılan gönderi',

    newsletterTokens: 'Kazanılan jeton',

    newsletterStreak: 'Bugünkü seri',

    newsletterNewMembers: 'Yeni üye',

    newsletterMessagesSent: 'Gönderilen mesaj',

    newsletterCorrectionsMade: 'Yapılan düzeltme',

    newsletterTokensGiven: 'Dağıtılan jeton',

    newsletterButton: 'LangX’i aç',

    newsletterSeeMonth: 'Ayını gör',

    /** The day's replies to somebody's posts, in one letter. */

    feedDigestSubject: {
      one: 'Paylaştığına bugün 1 yanıt geldi',
      other: 'Paylaştığına bugün {count} yanıt geldi',
    },

    feedDigestPreheader: 'Paylaştığına yanıt geldi',

    feedDigestBody: {
      one: 'Paylaştığın bir şeye bugün yanıt geldi.',
      other: 'Paylaştığına bugün toplam {count} yanıt geldi.',
    },

    feedDigestCorrections: { one: '1 düzeltme', other: '{count} düzeltme' },

    feedDigestAnswers: { one: '1 seslendirme', other: '{count} seslendirme' },

    feedDigestComments: { one: '1 yorum', other: '{count} yorum' },

    feedDigestMore: { one: 'Ve 1 gönderi daha.', other: 'Ve {count} gönderi daha.' },

    feedDigestButton: 'Yanıtları oku',

    feedDigestPhoto: 'Fotoğrafın',

    feedDigestVideo: 'Videon',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'Pratik yapabileceğin kişiler',

    matchesPreheader: 'Dilleri seninkilerle eşleşen yeni kişiler',

    matchesBody: '{names} senin öğrendiğin dilleri konuşuyor — ve senin dilini öğreniyor.',

    matchesButton: 'Kimler var, bak',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody:
      'Jetonlar çoktan cüzdanında. Havuz her gece, bir önceki gün birine yardım eden herkes arasında paylaştırılıyor.',

    walletButton: 'Cüzdanımı aç',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      one: 'Yarın bir görüşmen var',
      other: 'Yarın {count} görüşmen var',
    },

    meetingsPreheader: 'Yarın ajandanda ne var',

    meetingsBody: {
      one: 'Yarın için bir görüşmeye söz verdin.',
      other: 'Yarın için {count} görüşmeye söz verdin.',
    },

    meetingsButton: 'Sohbetlerimi aç',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'Bir fotoğraf ekle, seni bulsunlar',

      addPhotoBody:
        'Yüzü olan profiller çok daha fazla cevap alıyor. On saniye sürer, istediğin zaman değiştirebilirsin.',

      addPhotoButton: 'Fotoğrafımı ekle',

      streakBrokeSubject: {
        one: '{count} günlük serin bozuldu',
        other: '{count} günlük serin bozuldu',
      },

      streakBrokeBody: 'Dünü kaçırdın. Mağazadan bir onarım günü geri koyar ve seri devam eder.',

      streakBrokeButton: 'Dünü onar',

      awaySubject: 'İnsanlar sensiz de pratik yapıyor',

      awayBody: 'Bir hafta oldu. Konuşacak yeni insanlar var ve dillerin değişmedi.',

      awayButton: 'Kimler var, bak',

      awayLongSubject: 'Bundan sonra yazmayacağız',

      awayLongBody:
        'Bir ay uzun bir süre. Hesabın, serin ve jetonların hâlâ burada — istersen diye. Bu konuda son yazışımız.',

      awayLongButton: 'LangX’i aç',

      limitReachedSubject: 'Ücretsiz sınırlara takılıyorsun',

      limitReachedBody:
        'Son birkaç günde üç kez günlük sınıra takıldın. Bir plan bunları kaldırır — her gün daha fazla sohbet ve daha fazla çeviri.',

      limitReachedButton: 'Planlara bak',

      trialEndingSubject: 'Ücretsiz haftan iki gün sonra bitiyor',

      trialEndingBody:
        'Sonrasında hesabın ücretsiz plana döner. Oluşturduğun her şey kalır; sınırlar geri gelir. Devam ettirmek tek dokunuş.',

      trialEndingButton: 'Planımı sürdür',

      winBackSubject: 'Planın bir hafta önce sona erdi',

      winBackBody:
        'Hiçbir şey alınmadı — serin, jetonların ve yazdığın her şey bıraktığın yerde. Duran şey ücretli sınırlar.',

      winBackButton: 'Planlara bak',

      tokensWaitingSubject: {
        one: '{count} jetonun bekliyor',
        other: '{count} jetonun bekliyor',
      },

      tokensWaitingBody:
        'Jetonlar seri dondurma, gün onarımı, çerçeve ve unvan alır. Seninkiler iki haftadır duruyor.',

      tokensWaitingButton: 'Cüzdanımı aç',

      blackFridaySubject: "Black Friday: Pro'nun ilk ayında ya da ilk yılında %{percent} indirim",

      blackFridayBody:
        "31 Aralık'a kadar Pro'nun ilk ayı ya da ilk yılı %{percent} daha ucuz. Sonrasında normal fiyattan yenilenir ve istediğin zaman iptal edebilirsin.",

      blackFridayButton: 'Teklifi gör',

      inviteFriendSubject: 'Tanıdığınla pratik daha iyi',

      inviteFriendBody:
        'Bir arkadaşını davet et, o katılınca ikiniz de jeton kazanırsınız. Davet bağlantın Ayarlar’da.',

      inviteFriendButton: 'Davet bağlantımı al',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'LangX’e hoş geldin',

    welcomePreheader: 'İlk sohbetin bir dokunuş uzağında',

    welcomeTitle: 'Hoş geldin, {name}',

    welcomeBody: 'Profilin {handle} adresinde yayında. İnsanlar genelde önce şunları yapıyor:',

    welcomeStep1: 'Öğrendiğin dili konuşan birini bul ve selam ver.',

    welcomeStep2: 'Gününden bir şeyi Akış’ta paylaş — istersen düzeltme de iste.',

    welcomeStep3: 'Yarın da gel — üst üste iki gün seriyi başlatır.',

    welcomeButton: 'Pratik yapacak birini bul',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'E-posta adresini doğrula',

    verifyReminderPreheader: 'Tek dokunuş, hesabın hazır',

    verifyReminderBody:
      'LangX hesabın tek bir şeyi bekliyor: bu adresin sana ait olduğunun kanıtı. Aşağıdaki bağlantı bunu yapar.',

    verifyReminderText: 'E-posta adresini doğrula: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'Plan: {tier}',

    billing: {
      paymentFailedTitle: 'LangX ödemen alınamadı',

      paymentFailedBody:
        'Mağaza aboneliğinin ödemesini alamadı. Tekrar deneyecek; bu sırada planın etkin kalır.',

      paymentFailedButton: 'Planımı kontrol et',

      planEndedTitle: 'LangX planın sona erdi',

      planEndedBody:
        'Aboneliğin sona erdi ve hesabın ücretsiz plana döndü. Oluşturduğun her şey duruyor.',

      planEndedButton: 'Planlara bak',
      trialEndingTitle: 'LangX Pro deneme süren {date} tarihinde bitiyor',
      trialEndingBody:
        'Devam edersen, abone olduğun mağaza {date} tarihinde seçtiğin plan için sana gösterdiği fiyattan ücret alır ve sen iptal edene kadar yeniler. Bu tarihten önce iptal edersen hiçbir şey ödemezsin; Pro {date} tarihine kadar sürer.',
      trialEndingCancelAppStore:
        'iPhone veya iPad üzerinde iptal etmek için: Ayarlar → adın → Abonelikler → LangX → Aboneliği İptal Et. Apple bunu deneme bitmeden en az bir gün önce ister.',
      trialEndingCancelPlayStore:
        'Android cihazda iptal etmek için: Google Play → profil resmin → Ödemeler ve abonelikler → Abonelikler → LangX → Aboneliği iptal et.',
      trialEndingCancelWeb:
        'İptal etmek için: web üzerinde LangX → Ayarlar → Abonelik → Yönet veya iptal et.',
      trialEndingCancelOther: 'İptal etmek için abone olduğun mağazanın abonelikler sayfasını aç.',
      trialEndingButton: 'Planımı gör',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'Cihaz',

    securityPlace: 'Konum',

    securityWhen: 'Zaman',

    securityNotYou:
      'Bu sen değilsen şifreni hemen değiştir — bu, diğer tüm cihazlardaki oturumları kapatır.',

    securityButton: 'Şifremi değiştir',

    security: {
      newSignInTitle: 'LangX hesabına yeni giriş',

      newSignInBody: 'Hesabına daha önce görmediğimiz bir cihazdan giriş yapıldı.',

      passwordChangedTitle: 'LangX şifren değiştirildi',

      passwordChangedBody: 'Hesabının şifresi az önce değiştirildi.',

      methodLinkedTitle: 'LangX hesabına yeni bir giriş yöntemi eklendi',

      methodLinkedBody: 'Hesabına Google veya Apple ile giriş bağlandı.',

      methodUnlinkedTitle: 'LangX hesabından bir giriş yöntemi kaldırıldı',

      methodUnlinkedBody: 'Hesabına giriş yollarından biri kaldırıldı.',
    },

    kind: {
      messages: 'mesaj özetleri',
      streak: 'streak hatırlatmaları',
      profileVisits: 'profil ziyareti özetleri',
      social: 'akış bildirimleri',
      wallet: 'jeton haberleri',
      promotions: 'haberler ve kampanyalar',
      all: 'LangX’ten gelen e-postalar',
      v1contact: 'yeni LangX hakkındaki tek mesaj',
    },
    bountySubject: {
      one: 'Bildirimin için {count} jeton kazandın',
      other: 'Bildirimin için {count} jeton kazandın',
    },
    bountyPreheader: 'Haber verdiğin için teşekkürler.',
    bountyBody: {
      one: 'Gönderdiğini okuduk ve cüzdanına {count} jeton ekledik. Bu uygulama böyle düzeliyor — teşekkürler.',
      other:
        'Gönderdiğini okuduk ve cüzdanına {count} jeton ekledik. Bu uygulama böyle düzeliyor — teşekkürler.',
    },
    bountyButton: 'Cüzdanımı aç',
    bountyText: {
      one: 'Gönderdiğin bildirim için cüzdanına {count} jeton eklendi: {url}',
      other: 'Gönderdiğin bildirim için cüzdanına {count} jeton eklendi: {url}',
    },

    suspendedSubject: 'LangX hesabın askıya alındı',
    suspendedPreheader: 'Hesabınla ilgili bir bildirim incelendi',
    suspendedUntilBody:
      'Hesabınla ilgili bir bildirim bir kişi tarafından incelendi ve hesabın {until} tarihine kadar askıya alındı. O zamana kadar LangX’i kullanamazsın; profilin keşfette ve aramada görünmez.',
    suspendedPermanentBody:
      'Hesabınla ilgili bir bildirim bir kişi tarafından incelendi ve hesabın kalıcı olarak askıya alındı. Profilin keşfette ve aramada görünmez.',
    suspendedReason: 'Gerekçe: {reason}',
    suspendedAppeal:
      'Bunun yanlış olduğunu düşünüyorsan uygulamadan en fazla üç kez itiraz edebilir ya da bu e-postayı yanıtlayabilirsin.',
    suspendedText:
      'LangX hesabın askıya alındı. {detail} {reason} Uygulamadan en fazla üç kez itiraz edebilirsin.',
    suspensionUpdatedSubject: 'LangX askıya alma durumun güncellendi',
    suspensionUpdatedPreheader: 'İtirazına baktık',
    suspensionUpdatedShortened:
      'İtirazını okuduk. Askıya alma artık {until} tarihinde sona eriyor.',
    suspensionUpdatedLifted:
      'İtirazını okuduk. Askıya alma kaldırıldı — LangX’i yeniden kullanabilirsin.',
    suspensionUpdatedText: 'LangX askıya alma durumun güncellendi. {detail}',
    suspensionUpdatedKept: 'İtirazını okuduk. Askıya alma olduğu gibi devam ediyor.',
    suspensionUpdatedReplyLabel: 'Yanıtımız:',
    suspensionUpdatedAppealAgain:
      'Eklemek istediğin bir şey varsa uygulamadan yeniden itiraz edebilirsin.',
    officialNoteSubject: 'LangX’ten bir mesaj',
    officialNotePreheader: 'LangX ekibinden bir not',
    officialNoteInApp: 'Aynı mesaj uygulamadaki @langx sohbetinde de var.',
    lifetimeGiftSubject: '{plan}, ömür boyu',
    lifetimeGiftButton: 'Planımı gör',
    proGiftSubject: '🎁 LangX Pro bizden',
    proGiftButton: "LangX'i aç",
    proGiftEndingSubject: '⏳ Pro hediyen {date} tarihinde bitiyor',
    proGiftEndingButton: 'Planımı gör',
  },

  lifetimeGift: {
    intro: 'Tebrikler — {plan} ömür boyu senin.',
    earned: {
      one: 'v1’i {total} jetonla bitirdin. Bunu kazandıran o: hediye, eski LangX’i kuran hesaplara gitti. Süresi hiç dolmaz, ödenecek bir şey yok.',
      other:
        'v1’i {total} jetonla bitirdin. Bunu kazandıran o: hediye, eski LangX’i kuran hesaplara gitti. Süresi hiç dolmaz, ödenecek bir şey yok.',
    },
    wallet: {
      one: 'Eski bakiyen yüz v1 jetonu bire gelecek şekilde aktarıldı, yani {carried} tanesi yeni cüzdanında. Bugün {balance} jeton tutuyor.',
      other:
        'Eski bakiyen yüz v1 jetonu bire gelecek şekilde aktarıldı, yani {carried} tanesi yeni cüzdanında. Bugün {balance} jeton tutuyor.',
    },
  },
  proGift: {
    introAdmin: {
      one: '🎁 Sana {count} ay LangX Pro hediye! LangX’te olduğun için teşekkürler.',
      other: '🎁 Sana {count} ay LangX Pro hediye! LangX’te olduğun için teşekkürler.',
    },
    introAdminWeeks: {
      one: '🎁 Sana {count} hafta LangX Pro hediye! LangX’te olduğun için teşekkürler.',
      other: '🎁 Sana {count} hafta LangX Pro hediye! LangX’te olduğun için teşekkürler.',
    },
    introReferral: {
      one: '🎉 Davet ettiğin {friends} arkadaşın LangX’te konuşmaya başladı. {count} ay Pro senin!',
      other:
        '🎉 Davet ettiğin {friends} arkadaşın LangX’te konuşmaya başladı. {count} ay Pro senin!',
    },
    introReferralWeeks: {
      one: '🎉 Davet ettiğin biri LangX’te konuşmaya başladı. {count} hafta Pro senin, ona da Pro var!',
      other:
        '🎉 Davet ettiğin biri LangX’te konuşmaya başladı. {count} hafta Pro senin, ona da Pro var!',
    },
    introInvitedWeeks: {
      one: '🎉 LangX’teki ilk gerçek sohbetin! Bir davetle geldin, bu yüzden {count} hafta Pro senin.',
      other:
        '🎉 LangX’teki ilk gerçek sohbetin! Bir davetle geldin, bu yüzden {count} hafta Pro senin.',
    },
    introStreak: {
      one: '🔥 {days} gün üst üste, inanılmazsın! Bu emeğe teşekkür olarak {count} ay Pro bizden.',
      other:
        '🔥 {days} gün üst üste, inanılmazsın! Bu emeğe teşekkür olarak {count} ay Pro bizden.',
    },
    introStreakWeeks: {
      one: '🔥 {days} gün üst üste, harikasın! Bu emeğe küçük bir teşekkür: {count} hafta Pro bizden.',
      other:
        '🔥 {days} gün üst üste, harikasın! Bu emeğe küçük bir teşekkür: {count} hafta Pro bizden.',
    },
    introPartner: {
      one: '🎁 {name} sana {count} hafta LangX Pro hediye etti. Sohbetinizde teşekkür etmeyi unutma!',
      other:
        '🎁 {name} sana {count} hafta LangX Pro hediye etti. Sohbetinizde teşekkür etmeyi unutma!',
    },
    introCode: {
      one: '🎟️ {code} kodu işe yaradı: {count} ay LangX Pro senin.',
      other: '🎟️ {code} kodu işe yaradı: {count} ay LangX Pro senin.',
    },
    perks:
      'Artık senin için açık:\n💬 sınırsız yeni sohbet\n🌍 sınırsız çeviri\n👀 profiline kimin baktığı ve görünmeden gezinme\n✨ Keşfet’te öne çıkma, cinsiyet ve şehir filtreleri',
    andMore: '…ve daha fazlası.',
    until: '{date} tarihine kadar keyfini çıkar. 💛',
    untilPaying:
      'Aboneliğin her zamanki gibi devam ediyor; bir gün biterse Pro {date} tarihine kadar sürer.',
    reminderWeek:
      '⏳ Hatırlatma: Pro hediyen {date} tarihinde bitiyor. Plan seçeneklerin Ayarlar → Abonelik’te.',
    reminderDay: '⏳ Pro hediyen yarın, {date} tarihinde bitiyor.',
    ended:
      'Pro hediyen sona erdi. Bizimle pratik yaptığın için teşekkürler, sohbetlerde görüşmek üzere! 💛',
    reminderWeekWelcome:
      '⏳ Hatırlatma: Pro haftan {date} tarihinde bitiyor. Plan seçeneklerin Ayarlar → Abonelik’te.',
    reminderDayWelcome:
      '⏳ Pro haftan yarın, {date} tarihinde bitiyor. Plan seçeneklerin Ayarlar → Abonelik’te.',
    endedWelcome:
      'Pro haftan sona erdi. Bizimle pratik yaptığın için teşekkürler, sohbetlerde görüşmek üzere! 💛',
    languagesPauseSoon:
      '🌍 Bu sürede eklediğin diller, ücretsiz plana döndüğünde Keşfet’te duraklatılır. Profilinde kalırlar.',
    languagesPaused:
      '🌍 Bu sürede eklediğin diller, artık ücretsiz planda olduğun için Keşfet’te duraklatıldı. Profilinde kalıyorlar.',
  },
  reportReason: {
    spam: 'Spam',
    scam: 'Dolandırıcılık veya para isteme',
    harassment: 'Taciz',
    hateSpeech: 'Nefret söylemi',
    inappropriateContent: 'Uygunsuz içerik',
    fakeProfile: 'Sahte profil',
    underage: { one: '{count} yaşından küçük', other: '{count} yaşından küçük' },
    other: 'Başka bir şey',
  },
  official: {
    welcome:
      'Selam, LangX’e hoş geldin! 👋 Aramıza katılmana sevindik.\n\nİşin güzel kısmı Keşfet’te başlıyor: senin dilini öğrenen ve senin öğrendiğin dili konuşan birini bul, bir merhaba de, gerisi kendiliğinden geliyor. Yol boyunca jeton da biriktiriyorsun.\n\nLangX’le ilgili haberler buraya düşüyor, ara ara bakmakta fayda var. Bir de LangX açık kaynak — iyileşmesinin sebebi insanların bize bir şeyler söylemesi. Bozuk bir şey görürsen ya da aklına yapmamız gereken bir şey gelirse, Ayarlar → Hakkında → Geri bildirim doğrudan bize geliyor. Hepsini okuyoruz. Bir de burayı sevecek birini tanıyorsan, Ayarlar → Paylaş ve davet et ikinize de jeton kazandırıyor.',
    welcomeRate:
      'Son bir şey, canın isterse: {store} üzerinde LangX’e puan vermen bizi bulmalarına cidden yardım ediyor. Zorunlu değil tabii.',
    welcomeClosing: 'İyi pratikler, kolay gelsin. 💛',
    welcomeBack:
      'Selam — tekrar hoş geldin. 👋 İlk LangX’te buradaydın ve profilinde bunu söyleyen bir rozet var. Yalnızca v1’den gelenlerde var; yeni kimsede hiç olmayacak.',
    welcomeBackWhatsNew:
      'Çok şey değişti. Düzeltmeler artık başlı başına bir iş, insanlara yardım ettikçe jeton kazanıyorsun ve Keşfet senin dilini öğrenen, senin öğrendiğin dili konuşan birini arıyor. Aynı fikir, ama bu sefer düzgün yapacak yer var — bir dolan bakalım.',
    welcomeBackClosing:
      'LangX’le ilgili haberler buraya düşüyor, ara ara bakmakta fayda var. Eksik ya da bozuk bir şey görürsen Ayarlar → Hakkında → Geri bildirim doğrudan bize geliyor. Yeniden aramızda olman güzel. 💛',
    heardAbout: {
      question:
        'Kısa bir soru, sonra seni rahat bırakıyorum: LangX’i nereden duydun? Sana uyana dokun — senin gibi insanları nerede bulacağımızı bize söylüyor.',
      store: 'App Store ya da Google Play',
      search: 'Google ya da başka bir arama motoru',
      ai: 'ChatGPT ya da başka bir yapay zekâ',
      friend: 'Bir arkadaş',
      tiktokInstagram: 'TikTok ya da Instagram',
      youtube: 'YouTube',
      appList: 'Bir uygulama listesi ya da inceleme sitesi',
      other: 'Başka bir yer',
    },
    reportReward: {
      one: "Bildirimin için teşekkürler. İnceledik ve LangX'i öğrenmek için iyi bir yer olarak tutmaya yardım ettiğin için cüzdanına {count} jeton ekledik. Bildirdiğin kişiye, onu kimin bildirdiği asla söylenmez.",
      other:
        "Bildirimin için teşekkürler. İnceledik ve LangX'i öğrenmek için iyi bir yer olarak tutmaya yardım ettiğin için cüzdanına {count} jeton ekledik. Bildirdiğin kişiye, onu kimin bildirdiği asla söylenmez.",
    },
    moderatorReward: {
      one: 'Moderatörlüğün için teşekkürler. Bir yönetici kararlarından birini inceledi ve cüzdanına {count} jeton ekledi.',
      other:
        'Moderatörlüğün için teşekkürler. Bir yönetici kararlarından birini inceledi ve cüzdanına {count} jeton ekledi.',
    },
    adminGift: {
      one: 'LangX ekibinden küçük bir teşekkür: cüzdanına {count} jeton ekledik. İyi pratikler! 🎁',
      other:
        'LangX ekibinden küçük bir teşekkür: cüzdanına {count} jeton ekledik. İyi pratikler! 🎁',
    },
    suspensionEnded:
      'Askıya alma süren doldu ve hesabın yeniden açık. 👋 Profilin yeniden Keşfet’te ve aramada görünüyor, sohbetlerin de bıraktığın yerde duruyor.\n\nLütfen LangX’i öğrenmek için iyi bir yer olarak tutmaya yardım et — doğrulanan bir bildirim daha hesabın kalıcı olarak kapanmasına yol açabilir. Bir şeylerin yanlış gittiğini düşünüyorsan Ayarlar → Hakkında → Geri bildirim bir insana ulaşır.',
    assistantOffline:
      'Şu anda mesajlara yanıt veremiyorum. Acelesi yoksa sonra tekrar dene; varsa {email} adresine yaz, bir insan okuyacak.',
    assistantLimit:
      'Şu an daha fazla yanıt veremiyorum — birkaç saat sonra tekrar dene.\n\nHiçbir şey bana bakmıyor: birini profilinden bildirebilir, Ayarlar’dan hata veya fikir gönderebilirsin, {email} adresinden de her zaman bir insana ulaşırsın.',
    assistantError: 'Bende bir şeyler ters gitti. Birazdan tekrar göndermeyi dene.',
    assistantRefusal:
      'Bu konuda yardımcı olamıyorum. Yanlış anladıysam {email} adresinden bir insana ulaşabilirsin.',
  },
  feedbackReply: {
    bug: 'Merhaba! Bildirdiğin için teşekkürler — okuduk, inceliyoruz.',
    feature: 'Merhaba! Fikrin için teşekkürler — okuduk, listemize ekledik.',
    copilot:
      'Merhaba! Bu Copilot yanıtını bildirdiğin için teşekkürler — okuduk; böyle bildirimler Copilot’u iyileştirmemize yardım ediyor.',
    modApplication:
      'Merhaba! Moderatör olmak için başvurduğun için teşekkürler — her cevabı okuyoruz, karar verdiğimizde buradan yazacağız.',
    issue: 'Buradan takip edebilirsin: {url}',
  },
  cards: {
    badgeKicker: 'Yeni rozet',
    badgeEarnedOn: '{date} tarihinde kazanıldı',
  },
  badgeNames: {
    v3: {
      languages_2: 'İki iplik',
      languages_3: 'Örgü',
      languages_5: 'Beş tel',
      calls_1: 'Teneke telefon',
      calls_10: 'Uzun hat',
      calls_50: 'Santral',
      echo_100: 'Halka',
      echo_1000: 'Dalga',
      echo_5000: 'Gelgit',
      testimonials_1: 'Yorgan karesi',
      testimonials_5: 'Kırkyama',
      testimonials_20: 'Yorgan',
      guide_3: 'Örme',
      guide_10: 'Yama',
      guide_50: 'Dokumacı',
      openers_10: 'Açık kapı',
      openers_50: 'Sundurma ışığı',
      openers_200: 'Açık ev',
    },
    firstCorrection: 'İlk düzeltme',
    streakDays: {
      one: '{formatted} gün',
      other: '{formatted} gün',
    },
    corrections: {
      one: '{formatted} düzeltme',
      other: '{formatted} düzeltme',
    },
    messagesSent: {
      one: '{formatted} mesaj',
      other: '{formatted} mesaj',
    },
    tokensEarned: {
      one: '{formatted} jeton kazanıldı',
      other: '{formatted} jeton kazanıldı',
    },
    memberDays: {
      one: '{formatted} gün üye',
      other: '{formatted} gün üye',
    },
    earlyAdopter: 'İlk kullanıcılardan',
    languages: {
      one: '{formatted} dil',
      other: '{formatted} dil',
    },
    calls: {
      one: '{formatted} arama',
      other: '{formatted} arama',
    },
    echo: {
      one: '{formatted} tekrar',
      other: '{formatted} tekrar',
    },
    testimonials: {
      one: '{formatted} partner',
      other: '{formatted} partner',
    },
    guide: {
      one: '{formatted} kişi',
      other: '{formatted} kişi',
    },
    openers: {
      one: '{formatted} yanıt',
      other: '{formatted} yanıt',
    },
  },
}
