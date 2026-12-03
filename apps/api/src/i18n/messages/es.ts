import type { Localized } from '@langx/shared'
import type { ServerMessages } from './en'

export const es: Localized<ServerMessages> = {
  push: {
    streakTitle: { one: '¡Racha de {count} día! 🔥', other: '¡Racha de {count} días! 🔥' },
    streakBody: 'Abre LangX hoy para mantenerla.',
    streakRepairTitle: 'Retoma tu racha',
    streakRepairBody: 'Una reparación rellena el día de ayer y tu racha continúa.',
    echoTitle: {
      one: '1 tarjeta te espera',
      other: '{count} tarjetas te esperan',
    },
    echoBody: 'Unos minutos ahora y se te quedan.',
    profileVisitsTitle: {
      one: '1 persona vio tu perfil',
      other: '{count} personas vieron tu perfil',
    },
    profileVisitsBody: 'Toca para ver quién.',
    badgeOneTitle: 'Nueva insignia: {label} 🏅',
    badgeManyTitle: {
      one: 'Ganaste 1 insignia nueva 🏅',
      other: 'Ganaste {count} insignias nuevas 🏅',
    },
    badgeBody: 'Bien hecho. Sigue así.',
    meetingTitle: 'Tu intercambio de idiomas es en una hora',
    meetingBody: 'Toca para abrir la conversación.',
    callIncomingVoice: 'Llamada de voz entrante',
    callIncomingVideo: 'Videollamada entrante',
    bountyTitle: {
      one: '{count} token por tu aviso 🎉',
      other: '{count} tokens por tu aviso 🎉',
    },
    bountyBody: 'Leímos lo que nos enviaste y valió la pena.',
    reportRewardTitle: {
      one: '{count} token por ayudar a que LangX sea seguro 🛡️',
      other: '{count} tokens por ayudar a que LangX sea seguro 🛡️',
    },
    reportRewardBody: 'Revisamos lo que denunciaste. Gracias.',
    moderatorRewardTitle: {
      one: '{count} token por moderar LangX 🛡️',
      other: '{count} tokens por moderar LangX 🛡️',
    },
    moderatorRewardBody: 'Un operador revisó una de tus decisiones. Gracias.',
    adminGiftTitle: {
      one: '{count} token de LangX 🎁',
      other: '{count} tokens de LangX 🎁',
    },
    adminGiftBody: 'Un pequeño agradecimiento del equipo de LangX.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'Añade una foto',
      addPhotoBody: 'Los perfiles con cara reciben más respuestas.',
      awayTitle: 'La gente sigue aquí',
      awayBody: 'Gente nueva con quien practicar.',
      awayLongTitle: 'Aquí cuando quieras',
      awayLongBody: 'Tu racha y tus tokens te esperan.',
      limitReachedTitle: 'Sigues chocando con los límites',
      limitReachedBody: 'Un plan los quita.',
      trialEndingTitle: 'Tu semana gratis termina en dos días',
      trialEndingBody: 'Mantenerlo es un toque.',
      winBackTitle: 'Tu plan terminó',
      winBackBody: 'Todo lo que creaste sigue aquí.',
      tokensWaitingTitle: { one: '{count} token esperando', other: '{count} tokens esperando' },
      tokensWaitingBody: 'Abre tu cartera.',
      blackFridayTitle: 'Black Friday: {percent}% de descuento en Pro',
      blackFridayBody: 'En tu primer mes o año, hasta el 31 de diciembre.',
      inviteFriendTitle: 'Invita a alguien',
      inviteFriendBody: 'Los dos ganáis tokens.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} te sigue',

      followBody: 'Toca para ver su perfil.',

      correctionTitle: '{name} corrigió tu frase',

      correctionBody: 'Toca para leer la corrección.',

      answerTitle: '{name} grabó tu frase',

      answerBody: 'Toca para escuchar.',

      commentTitle: '{name} comentó tu publicación',

      commentBody: 'Toca para leerlo.',

      commentReplyTitle: '{name} respondió a tu comentario',

      commentReplyBody: 'Toca para leer la respuesta.',

      testimonialTitle: '{name} escribió una reseña en tu perfil',

      testimonialBody: 'Toca para leerla.',

      likesTitle: {
        one: 'Tu publicación tiene 1 me gusta',
        other: 'Tu publicación tiene {count} me gusta',
      },

      likesBody: 'A alguien le gustó tu publicación.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        one: 'El fondo de ayer te dio 1 token',
        other: 'El fondo de ayer te dio {count} tokens',
      },

      poolBody: 'Toca para abrir tu cartera.',

      giftTitle: 'Tu regalo por hora está listo',

      giftBody: 'Abre la cartera y recógelo.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'Tu pago no se pudo procesar',
    billingEndedTitle: 'Tu plan ha terminado',
    billingBody: 'Toca para ver tu plan.',
    billingTrialEndingTitle: 'Tu prueba gratis termina el {date}',
    billingTrialEndingBody: 'Toca para ver tu plan y cómo cancelar.',
    lifetimeGiftTitle: '{plan}, de por vida 🎉',
    lifetimeGiftBody: {
      one: 'Te lo ganó tu {total} token de v1.',
      other: 'Te lo ganaron tus {total} tokens de v1.',
    },
    securityBody: 'Abre LangX si no fuiste tú.',
    securityBodyDevice: 'Desde {device}. Abre LangX si no fuiste tú.',
    security: {
      newSignInTitle: 'Nuevo inicio de sesión en tu cuenta',
      passwordChangedTitle: 'Tu contraseña ha cambiado',
      methodLinkedTitle: 'Método de inicio de sesión añadido',
      methodUnlinkedTitle: 'Método de inicio de sesión eliminado',
    },
  },

  email: {
    ignore: 'Si no has solicitado esto, puedes ignorar este correo.',
    orPaste: 'O pega este enlace: {url}',

    deleteSubject: 'Confirma que quieres eliminar tu cuenta de LangX',
    deletePreheader: 'Un paso más para eliminar tu cuenta de LangX',
    deleteBody: {
      one: 'Pediste eliminar tu cuenta de LangX. Confírmalo abajo y quedará programada para eliminarse: tienes {count} día para cambiar de opinión volviendo a iniciar sesión.',
      other:
        'Pediste eliminar tu cuenta de LangX. Confírmalo abajo y quedará programada para eliminarse: tienes {count} días para cambiar de opinión volviendo a iniciar sesión.',
    },
    deleteButton: 'Eliminar mi cuenta',
    deleteText: 'Confirma la eliminación de tu cuenta de LangX: {url}',
    deleteInvalid: 'Este enlace ha caducado o ya se ha usado.',
    deleteConfirmTitle: 'Eliminar tu cuenta de LangX',
    deleteConfirmBody: {
      one: 'Esto programa la eliminación de tu cuenta. Si vuelves a iniciar sesión en {count} día, se cancela.',
      other:
        'Esto programa la eliminación de tu cuenta. Si vuelves a iniciar sesión en {count} días, se cancela.',
    },
    deleteConfirmButton: 'Sí, eliminar mi cuenta',
    deleteDoneTitle: 'Tu cuenta está programada para eliminarse',
    deleteDoneBody: {
      one: 'Vuelve a iniciar sesión en {count} día y todo regresa.',
      other: 'Vuelve a iniciar sesión en {count} días y todo regresa.',
    },
    deleteDonePurge: 'Los datos se eliminan el {date}.',

    verifySubject: 'Verifica tu correo de LangX',
    verifyPreheader: 'Verifica tu correo para terminar de configurar LangX',
    verifyBody: 'Confirma que esta es tu dirección de correo para terminar de crear tu cuenta.',
    verifyButton: 'Verificar correo',
    verifyText: 'Verifica tu correo de LangX: {url}',

    resetSubject: 'Restablece tu contraseña de LangX',
    resetPreheader: 'Restablece tu contraseña de LangX',
    resetBody: 'Alguien ha solicitado restablecer la contraseña de esta cuenta. Si has sido tú:',
    resetButton: 'Restablecer contraseña',
    resetText: 'Restablece tu contraseña de LangX: {url}',
    magicLinkSubject: 'Tu enlace para entrar en LangX',
    magicLinkPreheader: 'Toca para entrar en LangX',
    magicLinkBody: {
      one: 'Toca el botón para iniciar sesión. El enlace funciona una vez y caduca en {count} minuto.',
      other:
        'Toca el botón para iniciar sesión. El enlace funciona una vez y caduca en {count} minutos.',
    },
    magicLinkButton: 'Entrar en LangX',
    magicLinkText: {
      one: 'Entra en LangX (funciona una vez, caduca en {count} minuto): {url}',
      other: 'Entra en LangX (funciona una vez, caduca en {count} minutos): {url}',
    },

    existingSubject: 'Ya tienes una cuenta de LangX',
    existingPreheader: 'Ya tienes una cuenta de LangX',
    existingBody:
      'Alguien ha intentado registrarse con este correo, pero ya existe una cuenta para esta dirección. Para entrar, restablece tu contraseña o inicia sesión con Google o Apple usando este correo.',
    existingButton: 'Restablecer contraseña',
    existingText: 'Ya tienes una cuenta de LangX. Restablece tu contraseña aquí: {url}',

    existingLinkBody: {
      one: 'Alguien ha intentado registrarse con este correo, pero ya tienes una cuenta aquí, con tu perfil en ella. Toca para entrar: no hay contraseña que recordar. El enlace funciona una vez y caduca en {count} minuto.',
      other:
        'Alguien ha intentado registrarse con este correo, pero ya tienes una cuenta aquí, con tu perfil en ella. Toca para entrar: no hay contraseña que recordar. El enlace funciona una vez y caduca en {count} minutos.',
    },
    existingLinkText: {
      one: 'Ya tienes una cuenta de LangX. Entra aquí (funciona una vez, caduca en {count} minuto): {url}',
      other:
        'Ya tienes una cuenta de LangX. Entra aquí (funciona una vez, caduca en {count} minutos): {url}',
    },

    whyThisMail: 'Recibes esto por tus ajustes de notificaciones de LangX.',
    unsubscribeLink: 'Desactivar estos correos',
    unsubscribeText: 'Desactivar estos correos: {url}',
    managePrefs: 'Todos los ajustes de notificaciones',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'Descarga la app',
    getAppScan: 'Escanea con tu móvil o abre',
    getAppPlatforms: 'iPhone · Android · Navegador',
    /** The one button a streak email has. */
    openChats: 'Enviar un mensaje',

    digestSubject: {
      one: '1 mensaje sin leer en LangX',
      other: '{count} mensajes sin leer en LangX',
    },
    digestPreheader: 'Hay quien espera tu respuesta',
    digestBody: {
      one: '{names} te escribió mientras no estabas.',
      other: 'Tienes {count} mensajes sin leer, de {names}.',
    },
    digestMore: { one: 'Y una conversación más.', other: 'Y {count} conversaciones más.' },
    digestButton: 'Leer y responder',

    visitsSubject: {
      one: '1 persona vio tu perfil esta semana',
      other: '{count} personas vieron tu perfil esta semana',
    },
    visitsPreheader: 'Tu perfil está llamando la atención',
    visitsBody: {
      one: '1 persona miró tu perfil en la última semana.',
      other: '{count} personas miraron tu perfil en la última semana.',
    },
    visitsNames: 'Entre ellas: {names}.',
    visitsLocked: 'Mejora tu plan para ver quiénes fueron.',
    visitsButton: 'Ver quién te visitó',

    badgeOneSubject: 'Nueva insignia: {label}',
    badgeManySubject: {
      one: 'Ganaste 1 insignia nueva',
      other: 'Ganaste {count} insignias nuevas',
    },
    badgeBody: 'Ya está en tu perfil, a la vista de quien entre.',
    badgeButton: 'Ver tus insignias',

    unsubscribeTitle: '¿Desactivar estos correos?',
    unsubscribeBody:
      'Dejarás de recibir {kind} por correo. Las notificaciones del teléfono no cambian.',
    unsubscribeConfirm: 'Desactivarlos',
    unsubscribeAll: 'O desactivar todos los correos de LangX',
    unsubscribedTitle: 'Listo, no llegarán más.',
    unsubscribedBody:
      'Puedes volver a activarlos cuando quieras en LangX, en Ajustes → Notificaciones.',
    unsubscribeInvalid:
      'Este enlace no es válido. Abre LangX y cámbialo en Ajustes → Notificaciones.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: 'Tu {month} en LangX',

    newsletterPreheader: 'El mes en números, el tuyo y el de todos',

    newsletterYours: 'Tu mes',

    newsletterEverybody: 'El mes de todos',

    newsletterQuiet:
      'Este mes estuviste en silencio: ni mensajes ni correcciones. La gente de abajo no lo estuvo, y sigue aquí.',

    newsletterMessages: 'Mensajes enviados',

    newsletterCorrections: 'Correcciones hechas',
    newsletterPosts: 'Publicaciones hechas',

    newsletterTokens: 'Tokens ganados',

    newsletterStreak: 'Racha hoy',

    newsletterNewMembers: 'Nuevos miembros',

    newsletterMessagesSent: 'Mensajes enviados',

    newsletterCorrectionsMade: 'Correcciones hechas',

    newsletterTokensGiven: 'Tokens repartidos',

    newsletterButton: 'Abrir LangX',

    newsletterSeeMonth: 'Ver tu mes',

    /** The day's replies to somebody's posts, in one letter. */

    feedDigestSubject: {
      one: '1 respuesta hoy a lo que publicaste',
      other: '{count} respuestas hoy a lo que publicaste',
    },

    feedDigestPreheader: 'Respondieron a lo que publicaste',

    feedDigestBody: {
      one: 'Alguien respondió hoy a algo que publicaste.',
      other: 'Lo que publicaste recibió {count} respuestas hoy.',
    },

    feedDigestCorrections: { one: '1 corrección', other: '{count} correcciones' },

    feedDigestAnswers: { one: '1 grabación', other: '{count} grabaciones' },

    feedDigestComments: { one: '1 comentario', other: '{count} comentarios' },

    feedDigestMore: { one: 'Y 1 publicación más.', other: 'Y {count} publicaciones más.' },

    feedDigestButton: 'Leer las respuestas',

    feedDigestPhoto: 'Tu foto',

    feedDigestVideo: 'Tu video',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'Gente con la que podrías practicar',

    matchesPreheader: 'Gente nueva cuyos idiomas encajan con los tuyos',

    matchesBody: '{names} hablan los idiomas que estás aprendiendo, y están aprendiendo el tuyo.',

    matchesButton: 'Mira quién está aquí',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody:
      'Ya están en tu monedero. El fondo se reparte cada noche entre quienes ayudaron a alguien el día anterior.',

    walletButton: 'Abrir mi monedero',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      one: 'Mañana tienes una llamada',
      other: 'Mañana tienes {count} llamadas',
    },

    meetingsPreheader: 'Lo que tienes mañana en la agenda',

    meetingsBody: {
      one: 'Has quedado en una llamada para mañana.',
      other: 'Has quedado en {count} llamadas para mañana.',
    },

    meetingsButton: 'Abrir mis chats',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'Añade una foto y te encontrarán',

      addPhotoBody:
        'Los perfiles con cara reciben muchas más respuestas. Tarda diez segundos y puedes cambiarla cuando quieras.',

      addPhotoButton: 'Añadir mi foto',

      streakBrokeSubject: {
        one: 'Tu racha de {count} día se ha roto',
        other: 'Tu racha de {count} días se ha roto',
      },

      streakBrokeBody:
        'Te faltó ayer. Una reparación de la tienda devuelve el día y la racha continúa.',

      streakBrokeButton: 'Reparar ayer',

      awaySubject: 'La gente sigue practicando sin ti',

      awayBody:
        'Ha pasado una semana. Hay gente nueva con quien hablar, y tus idiomas no han cambiado.',

      awayButton: 'Ver quién está',

      awayLongSubject: 'Después de esto dejaremos de escribir',

      awayLongBody:
        'Un mes es mucho tiempo. Tu cuenta, tu racha y tus tokens siguen aquí si los quieres, y esto es lo último que diremos.',

      awayLongButton: 'Abrir LangX',

      limitReachedSubject: 'Estás chocando con los límites gratuitos',

      limitReachedBody:
        'Has alcanzado un límite diario tres veces en los últimos días. Un plan los quita: más conversaciones y más traducciones, cada día.',

      limitReachedButton: 'Ver los planes',

      trialEndingSubject: 'Tu semana gratis termina en dos días',

      trialEndingBody:
        'Después tu cuenta vuelve al plan gratuito. Todo lo que creaste se queda; los límites regresan. Mantenerlo es un toque.',

      trialEndingButton: 'Mantener mi plan',

      winBackSubject: 'Tu plan terminó hace una semana',

      winBackBody:
        'No se quitó nada: tu racha, tus tokens y todo lo que escribiste siguen donde los dejaste. Lo que se detuvo son los límites de pago.',

      winBackButton: 'Ver los planes',

      tokensWaitingSubject: {
        one: 'Tienes {count} token esperando',
        other: 'Tienes {count} tokens esperando',
      },

      tokensWaitingBody:
        'Los tokens compran congelaciones de racha, reparaciones, marcos y títulos. Los tuyos llevan quince días ahí.',

      tokensWaitingButton: 'Abrir mi cartera',

      blackFridaySubject: 'Black Friday: {percent}% de descuento en tu primer mes o año de Pro',

      blackFridayBody:
        'Hasta el 31 de diciembre, tu primer mes o tu primer año de Pro cuesta un {percent}% menos. Después se renueva al precio normal y puedes cancelar cuando quieras.',

      blackFridayButton: 'Ver la oferta',

      inviteFriendSubject: 'Practicar es mejor con alguien conocido',

      inviteFriendBody:
        'Invita a alguien y los dos ganáis tokens cuando entre. Tu enlace está en Ajustes.',

      inviteFriendButton: 'Ver mi enlace',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'Te damos la bienvenida a LangX',

    welcomePreheader: 'Tu primera conversación está a un toque',

    welcomeTitle: 'Hola, {name}',

    welcomeBody: 'Tu perfil ya está en {handle}. Esto es lo que hace la gente primero:',

    welcomeStep1: 'Encuentra a alguien que hable lo que estás aprendiendo y salúdalo.',

    welcomeStep2: 'Comparte algo de tu día en el Feed y, si quieres, pide una corrección.',

    welcomeStep3: 'Vuelve mañana: dos días seguidos inician una racha.',

    welcomeButton: 'Buscar con quién practicar',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'Confirma tu correo electrónico',

    verifyReminderPreheader: 'Un toque y tu cuenta estará lista',

    verifyReminderBody:
      'A tu cuenta de LangX solo le falta una cosa: comprobar que este correo es tuyo. El enlace de abajo lo hace.',

    verifyReminderText: 'Confirma tu correo electrónico: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'Plan: {tier}',

    billing: {
      paymentFailedTitle: 'Tu pago de LangX no se pudo procesar',

      paymentFailedBody:
        'La tienda no pudo cobrar tu suscripción. Lo intentará de nuevo y tu plan sigue activo mientras tanto.',

      paymentFailedButton: 'Ver mi plan',

      planEndedTitle: 'Tu plan de LangX ha terminado',

      planEndedBody:
        'Tu suscripción terminó y tu cuenta volvió al plan gratuito. Todo lo que creaste sigue ahí.',

      planEndedButton: 'Ver los planes',
      trialEndingTitle: 'Tu prueba de LangX Pro termina el {date}',
      trialEndingBody:
        'Si la mantienes, la tienda donde te suscribiste cobrará el {date} el plan que elegiste, al precio que te mostró, y lo renovará hasta que canceles. Si cancelas antes, no pagas nada y Pro sigue hasta el {date}.',
      trialEndingCancelAppStore:
        'Para cancelar en iPhone o iPad: Ajustes → tu nombre → Suscripciones → LangX → Cancelar suscripción. Apple lo pide al menos un día antes de que termine la prueba.',
      trialEndingCancelPlayStore:
        'Para cancelar en Android: Google Play → tu foto de perfil → Pagos y suscripciones → Suscripciones → LangX → Cancelar suscripción.',
      trialEndingCancelWeb:
        'Para cancelar: LangX en la web → Ajustes → Suscripción → Gestionar o cancelar.',
      trialEndingCancelOther:
        'Para cancelar, abre la página de suscripciones de la tienda donde te suscribiste.',
      trialEndingButton: 'Ver mi plan',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'Dispositivo',

    securityPlace: 'Lugar',

    securityWhen: 'Cuándo',

    securityNotYou:
      'Si no fuiste tú, cambia tu contraseña ahora: cierra la sesión en todos los demás dispositivos.',

    securityButton: 'Cambiar mi contraseña',

    security: {
      newSignInTitle: 'Nuevo inicio de sesión en tu cuenta de LangX',

      newSignInBody:
        'Alguien inició sesión en tu cuenta desde un dispositivo que no habíamos visto antes.',

      passwordChangedTitle: 'Tu contraseña de LangX ha cambiado',

      passwordChangedBody: 'La contraseña de tu cuenta acaba de cambiarse.',

      methodLinkedTitle: 'Se añadió un método de inicio de sesión a tu cuenta de LangX',

      methodLinkedBody: 'Se conectó el inicio de sesión con Google o Apple a tu cuenta.',

      methodUnlinkedTitle: 'Se eliminó un método de inicio de sesión de tu cuenta de LangX',

      methodUnlinkedBody: 'Se desconectó una forma de iniciar sesión en tu cuenta.',
    },

    kind: {
      messages: 'los resúmenes de mensajes',
      streak: 'los recordatorios de racha',
      profileVisits: 'los resúmenes de visitas a tu perfil',
      social: 'actividad del feed',
      wallet: 'novedades de tokens',
      promotions: 'las novedades y ofertas',
      all: 'el correo de LangX',
      v1contact: 'el único mensaje sobre el nuevo LangX',
    },
    bountySubject: {
      one: 'Ganaste {count} token por tu aviso',
      other: 'Ganaste {count} tokens por tu aviso',
    },
    bountyPreheader: 'Gracias por avisarnos.',
    bountyBody: {
      one: 'Leímos lo que nos enviaste y añadimos {count} token a tu cartera. Así es como mejora la app: gracias.',
      other:
        'Leímos lo que nos enviaste y añadimos {count} tokens a tu cartera. Así es como mejora la app: gracias.',
    },
    bountyButton: 'Abrir mi cartera',
    bountyText: {
      one: 'Se añadió {count} token a tu cartera por el aviso que enviaste: {url}',
      other: 'Se añadieron {count} tokens a tu cartera por el aviso que enviaste: {url}',
    },

    suspendedSubject: 'Tu cuenta de LangX ha sido suspendida',
    suspendedPreheader: 'Se revisó un reporte sobre tu cuenta',
    suspendedUntilBody:
      'Una persona revisó un reporte sobre tu cuenta y queda suspendida hasta el {until}. Hasta entonces no puedes usar LangX, y tu perfil no aparece en Descubrir ni en la búsqueda.',
    suspendedPermanentBody:
      'Una persona revisó un reporte sobre tu cuenta y queda suspendida de forma permanente. Tu perfil no aparece en Descubrir ni en la búsqueda.',
    suspendedReason: 'Motivo: {reason}',
    suspendedAppeal:
      'Si crees que es un error, puedes apelar desde la app hasta tres veces, o responder a este correo.',
    suspendedText:
      'Tu cuenta de LangX está suspendida. {detail} {reason} Puedes apelar desde la app hasta tres veces.',
    suspensionUpdatedSubject: 'Tu suspensión de LangX se ha actualizado',
    suspensionUpdatedPreheader: 'Hemos visto tu apelación',
    suspensionUpdatedShortened: 'Leímos tu apelación. Tu suspensión ahora termina el {until}.',
    suspensionUpdatedLifted:
      'Leímos tu apelación. Tu suspensión se ha levantado: ya puedes usar LangX.',
    suspensionUpdatedText: 'Tu suspensión de LangX se ha actualizado. {detail}',
    suspensionUpdatedKept: 'Leímos tu apelación. Tu suspensión se mantiene como está.',
    suspensionUpdatedReplyLabel: 'Nuestra respuesta:',
    suspensionUpdatedAppealAgain: 'Si quieres añadir algo, puedes volver a apelar desde la app.',
    officialNoteSubject: 'Un mensaje de LangX',
    officialNotePreheader: 'Una nota del equipo de LangX',
    officialNoteInApp: 'El mismo mensaje está en tu chat con @langx en la app.',
    lifetimeGiftSubject: '{plan}, de por vida',
    lifetimeGiftButton: 'Ver mi plan',
    proGiftSubject: '🎁 LangX Pro, de regalo',
    proGiftButton: 'Abrir LangX',
    proGiftEndingSubject: '⏳ Tu regalo Pro termina el {date}',
    proGiftEndingButton: 'Ver mi plan',
  },

  lifetimeGift: {
    intro: 'Enhorabuena: tienes {plan} de por vida.',
    earned: {
      one: 'Terminaste v1 con {total} token. Eso es lo que lo ganó: el regalo fue para las cuentas que construyeron el LangX antiguo. No caduca nunca y no hay nada que pagar.',
      other:
        'Terminaste v1 con {total} tokens. Eso es lo que lo ganó: el regalo fue para las cuentas que construyeron el LangX antiguo. No caduca nunca y no hay nada que pagar.',
    },
    wallet: {
      one: 'Tu saldo antiguo se convirtió a razón de cien tokens de v1 por uno, así que {carried} de ellos están en tu nueva cartera. Hoy tiene {balance} token.',
      other:
        'Tu saldo antiguo se convirtió a razón de cien tokens de v1 por uno, así que {carried} de ellos están en tu nueva cartera. Hoy tiene {balance} tokens.',
    },
  },
  proGift: {
    introAdmin: {
      one: '🎁 {count} mes de LangX Pro, de regalo. ¡Gracias por estar aquí!',
      other: '🎁 {count} meses de LangX Pro, de regalo. ¡Gracias por estar aquí!',
    },
    introAdminWeeks: {
      one: '🎁 {count} semana de LangX Pro, de regalo. ¡Gracias por estar aquí!',
      other: '🎁 {count} semanas de LangX Pro, de regalo. ¡Gracias por estar aquí!',
    },
    introReferral: {
      one: '🎉 {friends} amigos que invitaste ya hablan en LangX. ¡{count} mes de Pro es tuyo!',
      other:
        '🎉 {friends} amigos que invitaste ya hablan en LangX. ¡{count} meses de Pro son tuyos!',
    },
    introReferralWeeks: {
      one: '🎉 Una persona que invitaste ya habla en LangX. ¡{count} semana de Pro es tuya, y también hay Pro para ella!',
      other:
        '🎉 Una persona que invitaste ya habla en LangX. ¡{count} semanas de Pro son tuyas, y también hay Pro para ella!',
    },
    introInvitedWeeks: {
      one: '🎉 ¡Tu primera conversación de verdad en LangX! Llegaste con una invitación, así que {count} semana de Pro es tuya.',
      other:
        '🎉 ¡Tu primera conversación de verdad en LangX! Llegaste con una invitación, así que {count} semanas de Pro son tuyas.',
    },
    introStreak: {
      one: '🔥 ¡{days} días seguidos, increíble! Para darte las gracias, te regalamos {count} mes de Pro.',
      other:
        '🔥 ¡{days} días seguidos, increíble! Para darte las gracias, te regalamos {count} meses de Pro.',
    },
    introStreakWeeks: {
      one: '🔥 ¡{days} días seguidos, qué constancia! Para darte las gracias, te regalamos {count} semana de Pro.',
      other:
        '🔥 ¡{days} días seguidos, qué constancia! Para darte las gracias, te regalamos {count} semanas de Pro.',
    },
    introPartner: {
      one: '🎁 {name} te regaló {count} semana de LangX Pro. ¡Dale las gracias en vuestro chat!',
      other: '🎁 {name} te regaló {count} semanas de LangX Pro. ¡Dale las gracias en vuestro chat!',
    },
    introCode: {
      one: '🎟️ El código {code} funcionó: {count} mes de LangX Pro es tuyo.',
      other: '🎟️ El código {code} funcionó: {count} meses de LangX Pro son tuyos.',
    },
    perks:
      'Ahora puedes:\n💬 empezar conversaciones nuevas sin límite\n🌍 traducir sin límite\n👀 ver quién visitó tu perfil y navegar sin que te vean\n✨ destacar en Descubrir y filtrar por género y ciudad',
    andMore: '…y más.',
    until: 'Disfrútalo hasta el {date}. 💛',
    untilPaying:
      'Tu suscripción sigue como siempre, y si algún día termina, Pro se queda hasta el {date}.',
    reminderWeek:
      '⏳ Aviso: tu regalo Pro termina el {date}. Tus opciones de plan están en Ajustes → Suscripción.',
    reminderDay: '⏳ Tu regalo Pro termina mañana, el {date}.',
    ended:
      'Tu regalo Pro ha terminado. Gracias por practicar con nosotros. ¡Nos vemos en los chats! 💛',
    reminderWeekWelcome:
      '⏳ Aviso: tu semana Pro termina el {date}. Tus opciones de plan están en Ajustes → Suscripción.',
    reminderDayWelcome:
      '⏳ Tu semana Pro termina mañana, el {date}. Tus opciones de plan están en Ajustes → Suscripción.',
    endedWelcome:
      'Tu semana Pro ha terminado. Gracias por practicar con nosotros. ¡Nos vemos en los chats! 💛',
    languagesPauseSoon:
      '🌍 Los idiomas que añadiste durante este tiempo se pausarán en Descubrir cuando vuelvas al plan gratuito. Seguirán en tu perfil.',
    languagesPaused:
      '🌍 Los idiomas que añadiste durante este tiempo están en pausa en Descubrir ahora que estás en el plan gratuito. Siguen en tu perfil.',
  },
  reportReason: {
    spam: 'Spam',
    scam: 'Estafa o petición de dinero',
    harassment: 'Acoso',
    hateSpeech: 'Discurso de odio',
    inappropriateContent: 'Contenido inapropiado',
    fakeProfile: 'Perfil falso',
    underage: { one: 'Menor de {count} año', other: 'Menor de {count} años' },
    other: 'Otra cosa',
  },
  official: {
    welcome:
      '¡Hola, te damos la bienvenida a LangX! 👋 Nos alegra tenerte aquí.\n\nLo mejor empieza en Descubrir: busca a alguien que esté aprendiendo tu idioma y hable el que tú quieres, salúdale y la práctica se encarga del resto. Por el camino vas ganando tokens.\n\nAquí es donde llegan las novedades de LangX, así que merece la pena echar un ojo. Y LangX es de código abierto: mejora porque la gente nos cuenta cosas. Si algo falla, o se te ocurre algo que deberíamos hacer, Ajustes → Información → Comentarios llega directo a nosotros. Lo leemos todo. Y si conoces a alguien a quien le gustaría esto, en Ajustes → Compartir e invitar ganáis tokens los dos.',
    welcomeRate:
      'Una cosita más, si te apetece: valorar LangX en {store} ayuda de verdad a que la gente nos encuentre. Sin ninguna presión.',
    welcomeClosing: '¡Que disfrutes practicando, y mucha suerte! 💛',
    welcomeBack:
      'Hola, ¡qué bueno verte de nuevo! 👋 Estuviste en el primer LangX, y ahora hay una insignia en tu perfil que lo dice. Solo la tiene quien viene de v1, y nadie nuevo la tendrá nunca.',
    welcomeBackWhatsNew:
      'Han cambiado muchas cosas. Las correcciones ahora son algo propio, ganas tokens por ayudar a la gente, y Descubrir busca a alguien que aprenda tu idioma y hable el que tú quieres. La misma idea, pero esta vez con sitio para hacerla bien: date una vuelta.',
    welcomeBackClosing:
      'Aquí es donde llegan las novedades de LangX, así que merece la pena echarle un ojo. Si falta algo o algo está roto, Ajustes → Información → Comentarios llega directo a nosotros. Nos alegra tenerte de vuelta. 💛',
    heardAbout: {
      question:
        'Una pregunta rápida y ya no te molesto: ¿cómo conociste LangX? Toca la opción que encaje — nos dice dónde encontrar a más gente como tú.',
      store: 'App Store o Google Play',
      search: 'Google u otro buscador',
      ai: 'ChatGPT u otra IA',
      friend: 'Por un amigo o una amiga',
      tiktokInstagram: 'TikTok o Instagram',
      youtube: 'YouTube',
      appList: 'Una lista de apps o una web de reseñas',
      other: 'En otro sitio',
    },
    reportReward: {
      one: 'Gracias por tu denuncia. La revisamos y añadimos {count} token a tu cartera por ayudar a que LangX siga siendo un buen lugar para aprender. La persona a la que denunciaste nunca sabrá quién lo hizo.',
      other:
        'Gracias por tu denuncia. La revisamos y añadimos {count} tokens a tu cartera por ayudar a que LangX siga siendo un buen lugar para aprender. La persona a la que denunciaste nunca sabrá quién lo hizo.',
    },
    moderatorReward: {
      one: 'Gracias por moderar. Un operador revisó una de tus decisiones y añadió {count} token a tu cartera.',
      other:
        'Gracias por moderar. Un operador revisó una de tus decisiones y añadió {count} tokens a tu cartera.',
    },
    adminGift: {
      one: 'Un pequeño agradecimiento del equipo de LangX: añadimos {count} token a tu cartera. ¡Feliz práctica! 🎁',
      other:
        'Un pequeño agradecimiento del equipo de LangX: añadimos {count} tokens a tu cartera. ¡Feliz práctica! 🎁',
    },
    suspensionEnded:
      'Tu suspensión ha terminado y tu cuenta vuelve a estar abierta. 👋 Tu perfil vuelve a verse en Descubrir y en la búsqueda, y tus chats están donde los dejaste.\n\nPor favor, ayuda a que LangX siga siendo un buen lugar para aprender: otra denuncia confirmada podría cerrar la cuenta para siempre. Si crees que algo ha salido mal, Ajustes → Información → Comentarios llega a una persona.',
    assistantOffline:
      'Ahora mismo no puedo responder mensajes. Si puede esperar, inténtalo más tarde; si no, escribe a {email} y lo leerá una persona.',
    assistantLimit:
      'Ahora mismo no puedo responder más: inténtalo de nuevo dentro de unas horas.\n\nNada depende de mí: puedes denunciar a alguien desde su perfil, enviar un error o una idea desde Ajustes, y en {email} siempre hay una persona.',
    assistantError: 'Algo ha fallado por mi parte. Prueba a enviarlo otra vez en un momento.',
    assistantRefusal:
      'Con eso no puedo ayudarte. Si me he equivocado, en {email} te atiende una persona.',
  },
  feedbackReply: {
    bug: '¡Hola! Gracias por avisarnos — lo hemos leído y lo estamos revisando.',
    feature: '¡Hola! Gracias por la idea — la hemos leído y ya está en nuestra lista.',
    copilot:
      '¡Hola! Gracias por reportar esta respuesta de Copilot — la hemos leído, y reportes como el tuyo nos ayudan a mejorar Copilot.',
    modApplication:
      '¡Hola! Gracias por postularte como moderador — leemos cada respuesta y te escribiremos aquí cuando lo hayamos decidido.',
    issue: 'Puedes seguirlo aquí: {url}',
  },
  cards: {
    badgeKicker: 'Insignia nueva',
    badgeEarnedOn: 'Conseguida el {date}',
  },
  badgeNames: {
    v3: {
      languages_2: 'Dos hilos',
      languages_3: 'Trenza',
      languages_5: 'Cinco hebras',
      calls_1: 'Teléfono de latas',
      calls_10: 'Línea larga',
      calls_50: 'Centralita',
      echo_100: 'Onda',
      echo_1000: 'Ola',
      echo_5000: 'Marea',
      testimonials_1: 'Cuadro de colcha',
      testimonials_5: 'Retazos',
      testimonials_20: 'Colcha',
      guide_3: 'Zurcido',
      guide_10: 'Remiendo',
      guide_50: 'Tejedor',
      openers_10: 'Puerta abierta',
      openers_50: 'Luz del porche',
      openers_200: 'Casa abierta',
    },
    firstCorrection: 'Primera corrección',
    streakDays: {
      one: '{formatted} día',
      other: '{formatted} días',
    },
    corrections: {
      one: '{formatted} corrección',
      other: '{formatted} correcciones',
    },
    messagesSent: {
      one: '{formatted} mensaje',
      other: '{formatted} mensajes',
    },
    tokensEarned: {
      one: '{formatted} token ganado',
      other: '{formatted} tokens ganados',
    },
    memberDays: {
      one: '{formatted} día como miembro',
      other: '{formatted} días como miembro',
    },
    earlyAdopter: 'Usuario pionero',
    languages: {
      one: '{formatted} idioma',
      other: '{formatted} idiomas',
    },
    calls: {
      one: '{formatted} llamada',
      other: '{formatted} llamadas',
    },
    echo: {
      one: '{formatted} repaso',
      other: '{formatted} repasos',
    },
    testimonials: {
      one: '{formatted} compañero',
      other: '{formatted} compañeros',
    },
    guide: {
      one: '{formatted} persona',
      other: '{formatted} personas',
    },
    openers: {
      one: '{formatted} respuesta',
      other: '{formatted} respuestas',
    },
  },
}
