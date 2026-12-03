import type { Localized } from '@langx/shared'
import type { ServerMessages } from './en'

export const ptBR: Localized<ServerMessages> = {
  push: {
    streakTitle: { one: 'Sequência de {count} dia! 🔥', other: 'Sequência de {count} dias! 🔥' },
    streakBody: 'Abra o LangX hoje para mantê-la.',
    streakRepairTitle: 'Retome sua sequência',
    streakRepairBody: 'Um reparo preenche o dia de ontem, e sua sequência continua.',
    echoTitle: {
      one: '1 cartão está pronto',
      other: '{count} cartões estão prontos',
    },
    echoBody: 'Alguns minutos agora e eles ficam com você.',
    profileVisitsTitle: {
      one: '1 pessoa viu seu perfil',
      other: '{count} pessoas viram seu perfil',
    },
    profileVisitsBody: 'Toque para ver quem.',
    badgeOneTitle: 'Nova medalha: {label} 🏅',
    badgeManyTitle: {
      one: 'Você ganhou 1 medalha nova 🏅',
      other: 'Você ganhou {count} medalhas novas 🏅',
    },
    badgeBody: 'Mandou bem. Continue assim.',
    meetingTitle: 'Seu intercâmbio de idiomas é daqui a uma hora',
    meetingBody: 'Toque para abrir a conversa.',
    callIncomingVoice: 'Chamada de voz recebida',
    callIncomingVideo: 'Chamada de vídeo recebida',
    bountyTitle: {
      one: '{count} token pelo seu aviso 🎉',
      other: '{count} tokens pelo seu aviso 🎉',
    },
    bountyBody: 'Lemos o que você enviou, e valeu a pena.',
    reportRewardTitle: {
      one: '{count} token por ajudar a manter o LangX seguro 🛡️',
      other: '{count} tokens por ajudar a manter o LangX seguro 🛡️',
    },
    reportRewardBody: 'Analisamos o que você denunciou. Obrigado.',
    moderatorRewardTitle: {
      one: '{count} token por moderar o LangX 🛡️',
      other: '{count} tokens por moderar o LangX 🛡️',
    },
    moderatorRewardBody: 'Um operador analisou uma das suas decisões. Obrigado.',
    adminGiftTitle: {
      one: '{count} token do LangX 🎁',
      other: '{count} tokens do LangX 🎁',
    },
    adminGiftBody: 'Um pequeno agradecimento da equipe do LangX.',
    /** The same nudges on the phone, under the same switches. */
    promo: {
      addPhotoTitle: 'Coloque uma foto',
      addPhotoBody: 'Perfis com rosto recebem mais respostas.',
      awayTitle: 'As pessoas continuam aqui',
      awayBody: 'Gente nova para praticar.',
      awayLongTitle: 'Estaremos aqui quando você voltar',
      awayLongBody: 'Sua sequência e seus tokens esperam.',
      limitReachedTitle: 'Você continua esbarrando nos limites',
      limitReachedBody: 'Um plano remove esses limites.',
      trialEndingTitle: 'Sua semana grátis termina em dois dias',
      trialEndingBody: 'Manter é um toque.',
      winBackTitle: 'Seu plano terminou',
      winBackBody: 'Tudo o que você criou continua aqui.',
      tokensWaitingTitle: { one: '{count} token esperando', other: '{count} tokens esperando' },
      tokensWaitingBody: 'Abra sua carteira.',
      blackFridayTitle: 'Black Friday: {percent}% de desconto no Pro',
      blackFridayBody: 'No seu primeiro mês ou ano, até 31 de dezembro.',
      inviteFriendTitle: 'Convide alguém',
      inviteFriendBody: 'Vocês dois ganham tokens.',
    },

    /** The feed reacting to something somebody left in it. */

    social: {
      followTitle: '{name} começou a seguir você',

      followBody: 'Toque para ver o perfil.',

      correctionTitle: '{name} corrigiu sua frase',

      correctionBody: 'Toque para ler a correção.',

      answerTitle: '{name} gravou sua frase',

      answerBody: 'Toque para ouvir.',

      commentTitle: '{name} comentou na sua publicação',

      commentBody: 'Toque para ler.',

      commentReplyTitle: '{name} respondeu ao seu comentário',

      commentReplyBody: 'Toque para ler a resposta.',

      testimonialTitle: '{name} escreveu uma avaliação no seu perfil',

      testimonialBody: 'Toque para ler.',

      likesTitle: {
        one: 'Sua publicação recebeu 1 curtida',
        other: 'Sua publicação recebeu {count} curtidas',
      },

      likesBody: 'Alguém curtiu sua publicação.',
    },

    /** Tokens arriving. */

    wallet: {
      poolTitle: {
        one: 'O fundo de ontem te pagou 1 token',
        other: 'O fundo de ontem te pagou {count} tokens',
      },

      poolBody: 'Toque para abrir sua carteira.',

      giftTitle: 'Seu presente por hora está pronto',

      giftBody: 'Abra a carteira e pegue.',
    },

    /** Security, which no preference can switch off. */
    /** Billing, which no preference gates either. */
    billingFailedTitle: 'Seu pagamento não foi concluído',
    billingEndedTitle: 'Seu plano terminou',
    billingBody: 'Toque para ver seu plano.',
    billingTrialEndingTitle: 'Seu teste grátis termina em {date}',
    billingTrialEndingBody: 'Toque para ver seu plano e como cancelar.',
    lifetimeGiftTitle: '{plan}, para sempre 🎉',
    lifetimeGiftBody: {
      one: 'Seu {total} token do v1 garantiu isso.',
      other: 'Seus {total} tokens do v1 garantiram isso.',
    },
    securityBody: 'Abra o LangX se não foi você.',
    securityBodyDevice: 'De {device}. Abra o LangX se não foi você.',
    security: {
      newSignInTitle: 'Novo acesso à sua conta',
      passwordChangedTitle: 'Sua senha foi alterada',
      methodLinkedTitle: 'Método de login adicionado',
      methodUnlinkedTitle: 'Método de login removido',
    },
  },

  email: {
    ignore: 'Se você não pediu isso, pode ignorar este e-mail.',
    orPaste: 'Ou cole este link: {url}',

    deleteSubject: 'Confirme que você quer excluir sua conta LangX',
    deletePreheader: 'Mais um passo para excluir sua conta LangX',
    deleteBody: {
      one: 'Você pediu para excluir sua conta LangX. Confirme abaixo e ela entrará na fila de exclusão — você tem {count} dia para mudar de ideia, basta entrar novamente.',
      other:
        'Você pediu para excluir sua conta LangX. Confirme abaixo e ela entrará na fila de exclusão — você tem {count} dias para mudar de ideia, basta entrar novamente.',
    },
    deleteButton: 'Excluir minha conta',
    deleteText: 'Confirme a exclusão da sua conta LangX: {url}',
    deleteInvalid: 'Este link expirou ou já foi usado.',
    deleteConfirmTitle: 'Excluir sua conta LangX',
    deleteConfirmBody: {
      one: 'Isso agenda a exclusão da sua conta. Entrar novamente em {count} dia cancela.',
      other: 'Isso agenda a exclusão da sua conta. Entrar novamente em {count} dias cancela.',
    },
    deleteConfirmButton: 'Sim, excluir minha conta',
    deleteDoneTitle: 'Sua conta está agendada para exclusão',
    deleteDoneBody: {
      one: 'Entre de novo em até {count} dia e tudo volta.',
      other: 'Entre de novo em até {count} dias e tudo volta.',
    },
    deleteDonePurge: 'Os dados são removidos em {date}.',

    verifySubject: 'Confirme seu e-mail no LangX',
    verifyPreheader: 'Confirme seu e-mail para terminar de configurar o LangX',
    verifyBody: 'Confirme que este é o seu e-mail para terminar de criar sua conta.',
    verifyButton: 'Confirmar e-mail',
    verifyText: 'Confirme seu e-mail no LangX: {url}',

    resetSubject: 'Redefina sua senha do LangX',
    resetPreheader: 'Redefina sua senha do LangX',
    resetBody: 'Alguém pediu para redefinir a senha desta conta. Se foi você:',
    resetButton: 'Redefinir senha',
    resetText: 'Redefina sua senha do LangX: {url}',
    magicLinkSubject: 'Seu link de acesso ao LangX',
    magicLinkPreheader: 'Toque para entrar no LangX',
    magicLinkBody: {
      one: 'Toque no botão para entrar. O link funciona uma vez e expira em {count} minuto.',
      other: 'Toque no botão para entrar. O link funciona uma vez e expira em {count} minutos.',
    },
    magicLinkButton: 'Entrar no LangX',
    magicLinkText: {
      one: 'Entre no LangX (funciona uma vez, expira em {count} minuto): {url}',
      other: 'Entre no LangX (funciona uma vez, expira em {count} minutos): {url}',
    },

    existingSubject: 'Você já tem uma conta no LangX',
    existingPreheader: 'Você já tem uma conta no LangX',
    existingBody:
      'Alguém tentou se cadastrar com este e-mail, mas já existe uma conta para ele. Para entrar, redefina sua senha ou entre com Google ou Apple usando este endereço.',
    existingButton: 'Redefinir senha',
    existingText: 'Você já tem uma conta no LangX. Redefina sua senha aqui: {url}',

    existingLinkBody: {
      one: 'Alguém tentou se cadastrar com este e-mail, mas você já tem uma conta aqui, com o seu perfil nela. Toque para entrar — não há senha para lembrar. O link funciona uma vez e expira em {count} minuto.',
      other:
        'Alguém tentou se cadastrar com este e-mail, mas você já tem uma conta aqui, com o seu perfil nela. Toque para entrar — não há senha para lembrar. O link funciona uma vez e expira em {count} minutos.',
    },
    existingLinkText: {
      one: 'Você já tem uma conta no LangX. Entre aqui (funciona uma vez, expira em {count} minuto): {url}',
      other:
        'Você já tem uma conta no LangX. Entre aqui (funciona uma vez, expira em {count} minutos): {url}',
    },

    whyThisMail: 'Você recebe isto por causa das suas configurações de notificações do LangX.',
    unsubscribeLink: 'Desativar estes e-mails',
    unsubscribeText: 'Desativar estes e-mails: {url}',
    managePrefs: 'Todas as configurações de notificações',
    /** The dark panel under every mail: the QR to get.langx.io. */
    getApp: 'Baixe o app',
    getAppScan: 'Escaneie com o celular ou abra',
    getAppPlatforms: 'iPhone · Android · Navegador',
    /** The one button a streak email has. */
    openChats: 'Enviar uma mensagem',

    digestSubject: {
      one: '1 mensagem não lida no LangX',
      other: '{count} mensagens não lidas no LangX',
    },
    digestPreheader: 'Tem gente esperando sua resposta',
    digestBody: {
      one: '{names} te escreveu enquanto você esteve fora.',
      other: 'Você tem {count} mensagens não lidas, de {names}.',
    },
    digestMore: { one: 'E mais uma conversa.', other: 'E mais {count} conversas.' },
    digestButton: 'Ler e responder',

    visitsSubject: {
      one: '1 pessoa viu seu perfil esta semana',
      other: '{count} pessoas viram seu perfil esta semana',
    },
    visitsPreheader: 'Seu perfil está chamando atenção',
    visitsBody: {
      one: '1 pessoa olhou seu perfil na última semana.',
      other: '{count} pessoas olharam seu perfil na última semana.',
    },
    visitsNames: 'Entre elas: {names}.',
    visitsLocked: 'Faça upgrade para ver quem foram.',
    visitsButton: 'Ver quem visitou',

    badgeOneSubject: 'Nova medalha: {label}',
    badgeManySubject: {
      one: 'Você ganhou 1 medalha nova',
      other: 'Você ganhou {count} medalhas novas',
    },
    badgeBody: 'Já está no seu perfil, à vista de quem entrar.',
    badgeButton: 'Ver suas medalhas',

    unsubscribeTitle: 'Desativar estes e-mails?',
    unsubscribeBody:
      'Você deixará de receber {kind} por e-mail. As notificações no telefone não mudam.',
    unsubscribeConfirm: 'Desativar',
    unsubscribeAll: 'Ou desativar todos os e-mails do LangX',
    unsubscribedTitle: 'Pronto — não chegam mais.',
    unsubscribedBody: 'Você pode reativar quando quiser no LangX, em Configurações → Notificações.',
    unsubscribeInvalid:
      'Este link não é válido. Abra o LangX e altere em Configurações → Notificações.',

    /** The monthly recap. Two halves: the reader's numbers and everybody's. */

    newsletterSubject: 'Seu {month} no LangX',

    newsletterPreheader: 'O mês em números, o seu e o de todos',

    newsletterYours: 'Seu mês',

    newsletterEverybody: 'O mês de todos',

    newsletterQuiet:
      'Você ficou quieto este mês — nenhuma mensagem, nenhuma correção. As pessoas abaixo não ficaram, e continuam aqui.',

    newsletterMessages: 'Mensagens enviadas',

    newsletterCorrections: 'Correções feitas',
    newsletterPosts: 'Publicações feitas',

    newsletterTokens: 'Tokens ganhos',

    newsletterStreak: 'Sequência hoje',

    newsletterNewMembers: 'Novos membros',

    newsletterMessagesSent: 'Mensagens enviadas',

    newsletterCorrectionsMade: 'Correções feitas',

    newsletterTokensGiven: 'Tokens distribuídos',

    newsletterButton: 'Abrir o LangX',

    newsletterSeeMonth: 'Ver seu mês',

    /** The day's replies to somebody's posts, in one letter. */

    feedDigestSubject: {
      one: '{count} resposta hoje ao que você publicou',
      other: '{count} respostas hoje ao que você publicou',
    },

    feedDigestPreheader: 'Responderam ao que você publicou',

    feedDigestBody: {
      one: 'Alguém respondeu hoje a algo que você publicou.',
      other: 'O que você publicou recebeu {count} respostas hoje.',
    },

    feedDigestCorrections: { one: '1 correção', other: '{count} correções' },

    feedDigestAnswers: { one: '1 gravação', other: '{count} gravações' },

    feedDigestComments: { one: '1 comentário', other: '{count} comentários' },

    feedDigestMore: { one: 'E mais 1 publicação.', other: 'E mais {count} publicações.' },

    feedDigestButton: 'Ler as respostas',

    feedDigestPhoto: 'Sua foto',

    feedDigestVideo: 'Seu vídeo',

    /** The digest's one passenger: people the reader has never spoken to. */
    matchesSubject: 'Pessoas com quem você poderia praticar',

    matchesPreheader: 'Pessoas novas cujos idiomas combinam com os seus',

    matchesBody: '{names} falam os idiomas que você está aprendendo — e estão aprendendo o seu.',

    matchesButton: 'Veja quem está aqui',

    /** Yesterday's pool, as a paragraph rather than the letter it never was. */
    walletBody:
      'Eles já estão na sua carteira. O fundo é dividido toda noite entre quem ajudou alguém no dia anterior.',

    walletButton: 'Abrir minha carteira',

    /** Tomorrow's diary. The hour-before reminder is still a push. */
    meetingsSubject: {
      one: 'Amanhã você tem uma chamada',
      other: 'Amanhã você tem {count} chamadas',
    },

    meetingsPreheader: 'O que está na sua agenda amanhã',

    meetingsBody: {
      one: 'Você combinou uma chamada para amanhã.',
      other: 'Você combinou {count} chamadas para amanhã.',
    },

    meetingsButton: 'Abrir minhas conversas',

    /**

     * The nudges in `modules/notifications/promotions.ts`, in its order.

     * Every one of them is behind a switch and carries a way out.

     */

    promo: {
      addPhotoSubject: 'Coloque uma foto e vão te encontrar',

      addPhotoBody:
        'Perfis com rosto recebem muito mais respostas. Leva dez segundos e você pode trocar quando quiser.',

      addPhotoButton: 'Adicionar minha foto',

      streakBrokeSubject: {
        one: 'Sua sequência de {count} dia acabou',
        other: 'Sua sequência de {count} dias acabou',
      },

      streakBrokeBody: 'Faltou ontem. Um reparo da loja devolve o dia e a sequência continua.',

      streakBrokeButton: 'Reparar ontem',

      awaySubject: 'As pessoas continuam praticando sem você',

      awayBody:
        'Já faz uma semana. Tem gente nova para conversar, e seus idiomas continuam os mesmos.',

      awayButton: 'Ver quem está aqui',

      awayLongSubject: 'Depois desta, paramos de escrever',

      awayLongBody:
        'Um mês é muito tempo. Sua conta, sua sequência e seus tokens continuam aqui, se você quiser — e esta é a última vez que falamos disso.',

      awayLongButton: 'Abrir o LangX',

      limitReachedSubject: 'Você está esbarrando nos limites gratuitos',

      limitReachedBody:
        'Você atingiu um limite diário três vezes nos últimos dias. Um plano remove esses limites — mais conversas e mais traduções, todo dia.',

      limitReachedButton: 'Ver os planos',

      trialEndingSubject: 'Sua semana grátis termina em dois dias',

      trialEndingBody:
        'Depois disso sua conta volta ao plano gratuito. Tudo o que você criou fica; os limites voltam. Manter é um toque.',

      trialEndingButton: 'Manter meu plano',

      winBackSubject: 'Seu plano terminou há uma semana',

      winBackBody:
        'Nada foi tirado — sua sequência, seus tokens e tudo o que você escreveu continuam onde estavam. O que parou foram os limites pagos.',

      winBackButton: 'Ver os planos',

      tokensWaitingSubject: {
        one: 'Você tem {count} token esperando',
        other: 'Você tem {count} tokens esperando',
      },

      tokensWaitingBody:
        'Tokens compram congelamentos, reparos de dia, molduras e títulos. Os seus estão parados há quinze dias.',

      tokensWaitingButton: 'Abrir minha carteira',

      blackFridaySubject: 'Black Friday: {percent}% de desconto no seu primeiro mês ou ano de Pro',

      blackFridayBody:
        'Até 31 de dezembro, seu primeiro mês ou seu primeiro ano de Pro custa {percent}% menos. Depois, ele é renovado pelo preço normal, e você pode cancelar quando quiser.',

      blackFridayButton: 'Ver a oferta',

      inviteFriendSubject: 'Praticar é melhor com alguém conhecido',

      inviteFriendBody:
        'Convide alguém e vocês dois ganham tokens quando ela entrar. Seu link está nas Configurações.',

      inviteFriendButton: 'Pegar meu link',
    },

    /** Onboarding finished: one mail, once in an account's life. */

    welcomeSubject: 'Boas-vindas ao LangX',

    welcomePreheader: 'Sua primeira conversa está a um toque',

    welcomeTitle: 'Boas-vindas, {name}',

    welcomeBody: 'Seu perfil está no ar em {handle}. É isto que as pessoas fazem primeiro:',

    welcomeStep1: 'Encontre alguém que fale o que você está aprendendo e diga oi.',

    welcomeStep2: 'Compartilhe algo do seu dia no Feed — e peça uma correção, se quiser.',

    welcomeStep3: 'Volte amanhã — dois dias seguidos começam uma sequência.',

    welcomeButton: 'Encontrar alguém para praticar',

    /** A day later, for an address nobody confirmed. */

    verifyReminderSubject: 'Confirme seu e-mail',

    verifyReminderPreheader: 'Um toque e sua conta está pronta',

    verifyReminderBody:
      'Falta só uma coisa para sua conta do LangX: a prova de que este e-mail é seu. O link abaixo resolve.',

    verifyReminderText: 'Confirme seu e-mail: {url}',

    /** Money, so no switch — see `billingEmail`. */

    billingPlan: 'Plano: {tier}',

    billing: {
      paymentFailedTitle: 'Seu pagamento do LangX não foi concluído',

      paymentFailedBody:
        'A loja não conseguiu cobrar sua assinatura. Ela tentará de novo, e seu plano continua ativo enquanto isso.',

      paymentFailedButton: 'Ver meu plano',

      planEndedTitle: 'Seu plano do LangX terminou',

      planEndedBody:
        'Sua assinatura terminou e sua conta voltou ao plano gratuito. Tudo o que você criou continua lá.',

      planEndedButton: 'Ver os planos',
      trialEndingTitle: 'Seu teste do LangX Pro termina em {date}',
      trialEndingBody:
        'Se você mantiver, a loja onde você assinou vai cobrar em {date} o plano que você escolheu, pelo preço que ela mostrou, e renová-lo até você cancelar. Cancele antes e você não paga nada; o Pro continua até {date}.',
      trialEndingCancelAppStore:
        'Para cancelar no iPhone ou iPad: Ajustes → seu nome → Assinaturas → LangX → Cancelar Assinatura. A Apple pede isso pelo menos um dia antes de o teste acabar.',
      trialEndingCancelPlayStore:
        'Para cancelar no Android: Google Play → sua foto do perfil → Pagamentos e assinaturas → Assinaturas → LangX → Cancelar assinatura.',
      trialEndingCancelWeb:
        'Para cancelar: LangX na web → Configurações → Assinatura → Gerenciar ou cancelar.',
      trialEndingCancelOther:
        'Para cancelar, abra a página de assinaturas da loja onde você assinou.',
      trialEndingButton: 'Ver meu plano',
    },

    /**

     * The security notices. No switch behind them and no unsubscribe —

     * see `modules/security/notify.ts`.

     */

    securityDevice: 'Dispositivo',

    securityPlace: 'Local',

    securityWhen: 'Quando',

    securityNotYou:
      'Se não foi você, mude sua senha agora — isso desconecta todos os outros dispositivos.',

    securityButton: 'Mudar minha senha',

    security: {
      newSignInTitle: 'Novo acesso à sua conta LangX',

      newSignInBody: 'Alguém entrou na sua conta a partir de um dispositivo que nunca vimos antes.',

      passwordChangedTitle: 'Sua senha do LangX foi alterada',

      passwordChangedBody: 'A senha da sua conta acabou de ser alterada.',

      methodLinkedTitle: 'Um método de login foi adicionado à sua conta LangX',

      methodLinkedBody: 'O login com Google ou Apple foi conectado à sua conta.',

      methodUnlinkedTitle: 'Um método de login foi removido da sua conta LangX',

      methodUnlinkedBody: 'Uma forma de entrar na sua conta foi desconectada.',
    },

    kind: {
      messages: 'os resumos de mensagens',
      streak: 'os lembretes de sequência',
      profileVisits: 'os resumos de visitas ao perfil',
      social: 'atividade do feed',
      wallet: 'novidades de tokens',
      promotions: 'as novidades e ofertas',
      all: 'os e-mails do LangX',
      v1contact: 'a única mensagem sobre o novo LangX',
    },
    bountySubject: {
      one: 'Você ganhou {count} token pelo seu aviso',
      other: 'Você ganhou {count} tokens pelo seu aviso',
    },
    bountyPreheader: 'Obrigado por nos avisar.',
    bountyBody: {
      one: 'Lemos o que você enviou e adicionamos {count} token à sua carteira. É assim que o app melhora — obrigado.',
      other:
        'Lemos o que você enviou e adicionamos {count} tokens à sua carteira. É assim que o app melhora — obrigado.',
    },
    bountyButton: 'Abrir minha carteira',
    bountyText: {
      one: '{count} token foi adicionado à sua carteira pelo aviso que você enviou: {url}',
      other: '{count} tokens foram adicionados à sua carteira pelo aviso que você enviou: {url}',
    },

    suspendedSubject: 'Sua conta LangX foi suspensa',
    suspendedPreheader: 'Uma denúncia sobre sua conta foi analisada',
    suspendedUntilBody:
      'Uma pessoa analisou uma denúncia sobre sua conta, e ela está suspensa até {until}. Até lá você não pode usar o LangX, e seu perfil fica fora do Descobrir e da busca.',
    suspendedPermanentBody:
      'Uma pessoa analisou uma denúncia sobre sua conta, e ela foi suspensa permanentemente. Seu perfil fica fora do Descobrir e da busca.',
    suspendedReason: 'Motivo: {reason}',
    suspendedAppeal:
      'Se você acha que é um engano, pode recorrer pelo app até três vezes ou responder a este e-mail.',
    suspendedText:
      'Sua conta LangX está suspensa. {detail} {reason} Você pode recorrer pelo app até três vezes.',
    suspensionUpdatedSubject: 'Sua suspensão no LangX foi atualizada',
    suspensionUpdatedPreheader: 'Analisamos seu recurso',
    suspensionUpdatedShortened: 'Lemos seu recurso. Sua suspensão agora termina em {until}.',
    suspensionUpdatedLifted:
      'Lemos seu recurso. A suspensão foi retirada — você pode usar o LangX de novo.',
    suspensionUpdatedText: 'Sua suspensão no LangX foi atualizada. {detail}',
    suspensionUpdatedKept: 'Lemos seu recurso. Sua suspensão continua como está.',
    suspensionUpdatedReplyLabel: 'Nossa resposta:',
    suspensionUpdatedAppealAgain:
      'Se tiver mais algo a dizer, você pode recorrer de novo pelo app.',
    officialNoteSubject: 'Uma mensagem do LangX',
    officialNotePreheader: 'Um recado da equipe LangX',
    officialNoteInApp: 'A mesma mensagem está no seu chat com @langx no app.',
    lifetimeGiftSubject: '{plan}, para sempre',
    lifetimeGiftButton: 'Ver meu plano',
    proGiftSubject: '🎁 LangX Pro, por nossa conta',
    proGiftButton: 'Abrir o LangX',
    proGiftEndingSubject: '⏳ Seu presente Pro termina em {date}',
    proGiftEndingButton: 'Ver meu plano',
  },

  lifetimeGift: {
    intro: 'Parabéns — {plan} é seu para sempre.',
    earned: {
      one: 'Você terminou o v1 com {total} token. Foi isso que garantiu: o presente foi para as contas que construíram o LangX antigo. Nunca expira e não há nada a pagar.',
      other:
        'Você terminou o v1 com {total} tokens. Foi isso que garantiu: o presente foi para as contas que construíram o LangX antigo. Nunca expira e não há nada a pagar.',
    },
    wallet: {
      one: 'Seu saldo antigo veio na proporção de cem tokens do v1 para um, então {carried} deles estão na sua nova carteira. Hoje ela tem {balance} token.',
      other:
        'Seu saldo antigo veio na proporção de cem tokens do v1 para um, então {carried} deles estão na sua nova carteira. Hoje ela tem {balance} tokens.',
    },
  },
  proGift: {
    introAdmin: {
      one: '🎁 {count} mês de LangX Pro, por nossa conta. Obrigado por estar aqui!',
      other: '🎁 {count} meses de LangX Pro, por nossa conta. Obrigado por estar aqui!',
    },
    introAdminWeeks: {
      one: '🎁 {count} semana de LangX Pro, por nossa conta. Obrigado por estar aqui!',
      other: '🎁 {count} semanas de LangX Pro, por nossa conta. Obrigado por estar aqui!',
    },
    introReferral: {
      one: '🎉 {friends} amigos que você convidou já estão conversando no LangX. {count} mês de Pro é seu!',
      other:
        '🎉 {friends} amigos que você convidou já estão conversando no LangX. {count} meses de Pro são seus!',
    },
    introReferralWeeks: {
      one: '🎉 Uma pessoa que você convidou já está conversando no LangX. {count} semana de Pro é sua, e ela também ganha Pro!',
      other:
        '🎉 Uma pessoa que você convidou já está conversando no LangX. {count} semanas de Pro são suas, e ela também ganha Pro!',
    },
    introInvitedWeeks: {
      one: '🎉 Sua primeira conversa de verdade no LangX! Você entrou com um convite, então {count} semana de Pro é sua.',
      other:
        '🎉 Sua primeira conversa de verdade no LangX! Você entrou com um convite, então {count} semanas de Pro são suas.',
    },
    introStreak: {
      one: '🔥 {days} dias seguidos, que incrível! Para agradecer, a gente te dá {count} mês de Pro.',
      other:
        '🔥 {days} dias seguidos, que incrível! Para agradecer, a gente te dá {count} meses de Pro.',
    },
    introStreakWeeks: {
      one: '🔥 {days} dias seguidos, que dedicação! Para agradecer, a gente te dá {count} semana de Pro.',
      other:
        '🔥 {days} dias seguidos, que dedicação! Para agradecer, a gente te dá {count} semanas de Pro.',
    },
    introPartner: {
      one: '🎁 {name} te deu {count} semana de LangX Pro. Agradeça na conversa de vocês!',
      other: '🎁 {name} te deu {count} semanas de LangX Pro. Agradeça na conversa de vocês!',
    },
    introCode: {
      one: '🎟️ O código {code} funcionou: {count} mês de LangX Pro é seu.',
      other: '🎟️ O código {code} funcionou: {count} meses de LangX Pro são seus.',
    },
    perks:
      'Agora você pode:\n💬 começar conversas novas sem limite\n🌍 traduzir sem limite\n👀 ver quem visitou seu perfil e navegar sem ser visto\n✨ se destacar em Descobrir e filtrar por gênero e cidade',
    andMore: '…e mais.',
    until: 'Aproveite até {date}. 💛',
    untilPaying:
      'Sua assinatura continua normalmente — e, se um dia terminar, o Pro fica até {date}.',
    reminderWeek:
      '⏳ Aviso: seu presente Pro termina em {date}. As opções de plano estão em Configurações → Assinatura.',
    reminderDay: '⏳ Seu presente Pro termina amanhã, {date}.',
    ended: 'Seu presente Pro terminou. Obrigado por praticar com a gente — até mais nos chats! 💛',
    reminderWeekWelcome:
      '⏳ Aviso: sua semana Pro termina em {date}. As opções de plano estão em Configurações → Assinatura.',
    reminderDayWelcome:
      '⏳ Sua semana Pro termina amanhã, {date}. As opções de plano estão em Configurações → Assinatura.',
    endedWelcome:
      'Sua semana Pro terminou. Obrigado por praticar com a gente — até mais nos chats! 💛',
    languagesPauseSoon:
      '🌍 Os idiomas que você adicionou nesse período ficam pausados em Descobrir quando você voltar ao plano gratuito. Eles continuam no seu perfil.',
    languagesPaused:
      '🌍 Os idiomas que você adicionou nesse período estão pausados em Descobrir agora que você está no plano gratuito. Eles continuam no seu perfil.',
  },
  reportReason: {
    spam: 'Spam',
    scam: 'Golpe ou pedido de dinheiro',
    harassment: 'Assédio',
    hateSpeech: 'Discurso de ódio',
    inappropriateContent: 'Conteúdo inadequado',
    fakeProfile: 'Perfil falso',
    underage: { one: 'Menor de {count} ano', other: 'Menor de {count} anos' },
    other: 'Outra coisa',
  },
  official: {
    welcome:
      'Oi, boas-vindas ao LangX! 👋 Que bom ter você aqui.\n\nA melhor parte começa em Descobrir: ache alguém que esteja aprendendo a sua língua e fale a que você quer, mande um oi, e a prática se resolve sozinha. No caminho você vai juntando tokens.\n\nÉ aqui que chegam as novidades do LangX, vale ficar de olho. E o LangX é de código aberto: ele melhora porque as pessoas nos contam coisas. Se algo quebrar, ou você pensar em algo que deveríamos fazer, Configurações → Sobre → Feedback vem direto para a gente. Lemos tudo. E se você conhece alguém que ia curtir daqui, em Configurações → Compartilhar e convidar vocês dois ganham tokens.',
    welcomeRate:
      'Mais uma coisinha, se você quiser: avaliar o LangX na {store} ajuda de verdade as pessoas a nos acharem. Sem pressão nenhuma.',
    welcomeClosing: 'Bons estudos — e boa sorte nessa jornada. 💛',
    welcomeBack:
      'Oi — que bom te ver de volta. 👋 Você esteve no primeiro LangX, e agora tem uma insígnia no seu perfil dizendo isso. Só quem veio da v1 tem, e ninguém novo vai ter.',
    welcomeBackWhatsNew:
      'Muita coisa mudou. As correções agora são uma coisa própria, você ganha tokens ajudando as pessoas, e o Descobrir procura alguém que esteja aprendendo o seu idioma e fale o que você quer. A mesma ideia, mas desta vez com espaço para fazer direito — dá uma olhada.',
    welcomeBackClosing:
      'É aqui que chegam as novidades do LangX, então vale a pena acompanhar. Se faltar alguma coisa ou algo quebrar, Configurações → Sobre → Feedback vem direto para a gente. Bom ter você de volta. 💛',
    heardAbout: {
      question:
        'Uma pergunta rápida e já te deixo em paz: como você conheceu o LangX? Toque na opção certa — isso nos mostra onde encontrar mais gente como você.',
      store: 'App Store ou Google Play',
      search: 'Google ou outro buscador',
      ai: 'ChatGPT ou outra IA',
      friend: 'Por um amigo ou amiga',
      tiktokInstagram: 'TikTok ou Instagram',
      youtube: 'YouTube',
      appList: 'Uma lista de apps ou site de avaliações',
      other: 'Outro lugar',
    },
    reportReward: {
      one: 'Obrigado pela sua denúncia. Nós a analisamos e adicionamos {count} token à sua carteira por ajudar a manter o LangX um bom lugar para aprender. A pessoa denunciada nunca fica sabendo quem fez a denúncia.',
      other:
        'Obrigado pela sua denúncia. Nós a analisamos e adicionamos {count} tokens à sua carteira por ajudar a manter o LangX um bom lugar para aprender. A pessoa denunciada nunca fica sabendo quem fez a denúncia.',
    },
    moderatorReward: {
      one: 'Obrigado por moderar. Um operador analisou uma das suas decisões e adicionou {count} token à sua carteira.',
      other:
        'Obrigado por moderar. Um operador analisou uma das suas decisões e adicionou {count} tokens à sua carteira.',
    },
    adminGift: {
      one: 'Um pequeno agradecimento da equipe do LangX: adicionamos {count} token à sua carteira. Bons estudos! 🎁',
      other:
        'Um pequeno agradecimento da equipe do LangX: adicionamos {count} tokens à sua carteira. Bons estudos! 🎁',
    },
    suspensionEnded:
      'Sua suspensão terminou e sua conta está aberta de novo. 👋 Seu perfil voltou a aparecer em Descobrir e na busca, e suas conversas estão onde você as deixou.\n\nPor favor, ajude a manter o LangX um bom lugar para aprender: outra denúncia confirmada pode fechar a conta de vez. Se você acha que algo deu errado, Configurações → Sobre → Feedback chega a uma pessoa.',
    assistantOffline:
      'Não consigo responder mensagens agora. Se puder esperar, tente mais tarde; se não, escreva para {email} e uma pessoa vai ler.',
    assistantLimit:
      'Agora não consigo responder mais — tente de novo daqui a algumas horas.\n\nNada depende de mim: você pode denunciar alguém pelo perfil, mandar um erro ou uma ideia pelas Configurações, e {email} sempre chega a uma pessoa.',
    assistantError: 'Algo deu errado do meu lado. Tente enviar de novo daqui a pouco.',
    assistantRefusal:
      'Nisso eu não consigo ajudar. Se eu entendi errado, {email} chega a uma pessoa.',
  },
  feedbackReply: {
    bug: 'Oi! Obrigado por avisar — a gente leu e está investigando.',
    feature: 'Oi! Obrigado pela ideia — a gente leu e ela já está na nossa lista.',
    copilot:
      'Oi! Obrigado por avisar sobre esta resposta do Copilot — a gente leu, e avisos como o seu ajudam a melhorar o Copilot.',
    modApplication:
      'Oi! Obrigado por se candidatar a moderador — a gente lê cada resposta e vai te escrever aqui quando decidir.',
    issue: 'Você pode acompanhar aqui: {url}',
  },
  cards: {
    badgeKicker: 'Insígnia nova',
    badgeEarnedOn: 'Conquistada em {date}',
  },
  badgeNames: {
    v3: {
      languages_2: 'Dois fios',
      languages_3: 'Trança',
      languages_5: 'Cinco fios',
      calls_1: 'Telefone de lata',
      calls_10: 'Linha longa',
      calls_50: 'Mesa telefônica',
      echo_100: 'Ondulação',
      echo_1000: 'Onda',
      echo_5000: 'Maré',
      testimonials_1: 'Quadrado de colcha',
      testimonials_5: 'Retalhos',
      testimonials_20: 'Colcha',
      guide_3: 'Cerzido',
      guide_10: 'Remendo',
      guide_50: 'Tecelão',
      openers_10: 'Porta aberta',
      openers_50: 'Luz da varanda',
      openers_200: 'Casa aberta',
    },
    firstCorrection: 'Primeira correção',
    streakDays: {
      one: '{formatted} dia',
      other: '{formatted} dias',
    },
    corrections: {
      one: '{formatted} correção',
      other: '{formatted} correções',
    },
    messagesSent: {
      one: '{formatted} mensagem',
      other: '{formatted} mensagens',
    },
    tokensEarned: {
      one: '{formatted} token ganho',
      other: '{formatted} tokens ganhos',
    },
    memberDays: {
      one: '{formatted} dia como membro',
      other: '{formatted} dias como membro',
    },
    earlyAdopter: 'Usuário pioneiro',
    languages: {
      one: '{formatted} idioma',
      other: '{formatted} idiomas',
    },
    calls: {
      one: '{formatted} chamada',
      other: '{formatted} chamadas',
    },
    echo: {
      one: '{formatted} revisão',
      other: '{formatted} revisões',
    },
    testimonials: {
      one: '{formatted} parceiro',
      other: '{formatted} parceiros',
    },
    guide: {
      one: '{formatted} pessoa',
      other: '{formatted} pessoas',
    },
    openers: {
      one: '{formatted} resposta',
      other: '{formatted} respostas',
    },
  },
}
