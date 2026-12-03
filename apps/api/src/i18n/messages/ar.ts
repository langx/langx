import type { Localized } from '@langx/shared'
import type { ServerMessages } from './en'

export const ar: Localized<ServerMessages> = {
  push: {
    /** Arabic uses all six categories; a `one`/`other` pair would be wrong four ways. */
    streakTitle: {
      zero: 'سلسلة من {count} يوم! 🔥',
      one: 'سلسلة من يوم واحد! 🔥',
      two: 'سلسلة من يومين! 🔥',
      few: 'سلسلة من {count} أيام! 🔥',
      many: 'سلسلة من {count} يومًا! 🔥',
      other: 'سلسلة من {count} يوم! 🔥',
    },
    streakBody: 'افتح LangX اليوم للحفاظ عليها.',
    streakRepairTitle: 'استأنف سلسلتك',
    streakRepairBody: 'الإصلاح يملأ يوم أمس، وتستمر سلسلتك.',
    echoTitle: {
      zero: 'لا بطاقات الآن',
      one: 'بطاقة واحدة جاهزة',
      two: 'بطاقتان جاهزتان',
      few: '{count} بطاقات جاهزة',
      many: '{count} بطاقة جاهزة',
      other: '{count} بطاقة جاهزة',
    },
    echoBody: 'دقائق قليلة الآن، وتبقى معك.',
    profileVisitsTitle: {
      zero: '{count} شخص اطّلعوا على ملفك',
      one: 'شخص واحد اطّلع على ملفك',
      two: 'شخصان اطّلعا على ملفك',
      few: '{count} أشخاص اطّلعوا على ملفك',
      many: '{count} شخصًا اطّلعوا على ملفك',
      other: '{count} شخص اطّلعوا على ملفك',
    },
    profileVisitsBody: 'اضغط لترى مَن.',
    badgeOneTitle: 'شارة جديدة: {label} 🏅',
    badgeManyTitle: {
      zero: 'حصلت على {count} شارة جديدة 🏅',
      one: 'حصلت على شارة جديدة 🏅',
      two: 'حصلت على شارتين جديدتين 🏅',
      few: 'حصلت على {count} شارات جديدة 🏅',
      many: 'حصلت على {count} شارة جديدة 🏅',
      other: 'حصلت على {count} شارة جديدة 🏅',
    },
    badgeBody: 'عمل رائع. واصل.',
    meetingTitle: 'تبادلك اللغوي بعد ساعة',
    meetingBody: 'اضغط لفتح المحادثة.',
    callIncomingVoice: 'مكالمة صوتية واردة',
    callIncomingVideo: 'مكالمة فيديو واردة',
    bountyTitle: {
      zero: '{count} رمز مقابل بلاغك 🎉',
      one: 'رمز واحد مقابل بلاغك 🎉',
      two: 'رمزان مقابل بلاغك 🎉',
      few: '{count} رموز مقابل بلاغك 🎉',
      many: '{count} رمزًا مقابل بلاغك 🎉',
      other: '{count} رمز مقابل بلاغك 🎉',
    },
    bountyBody: 'قرأنا ما أرسلته، وقد كان يستحق.',
    reportRewardTitle: {
      zero: '{count} رمز لمساعدتك في إبقاء LangX آمنًا 🛡️',
      one: 'رمز واحد لمساعدتك في إبقاء LangX آمنًا 🛡️',
      two: 'رمزان لمساعدتك في إبقاء LangX آمنًا 🛡️',
      few: '{count} رموز لمساعدتك في إبقاء LangX آمنًا 🛡️',
      many: '{count} رمزًا لمساعدتك في إبقاء LangX آمنًا 🛡️',
      other: '{count} رمز لمساعدتك في إبقاء LangX آمنًا 🛡️',
    },
    reportRewardBody: 'راجعنا بلاغك. شكرًا لك.',
    moderatorRewardTitle: {
      zero: '{count} رمز لإشرافك على LangX 🛡️',
      one: 'رمز واحد لإشرافك على LangX 🛡️',
      two: 'رمزان لإشرافك على LangX 🛡️',
      few: '{count} رموز لإشرافك على LangX 🛡️',
      many: '{count} رمزًا لإشرافك على LangX 🛡️',
      other: '{count} رمز لإشرافك على LangX 🛡️',
    },
    moderatorRewardBody: 'راجع أحد المشغّلين أحد قراراتك. شكرًا لك.',
    adminGiftTitle: {
      zero: '{count} رمز من LangX 🎁',
      one: 'رمز واحد من LangX 🎁',
      two: 'رمزان من LangX 🎁',
      few: '{count} رموز من LangX 🎁',
      many: '{count} رمزًا من LangX 🎁',
      other: '{count} رمز من LangX 🎁',
    },
    adminGiftBody: 'شكر صغير من فريق LangX.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'أضف صورة',
      addPhotoBody: 'الملفات التي تحمل وجهاً تتلقى ردوداً أكثر.',
      awayTitle: 'الناس ما زالوا هنا',
      awayBody: 'أشخاص جدد للتدرب معهم.',
      awayLongTitle: 'نحن هنا متى أردت',
      awayLongBody: 'سلسلتك ورموزك في الانتظار.',
      limitReachedTitle: 'تصطدم بالحدود باستمرار',
      limitReachedBody: 'الخطة المدفوعة ترفعها.',
      trialEndingTitle: 'تنتهي أسبوعك المجاني بعد يومين',
      trialEndingBody: 'الاحتفاظ بها نقرة واحدة.',
      winBackTitle: 'انتهت خطتك',
      winBackBody: 'كل ما أنشأته ما زال هنا.',
      tokensWaitingTitle: {
        zero: '{count} رمز في الانتظار',
        one: '{count} رمز في الانتظار',
        two: 'رمزان في الانتظار',
        few: '{count} رموز في الانتظار',
        many: '{count} رمزًا في الانتظار',
        other: '{count} رمز في الانتظار',
      },
      tokensWaitingBody: 'افتح محفظتك.',
      blackFridayTitle: 'الجمعة السوداء: خصم {percent}% على Pro',
      blackFridayBody: 'على شهرك أو سنتك الأولى، حتى 31 ديسمبر.',
      inviteFriendTitle: 'ادعُ صديقاً',
      inviteFriendBody: 'ستحصلان كلاكما على رموز.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} يتابعك الآن',

      followBody: 'انقر لرؤية ملفه الشخصي.',

      correctionTitle: '{name} صحّح جملتك',

      correctionBody: 'انقر لقراءة التصحيح.',

      answerTitle: '{name} سجّل جملتك صوتياً',

      answerBody: 'انقر للاستماع.',

      commentTitle: '{name} علّق على منشورك',

      commentBody: 'انقر لقراءته.',

      commentReplyTitle: '{name} ردّ على تعليقك',

      commentReplyBody: 'انقر لقراءة الرد.',

      testimonialTitle: 'مراجعة جديدة على ملفك الشخصي من {name}',

      testimonialBody: 'انقر لقراءتها.',

      likesTitle: {
        zero: 'حصل منشورك على {count} إعجاب',
        one: 'حصل منشورك على إعجاب واحد',
        two: 'حصل منشورك على إعجابين',
        few: 'حصل منشورك على {count} إعجابات',
        many: 'حصل منشورك على {count} إعجاباً',
        other: 'حصل منشورك على {count} إعجاب',
      },

      likesBody: 'أعجب أحدهم بمنشورك.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        zero: 'منحك توزيع الأمس {count} رمز',
        one: 'منحك توزيع الأمس رمزًا واحدًا',
        two: 'منحك توزيع الأمس رمزين',
        few: 'منحك توزيع الأمس {count} رموز',
        many: 'منحك توزيع الأمس {count} رمزًا',
        other: 'منحك توزيع الأمس {count} رمز',
      },

      poolBody: 'انقر لفتح محفظتك.',

      giftTitle: 'هديتك كل ساعة جاهزة',

      giftBody: 'افتح المحفظة واحصل عليها.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'لم تتم عملية الدفع',
    billingEndedTitle: 'انتهت خطتك',
    billingBody: 'انقر للاطلاع على خطتك.',
    billingTrialEndingTitle: 'تنتهي فترتك التجريبية المجانية في {date}',
    billingTrialEndingBody: 'انقر للاطلاع على خطتك وطريقة الإلغاء.',
    lifetimeGiftTitle: '{plan}، مدى الحياة 🎉',
    lifetimeGiftBody: {
      zero: 'رموزك من v1 هي التي أهّلتك.',
      one: 'الرمز الذي جمعته في v1 هو الذي أهّلك.',
      two: 'الرمزان اللذان جمعتهما في v1 هما ما أهّلك.',
      few: 'رموزك الـ {total} من v1 هي التي أهّلتك.',
      many: 'رموزك الـ {total} من v1 هي التي أهّلتك.',
      other: 'رموزك الـ {total} من v1 هي التي أهّلتك.',
    },
    securityBody: 'افتح LangX إن لم تكن أنت.',
    securityBodyDevice: 'من {device}. افتح LangX إن لم تكن أنت.',
    security: {
      newSignInTitle: 'تسجيل دخول جديد إلى حسابك',
      passwordChangedTitle: 'تم تغيير كلمة المرور',
      methodLinkedTitle: 'تمت إضافة طريقة تسجيل دخول',
      methodUnlinkedTitle: 'تمت إزالة طريقة تسجيل دخول',
    },
  },

  email: {
    ignore: 'إذا لم تطلب ذلك، يمكنك تجاهل هذا البريد.',
    orPaste: 'أو الصق هذا الرابط: {url}',

    deleteSubject: 'أكّد رغبتك في حذف حساب LangX',
    deletePreheader: 'خطوة أخيرة لحذف حساب LangX',
    deleteBody: {
      zero: 'طلبت حذف حساب LangX. أكّد أدناه وسيُجدول الحساب للحذف — أمامك {count} يوم لتغيير رأيك بتسجيل الدخول من جديد.',
      one: 'طلبت حذف حساب LangX. أكّد أدناه وسيُجدول الحساب للحذف — أمامك يوم واحد لتغيير رأيك بتسجيل الدخول من جديد.',
      two: 'طلبت حذف حساب LangX. أكّد أدناه وسيُجدول الحساب للحذف — أمامك يومان لتغيير رأيك بتسجيل الدخول من جديد.',
      few: 'طلبت حذف حساب LangX. أكّد أدناه وسيُجدول الحساب للحذف — أمامك {count} أيام لتغيير رأيك بتسجيل الدخول من جديد.',
      many: 'طلبت حذف حساب LangX. أكّد أدناه وسيُجدول الحساب للحذف — أمامك {count} يومًا لتغيير رأيك بتسجيل الدخول من جديد.',
      other:
        'طلبت حذف حساب LangX. أكّد أدناه وسيُجدول الحساب للحذف — أمامك {count} يوم لتغيير رأيك بتسجيل الدخول من جديد.',
    },
    deleteButton: 'حذف حسابي',
    deleteText: 'أكّد حذف حساب LangX: {url}',
    deleteInvalid: 'انتهت صلاحية هذا الرابط أو استُخدم من قبل.',
    deleteConfirmTitle: 'حذف حساب LangX',
    deleteConfirmBody: {
      zero: 'هذا يجدول حسابك للحذف. تسجيل الدخول خلال {count} يوم يلغي ذلك.',
      one: 'هذا يجدول حسابك للحذف. تسجيل الدخول خلال يوم واحد يلغي ذلك.',
      two: 'هذا يجدول حسابك للحذف. تسجيل الدخول خلال يومين يلغي ذلك.',
      few: 'هذا يجدول حسابك للحذف. تسجيل الدخول خلال {count} أيام يلغي ذلك.',
      many: 'هذا يجدول حسابك للحذف. تسجيل الدخول خلال {count} يومًا يلغي ذلك.',
      other: 'هذا يجدول حسابك للحذف. تسجيل الدخول خلال {count} يوم يلغي ذلك.',
    },
    deleteConfirmButton: 'نعم، احذف حسابي',
    deleteDoneTitle: 'حسابك مُجدول للحذف',
    deleteDoneBody: {
      zero: 'سجّل الدخول خلال {count} يوم ويعود كل شيء.',
      one: 'سجّل الدخول خلال يوم واحد ويعود كل شيء.',
      two: 'سجّل الدخول خلال يومين ويعود كل شيء.',
      few: 'سجّل الدخول خلال {count} أيام ويعود كل شيء.',
      many: 'سجّل الدخول خلال {count} يومًا ويعود كل شيء.',
      other: 'سجّل الدخول خلال {count} يوم ويعود كل شيء.',
    },
    deleteDonePurge: 'تُحذف البيانات في {date}.',

    verifySubject: 'تأكيد بريدك في LangX',
    verifyPreheader: 'أكّد بريدك لإكمال إعداد LangX',
    verifyBody: 'أكّد أن هذا هو عنوان بريدك لإكمال إعداد حسابك.',
    verifyButton: 'تأكيد البريد',
    verifyText: 'تأكيد بريدك في LangX: {url}',

    resetSubject: 'إعادة تعيين كلمة مرور LangX',
    resetPreheader: 'إعادة تعيين كلمة مرور LangX',
    resetBody: 'طلب أحدهم إعادة تعيين كلمة المرور لهذا الحساب. إذا كنت أنت:',
    resetButton: 'إعادة تعيين كلمة المرور',
    resetText: 'إعادة تعيين كلمة مرور LangX: {url}',
    magicLinkSubject: 'رابط الدخول إلى LangX',
    magicLinkPreheader: 'انقر للدخول إلى LangX',
    magicLinkBody: {
      zero: 'انقر على الزر لتسجيل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقيقة.',
      one: 'انقر على الزر لتسجيل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال دقيقة واحدة.',
      two: 'انقر على الزر لتسجيل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال دقيقتين.',
      few: 'انقر على الزر لتسجيل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقائق.',
      many: 'انقر على الزر لتسجيل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقيقة.',
      other:
        'انقر على الزر لتسجيل الدخول. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقيقة.',
    },
    magicLinkButton: 'الدخول إلى LangX',
    magicLinkText: {
      zero: 'الدخول إلى LangX (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقيقة): {url}',
      one: 'الدخول إلى LangX (يعمل مرة واحدة، تنتهي صلاحيته خلال دقيقة واحدة): {url}',
      two: 'الدخول إلى LangX (يعمل مرة واحدة، تنتهي صلاحيته خلال دقيقتين): {url}',
      few: 'الدخول إلى LangX (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقائق): {url}',
      many: 'الدخول إلى LangX (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقيقة): {url}',
      other: 'الدخول إلى LangX (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقيقة): {url}',
    },

    existingSubject: 'لديك حساب LangX بالفعل',
    existingPreheader: 'لديك حساب LangX بالفعل',
    existingBody:
      'حاول أحدهم التسجيل بهذا البريد، لكن يوجد حساب لهذا العنوان بالفعل. للدخول، أعد تعيين كلمة المرور أو سجّل الدخول عبر Google أو Apple بهذا العنوان.',
    existingButton: 'إعادة تعيين كلمة المرور',
    existingText: 'لديك حساب LangX بالفعل. أعد تعيين كلمة المرور من هنا: {url}',

    existingLinkBody: {
      zero: 'حاول أحدهم التسجيل بهذا البريد، لكن لديك حساب هنا بالفعل وملفك الشخصي عليه. انقر للدخول — لا توجد كلمة مرور لتتذكرها. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقيقة.',
      one: 'حاول أحدهم التسجيل بهذا البريد، لكن لديك حساب هنا بالفعل وملفك الشخصي عليه. انقر للدخول — لا توجد كلمة مرور لتتذكرها. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال دقيقة واحدة.',
      two: 'حاول أحدهم التسجيل بهذا البريد، لكن لديك حساب هنا بالفعل وملفك الشخصي عليه. انقر للدخول — لا توجد كلمة مرور لتتذكرها. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال دقيقتين.',
      few: 'حاول أحدهم التسجيل بهذا البريد، لكن لديك حساب هنا بالفعل وملفك الشخصي عليه. انقر للدخول — لا توجد كلمة مرور لتتذكرها. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقائق.',
      many: 'حاول أحدهم التسجيل بهذا البريد، لكن لديك حساب هنا بالفعل وملفك الشخصي عليه. انقر للدخول — لا توجد كلمة مرور لتتذكرها. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقيقة.',
      other:
        'حاول أحدهم التسجيل بهذا البريد، لكن لديك حساب هنا بالفعل وملفك الشخصي عليه. انقر للدخول — لا توجد كلمة مرور لتتذكرها. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال {count} دقيقة.',
    },
    existingLinkText: {
      zero: 'لديك حساب LangX بالفعل. سجّل الدخول من هنا (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقيقة): {url}',
      one: 'لديك حساب LangX بالفعل. سجّل الدخول من هنا (يعمل مرة واحدة، تنتهي صلاحيته خلال دقيقة واحدة): {url}',
      two: 'لديك حساب LangX بالفعل. سجّل الدخول من هنا (يعمل مرة واحدة، تنتهي صلاحيته خلال دقيقتين): {url}',
      few: 'لديك حساب LangX بالفعل. سجّل الدخول من هنا (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقائق): {url}',
      many: 'لديك حساب LangX بالفعل. سجّل الدخول من هنا (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقيقة): {url}',
      other:
        'لديك حساب LangX بالفعل. سجّل الدخول من هنا (يعمل مرة واحدة، تنتهي صلاحيته خلال {count} دقيقة): {url}',
    },

    whyThisMail: 'تصلك هذه الرسالة بسبب إعدادات الإشعارات في LangX.',
    unsubscribeLink: 'أوقف هذه الرسائل',
    unsubscribeText: 'أوقف هذه الرسائل: {url}',
    managePrefs: 'كل إعدادات الإشعارات',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'حمّل التطبيق',
    getAppScan: 'امسح الرمز بهاتفك أو افتح',
    getAppPlatforms: 'iPhone · Android · المتصفح',
    /** The one button a streak email has. */
    openChats: 'أرسل رسالة',

    digestSubject: {
      zero: '{count} رسالة غير مقروءة في LangX',
      one: 'رسالة واحدة غير مقروءة في LangX',
      two: 'رسالتان غير مقروءتين في LangX',
      few: '{count} رسائل غير مقروءة في LangX',
      many: '{count} رسالة غير مقروءة في LangX',
      other: '{count} رسالة غير مقروءة في LangX',
    },
    digestPreheader: 'هناك من ينتظر ردّك',
    digestBody: {
      zero: 'لديك {count} رسالة غير مقروءة من {names}.',
      one: 'راسلك {names} أثناء غيابك.',
      two: 'لديك رسالتان غير مقروءتين من {names}.',
      few: 'لديك {count} رسائل غير مقروءة من {names}.',
      many: 'لديك {count} رسالة غير مقروءة من {names}.',
      other: 'لديك {count} رسالة غير مقروءة من {names}.',
    },
    digestMore: {
      zero: 'و{count} محادثة أخرى.',
      one: 'ومحادثة أخرى.',
      two: 'ومحادثتان أخريان.',
      few: 'و{count} محادثات أخرى.',
      many: 'و{count} محادثة أخرى.',
      other: 'و{count} محادثة أخرى.',
    },
    digestButton: 'اقرأ وردّ',

    visitsSubject: {
      zero: 'اطّلع على ملفك {count} شخص هذا الأسبوع',
      one: 'اطّلع على ملفك شخص واحد هذا الأسبوع',
      two: 'اطّلع على ملفك شخصان هذا الأسبوع',
      few: 'اطّلع على ملفك {count} أشخاص هذا الأسبوع',
      many: 'اطّلع على ملفك {count} شخصًا هذا الأسبوع',
      other: 'اطّلع على ملفك {count} شخص هذا الأسبوع',
    },
    visitsPreheader: 'ملفك يلفت الانتباه',
    visitsBody: {
      zero: 'خلال الأسبوع الماضي اطّلع على ملفك {count} شخص.',
      one: 'خلال الأسبوع الماضي اطّلع على ملفك شخص واحد.',
      two: 'خلال الأسبوع الماضي اطّلع على ملفك شخصان.',
      few: 'خلال الأسبوع الماضي اطّلع على ملفك {count} أشخاص.',
      many: 'خلال الأسبوع الماضي اطّلع على ملفك {count} شخصًا.',
      other: 'خلال الأسبوع الماضي اطّلع على ملفك {count} شخص.',
    },
    visitsNames: 'منهم: {names}.',
    visitsLocked: 'ارتقِ بخطتك لترى مَن كانوا.',
    visitsButton: 'شاهد مَن زار ملفك',

    badgeOneSubject: 'شارة جديدة: {label}',
    badgeManySubject: {
      zero: 'حصلت على {count} شارة جديدة',
      one: 'حصلت على شارة جديدة',
      two: 'حصلت على شارتين جديدتين',
      few: 'حصلت على {count} شارات جديدة',
      many: 'حصلت على {count} شارة جديدة',
      other: 'حصلت على {count} شارة جديدة',
    },
    badgeBody: 'صارت على ملفك الآن، يراها كل من يزوره.',
    badgeButton: 'اطّلع على شاراتك',

    unsubscribeTitle: 'إيقاف هذه الرسائل؟',
    unsubscribeBody: 'لن تصلك {kind} عبر البريد بعد الآن. إشعارات الهاتف لا تتأثر.',
    unsubscribeConfirm: 'أوقفها',
    unsubscribeAll: 'أو أوقف كل رسائل LangX',
    unsubscribedTitle: 'تم — لن تصلك بعد الآن.',
    unsubscribedBody: 'يمكنك تشغيلها متى شئت من LangX في الإعدادات ← الإشعارات.',
    unsubscribeInvalid: 'هذا الرابط غير صالح. افتح LangX وغيّره من الإعدادات ← الإشعارات.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: '{month} في LangX',

    newsletterPreheader: 'الشهر بالأرقام: أرقامك وأرقام الجميع',

    newsletterYours: 'شهرك',

    newsletterEverybody: 'شهر الجميع',

    newsletterQuiet:
      'كنت هادئاً هذا الشهر — لا رسائل ولا تصحيحات. من في الأسفل لم يكونوا كذلك، وما زالوا هنا.',

    newsletterMessages: 'الرسائل المُرسَلة',

    newsletterCorrections: 'التصحيحات المُقدَّمة',
    newsletterPosts: 'المنشورات المُشارَكة',

    newsletterTokens: 'الرموز المكتسبة',

    newsletterStreak: 'السلسلة اليوم',

    newsletterNewMembers: 'أعضاء جدد',

    newsletterMessagesSent: 'الرسائل المُرسَلة',

    newsletterCorrectionsMade: 'التصحيحات المُنجَزة',

    newsletterTokensGiven: 'الرموز الموزَّعة',

    newsletterButton: 'افتح LangX',

    newsletterSeeMonth: 'شاهد شهرك',

    /** The day's replies to somebody's posts, in one letter. */

    feedDigestSubject: {
      zero: '{count} رد اليوم على ما نشرته',
      one: 'رد واحد اليوم على ما نشرته',
      two: 'ردّان اليوم على ما نشرته',
      few: '{count} ردود اليوم على ما نشرته',
      many: '{count} ردًا اليوم على ما نشرته',
      other: '{count} رد اليوم على ما نشرته',
    },

    feedDigestPreheader: 'ردّ الناس على ما نشرته',

    feedDigestBody: {
      zero: 'وصلك اليوم {count} رد على ما نشرته.',
      one: 'ردّ أحدهم اليوم على شيء نشرته.',
      two: 'وصلك اليوم ردّان على ما نشرته.',
      few: 'وصلك اليوم {count} ردود على ما نشرته.',
      many: 'وصلك اليوم {count} ردًا على ما نشرته.',
      other: 'وصلك اليوم {count} رد على ما نشرته.',
    },

    feedDigestCorrections: {
      zero: '{count} تصحيح',
      one: 'تصحيح واحد',
      two: 'تصحيحان',
      few: '{count} تصحيحات',
      many: '{count} تصحيحًا',
      other: '{count} تصحيح',
    },

    feedDigestAnswers: {
      zero: '{count} تسجيل',
      one: 'تسجيل واحد',
      two: 'تسجيلان',
      few: '{count} تسجيلات',
      many: '{count} تسجيلًا',
      other: '{count} تسجيل',
    },

    feedDigestComments: {
      zero: '{count} تعليق',
      one: 'تعليق واحد',
      two: 'تعليقان',
      few: '{count} تعليقات',
      many: '{count} تعليقًا',
      other: '{count} تعليق',
    },

    feedDigestMore: {
      zero: 'و{count} منشور آخر.',
      one: 'ومنشور واحد آخر.',
      two: 'ومنشوران آخران.',
      few: 'و{count} منشورات أخرى.',
      many: 'و{count} منشورًا آخر.',
      other: 'و{count} منشور آخر.',
    },

    feedDigestButton: 'اقرأ الردود',

    feedDigestPhoto: 'الصورة التي نشرتها',

    feedDigestVideo: 'الفيديو الذي نشرته',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'أشخاص يمكنك التدرب معهم',

    matchesPreheader: 'أشخاص جدد لغاتهم تناسب لغاتك',

    matchesBody: '{names} يتحدثون اللغات التي تتعلمها، ويتعلمون لغتك.',

    matchesButton: 'شاهد من هنا',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody: 'هي في محفظتك بالفعل. يوزَّع المجمّع كل ليلة على كل من ساعد شخصًا في اليوم السابق.',

    walletButton: 'افتح محفظتي',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      zero: 'لديك {count} مكالمة غدًا',
      one: 'لديك مكالمة غدًا',
      two: 'لديك مكالمتان غدًا',
      few: 'لديك {count} مكالمات غدًا',
      many: 'لديك {count} مكالمة غدًا',
      other: 'لديك {count} مكالمة غدًا',
    },

    meetingsPreheader: 'ما ينتظرك غدًا',

    meetingsBody: {
      zero: 'اتفقت على {count} مكالمة غدًا.',
      one: 'اتفقت على مكالمة واحدة غدًا.',
      two: 'اتفقت على مكالمتين غدًا.',
      few: 'اتفقت على {count} مكالمات غدًا.',
      many: 'اتفقت على {count} مكالمة غدًا.',
      other: 'اتفقت على {count} مكالمة غدًا.',
    },

    meetingsButton: 'افتح محادثاتي',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'أضف صورة ليعثر عليك الآخرون',

      addPhotoBody:
        'الملفات التي تحمل وجهاً تتلقى ردوداً أكثر بكثير. يستغرق الأمر عشر ثوانٍ ويمكنك تغييرها متى شئت.',

      addPhotoButton: 'أضف صورتي',

      streakBrokeSubject: {
        zero: 'انقطعت سلسلتك البالغة {count} يوم',
        one: 'انقطعت سلسلتك البالغة يومًا واحدًا',
        two: 'انقطعت سلسلتك البالغة يومين',
        few: 'انقطعت سلسلتك البالغة {count} أيام',
        many: 'انقطعت سلسلتك البالغة {count} يوماً',
        other: 'انقطعت سلسلتك البالغة {count} يوم',
      },

      streakBrokeBody: 'فاتك يوم أمس. إصلاح من المتجر يعيد اليوم وتستمر السلسلة.',

      streakBrokeButton: 'أصلح يوم أمس',

      awaySubject: 'الناس ما زالوا يتدربون من دونك',

      awayBody: 'مضى أسبوع. هناك أشخاص جدد للحديث معهم، ولغاتك لم تتغير.',

      awayButton: 'انظر من هنا',

      awayLongSubject: 'لن نراسلك بعد هذه',

      awayLongBody:
        'الشهر مدة طويلة. حسابك وسلسلتك ورموزك ما زالت هنا إن أردتها — وهذه آخر رسالة عن الأمر.',

      awayLongButton: 'افتح LangX',

      limitReachedSubject: 'تصطدم بحدود الخطة المجانية',

      limitReachedBody:
        'بلغت الحد اليومي ثلاث مرات في الأيام الأخيرة. الخطة المدفوعة ترفع هذه الحدود — محادثات وترجمات أكثر كل يوم.',

      limitReachedButton: 'اطّلع على الخطط',

      trialEndingSubject: 'تنتهي أسبوعك المجاني بعد يومين',

      trialEndingBody:
        'بعدها يعود حسابك إلى الخطة المجانية. كل ما أنشأته يبقى، لكن الحدود تعود. الاحتفاظ بالخطة نقرة واحدة.',

      trialEndingButton: 'احتفظ بخطتي',

      winBackSubject: 'انتهت خطتك قبل أسبوع',

      winBackBody:
        'لم يُؤخذ منك شيء — سلسلتك ورموزك وكل ما كتبته في مكانه. ما توقف هو حدود الخطة المدفوعة.',

      winBackButton: 'اطّلع على الخطط',

      tokensWaitingSubject: {
        zero: 'لديك {count} رمز في الانتظار',
        one: 'لديك {count} رمز في الانتظار',
        two: 'لديك رمزان في الانتظار',
        few: 'لديك {count} رموز في الانتظار',
        many: 'لديك {count} رمزًا في الانتظار',
        other: 'لديك {count} رمز في الانتظار',
      },

      tokensWaitingBody:
        'الرموز تشتري تجميد السلسلة وإصلاح الأيام والإطارات والألقاب. رموزك لم تُستخدم منذ أسبوعين.',

      tokensWaitingButton: 'افتح محفظتي',

      blackFridaySubject: 'الجمعة السوداء: خصم {percent}% على شهرك أو سنتك الأولى في Pro',

      blackFridayBody:
        'حتى 31 ديسمبر، يكلّف شهرك الأول أو سنتك الأولى في Pro أقل بنسبة {percent}%. بعد ذلك يتجدد بالسعر المعتاد، ويمكنك الإلغاء في أي وقت.',

      blackFridayButton: 'اطّلع على العرض',

      inviteFriendSubject: 'التدرب مع شخص تعرفه أفضل',

      inviteFriendBody:
        'ادعُ صديقاً وستحصلان كلاكما على رموز عند انضمامه. رابط الدعوة في الإعدادات.',

      inviteFriendButton: 'احصل على رابط الدعوة',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'أهلاً بك في LangX',

    welcomePreheader: 'محادثتك الأولى على بُعد نقرة',

    welcomeTitle: 'أهلاً، {name}',

    welcomeBody: 'ملفك الشخصي متاح على ‎{handle}‎. هذا ما يبدأ به معظم الناس:',

    welcomeStep1: 'ابحث عن شخص يتحدث اللغة التي تتعلمها وألقِ التحية.',

    welcomeStep2: 'شارك شيئاً من يومك في الموجز — واطلب تصحيحاً إن أردت.',

    welcomeStep3: 'عُد غداً — يومان متتاليان يبدآن سلسلة.',

    welcomeButton: 'ابحث عن شخص للتدرب معه',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'أكّد عنوان بريدك الإلكتروني',

    verifyReminderPreheader: 'نقرة واحدة ويصبح حسابك جاهزاً',

    verifyReminderBody:
      'ينقص حسابك في LangX شيء واحد: إثبات أن هذا العنوان لك. الرابط أدناه يقوم بذلك.',

    verifyReminderText: 'أكّد عنوان بريدك الإلكتروني: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'الخطة: {tier}',

    billing: {
      paymentFailedTitle: 'لم تتم عملية الدفع في LangX',

      paymentFailedBody:
        'لم يتمكن المتجر من تحصيل قيمة اشتراكك. سيحاول مرة أخرى، وتبقى خطتك فعّالة في هذه الأثناء.',

      paymentFailedButton: 'تحقق من خطتي',

      planEndedTitle: 'انتهت خطتك في LangX',

      planEndedBody: 'انتهى اشتراكك وعاد حسابك إلى الخطة المجانية. كل ما أنشأته ما زال موجوداً.',

      planEndedButton: 'اطّلع على الخطط',
      trialEndingTitle: 'تنتهي فترة LangX Pro التجريبية في {date}',
      trialEndingBody:
        'إذا أبقيت عليها، فسيحصّل المتجر الذي اشتركت منه في {date} قيمة الخطة التي اخترتها بالسعر الذي عرضه عليك، وسيجددها حتى تلغيها. ألغِ قبل ذلك ولن تدفع شيئًا، ويبقى Pro حتى {date}.',
      trialEndingCancelAppStore:
        'للإلغاء على iPhone أو iPad: الإعدادات ← اسمك ← الاشتراكات ← LangX ← إلغاء الاشتراك. تطلب Apple ذلك قبل انتهاء الفترة التجريبية بيوم على الأقل.',
      trialEndingCancelPlayStore:
        'للإلغاء على Android: Google Play ← صورة ملفك الشخصي ← الدفعات والاشتراكات ← الاشتراكات ← LangX ← إلغاء الاشتراك.',
      trialEndingCancelWeb: 'للإلغاء: LangX على الويب ← الإعدادات ← الاشتراك ← إدارة أو إلغاء.',
      trialEndingCancelOther: 'للإلغاء، افتح صفحة الاشتراكات في المتجر الذي اشتركت منه.',
      trialEndingButton: 'اطّلع على خطتي',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'الجهاز',

    securityPlace: 'المكان',

    securityWhen: 'الوقت',

    securityNotYou:
      'إن لم تكن أنت، غيّر كلمة المرور الآن — سيؤدي ذلك إلى تسجيل الخروج من كل الأجهزة الأخرى.',

    securityButton: 'تغيير كلمة المرور',

    security: {
      newSignInTitle: 'تسجيل دخول جديد إلى حسابك في LangX',

      newSignInBody: 'سجّل أحدهم الدخول إلى حسابك من جهاز لم نره من قبل.',

      passwordChangedTitle: 'تم تغيير كلمة مرور LangX',

      passwordChangedBody: 'تم تغيير كلمة مرور حسابك للتو.',

      methodLinkedTitle: 'تمت إضافة طريقة تسجيل دخول إلى حسابك في LangX',

      methodLinkedBody: 'تم ربط تسجيل الدخول بحساب Google أو Apple بحسابك.',

      methodUnlinkedTitle: 'تمت إزالة طريقة تسجيل دخول من حسابك في LangX',

      methodUnlinkedBody: 'تم فصل إحدى طرق تسجيل الدخول إلى حسابك.',
    },

    kind: {
      messages: 'ملخّصات الرسائل',
      streak: 'تذكيرات السلسلة',
      profileVisits: 'ملخّصات زيارات الملف',
      social: 'نشاط الموجز',
      wallet: 'أخبار الرموز',
      promotions: 'الأخبار والعروض',
      all: 'رسائل LangX',
      v1contact: 'الرسالة الوحيدة عن LangX الجديد',
    },
    bountySubject: {
      zero: 'حصلت على {count} رمز مقابل بلاغك',
      one: 'حصلت على رمز واحد مقابل بلاغك',
      two: 'حصلت على رمزين مقابل بلاغك',
      few: 'حصلت على {count} رموز مقابل بلاغك',
      many: 'حصلت على {count} رمزًا مقابل بلاغك',
      other: 'حصلت على {count} رمز مقابل بلاغك',
    },
    bountyPreheader: 'شكرًا لإخبارنا.',
    bountyBody: {
      zero: 'قرأنا ما أرسلته وأضفنا {count} رمز إلى محفظتك. هكذا يتحسّن هذا التطبيق — شكرًا لك.',
      one: 'قرأنا ما أرسلته وأضفنا رمزًا واحدًا إلى محفظتك. هكذا يتحسّن هذا التطبيق — شكرًا لك.',
      two: 'قرأنا ما أرسلته وأضفنا رمزين إلى محفظتك. هكذا يتحسّن هذا التطبيق — شكرًا لك.',
      few: 'قرأنا ما أرسلته وأضفنا {count} رموز إلى محفظتك. هكذا يتحسّن هذا التطبيق — شكرًا لك.',
      many: 'قرأنا ما أرسلته وأضفنا {count} رمزًا إلى محفظتك. هكذا يتحسّن هذا التطبيق — شكرًا لك.',
      other: 'قرأنا ما أرسلته وأضفنا {count} رمز إلى محفظتك. هكذا يتحسّن هذا التطبيق — شكرًا لك.',
    },
    bountyButton: 'افتح محفظتي',
    bountyText: {
      zero: 'أُضيف {count} رمز إلى محفظتك مقابل البلاغ الذي أرسلته: {url}',
      one: 'أُضيف رمز واحد إلى محفظتك مقابل البلاغ الذي أرسلته: {url}',
      two: 'أُضيف رمزان إلى محفظتك مقابل البلاغ الذي أرسلته: {url}',
      few: 'أُضيفت {count} رموز إلى محفظتك مقابل البلاغ الذي أرسلته: {url}',
      many: 'أُضيف {count} رمزًا إلى محفظتك مقابل البلاغ الذي أرسلته: {url}',
      other: 'أُضيف {count} رمز إلى محفظتك مقابل البلاغ الذي أرسلته: {url}',
    },

    suspendedSubject: 'تم تعليق حسابك في LangX',
    suspendedPreheader: 'تمت مراجعة بلاغ بخصوص حسابك',
    suspendedUntilBody:
      'راجع شخصٌ بلاغًا بخصوص حسابك، وتم تعليق حسابك حتى {until}. حتى ذلك الحين لا يمكنك استخدام LangX، وملفك مخفي من الاستكشاف والبحث.',
    suspendedPermanentBody:
      'راجع شخصٌ بلاغًا بخصوص حسابك، وتم تعليق حسابك نهائيًا. ملفك مخفي من الاستكشاف والبحث.',
    suspendedReason: 'السبب: {reason}',
    suspendedAppeal:
      'إن كنت ترى أن هذا خطأ، يمكنك تقديم اعتراض من التطبيق حتى ثلاث مرات، أو الرد على هذا البريد.',
    suspendedText:
      'حسابك في LangX معلّق. {detail} {reason} يمكنك تقديم اعتراض من التطبيق حتى ثلاث مرات.',
    suspensionUpdatedSubject: 'تم تحديث تعليق حسابك في LangX',
    suspensionUpdatedPreheader: 'اطّلعنا على اعتراضك',
    suspensionUpdatedShortened: 'قرأنا اعتراضك. ينتهي التعليق الآن في {until}.',
    suspensionUpdatedLifted: 'قرأنا اعتراضك. تم رفع التعليق — يمكنك استخدام LangX من جديد.',
    suspensionUpdatedText: 'تم تحديث تعليق حسابك في LangX. {detail}',
    suspensionUpdatedKept: 'قرأنا اعتراضك. يبقى تعليق حسابك كما هو.',
    suspensionUpdatedReplyLabel: 'ردّنا:',
    suspensionUpdatedAppealAgain: 'إن كان لديك ما تضيفه، يمكنك تقديم اعتراض جديد من التطبيق.',
    officialNoteSubject: 'رسالة من LangX',
    officialNotePreheader: 'رسالة من فريق LangX',
    officialNoteInApp: 'الرسالة نفسها موجودة في محادثتك مع @langx داخل التطبيق.',
    lifetimeGiftSubject: '{plan}، مدى الحياة',
    lifetimeGiftButton: 'عرض خطتي',
    proGiftSubject: '🎁 LangX Pro هدية منّا',
    proGiftButton: 'افتح LangX',
    proGiftEndingSubject: '⏳ تنتهي هدية Pro في {date}',
    proGiftEndingButton: 'عرض خطتي',
  },

  lifetimeGift: {
    intro: 'تهانينا — {plan} لك مدى الحياة.',
    earned: {
      zero: 'أنهيت v1 برموزك. هذا ما أهّلك: ذهبت الهدية إلى الحسابات التي بنت LangX القديم. لا تنتهي صلاحيتها أبدًا، ولا شيء عليك دفعه.',
      one: 'أنهيت v1 برمز واحد. هذا ما أهّلك: ذهبت الهدية إلى الحسابات التي بنت LangX القديم. لا تنتهي صلاحيتها أبدًا، ولا شيء عليك دفعه.',
      two: 'أنهيت v1 برمزين. هذا ما أهّلك: ذهبت الهدية إلى الحسابات التي بنت LangX القديم. لا تنتهي صلاحيتها أبدًا، ولا شيء عليك دفعه.',
      few: 'أنهيت v1 بـ {total} رموز. هذا ما أهّلك: ذهبت الهدية إلى الحسابات التي بنت LangX القديم. لا تنتهي صلاحيتها أبدًا، ولا شيء عليك دفعه.',
      many: 'أنهيت v1 بـ {total} رمزًا. هذا ما أهّلك: ذهبت الهدية إلى الحسابات التي بنت LangX القديم. لا تنتهي صلاحيتها أبدًا، ولا شيء عليك دفعه.',
      other:
        'أنهيت v1 بـ {total} رمز. هذا ما أهّلك: ذهبت الهدية إلى الحسابات التي بنت LangX القديم. لا تنتهي صلاحيتها أبدًا، ولا شيء عليك دفعه.',
    },
    wallet: {
      zero: 'انتقل رصيدك القديم بمعدل مئة رمز من v1 مقابل واحد، فصار {carried} منها في محفظتك الجديدة. لا تحتوي اليوم على شيء.',
      one: 'انتقل رصيدك القديم بمعدل مئة رمز من v1 مقابل واحد، فصار {carried} منها في محفظتك الجديدة. تحتوي اليوم على رمز واحد.',
      two: 'انتقل رصيدك القديم بمعدل مئة رمز من v1 مقابل واحد، فصار {carried} منها في محفظتك الجديدة. تحتوي اليوم على رمزين.',
      few: 'انتقل رصيدك القديم بمعدل مئة رمز من v1 مقابل واحد، فصار {carried} منها في محفظتك الجديدة. تحتوي اليوم على {balance} رموز.',
      many: 'انتقل رصيدك القديم بمعدل مئة رمز من v1 مقابل واحد، فصار {carried} منها في محفظتك الجديدة. تحتوي اليوم على {balance} رمزًا.',
      other:
        'انتقل رصيدك القديم بمعدل مئة رمز من v1 مقابل واحد، فصار {carried} منها في محفظتك الجديدة. تحتوي اليوم على {balance} رمز.',
    },
  },
  proGift: {
    introAdmin: {
      zero: '🎁 {count} شهر من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      one: '🎁 شهر من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      two: '🎁 شهران من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      few: '🎁 {count} أشهر من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      many: '🎁 {count} شهرًا من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      other: '🎁 {count} شهر من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
    },
    introAdminWeeks: {
      zero: '🎁 {count} أسبوع من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      one: '🎁 أسبوع من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      two: '🎁 أسبوعان من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      few: '🎁 {count} أسابيع من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      many: '🎁 {count} أسبوعًا من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
      other: '🎁 {count} أسبوع من LangX Pro هدية منّا. شكرًا لوجودك معنا!',
    },
    introReferral: {
      zero: '🎉 {friends} من الأصدقاء الذين دعوتهم يتحدثون الآن على LangX. {count} شهر من Pro لك!',
      one: '🎉 {friends} من الأصدقاء الذين دعوتهم يتحدثون الآن على LangX. شهر من Pro لك!',
      two: '🎉 {friends} من الأصدقاء الذين دعوتهم يتحدثون الآن على LangX. شهران من Pro لك!',
      few: '🎉 {friends} من الأصدقاء الذين دعوتهم يتحدثون الآن على LangX. {count} أشهر من Pro لك!',
      many: '🎉 {friends} من الأصدقاء الذين دعوتهم يتحدثون الآن على LangX. {count} شهرًا من Pro لك!',
      other: '🎉 {friends} من الأصدقاء الذين دعوتهم يتحدثون الآن على LangX. {count} شهر من Pro لك!',
    },
    introReferralWeeks: {
      zero: '🎉 شخص دعوته يتحدث الآن على LangX. {count} أسبوع من Pro لك، وله Pro أيضًا!',
      one: '🎉 شخص دعوته يتحدث الآن على LangX. أسبوع من Pro لك، وله Pro أيضًا!',
      two: '🎉 شخص دعوته يتحدث الآن على LangX. أسبوعان من Pro لك، وله Pro أيضًا!',
      few: '🎉 شخص دعوته يتحدث الآن على LangX. {count} أسابيع من Pro لك، وله Pro أيضًا!',
      many: '🎉 شخص دعوته يتحدث الآن على LangX. {count} أسبوعًا من Pro لك، وله Pro أيضًا!',
      other: '🎉 شخص دعوته يتحدث الآن على LangX. {count} أسبوع من Pro لك، وله Pro أيضًا!',
    },
    introInvitedWeeks: {
      zero: '🎉 أول محادثة حقيقية لك على LangX! انضممت بدعوة، لذلك {count} أسبوع من Pro لك.',
      one: '🎉 أول محادثة حقيقية لك على LangX! انضممت بدعوة، لذلك أسبوع من Pro لك.',
      two: '🎉 أول محادثة حقيقية لك على LangX! انضممت بدعوة، لذلك أسبوعان من Pro لك.',
      few: '🎉 أول محادثة حقيقية لك على LangX! انضممت بدعوة، لذلك {count} أسابيع من Pro لك.',
      many: '🎉 أول محادثة حقيقية لك على LangX! انضممت بدعوة، لذلك {count} أسبوعًا من Pro لك.',
      other: '🎉 أول محادثة حقيقية لك على LangX! انضممت بدعوة، لذلك {count} أسبوع من Pro لك.',
    },
    introStreak: {
      zero: '🔥 سلسلتك وصلت إلى {days}، هذا مذهل! تقديرًا لك، {count} شهر من Pro هدية منّا.',
      one: '🔥 سلسلتك وصلت إلى {days}، هذا مذهل! تقديرًا لك، شهر من Pro هدية منّا.',
      two: '🔥 سلسلتك وصلت إلى {days}، هذا مذهل! تقديرًا لك، شهران من Pro هدية منّا.',
      few: '🔥 سلسلتك وصلت إلى {days}، هذا مذهل! تقديرًا لك، {count} أشهر من Pro هدية منّا.',
      many: '🔥 سلسلتك وصلت إلى {days}، هذا مذهل! تقديرًا لك، {count} شهرًا من Pro هدية منّا.',
      other: '🔥 سلسلتك وصلت إلى {days}، هذا مذهل! تقديرًا لك، {count} شهر من Pro هدية منّا.',
    },
    introStreakWeeks: {
      zero: '🔥 سلسلتك وصلت إلى {days}، أحسنت! تقديرًا لك، {count} أسبوع من Pro هدية منّا.',
      one: '🔥 سلسلتك وصلت إلى {days}، أحسنت! تقديرًا لك، أسبوع من Pro هدية منّا.',
      two: '🔥 سلسلتك وصلت إلى {days}، أحسنت! تقديرًا لك، أسبوعان من Pro هدية منّا.',
      few: '🔥 سلسلتك وصلت إلى {days}، أحسنت! تقديرًا لك، {count} أسابيع من Pro هدية منّا.',
      many: '🔥 سلسلتك وصلت إلى {days}، أحسنت! تقديرًا لك، {count} أسبوعًا من Pro هدية منّا.',
      other: '🔥 سلسلتك وصلت إلى {days}، أحسنت! تقديرًا لك، {count} أسبوع من Pro هدية منّا.',
    },
    introPartner: {
      zero: '🎁 أهداك {name} {count} أسبوع من LangX Pro. اشكره في محادثتكما!',
      one: '🎁 أهداك {name} أسبوعًا من LangX Pro. اشكره في محادثتكما!',
      two: '🎁 أهداك {name} أسبوعين من LangX Pro. اشكره في محادثتكما!',
      few: '🎁 أهداك {name} {count} أسابيع من LangX Pro. اشكره في محادثتكما!',
      many: '🎁 أهداك {name} {count} أسبوعًا من LangX Pro. اشكره في محادثتكما!',
      other: '🎁 أهداك {name} {count} أسبوع من LangX Pro. اشكره في محادثتكما!',
    },
    introCode: {
      zero: '🎟️ نجح الرمز {code}: {count} شهر من LangX Pro لك.',
      one: '🎟️ نجح الرمز {code}: شهر من LangX Pro لك.',
      two: '🎟️ نجح الرمز {code}: شهران من LangX Pro لك.',
      few: '🎟️ نجح الرمز {code}: {count} أشهر من LangX Pro لك.',
      many: '🎟️ نجح الرمز {code}: {count} شهرًا من LangX Pro لك.',
      other: '🎟️ نجح الرمز {code}: {count} شهر من LangX Pro لك.',
    },
    perks:
      'صار متاحًا لك الآن:\n💬 محادثات جديدة بلا حدود\n🌍 ترجمات بلا حدود\n👀 معرفة من زار ملفك، والتصفح دون أن يراك أحد\n✨ التميّز في «استكشاف»، وفلاتر الجنس والمدينة',
    andMore: '…والمزيد.',
    until: 'استمتع به حتى {date}. 💛',
    untilPaying: 'يستمر اشتراكك كالمعتاد، وإذا انتهى يومًا ما يبقى Pro حتى {date}.',
    reminderWeek: '⏳ للعلم: تنتهي هدية Pro في {date}. خيارات خطتك في الإعدادات ← الاشتراك.',
    reminderDay: '⏳ تنتهي هدية Pro غدًا، في {date}.',
    ended: 'انتهت هدية Pro. شكرًا لتدرّبك معنا، نراك في المحادثات! 💛',
    reminderWeekWelcome:
      '⏳ للعلم: ينتهي أسبوع Pro في {date}. خيارات خطتك في الإعدادات ← الاشتراك.',
    reminderDayWelcome: '⏳ ينتهي أسبوع Pro غدًا، في {date}. خيارات خطتك في الإعدادات ← الاشتراك.',
    endedWelcome: 'انتهى أسبوع Pro. شكرًا لتدرّبك معنا، نراك في المحادثات! 💛',
    languagesPauseSoon:
      '🌍 اللغات التي أضفتها خلال هذه الفترة ستتوقف مؤقتًا في «استكشاف» عند عودتك إلى الخطة المجانية. ستبقى في ملفك الشخصي.',
    languagesPaused:
      '🌍 اللغات التي أضفتها خلال هذه الفترة متوقفة مؤقتًا الآن في «استكشاف» لأنك على الخطة المجانية. تبقى في ملفك الشخصي.',
  },
  reportReason: {
    spam: 'رسائل مزعجة',
    scam: 'احتيال أو طلب مال',
    harassment: 'مضايقة',
    hateSpeech: 'خطاب كراهية',
    inappropriateContent: 'محتوى غير لائق',
    fakeProfile: 'ملف شخصي مزيّف',
    underage: {
      zero: 'أقل من {count} عام',
      one: 'أقل من عام واحد',
      two: 'أقل من عامين',
      few: 'أقل من {count} أعوام',
      many: 'أقل من {count} عامًا',
      other: 'أقل من {count} عام',
    },
    other: 'شيء آخر',
  },
  official: {
    welcome:
      'مرحبًا، أهلًا بك في LangX! 👋 سعداء بوجودك معنا.\n\nأجمل ما في الأمر يبدأ من «اكتشف»: ابحث عمّن يتعلّم لغتك ويتحدّث اللغة التي تريدها، ألقِ التحية، وسيتكفّل التدرّب بالباقي. وفي الطريق تجمع الرموز.\n\nهنا تصلك أخبار LangX، فمن المفيد أن تتابعه. وLangX مشروع مفتوح المصدر: يتحسّن لأن الناس يخبروننا. إن تعطّل شيء، أو خطرت لك فكرة ينبغي أن ننفّذها، فـ«الإعدادات ← حول ← ملاحظات» تصل إلينا مباشرة. نقرأها كلها. وإن كنت تعرف شخصًا سيعجبه المكان، فـ«الإعدادات ← المشاركة والدعوة» تمنحكما رموزًا معًا.',
    welcomeRate:
      'وأمر أخير، إن رغبت: تقييم LangX على {store} يساعد الناس فعلًا على العثور علينا. دون أي إلزام.',
    welcomeClosing: 'نتمنى لك تدرّبًا ممتعًا — وبالتوفيق. 💛',
    welcomeBack:
      'أهلًا — سعداء بعودتك. 👋 كنت معنا في LangX الأول، وفي ملفك الآن شارة تقول ذلك. لا يملكها إلا من جاء من الإصدار الأول، ولن يحصل عليها أحد جديد أبدًا.',
    welcomeBackWhatsNew:
      'تغيّر الكثير. صارت التصحيحات بابًا قائمًا بذاته، وتكسب رموزًا حين تساعد الآخرين، و«اكتشف» يبحث عمّن يتعلّم لغتك ويتحدّث اللغة التي تريدها. الفكرة نفسها، لكن هذه المرة مع متّسع لإتقانها — تجوّل قليلًا.',
    welcomeBackClosing:
      'هنا تصلك أخبار LangX، فمن المفيد أن تتابعه. وإن نقص شيء أو تعطّل، فـ«الإعدادات ← حول ← ملاحظات» تصل إلينا مباشرة. سعداء بعودتك إلينا. 💛',
    heardAbout: {
      question:
        'سؤال سريع ثم أتركك وشأنك: كيف سمعت عن LangX؟ اضغط على الخيار المناسب — فهذا يخبرنا أين نجد المزيد من الأشخاص مثلك.',
      store: 'App Store أو Google Play',
      search: 'Google أو محرك بحث آخر',
      ai: 'ChatGPT أو ذكاء اصطناعي آخر',
      friend: 'من صديق',
      tiktokInstagram: 'TikTok أو Instagram',
      youtube: 'YouTube',
      appList: 'قائمة تطبيقات أو موقع مراجعات',
      other: 'مكان آخر',
    },
    reportReward: {
      zero: 'شكرًا على بلاغك. راجعناه وأضفنا {count} رمز إلى محفظتك لأنك تساعد في إبقاء LangX مكانًا جيدًا للتعلّم. لن يعرف الشخص الذي أبلغت عنه أبدًا من أرسل البلاغ.',
      one: 'شكرًا على بلاغك. راجعناه وأضفنا رمزًا واحدًا إلى محفظتك لأنك تساعد في إبقاء LangX مكانًا جيدًا للتعلّم. لن يعرف الشخص الذي أبلغت عنه أبدًا من أرسل البلاغ.',
      two: 'شكرًا على بلاغك. راجعناه وأضفنا رمزين إلى محفظتك لأنك تساعد في إبقاء LangX مكانًا جيدًا للتعلّم. لن يعرف الشخص الذي أبلغت عنه أبدًا من أرسل البلاغ.',
      few: 'شكرًا على بلاغك. راجعناه وأضفنا {count} رموز إلى محفظتك لأنك تساعد في إبقاء LangX مكانًا جيدًا للتعلّم. لن يعرف الشخص الذي أبلغت عنه أبدًا من أرسل البلاغ.',
      many: 'شكرًا على بلاغك. راجعناه وأضفنا {count} رمزًا إلى محفظتك لأنك تساعد في إبقاء LangX مكانًا جيدًا للتعلّم. لن يعرف الشخص الذي أبلغت عنه أبدًا من أرسل البلاغ.',
      other:
        'شكرًا على بلاغك. راجعناه وأضفنا {count} رمز إلى محفظتك لأنك تساعد في إبقاء LangX مكانًا جيدًا للتعلّم. لن يعرف الشخص الذي أبلغت عنه أبدًا من أرسل البلاغ.',
    },
    moderatorReward: {
      zero: 'شكرًا على إشرافك. راجع أحد المشغّلين أحد قراراتك وأضاف {count} رمز إلى محفظتك.',
      one: 'شكرًا على إشرافك. راجع أحد المشغّلين أحد قراراتك وأضاف رمزًا واحدًا إلى محفظتك.',
      two: 'شكرًا على إشرافك. راجع أحد المشغّلين أحد قراراتك وأضاف رمزين إلى محفظتك.',
      few: 'شكرًا على إشرافك. راجع أحد المشغّلين أحد قراراتك وأضاف {count} رموز إلى محفظتك.',
      many: 'شكرًا على إشرافك. راجع أحد المشغّلين أحد قراراتك وأضاف {count} رمزًا إلى محفظتك.',
      other: 'شكرًا على إشرافك. راجع أحد المشغّلين أحد قراراتك وأضاف {count} رمز إلى محفظتك.',
    },
    adminGift: {
      zero: 'شكر صغير من فريق LangX: أضفنا {count} رمز إلى محفظتك. تدريبًا ممتعًا! 🎁',
      one: 'شكر صغير من فريق LangX: أضفنا رمزًا واحدًا إلى محفظتك. تدريبًا ممتعًا! 🎁',
      two: 'شكر صغير من فريق LangX: أضفنا رمزين إلى محفظتك. تدريبًا ممتعًا! 🎁',
      few: 'شكر صغير من فريق LangX: أضفنا {count} رموز إلى محفظتك. تدريبًا ممتعًا! 🎁',
      many: 'شكر صغير من فريق LangX: أضفنا {count} رمزًا إلى محفظتك. تدريبًا ممتعًا! 🎁',
      other: 'شكر صغير من فريق LangX: أضفنا {count} رمز إلى محفظتك. تدريبًا ممتعًا! 🎁',
    },
    suspensionEnded:
      'انتهت مدة تعليق حسابك وأصبح مفتوحًا من جديد. 👋 عاد ملفك الشخصي للظهور في «اكتشف» وفي البحث، ومحادثاتك في مكانها كما تركتها.\n\nساعدنا من فضلك على إبقاء LangX مكانًا جيدًا للتعلّم — فقد يؤدي بلاغ مؤكَّد آخر إلى إغلاق الحساب نهائيًا. وإن كنت ترى أن خطأ ما قد وقع، فـ«الإعدادات ← حول ← ملاحظات» تصل إلى شخص حقيقي.',
    assistantOffline:
      'لا أستطيع الرد على الرسائل الآن. إن كان الأمر يحتمل الانتظار فحاول لاحقًا، وإن لم يكن فراسل {email} وسيقرأها شخص.',
    assistantLimit:
      'لا أستطيع الرد أكثر الآن — جرّب بعد بضع ساعات.\n\nلا شيء متوقف عليّ: يمكنك الإبلاغ عن أحد من صفحته، وإرسال خلل أو فكرة من الإعدادات، و{email} يصل إلى شخص في أي وقت.',
    assistantError: 'حدث خطأ من جهتي. جرّب الإرسال مرة أخرى بعد قليل.',
    assistantRefusal: 'لا أستطيع المساعدة في هذا. إن كنت قد أخطأت الفهم، فـ{email} يصل إلى شخص.',
  },
  feedbackReply: {
    bug: 'مرحبًا! شكرًا على الإبلاغ — قرأناه ونعمل على فحصه.',
    feature: 'مرحبًا! شكرًا على الفكرة — قرأناها وأضفناها إلى قائمتنا.',
    copilot:
      'مرحبًا! شكرًا على الإبلاغ عن إجابة Copilot هذه — قرأناها، وبلاغات مثل بلاغك تساعدنا على تحسين Copilot.',
    modApplication: 'مرحبًا! شكرًا على طلبك لتصبح مشرفًا — نقرأ كل إجابة، وسنكتب لك هنا حين نقرّر.',
    issue: 'يمكنك متابعتها هنا: {url}',
  },
  cards: {
    badgeKicker: 'شارة جديدة',
    badgeEarnedOn: 'حُصّلت في {date}',
  },
  badgeNames: {
    v3: {
      languages_2: 'خيطان',
      languages_3: 'ضفيرة',
      languages_5: 'خمس جدائل',
      calls_1: 'هاتف العلب',
      calls_10: 'خط طويل',
      calls_50: 'لوحة المقاسم',
      echo_100: 'تموّج',
      echo_1000: 'موجة',
      echo_5000: 'مدّ',
      testimonials_1: 'مربع لحاف',
      testimonials_5: 'رقع',
      testimonials_20: 'لحاف',
      guide_3: 'رتق',
      guide_10: 'ترقيع',
      guide_50: 'نسّاج',
      openers_10: 'باب مفتوح',
      openers_50: 'ضوء الشرفة',
      openers_200: 'بيت مفتوح',
    },
    firstCorrection: 'أول تصحيح',
    streakDays: {
      zero: '{formatted} يوم',
      one: 'يوم واحد',
      two: 'يومان',
      few: '{formatted} أيام',
      many: '{formatted} يومًا',
      other: '{formatted} يوم',
    },
    corrections: {
      zero: '{formatted} تصحيح',
      one: 'تصحيح واحد',
      two: 'تصحيحان',
      few: '{formatted} تصحيحات',
      many: '{formatted} تصحيحًا',
      other: '{formatted} تصحيح',
    },
    messagesSent: {
      zero: 'لا رسائل',
      one: 'رسالة واحدة',
      two: 'رسالتان',
      few: '{formatted} رسائل',
      many: '{formatted} رسالة',
      other: '{formatted} رسالة',
    },
    tokensEarned: {
      zero: 'لا رموز',
      one: 'رمز واحد مكتسب',
      two: 'رمزان مكتسبان',
      few: '{formatted} رموز مكتسبة',
      many: '{formatted} رمزًا مكتسبًا',
      other: '{formatted} رمز مكتسب',
    },
    memberDays: {
      zero: 'لا أيام',
      one: 'يوم واحد كعضو',
      two: 'يومان كعضو',
      few: '{formatted} أيام كعضو',
      many: '{formatted} يومًا كعضو',
      other: '{formatted} يوم كعضو',
    },
    earlyAdopter: 'من الأوائل',
    languages: {
      zero: '{formatted} لغة',
      one: 'لغة واحدة',
      two: 'لغتان',
      few: '{formatted} لغات',
      many: '{formatted} لغة',
      other: '{formatted} لغة',
    },
    calls: {
      zero: '{formatted} مكالمة',
      one: 'مكالمة واحدة',
      two: 'مكالمتان',
      few: '{formatted} مكالمات',
      many: '{formatted} مكالمة',
      other: '{formatted} مكالمة',
    },
    echo: {
      zero: '{formatted} مراجعة',
      one: 'مراجعة واحدة',
      two: 'مراجعتان',
      few: '{formatted} مراجعات',
      many: '{formatted} مراجعة',
      other: '{formatted} مراجعة',
    },
    testimonials: {
      zero: '{formatted} شريك',
      one: 'شريك واحد',
      two: 'شريكان',
      few: '{formatted} شركاء',
      many: '{formatted} شريكًا',
      other: '{formatted} شريك',
    },
    guide: {
      zero: '{formatted} شخص',
      one: 'شخص واحد',
      two: 'شخصان',
      few: '{formatted} أشخاص',
      many: '{formatted} شخصًا',
      other: '{formatted} شخص',
    },
    openers: {
      zero: '{formatted} رد',
      one: 'رد واحد',
      two: 'ردان',
      few: '{formatted} ردود',
      many: '{formatted} ردًا',
      other: '{formatted} رد',
    },
  },
}
