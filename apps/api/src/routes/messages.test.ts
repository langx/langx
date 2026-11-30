import {
  CONVERSATION_SEARCH_PAGE_SIZE,
  MAX_ATTACHMENTS,
  MAX_PINNED_CONVERSATIONS,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_SECONDS,
  MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES,
  PLAN_LIMITS,
  sendAwardSchema,
  sendMediaMessageSchema,
  streakMilestoneBonus,
  TOKEN_RULES,
  UPCOMING_MEETING_LOOKAHEAD_HOURS,
  utcDayKey,
  WAVEFORM_BARS,
} from '@langx/shared'
import { ObjectId } from 'mongodb'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import { createAuth } from '../auth'
import { connectToDatabase, type DbHandle } from '../db/client'
import { COLLECTIONS } from '../db/collections'
import type { Profile } from '../modules/profiles/profiles'
import type { Message } from '../modules/chat/conversations'
import { pollResults } from '../modules/chat/polls'
import { dailyActivityId, type DailyActivity } from '../modules/tokens/dailyActivity'
import { ensureIndexes } from '../db/indexes'
import { loadEnv } from '../env'
import { createStorageProvider } from '../storage/createStorageProvider'
import { createTranslationProvider } from '../translation/createTranslationProvider'
import { createRevenueCatClientFromEnv } from '../modules/billing/createRevenueCatClient'
import { CapturingEmailSender, signUpAndSignIn, type SignedUpUser } from '../testSupport/authFlow'

const PASSWORD = 'correct horse battery staple'

function onboardingBody(overrides: Record<string, unknown> = {}) {
  return {
    handle: `user${Math.random().toString(36).slice(2, 10)}`,
    displayName: 'Test User',
    birthDate: '1995-06-15',
    gender: 'undisclosed',
    nativeLanguages: [{ code: 'tr' }],
    learning: [{ code: 'en', level: 'intermediate', priority: 1 }],
    ...overrides,
  }
}

describe('Faz 5 — conversation/message history REST', () => {
  let replSet: MongoMemoryReplSet
  let handle: DbHandle
  let app: FastifyInstance
  let emailSender: CapturingEmailSender

  async function newUser(email: string, profileOverrides: Record<string, unknown> = {}) {
    const user = await signUpAndSignIn(app, emailSender, {
      email,
      password: PASSWORD,
      name: 'Test',
    })
    const response = await app.inject({
      method: 'POST',
      url: '/profiles',
      headers: { cookie: user.cookie },
      payload: onboardingBody(profileOverrides),
    })
    if (response.statusCode !== 201) {
      throw new Error(`onboarding failed (${response.statusCode}): ${response.body}`)
    }
    return { ...user, handle: response.json<{ handle: string }>().handle }
  }

  async function startConversation(from: SignedUpUser, toUserId: string, body = 'hi') {
    const response = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: { cookie: from.cookie },
      payload: { toUserId, body },
    })
    if (response.statusCode !== 201) {
      throw new Error(`start conversation failed (${response.statusCode}): ${response.body}`)
    }
    return response.json<{ _id: string }>()
  }

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    handle = await connectToDatabase(replSet.getUri(), 'langx_messages_test')

    const env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URI: replSet.getUri(),
      MONGODB_DB: 'langx_messages_test',
      LOG_LEVEL: 'silent',
      BETTER_AUTH_SECRET: 'a'.repeat(32),
      BETTER_AUTH_URL: 'http://localhost:4000',
    })

    await ensureIndexes(handle.db)

    emailSender = new CapturingEmailSender()
    const auth = await createAuth({ env, db: handle.db, client: handle.client, emailSender })
    const storage = createStorageProvider(env)
    const translation = createTranslationProvider(env)
    const revenueCat = createRevenueCatClientFromEnv(env)
    app = await buildApp({
      env,
      client: handle.client,
      db: handle.db,
      auth,
      storage,
      translation,
      revenueCat,
      email: emailSender,
    })
    await app.ready()

    for (let attempt = 1; attempt <= 5; attempt++) {
      const warmUp = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-up/email',
        payload: { email: `warmup-${attempt}@example.com`, password: PASSWORD, name: 'Warm Up' },
      })
      if (warmUp.statusCode === 200) break
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    emailSender.messages.length = 0
  }, 120_000)

  afterAll(async () => {
    await app?.close()
    await handle?.close()
    await replSet?.stop()
  })

  /**
   * Reading a message aloud. The logic is exercised through `speakMessage`
   * with fakes, the way `synthesiseCard` is in `echo.test.ts`, because the
   * suite's app is built with no storage and no voice service — which is
   * itself what the last test here checks.
   */
  describe('sending a sticker', () => {
    it('sends from the free pack without buying it, and refuses a pack not owned', async () => {
      const { sendSticker } = await import('../modules/chat/messages')
      const sender = await newUser('sticker-free-a@example.com')
      const other = await newUser('sticker-free-b@example.com')
      const conversationId = (await startConversation(sender, other.userId, 'hey'))._id

      const sent = await sendSticker(handle.db, sender.userId, {
        conversationId,
        packId: 'stickers.venus',
        stickerId: 'hi',
      })
      expect(sent.message.sticker).toEqual({ packId: 'stickers.venus', stickerId: 'hi' })

      await expect(
        sendSticker(handle.db, sender.userId, {
          conversationId,
          packId: 'stickers.paper',
          stickerId: 'hola',
        }),
      ).rejects.toThrow('You do not own stickers.paper')
    })
  })

  describe('reading a message aloud', () => {
    const BUCKET = 'https://media.test'

    function fakeStorage() {
      const put: { key: string; bytes: number; contentType: string }[] = []
      return {
        put,
        storage: {
          getUploadUrl: () => {
            throw new Error('not used')
          },
          putObject: (key: string, body: Uint8Array, contentType: string) => {
            put.push({ key, bytes: body.byteLength, contentType })
            return Promise.resolve(`${BUCKET}/${key}`)
          },
          getObject: () => {
            throw new Error('not used')
          },
          deleteObject: () => Promise.resolve(),
          keyFromPublicUrl: () => null,
        },
      }
    }

    function fakeTts() {
      const asked: { text: string; lang: string; voice: string }[] = []
      return {
        asked,
        tts: {
          synthesize: (input: { text: string; lang: string; voice: string }) => {
            asked.push(input)
            return Promise.resolve(new Uint8Array([0, 1, 2, 3]))
          },
          romanize: () => Promise.reject(new Error('not used')),
        },
      }
    }

    /** A thread between two people, and the id of one message in it. */
    async function threadWith(prefix: string, body: string, langs = {}) {
      const speaker = await newUser(`${prefix}-a@example.com`, langs)
      const reader = await newUser(`${prefix}-b@example.com`, langs)
      const thread = (await startConversation(speaker, reader.userId, 'hey'))._id
      const { sendTextMessage } = await import('../modules/chat/messages')
      const sent = await sendTextMessage(handle.db, speaker.userId, {
        conversationId: thread,
        body,
      })
      return { speaker, reader, thread, messageId: sent.message._id.toString() }
    }

    async function spent(userId: string): Promise<number> {
      const profile = await handle.db
        .collection<{ quota?: { chatVoices?: Date[] } }>(COLLECTIONS.profiles)
        .findOne({ _id: userId } as never)
      return profile?.quota?.chatVoices?.length ?? 0
    }

    it('reads the other person sentence in one voice, for one quota unit', async () => {
      const { reader, thread, messageId } = await threadWith(
        'speak-read',
        'guten morgen wie geht es dir heute',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
        },
      )
      const { storage, put } = fakeStorage()
      const { tts, asked } = fakeTts()
      const { speakMessage } = await import('../modules/chat/speak')

      const reading = await speakMessage(handle.db, storage, tts, reader.userId, thread, messageId)

      // German, detected — and one voice, not the pair Echo asks for.
      expect(reading.lang).toBe('de')
      expect(asked).toHaveLength(1)
      expect(asked[0]?.voice).toBe('de_DE-thorsten-medium')
      expect(reading.cached).toBe(false)
      expect(put[0]?.contentType).toBe('audio/mp4')
      expect(reading.url).toMatch(/\/echo\/tts\/de\/de_DE-thorsten-medium\/[0-9a-f]{40}\.m4a$/)
      expect(await spent(reader.userId)).toBe(1)
    })

    it('serves a sentence somebody already had read from the cache, for free', async () => {
      const sentence = 'guten abend ich lerne gerade deutsch'
      const first = await threadWith('speak-cache-1', sentence, {
        nativeLanguages: [{ code: 'en' }],
        learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
      })
      const second = await threadWith('speak-cache-2', sentence, {
        nativeLanguages: [{ code: 'en' }],
        learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
      })
      const { speakMessage } = await import('../modules/chat/speak')

      const one = fakeTts()
      await speakMessage(
        handle.db,
        fakeStorage().storage,
        one.tts,
        first.reader.userId,
        first.thread,
        first.messageId,
      )

      const two = fakeTts()
      const again = await speakMessage(
        handle.db,
        fakeStorage().storage,
        two.tts,
        second.reader.userId,
        second.thread,
        second.messageId,
      )

      expect(two.asked).toHaveLength(0)
      expect(again.cached).toBe(true)
      // A hit costs us nothing, so it must not cost the caller a unit either.
      expect(await spent(second.reader.userId)).toBe(0)
    })

    /*
     * The cross-surface share that justifies keeping one key space: a sentence
     * Echo has already read is free in chat, and the other way round.
     */
    it('shares its readings with Echo', async () => {
      /*
       * Long enough for the detector to be sure. The shorter line
       * 'on y va demain matin ensemble' comes back as Dutch, which this
       * pair does not have, so it is refused rather than read aloud in the
       * wrong language. That is the corroboration rule working, and it is
       * why the button is not on every short message.
       */
      const sentence = 'on y va demain matin ensemble au cafe du coin'
      const { reader, thread, messageId } = await threadWith('speak-echo', sentence, {
        nativeLanguages: [{ code: 'en' }],
        learning: [{ code: 'fr', level: 'intermediate', priority: 1 }],
      })
      const { speakMessage } = await import('../modules/chat/speak')
      const { voiceKey } = await import('../modules/tts/speech')

      const { storage } = fakeStorage()
      const { tts } = fakeTts()
      const reading = await speakMessage(handle.db, storage, tts, reader.userId, thread, messageId)

      // Chat takes `[0]`, which is the voice Echo synthesises first.
      expect(reading.voice).toBe('ff_siwis')
      const row = await handle.db
        .collection(COLLECTIONS.echoVoiceCache)
        .findOne({ _id: voiceKey('fr', 'ff_siwis', sentence) } as never)
      expect(row).not.toBeNull()
    })

    it('refuses a sentence nothing can read, and never wakes the machine', async () => {
      /*
       * Turkish, which has no voice we are licensed to ship — and which `franc`
       * scores *below* Norwegian on this very sentence. Both defences have to
       * hold: the detected language is not one this pair has, and Turkish would
       * be dropped anyway. Either alone would let a Norwegian reading through.
       */
      const { reader, thread, messageId } = await threadWith(
        'speak-unreadable',
        'bugün hava gerçekten çok güzel görünüyor',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'tr', level: 'beginner', priority: 1 }],
        },
      )
      const { tts, asked } = fakeTts()
      const { speakMessage } = await import('../modules/chat/speak')

      await expect(
        speakMessage(handle.db, fakeStorage().storage, tts, reader.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      expect(asked).toHaveLength(0)
      expect(await spent(reader.userId)).toBe(0)
    })

    it('refuses a message that was withdrawn', async () => {
      const { reader, speaker, thread, messageId } = await threadWith(
        'speak-withdrawn',
        'guten morgen wie geht es dir heute',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
        },
      )
      const { deleteMessage } = await import('../modules/chat/mutations')
      await deleteMessage(handle.db, speaker.userId, {
        conversationId: thread,
        messageId,
        scope: 'everyone',
      })
      const { tts, asked } = fakeTts()
      const { speakMessage } = await import('../modules/chat/speak')

      await expect(
        speakMessage(handle.db, fakeStorage().storage, tts, reader.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      expect(asked).toHaveLength(0)
    })

    it('is not a way into a thread you are not in', async () => {
      const { thread, messageId } = await threadWith(
        'speak-outsider',
        'guten morgen wie geht es dir heute',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
        },
      )
      const outsider = await newUser('speak-outsider-c@example.com')
      const { tts, asked } = fakeTts()
      const { speakMessage } = await import('../modules/chat/speak')

      // Not found rather than forbidden — the contract `loadMutableMessage`
      // keeps, so an id cannot be probed for existence from outside.
      await expect(
        speakMessage(handle.db, fakeStorage().storage, tts, outsider.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
      expect(asked).toHaveLength(0)
    })

    /*
     * The service runs one synthesis at a time and Fly turns the third caller
     * away, so a busy answer is ordinary rather than exceptional. It has to
     * read as "try again" — and it must not cost a unit, because being told to
     * try again while still being charged is the version people complain about.
     */
    it('gives the unit back when the machine had no room', async () => {
      const { reader, thread, messageId } = await threadWith(
        'speak-busy',
        // Its own sentence: the shared cache is keyed on the text, so reusing
        // another test's line would be served from it and never reach the
        // synthesiser this test is here to make fail.
        'heute abend gehe ich mit meiner schwester ins kino',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
        },
      )
      const { TtsBusyError } = await import('../tts/TtsProvider')
      const busy = {
        synthesize: () => Promise.reject(new TtsBusyError(503)),
        romanize: () => Promise.reject(new TtsBusyError(503)),
      }
      const { speakMessage } = await import('../modules/chat/speak')

      const refused = await speakMessage(
        handle.db,
        fakeStorage().storage,
        busy,
        reader.userId,
        thread,
        messageId,
      ).then(
        () => null,
        (caught: unknown) => caught as { code: string },
      )

      expect(refused?.code).toBe('RATE_LIMITED')
      expect(await spent(reader.userId)).toBe(0)
    })

    it('stops at the daily ceiling with a retry time', async () => {
      const { reader, thread, messageId } = await threadWith(
        'speak-quota',
        'guten morgen mein freund wie war dein wochenende',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
        },
      )
      const limit = PLAN_LIMITS.free.chatVoicesPerDay ?? 0
      await handle.db.collection(COLLECTIONS.profiles).updateOne({ _id: reader.userId } as never, {
        $set: { 'quota.chatVoices': Array.from({ length: limit }, () => new Date()) },
      })
      const { tts, asked } = fakeTts()
      const { speakMessage } = await import('../modules/chat/speak')

      const refused = await speakMessage(
        handle.db,
        fakeStorage().storage,
        tts,
        reader.userId,
        thread,
        messageId,
      ).then(
        () => null,
        (caught: unknown) => caught as { code: string; retryAt?: string },
      )
      expect(refused?.code).toBe('QUOTA_EXCEEDED')
      expect(typeof refused?.retryAt).toBe('string')
      expect(asked).toHaveLength(0)
    })

    it('is a member route, and says clearly when nothing is configured', async () => {
      const { reader, thread, messageId } = await threadWith(
        'speak-route',
        'guten morgen wie geht es dir heute',
        {
          nativeLanguages: [{ code: 'en' }],
          learning: [{ code: 'de', level: 'intermediate', priority: 1 }],
        },
      )

      const anonymous = await app.inject({
        method: 'POST',
        url: `/conversations/${thread}/messages/${messageId}/speak`,
      })
      expect(anonymous.statusCode).toBe(401)

      // This suite's app has the not-configured voice service, so a signed-in
      // member gets the provider's refusal rather than a reading.
      const configured = await app.inject({
        method: 'POST',
        url: `/conversations/${thread}/messages/${messageId}/speak`,
        headers: { cookie: reader.cookie },
      })
      expect(configured.statusCode).toBeGreaterThanOrEqual(400)
    })
  })

  /**
   * A voice note written out. Driven through `transcribeMessage` with a fake
   * service and a fake bucket, like reading aloud above, because this suite's
   * app has neither — which the last test here checks it says.
   */
  describe('writing a voice note out', () => {
    const BUCKET = 'https://media.test'

    function fakeStorage() {
      const read: string[] = []
      return {
        read,
        storage: {
          getUploadUrl: () => {
            throw new Error('not used')
          },
          putObject: () => Promise.reject(new Error('not used')),
          getObject: (key: string) => {
            read.push(key)
            return Promise.resolve(new Uint8Array([1, 2, 3]))
          },
          deleteObject: () => Promise.resolve(),
          keyFromPublicUrl: (url: string) =>
            url.startsWith(`${BUCKET}/`) ? url.slice(BUCKET.length + 1) : null,
        },
      }
    }

    function fakeStt(heard = { text: ' günaydın, nasılsın? ', lang: 'tr' }) {
      const asked: { bytes: number; langs: readonly string[] }[] = []
      return {
        asked,
        stt: {
          transcribe: (input: { audio: Uint8Array; langs: readonly string[] }) => {
            asked.push({ bytes: input.audio.byteLength, langs: input.langs })
            return Promise.resolve(heard)
          },
        },
      }
    }

    /**
     * A thread with one voice note in it, written straight to the collection:
     * the media gate a real send passes is not what these tests are about.
     */
    async function noteIn(prefix: string, url = `${BUCKET}/chat/x/note.m4a`) {
      const speaker = await newUser(`${prefix}-a@example.com`)
      const reader = await newUser(`${prefix}-b@example.com`, {
        nativeLanguages: [{ code: 'en' }],
        learning: [{ code: 'tr', level: 'beginner', priority: 1 }],
      })
      const thread = (await startConversation(speaker, reader.userId, 'hey'))._id
      const note = { url, contentType: 'audio/mp4', sizeBytes: 3, durationSeconds: 2 }
      const messageId = new ObjectId()
      await handle.db.collection(COLLECTIONS.messages).insertOne({
        _id: messageId,
        conversationId: new ObjectId(thread),
        senderId: speaker.userId,
        type: 'audio',
        body: '',
        attachments: [note],
        media: note,
        createdAt: new Date(),
      })
      return { speaker, reader, thread, messageId: messageId.toHexString() }
    }

    async function spent(userId: string): Promise<number> {
      const profile = await handle.db
        .collection<{ quota?: { transcripts?: Date[] } }>(COLLECTIONS.profiles)
        .findOne({ _id: userId } as never)
      return profile?.quota?.transcripts?.length ?? 0
    }

    it('writes the note out once, keeps it on the note, and charges one unit', async () => {
      const { reader, thread, messageId } = await noteIn('stt-once')
      const { storage, read } = fakeStorage()
      const { stt, asked } = fakeStt()
      const { transcribeMessage } = await import('../modules/chat/transcript')

      const transcript = await transcribeMessage(
        handle.db,
        storage,
        stt,
        reader.userId,
        thread,
        messageId,
      )

      expect(transcript).toEqual({ text: 'günaydın, nasılsın?', lang: 'tr', cached: false })
      expect(read).toEqual(['chat/x/note.m4a'])
      // The sender's languages first — the note is theirs — then the reader's.
      expect(asked[0]?.langs).toEqual(['tr', 'en'])
      expect(await spent(reader.userId)).toBe(1)

      // On the attachment, in both places a row holds it, so both people and
      // every build read it back with the message.
      const row = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .findOne({ _id: new ObjectId(messageId) })
      const kept = { text: 'günaydın, nasılsın?', lang: 'tr' }
      expect(row?.attachments?.[0]?.transcript).toEqual(kept)
      expect(row?.media?.transcript).toEqual(kept)
    })

    it('serves the kept words to the other person for free', async () => {
      const { speaker, reader, thread, messageId } = await noteIn('stt-cached')
      const { transcribeMessage } = await import('../modules/chat/transcript')
      await transcribeMessage(
        handle.db,
        fakeStorage().storage,
        fakeStt().stt,
        reader.userId,
        thread,
        messageId,
      )

      const again = fakeStt()
      const theirs = await transcribeMessage(
        handle.db,
        fakeStorage().storage,
        again.stt,
        speaker.userId,
        thread,
        messageId,
      )

      expect(theirs.cached).toBe(true)
      expect(theirs.text).toBe('günaydın, nasılsın?')
      expect(again.asked).toHaveLength(0)
      expect(await spent(speaker.userId)).toBe(0)
      expect(await spent(reader.userId)).toBe(1)

      // And the history carries it, so nobody has to ask at all.
      const page = await app.inject({
        method: 'GET',
        url: `/conversations/${thread}/messages`,
        headers: { cookie: speaker.cookie },
      })
      const listed = page
        .json<{ items: { _id: string; attachments?: { transcript?: { text: string } }[] }[] }>()
        .items.find((item) => item._id === messageId)
      expect(listed?.attachments?.[0]?.transcript?.text).toBe('günaydın, nasılsın?')
    })

    it('gives the unit back when the service fails, and keeps nothing', async () => {
      const { reader, thread, messageId } = await noteIn('stt-refund')
      const { SttBusyError } = await import('../stt/SttProvider')
      const { transcribeMessage } = await import('../modules/chat/transcript')

      const busy = { transcribe: () => Promise.reject(new SttBusyError(503)) }
      const refused = await transcribeMessage(
        handle.db,
        fakeStorage().storage,
        busy,
        reader.userId,
        thread,
        messageId,
      ).then(
        () => null,
        (caught: unknown) => caught as { code: string },
      )
      expect(refused?.code).toBe('RATE_LIMITED')

      const broken = { transcribe: () => Promise.reject(new Error('connection reset')) }
      await expect(
        transcribeMessage(
          handle.db,
          fakeStorage().storage,
          broken,
          reader.userId,
          thread,
          messageId,
        ),
      ).rejects.toThrow('connection reset')

      expect(await spent(reader.userId)).toBe(0)
      const row = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .findOne({ _id: new ObjectId(messageId) })
      expect(row?.attachments?.[0]?.transcript).toBeUndefined()
    })

    it('is not a way into a thread you are not in', async () => {
      const { thread, messageId } = await noteIn('stt-outsider')
      const outsider = await newUser('stt-outsider-c@example.com')
      const { stt, asked } = fakeStt()
      const { transcribeMessage } = await import('../modules/chat/transcript')

      await expect(
        transcribeMessage(
          handle.db,
          fakeStorage().storage,
          stt,
          outsider.userId,
          thread,
          messageId,
        ),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
      expect(asked).toHaveLength(0)
      expect(await spent(outsider.userId)).toBe(0)
    })

    it('never fetches a note that is not in our bucket', async () => {
      const { reader, thread, messageId } = await noteIn(
        'stt-foreign',
        'https://elsewhere.test/note.m4a',
      )
      const { storage, read } = fakeStorage()
      const { stt, asked } = fakeStt()
      const { transcribeMessage } = await import('../modules/chat/transcript')

      await expect(
        transcribeMessage(handle.db, storage, stt, reader.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      expect(read).toHaveLength(0)
      expect(asked).toHaveLength(0)
      expect(await spent(reader.userId)).toBe(0)
    })

    it('stops at the daily ceiling with a retry time', async () => {
      const { reader, thread, messageId } = await noteIn('stt-quota')
      const limit = PLAN_LIMITS.free.transcriptsPerDay ?? 0
      await handle.db.collection(COLLECTIONS.profiles).updateOne({ _id: reader.userId } as never, {
        $set: { 'quota.transcripts': Array.from({ length: limit }, () => new Date()) },
      })
      const { stt, asked } = fakeStt()
      const { transcribeMessage } = await import('../modules/chat/transcript')

      const refused = await transcribeMessage(
        handle.db,
        fakeStorage().storage,
        stt,
        reader.userId,
        thread,
        messageId,
      ).then(
        () => null,
        (caught: unknown) => caught as { code: string; retryAt?: string },
      )
      expect(refused?.code).toBe('QUOTA_EXCEEDED')
      expect(typeof refused?.retryAt).toBe('string')
      expect(asked).toHaveLength(0)
    })

    it('is a member route, and a client cannot send a transcript of its own', async () => {
      const { reader, thread, messageId } = await noteIn('stt-route')

      const anonymous = await app.inject({
        method: 'POST',
        url: `/conversations/${thread}/messages/${messageId}/transcript`,
      })
      expect(anonymous.statusCode).toBe(401)

      // This suite's app has no storage and no transcript service, so a
      // signed-in member gets a refusal rather than words.
      const configured = await app.inject({
        method: 'POST',
        url: `/conversations/${thread}/messages/${messageId}/transcript`,
        headers: { cookie: reader.cookie },
      })
      expect(configured.statusCode).toBeGreaterThanOrEqual(400)

      // The send schema does not know the field, so words put in a body are
      // dropped before anything could store them.
      const parsed = sendMediaMessageSchema.parse({
        conversationId: thread,
        attachments: [
          {
            url: `${BUCKET}/chat/x/other.m4a`,
            contentType: 'audio/mp4',
            sizeBytes: 3,
            transcript: { text: 'words nobody said' },
          },
        ],
      })
      expect(parsed.attachments[0]).not.toHaveProperty('transcript')
    })
  })

  /**
   * Chinese and Japanese in Latin letters, through the voice service. Driven
   * through `romanizeMessage` with a fake provider, like reading aloud above,
   * because this suite's app has no voice service.
   */
  describe('romanizing a message', () => {
    function fakeRomanizer(answer = 'nǐ hǎo') {
      const asked: { text: string; lang: string }[] = []
      return {
        asked,
        tts: {
          synthesize: () => Promise.reject(new Error('not used')),
          romanize: (input: { text: string; lang: string }) => {
            asked.push(input)
            return Promise.resolve(answer)
          },
        },
      }
    }

    async function threadWith(prefix: string, body: string, langs = {}) {
      const writer = await newUser(`${prefix}-a@example.com`, langs)
      const reader = await newUser(`${prefix}-b@example.com`, langs)
      const thread = (await startConversation(writer, reader.userId, 'hey'))._id
      const { sendTextMessage } = await import('../modules/chat/messages')
      const sent = await sendTextMessage(handle.db, writer.userId, {
        conversationId: thread,
        body,
      })
      return { writer, reader, thread, messageId: sent.message._id.toString() }
    }

    it('reads Chinese through the service once, then from the cache', async () => {
      const first = await threadWith('roman-zh-1', '你好，朋友们')
      const second = await threadWith('roman-zh-2', '你好，朋友们')
      const { romanizeMessage } = await import('../modules/chat/romanize')

      const one = fakeRomanizer('nǐhǎo, péngyǒumen')
      const reading = await romanizeMessage(
        handle.db,
        one.tts,
        first.reader.userId,
        first.thread,
        first.messageId,
      )
      expect(reading).toEqual({ text: 'nǐhǎo, péngyǒumen', lang: 'zh', cached: false })
      expect(one.asked).toEqual([{ text: '你好，朋友们', lang: 'zh' }])

      // Another thread, the same sentence: the machine is not asked again.
      const two = fakeRomanizer()
      const again = await romanizeMessage(
        handle.db,
        two.tts,
        second.reader.userId,
        second.thread,
        second.messageId,
      )
      expect(again).toEqual({ text: 'nǐhǎo, péngyǒumen', lang: 'zh', cached: true })
      expect(two.asked).toHaveLength(0)
    })

    it('decides Japanese from kana, and from the people when there is only Han', async () => {
      const kana = await threadWith('roman-ja-kana', 'こんにちは')
      const han = await threadWith('roman-ja-han', '日本語', {
        nativeLanguages: [{ code: 'ja' }],
        learning: [{ code: 'en', level: 'intermediate', priority: 1 }],
      })
      const { romanizeMessage } = await import('../modules/chat/romanize')

      const { tts, asked } = fakeRomanizer('konnichiwa')
      await romanizeMessage(handle.db, tts, kana.reader.userId, kana.thread, kana.messageId)
      await romanizeMessage(handle.db, tts, han.reader.userId, han.thread, han.messageId)
      expect(asked.map((input) => input.lang)).toEqual(['ja', 'ja'])
    })

    it('refuses what the phone romanizes itself, without waking the machine', async () => {
      const { reader, thread, messageId } = await threadWith('roman-ru', 'Привет, как дела?')
      const { tts, asked } = fakeRomanizer()
      const { romanizeMessage } = await import('../modules/chat/romanize')

      await expect(
        romanizeMessage(handle.db, tts, reader.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      expect(asked).toHaveLength(0)
    })

    it('is not a way into a thread you are not in', async () => {
      const { thread, messageId } = await threadWith('roman-outsider', '谢谢你')
      const outsider = await newUser('roman-outsider-c@example.com')
      const { tts, asked } = fakeRomanizer()
      const { romanizeMessage } = await import('../modules/chat/romanize')

      await expect(
        romanizeMessage(handle.db, tts, outsider.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
      expect(asked).toHaveLength(0)
    })

    it('says "try again" when the machine had no room', async () => {
      const { reader, thread, messageId } = await threadWith('roman-busy', '我们明天见')
      const { TtsBusyError } = await import('../tts/TtsProvider')
      const { romanizeMessage } = await import('../modules/chat/romanize')
      const busy = {
        synthesize: () => Promise.reject(new TtsBusyError(503)),
        romanize: () => Promise.reject(new TtsBusyError(503)),
      }

      await expect(
        romanizeMessage(handle.db, busy, reader.userId, thread, messageId),
      ).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    })

    it('is a member route, and fails clearly with no voice service', async () => {
      const { reader, thread, messageId } = await threadWith('roman-route', '早上好')

      const anonymous = await app.inject({
        method: 'POST',
        url: `/conversations/${thread}/messages/${messageId}/romanize`,
      })
      expect(anonymous.statusCode).toBe(401)

      const unconfigured = await app.inject({
        method: 'POST',
        url: `/conversations/${thread}/messages/${messageId}/romanize`,
        headers: { cookie: reader.cookie },
      })
      expect(unconfigured.statusCode).toBeGreaterThanOrEqual(400)
    })
  })

  /**
   * A send whose ack is lost is indistinguishable from one that never arrived,
   * so the client retries it. Without the index behind this, the message it
   * already delivered would be posted a second time.
   */
  describe('the corrections you have written', () => {
    it('lists them newest first, and pages without repeating or skipping', async () => {
      const a = await newUser('corr-list-a@example.com')
      const b = await newUser('corr-list-b@example.com')
      const conversationId = (await startConversation(a, b.userId))._id
      const { sendTextMessage, sendCorrection } = await import('../modules/chat/messages')

      const targets: string[] = []
      for (let i = 0; i < 5; i++) {
        const sent = await sendTextMessage(handle.db, b.userId, {
          conversationId,
          body: `i writed ${i}`,
        })
        targets.push(String(sent.message._id))
      }
      for (const [i, targetMessageId] of targets.entries()) {
        await sendCorrection(handle.db, a.userId, {
          conversationId,
          targetMessageId,
          corrected: `I wrote ${i}`,
        })
      }

      const seen: string[] = []
      const recipients = new Set<string | undefined>()
      let cursor: string | null | undefined
      for (let guard = 0; guard < 5; guard++) {
        const url = `/me/corrections?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
        const response = await app.inject({ method: 'GET', url, headers: { cookie: a.cookie } })
        expect(response.statusCode, response.body).toBe(200)
        const body = response.json<{
          items: { _id: string; recipientId?: string }[]
          nextCursor: string | null
        }>()
        seen.push(...body.items.map((m) => m._id))
        for (const m of body.items) recipients.add(m.recipientId)
        cursor = body.nextCursor
        if (!cursor) break
      }

      expect(seen).toHaveLength(5)
      expect(new Set(seen).size).toBe(5)
      // Every row says who it was for: the other side of its conversation.
      expect([...recipients]).toEqual([b.userId])
    })

    /** The other side's corrections are theirs, not yours. */
    it('lists only your own', async () => {
      const a = await newUser('corr-mine-a@example.com')
      const b = await newUser('corr-mine-b@example.com')
      const conversationId = (await startConversation(a, b.userId))._id
      const { sendTextMessage, sendCorrection } = await import('../modules/chat/messages')

      const fromB = await sendTextMessage(handle.db, b.userId, { conversationId, body: 'i writed' })
      await sendCorrection(handle.db, a.userId, {
        conversationId,
        targetMessageId: String(fromB.message._id),
        corrected: 'I wrote',
      })

      const response = await app.inject({
        method: 'GET',
        url: '/me/corrections',
        headers: { cookie: b.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
      expect(response.json<{ items: unknown[] }>().items).toHaveLength(0)
    })
  })

  it('does not post a resent message twice', async () => {
    const a = await newUser('idem-a@example.com')
    const b = await newUser('idem-b@example.com')
    const conversationId = (await startConversation(a, b.userId))._id
    const { sendTextMessage } = await import('../modules/chat/messages')

    const first = await sendTextMessage(handle.db, a.userId, {
      conversationId,
      body: 'only once',
      clientId: 'attempt-1',
    })
    const retry = await sendTextMessage(handle.db, a.userId, {
      conversationId,
      body: 'only once',
      clientId: 'attempt-1',
    })

    expect(String(retry.message._id)).toBe(String(first.message._id))
    const count = await handle.db
      .collection(COLLECTIONS.messages)
      .countDocuments({ senderId: a.userId, body: 'only once' })
    expect(count).toBe(1)
  })

  /** A different attempt at the same words is a different message. */
  it('still allows the same text sent deliberately twice', async () => {
    const a = await newUser('idem-twice-a@example.com')
    const b = await newUser('idem-twice-b@example.com')
    const conversationId = (await startConversation(a, b.userId))._id
    const { sendTextMessage } = await import('../modules/chat/messages')

    await sendTextMessage(handle.db, a.userId, {
      conversationId,
      body: 'ha',
      clientId: 'attempt-1',
    })
    await sendTextMessage(handle.db, a.userId, {
      conversationId,
      body: 'ha',
      clientId: 'attempt-2',
    })

    const count = await handle.db
      .collection(COLLECTIONS.messages)
      .countDocuments({ senderId: a.userId, body: 'ha' })
    expect(count).toBe(2)
  })

  it('lists a user own conversations, most recent first', async () => {
    const viewer = await newUser('list-convos-viewer@example.com')
    const older = await newUser('list-convos-older@example.com')
    const newer = await newUser('list-convos-newer@example.com')

    await startConversation(viewer, older.userId, 'older thread')
    await startConversation(viewer, newer.userId, 'newer thread')

    const response = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: { cookie: viewer.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json<{ items: { participants: string[] }[] }>()
    expect(body.items).toHaveLength(2)
    expect(body.items[0]?.participants).toContain(newer.userId) // most recent activity first
  })

  /*
   * The list names its own partners, so no client has to ask `/profiles/:id`
   * once per row. Checked for the three things a row shows about a person
   * that privacy or moderation can change: the online dot, the name, and
   * whether the account is still there.
   */
  it('names each partner in the list, with the same rules a profile follows', async () => {
    const viewer = await newUser('partner-viewer@example.com')
    const shy = await newUser('partner-shy@example.com', { displayName: 'Shy One' })
    const gone = await newUser('partner-gone@example.com', { displayName: 'Gone One' })
    await startConversation(viewer, shy.userId, 'hello shy')
    await startConversation(viewer, gone.userId, 'hello gone')
    const profiles = handle.db.collection<{ _id: string }>(COLLECTIONS.profiles)
    // Active a moment ago, but asked not to be shown as online.
    await profiles.updateOne(
      { _id: shy.userId },
      { $set: { 'privacy.hideOnlineStatus': true, 'stats.lastActiveAt': new Date() } },
    )
    await profiles.updateOne({ _id: gone.userId }, { $set: { deletedAt: new Date() } })

    const response = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: { cookie: viewer.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const items = response.json<{
      items: {
        participants: string[]
        partner?: { _id: string; displayName: string; isOnline: boolean; accountStatus: string }
      }[]
    }>().items
    const partnerOf = (id: string) => items.find((c) => c.participants.includes(id))?.partner

    expect(partnerOf(shy.userId)).toMatchObject({
      _id: shy.userId,
      displayName: 'Shy O.',
      isOnline: false,
      accountStatus: 'active',
    })
    expect(partnerOf(gone.userId)).toMatchObject({
      displayName: 'Gone O.',
      accountStatus: 'deleted',
    })
    // Nothing a row does not draw: the list is not a second profile endpoint.
    // `defaultAvatarRev` is the drawn face the row shows in place of a photo.
    expect(Object.keys(partnerOf(shy.userId) ?? {}).sort()).toEqual(
      ['_id', 'accountStatus', 'defaultAvatarRev', 'displayName', 'handle', 'isOnline'].sort(),
    )
  })

  /*
   * The frame a row draws is the one the profile draws: the explicit choice,
   * else the dearest owned. One tone, never the collection behind it, and
   * none on an account that is gone.
   */
  it("sends each partner's worn frame as a tone, and none for a deleted account", async () => {
    const viewer = await newUser('frame-viewer@example.com')
    const chose = await newUser('frame-chose@example.com')
    const owns = await newUser('frame-owns@example.com')
    const gone = await newUser('frame-gone@example.com')
    await startConversation(viewer, chose.userId, 'hello chose')
    await startConversation(viewer, owns.userId, 'hello owns')
    await startConversation(viewer, gone.userId, 'hello gone')
    const profiles = handle.db.collection<{ _id: string }>(COLLECTIONS.profiles)
    await profiles.updateOne(
      { _id: chose.userId },
      { $set: { cosmetics: ['frame.slate', 'frame.gold'], equipped: { frame: 'frame.slate' } } },
    )
    await profiles.updateOne(
      { _id: owns.userId },
      { $set: { cosmetics: ['frame.slate', 'frame.gold', 'title.tutor'] } },
    )
    await profiles.updateOne(
      { _id: gone.userId },
      { $set: { cosmetics: ['frame.gold'], deletedAt: new Date() } },
    )

    const response = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: { cookie: viewer.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const items = response.json<{
      items: { participants: string[]; partner?: Record<string, unknown> }[]
    }>().items
    const partnerOf = (id: string) => items.find((c) => c.participants.includes(id))?.partner

    expect(partnerOf(chose.userId)?.frame).toBe('slate')
    expect(partnerOf(owns.userId)?.frame).toBe('gold')
    expect(partnerOf(gone.userId)).not.toHaveProperty('frame')
    expect(partnerOf(owns.userId)).not.toHaveProperty('cosmetics')
    expect(partnerOf(owns.userId)).not.toHaveProperty('equipped')
  })

  // The row shows a flag, so the list carries the country the profile shows.
  it("sends each partner's country, and none for a deleted account", async () => {
    const viewer = await newUser('country-viewer@example.com')
    const here = await newUser('country-here@example.com')
    const gone = await newUser('country-gone@example.com')
    await startConversation(viewer, here.userId, 'hello here')
    await startConversation(viewer, gone.userId, 'hello gone')
    const profiles = handle.db.collection<{ _id: string }>(COLLECTIONS.profiles)
    await profiles.updateOne({ _id: here.userId }, { $set: { country: 'TR' } })
    await profiles.updateOne(
      { _id: gone.userId },
      { $set: { country: 'DE', deletedAt: new Date() } },
    )

    const response = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: { cookie: viewer.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const items = response.json<{
      items: { participants: string[]; partner?: Record<string, unknown> }[]
    }>().items
    const partnerOf = (id: string) => items.find((c) => c.participants.includes(id))?.partner

    expect(partnerOf(here.userId)?.country).toBe('TR')
    expect(partnerOf(gone.userId)).not.toHaveProperty('country')
  })

  describe('the calls you have agreed to', () => {
    async function upcoming(viewer: SignedUpUser) {
      const response = await app.inject({
        method: 'GET',
        url: '/me/meetings/upcoming',
        headers: { cookie: viewer.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
      return response.json<{ items: { withUserId: string; durationMinutes: number }[] }>().items
    }

    // Meetings have no REST path of their own — they are proposed and answered
    // over the socket — so the fixtures call the same functions that handler
    // calls rather than a route that does not exist.
    async function propose(fromId: string, conversationId: string, startsAt: Date) {
      const { sendMeeting } = await import('../modules/chat/messages')
      const { message } = await sendMeeting(handle.db, fromId, {
        conversationId,
        startsAt: startsAt.toISOString(),
        durationMinutes: 30,
      })
      return message._id.toHexString()
    }

    async function respond(
      userId: string,
      conversationId: string,
      messageId: string,
      status: 'accepted' | 'declined' | 'cancelled',
    ) {
      const { respondToMeeting } = await import('../modules/chat/messages')
      await respondToMeeting(handle.db, userId, { conversationId, messageId, status })
    }

    it('returns what both sides agreed to, and nothing else', async () => {
      const asker = await newUser('meet-asker@example.com')
      const invitee = await newUser('meet-invitee@example.com')
      const conversationId = (await startConversation(asker, invitee.userId, 'shall we talk?'))._id
      const messageId = await propose(
        asker.userId,
        conversationId,
        new Date(Date.now() + 2 * 60 * 60 * 1000),
      )

      // Proposed is not agreed: neither side should see it yet.
      expect(await upcoming(asker)).toHaveLength(0)
      expect(await upcoming(invitee)).toHaveLength(0)

      await respond(invitee.userId, conversationId, messageId, 'accepted')

      // Both of them, each naming the other — the proposer forgets too.
      const forAsker = await upcoming(asker)
      const forInvitee = await upcoming(invitee)
      expect(forAsker).toHaveLength(1)
      expect(forAsker[0]?.withUserId).toBe(invitee.userId)
      expect(forAsker[0]?.durationMinutes).toBe(30)
      expect(forInvitee[0]?.withUserId).toBe(asker.userId)

      // Somebody not in the thread sees none of it.
      const stranger = await newUser('meet-stranger@example.com')
      expect(await upcoming(stranger)).toHaveLength(0)
    })

    it('leaves out a refused one and one too far ahead', async () => {
      const asker = await newUser('meet-window-asker@example.com')
      const invitee = await newUser('meet-window-invitee@example.com')
      const conversationId = (await startConversation(asker, invitee.userId, 'a time?'))._id

      const soon = await propose(
        asker.userId,
        conversationId,
        new Date(Date.now() + 3 * 60 * 60 * 1000),
      )
      await respond(invitee.userId, conversationId, soon, 'accepted')
      expect(await upcoming(asker)).toHaveLength(1)

      // Agreed, but past the lookahead: not something to start a countdown for.
      const far = await propose(
        asker.userId,
        conversationId,
        new Date(Date.now() + (UPCOMING_MEETING_LOOKAHEAD_HOURS + 24) * 60 * 60 * 1000),
      )
      await respond(invitee.userId, conversationId, far, 'accepted')
      expect(await upcoming(asker)).toHaveLength(1)

      // Refused, so it never becomes a commitment.
      const refused = await propose(
        asker.userId,
        conversationId,
        new Date(Date.now() + 4 * 60 * 60 * 1000),
      )
      await respond(invitee.userId, conversationId, refused, 'declined')
      expect(await upcoming(asker)).toHaveLength(1)
      expect(await upcoming(invitee)).toHaveLength(1)
    })

    /*
     Worth knowing, and not this endpoint's to fix: once a meeting is
     accepted, `respondToMeeting` refuses every further answer including
     `cancelled`, so there is no way to call off a call both people agreed to.
     `MEETING_STATUSES` has the state and `respondToMeetingSchema` offers it;
     only a proposal can actually reach it. Recorded rather than changed —
     it is a product decision, not a defect in the list below.
    */
  })

  describe('the unread total behind the tab badge', () => {
    async function unreadTotal(viewer: SignedUpUser) {
      const response = await app.inject({
        method: 'GET',
        url: '/me/unread',
        headers: { cookie: viewer.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
      return response.json<{ total: number }>().total
    }

    it('adds up every thread, and drops to nothing when they are read', async () => {
      const viewer = await newUser('unread-viewer@example.com')
      const first = await newUser('unread-first@example.com')
      const second = await newUser('unread-second@example.com')
      const { sendTextMessage } = await import('../modules/chat/messages')

      expect(await unreadTotal(viewer)).toBe(0)

      const one = (await startConversation(first, viewer.userId, 'hello'))._id
      const two = (await startConversation(second, viewer.userId, 'hi there'))._id
      await sendTextMessage(handle.db, first.userId, {
        conversationId: one,
        body: 'and another',
        clientId: 'unread-1',
      })
      // Two threads, three messages — the badge is a sum, not a thread count.
      expect(await unreadTotal(viewer)).toBe(3)

      // The sender sees none of their own.
      expect(await unreadTotal(first)).toBe(0)

      await app.inject({
        method: 'POST',
        url: `/conversations/${one}/read`,
        headers: { cookie: viewer.cookie },
      })
      expect(await unreadTotal(viewer)).toBe(1)

      await app.inject({
        method: 'POST',
        url: `/conversations/${two}/read`,
        headers: { cookie: viewer.cookie },
      })
      expect(await unreadTotal(viewer)).toBe(0)
    })

    it('leaves out threads the badge cannot lead anywhere', async () => {
      const viewer = await newUser('unread-hidden-viewer@example.com')
      const archived = await newUser('unread-archived@example.com')
      const blocked = await newUser('unread-blocked@example.com')

      const quiet = (await startConversation(archived, viewer.userId, 'archive me'))._id
      await app.inject({
        method: 'PATCH',
        url: `/conversations/${quiet}/flags`,
        headers: { cookie: viewer.cookie },
        payload: { archived: true },
      })
      // Archived: still unread, deliberately not counted — the archive tab is
      // where it lives and the badge does not point there.
      expect(await unreadTotal(viewer)).toBe(0)

      await startConversation(blocked, viewer.userId, 'you cannot open this')
      // One before the block, so the zero below is the block doing the work
      // rather than the thread never having counted.
      expect(await unreadTotal(viewer)).toBe(1)
      await handle.db
        .collection(COLLECTIONS.blocks)
        .insertOne({ blockerId: viewer.userId, blockedId: blocked.userId })
      // A blocked counterpart's thread is gone from the list, so counting it
      // would be a number with nowhere to go.
      expect(await unreadTotal(viewer)).toBe(0)
    })

    it('forgets what a deleted thread was holding, and does not bring it back', async () => {
      const viewer = await newUser('unread-deleted-viewer@example.com')
      const gone = await newUser('unread-deleted-other@example.com')
      const { sendTextMessage } = await import('../modules/chat/messages')

      const thread = (await startConversation(gone, viewer.userId, 'first'))._id
      await sendTextMessage(handle.db, gone.userId, {
        conversationId: thread,
        body: 'second',
        clientId: 'unread-deleted-1',
      })
      expect(await unreadTotal(viewer)).toBe(2)

      const deleted = await app.inject({
        method: 'DELETE',
        url: `/conversations/${thread}`,
        headers: { cookie: viewer.cookie },
      })
      expect(deleted.statusCode, deleted.body).toBe(204)
      /*
       * The thread is gone from every tab, so nothing can ever mark it read —
       * a count left standing here is one the badge can never lose.
       */
      expect(await unreadTotal(viewer)).toBe(0)

      // A new message revives the thread, and it comes back holding only what
      // arrived after the deletion: the two above are hidden for this viewer.
      await sendTextMessage(handle.db, gone.userId, {
        conversationId: thread,
        body: 'are you there',
        clientId: 'unread-deleted-2',
      })
      expect(await unreadTotal(viewer)).toBe(1)
    })

    it('needs a session', async () => {
      expect((await app.inject({ method: 'GET', url: '/me/unread' })).statusCode).toBe(401)
    })
  })

  describe('tabs, pins and the view layer', () => {
    async function list(viewer: SignedUpUser, filter?: string) {
      const response = await app.inject({
        method: 'GET',
        url: `/conversations${filter ? `?filter=${filter}` : ''}`,
        headers: { cookie: viewer.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
      return response.json<{
        items: {
          _id: string
          unread: number
          pinned: boolean
          archived: boolean
          muted: boolean
          unreplied: boolean
        }[]
        pinned: { _id: string }[]
      }>()
    }

    function setFlags(viewer: SignedUpUser, id: string, body: Record<string, boolean>) {
      return app.inject({
        method: 'PATCH',
        url: `/conversations/${id}/flags`,
        headers: { cookie: viewer.cookie },
        payload: body,
      })
    }

    /**
     * The list used to ship raw documents, so `unread` arrived as a map keyed
     * by user id — meaning both sides received **the other person's** count.
     * `toConversationView` exists to stop that, and this is what pins it.
     */
    it('tells a viewer nothing about the other side', async () => {
      const viewer = await newUser('view-layer-viewer@example.com')
      const partner = await newUser('view-layer-partner@example.com')
      const convo = await startConversation(partner, viewer.userId, 'hello')
      await setFlags(partner, convo._id, { archived: true })

      const body = await list(viewer)
      const row = body.items.find((c) => c._id === convo._id)

      expect(typeof row?.unread).toBe('number')
      expect(row?.unread).toBe(1)
      // The partner archived it; the viewer must not be able to tell.
      expect(row?.archived).toBe(false)
      // `participants` legitimately carries both ids — the client resolves the
      // counterpart from it. What must not leak is the other side's *state*.
      expect(Object.keys(row ?? {})).not.toContain('archivedBy')
      expect(Object.keys(row ?? {})).not.toContain('pinnedBy')
    })

    /**
     * "They spoke last", not "I have not read it". Opening a thread clears the
     * unread without answering it, so a list keyed on unread would silently
     * drop everything somebody read and meant to come back to.
     */
    it('keeps a read-but-unanswered thread in the unreplied tab', async () => {
      const viewer = await newUser('unreplied-viewer@example.com')
      const partner = await newUser('unreplied-partner@example.com')
      const convo = await startConversation(partner, viewer.userId, 'your turn')

      await app.inject({
        method: 'POST',
        url: `/conversations/${convo._id}/read`,
        headers: { cookie: viewer.cookie },
      })

      const body = await list(viewer, 'unreplied')
      const row = body.items.find((c) => c._id === convo._id)
      expect(row, 'read does not mean answered').toBeDefined()
      expect(row?.unread).toBe(0)
      expect(row?.unreplied).toBe(true)
    })

    it('drops a thread out of unreplied once it is answered', async () => {
      const viewer = await newUser('answered-viewer@example.com')
      const partner = await newUser('answered-partner@example.com')
      const convo = await startConversation(partner, viewer.userId, 'your turn')

      expect((await list(viewer, 'unreplied')).items).toHaveLength(1)

      // Messages go over the socket, so the module is what the tests call.
      const { sendTextMessage } = await import('../modules/chat/messages')
      await sendTextMessage(handle.db, viewer.userId, {
        conversationId: convo._id,
        body: 'answered',
      })

      expect((await list(viewer, 'unreplied')).items).toHaveLength(0)
    })

    it('hides an archived thread from every tab but the archive', async () => {
      const viewer = await newUser('archive-viewer@example.com')
      const partner = await newUser('archive-partner@example.com')
      const convo = await startConversation(viewer, partner.userId, 'filed away')

      expect((await setFlags(viewer, convo._id, { archived: true })).statusCode).toBe(200)

      expect((await list(viewer)).items.map((c) => c._id)).not.toContain(convo._id)
      expect((await list(viewer, 'archived')).items.map((c) => c._id)).toContain(convo._id)

      // Un-archiving unsets the key, so it reads the same as never archived.
      await setFlags(viewer, convo._id, { archived: false })
      expect((await list(viewer)).items.map((c) => c._id)).toContain(convo._id)
      expect((await list(viewer, 'archived')).items).toHaveLength(0)
    })

    it('returns pins as their own list, out of the paginated one', async () => {
      const viewer = await newUser('pin-viewer@example.com')
      const partner = await newUser('pin-partner@example.com')
      const other = await newUser('pin-other@example.com')
      const pinned = await startConversation(viewer, partner.userId, 'keep this')
      await startConversation(viewer, other.userId, 'ordinary')

      await setFlags(viewer, pinned._id, { pinned: true })

      const body = await list(viewer)
      expect(body.pinned.map((c) => c._id)).toEqual([pinned._id])
      // And not counted twice.
      expect(body.items.map((c) => c._id)).not.toContain(pinned._id)
    })

    /**
     * The cap matters more than it looks, because of what the list does with
     * it: `pinned` is fetched with `.limit(MAX_PINNED_CONVERSATIONS)` and the
     * paginated half excludes *every* pinned thread. One pin past the cap is
     * therefore a thread in neither half — gone from the list, with no way
     * back to it to unpin.
     *
     * Counted rather than trusted, says the code, and then counts in a
     * separate round trip from the write. Two taps at once both read the
     * count before either has written.
     */
    it('holds the pin cap when two pins are asked for at once', async () => {
      const viewer = await newUser('pin-cap-viewer@example.com')
      const partner = await newUser('pin-cap-partner@example.com')
      const other = await newUser('pin-cap-other@example.com')
      const first = await startConversation(viewer, partner.userId, 'one')
      const second = await startConversation(viewer, other.userId, 'two')

      // Fill the bank to one short of the cap. Clones of a real thread, so the
      // documents are the shape the count queries; `pairKey` is unique.
      const conversations = handle.db.collection(COLLECTIONS.conversations)
      const seed = await conversations.findOne({ _id: new ObjectId(first._id) })
      await conversations.insertMany(
        Array.from({ length: MAX_PINNED_CONVERSATIONS - 1 }, (_unused, i) => ({
          ...seed,
          _id: new ObjectId(),
          pairKey: `pin-cap-clone-${String(i)}`,
          pinnedBy: { [viewer.userId]: true },
        })),
      )

      await Promise.all([
        setFlags(viewer, first._id, { pinned: true }),
        setFlags(viewer, second._id, { pinned: true }),
      ])

      const pinned = await conversations.countDocuments({
        participants: viewer.userId,
        [`pinnedBy.${viewer.userId}`]: true,
      })
      expect(pinned).toBeLessThanOrEqual(MAX_PINNED_CONVERSATIONS)
    })

    /** One side pinning must not pin it for the other. */
    it('pins for one participant only', async () => {
      const viewer = await newUser('pin-solo-viewer@example.com')
      const partner = await newUser('pin-solo-partner@example.com')
      const convo = await startConversation(viewer, partner.userId, 'mine only')

      await setFlags(viewer, convo._id, { pinned: true })

      expect((await list(viewer)).pinned).toHaveLength(1)
      expect((await list(partner)).pinned).toHaveLength(0)
    })

    it('refuses a request that names no flag', async () => {
      const viewer = await newUser('noflag-viewer@example.com')
      const partner = await newUser('noflag-partner@example.com')
      const convo = await startConversation(viewer, partner.userId, 'hi')

      expect((await setFlags(viewer, convo._id, {})).statusCode).toBe(400)
    })

    it('refuses to flag somebody else conversation', async () => {
      const a = await newUser('flag-outsider-a@example.com')
      const b = await newUser('flag-outsider-b@example.com')
      const outsider = await newUser('flag-outsider-c@example.com')
      const convo = await startConversation(a, b.userId, 'private')

      const response = await setFlags(outsider, convo._id, { pinned: true })
      expect(response.statusCode).not.toBe(200)
    })

    /**
     * A mute is the reader's own and nobody else's business: the other side
     * cannot see it, and somebody outside the thread cannot set it. The
     * thread stays where it was and keeps counting — muting is not reading.
     */
    it('mutes for one participant only, and not for somebody outside it', async () => {
      const viewer = await newUser('mute-viewer@example.com')
      const partner = await newUser('mute-partner@example.com')
      const outsider = await newUser('mute-outsider@example.com')
      const convo = await startConversation(partner, viewer.userId, 'noisy')

      const muted = await setFlags(viewer, convo._id, { muted: true })
      expect(muted.statusCode, muted.body).toBe(200)
      expect(muted.json<{ muted: boolean }>().muted).toBe(true)

      const mine = (await list(viewer)).items.find((c) => c._id === convo._id)
      expect(mine).toMatchObject({ muted: true, unread: 1, archived: false })
      const theirs = (await list(partner)).items.find((c) => c._id === convo._id)
      expect(theirs).toMatchObject({ muted: false })
      expect(Object.keys(theirs ?? {})).not.toContain('mutedBy')

      expect((await setFlags(outsider, convo._id, { muted: true })).statusCode).toBe(404)
      const stored = await handle.db
        .collection(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(convo._id) })
      expect(Object.keys((stored?.mutedBy as Record<string, true> | undefined) ?? {})).toEqual([
        viewer.userId,
      ])

      // Unmuting unsets the key, so it reads the same as never muted.
      await setFlags(viewer, convo._id, { muted: false })
      expect((await list(viewer)).items.find((c) => c._id === convo._id)?.muted).toBe(false)
    })
  })

  /**
   * The client only started reading `nextCursor` here once the chat list
   * became an infinite query. The server side was already right; this pins it
   * before anything depends on it.
   */
  it('pages the conversation list without repeating or skipping a thread', async () => {
    const viewer = await newUser('page-convos-viewer@example.com')
    const partners = []
    for (const name of ['a', 'b', 'c']) {
      const partner = await newUser(`page-convos-${name}@example.com`)
      await startConversation(viewer, partner.userId, `thread ${name}`)
      partners.push(partner.userId)
    }

    const seen: string[] = []
    let cursor: string | null = ''
    do {
      const url: string = `/conversations?limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
      const page = await app.inject({ method: 'GET', url, headers: { cookie: viewer.cookie } })
      expect(page.statusCode, page.body).toBe(200)
      const body = page.json<{ items: { _id: string }[]; nextCursor: string | null }>()
      expect(body.items.length).toBeLessThanOrEqual(1)
      seen.push(...body.items.map((c) => c._id))
      cursor = body.nextCursor
    } while (cursor)

    expect(seen).toHaveLength(3)
    expect(new Set(seen).size).toBe(3)
  })

  it('returns one conversation with the viewer own flags, and 404s a stranger', async () => {
    const a = await newUser('one-a@example.com')
    const b = await newUser('one-b@example.com')
    const outsider = await newUser('one-outsider@example.com')
    const conversation = await startConversation(a, b.userId, 'just us')

    await app.inject({
      method: 'PATCH',
      url: `/conversations/${conversation._id}/flags`,
      headers: { cookie: a.cookie },
      payload: { pinned: true },
    })

    const mine = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}`,
      headers: { cookie: a.cookie },
    })
    expect(mine.statusCode, mine.body).toBe(200)
    expect(mine.json<{ _id: string; pinned: boolean }>()).toMatchObject({
      _id: conversation._id,
      pinned: true,
    })

    // The pin is per person: the other side sees the same thread unpinned.
    const theirs = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}`,
      headers: { cookie: b.cookie },
    })
    expect(theirs.json<{ pinned: boolean }>().pinned).toBe(false)

    const stranger = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}`,
      headers: { cookie: outsider.cookie },
    })
    expect(stranger.statusCode).toBe(404)
  })

  it('404s the message history of a conversation you are not part of', async () => {
    const a = await newUser('history-a@example.com')
    const b = await newUser('history-b@example.com')
    const outsider = await newUser('history-outsider@example.com')
    const conversation = await startConversation(a, b.userId, 'private stuff')

    const response = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}/messages`,
      headers: { cookie: outsider.cookie },
    })
    expect(response.statusCode).toBe(404)
  })

  it('returns the first message in history, oldest-first within the page', async () => {
    const a = await newUser('history-first-a@example.com')
    const b = await newUser('history-first-b@example.com')
    const conversation = await startConversation(a, b.userId, 'the very first message')

    const response = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}/messages`,
      headers: { cookie: a.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json<{
      items: { body: string; type: string }[]
      nextCursor: string | null
    }>()
    expect(body.items).toHaveLength(1)
    expect(body.items[0]).toMatchObject({ body: 'the very first message', type: 'text' })
    expect(body.nextCursor).toBeNull()
  })

  it('names both participants even when only one side has written', async () => {
    // The thread header identifies the counterpart from this list. Deriving it
    // from the messages instead leaves a one-sided thread nameless.
    const a = await newUser('participants-a@example.com')
    const b = await newUser('participants-b@example.com')
    const conversation = await startConversation(a, b.userId, 'no reply yet')

    const response = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}/messages`,
      headers: { cookie: a.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json<{ participants: string[] }>()
    expect(body.participants).toEqual(expect.arrayContaining([a.userId, b.userId]))
  })

  it('marking a conversation read zeroes the reader unread count', async () => {
    const a = await newUser('read-a@example.com')
    const b = await newUser('read-b@example.com')
    const conversation = await startConversation(a, b.userId, 'hey b')

    const response = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation._id}/read`,
      headers: { cookie: b.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json<{ unread: number }>()
    expect(body.unread).toBe(0)
  })

  it('reading answers with the reader’s view, not the other person’s flags', async () => {
    const a = await newUser('read-view-a@example.com')
    const b = await newUser('read-view-b@example.com')
    const conversation = await startConversation(a, b.userId, 'hey b')
    // The other person's own choices about this thread, all of them per-user.
    const flagged = await app.inject({
      method: 'PATCH',
      url: `/conversations/${conversation._id}/flags`,
      headers: { cookie: a.cookie },
      payload: { muted: true, archived: true, pinned: true },
    })
    expect(flagged.statusCode, flagged.body).toBe(200)

    const response = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation._id}/read`,
      headers: { cookie: b.cookie },
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json<Record<string, unknown>>()
    for (const key of ['mutedBy', 'archivedBy', 'pinnedBy', 'deletedBy']) {
      expect(body, key).not.toHaveProperty(key)
    }
    // The reader's own, as booleans and a number, and none of them A's.
    expect(body).toMatchObject({ unread: 0, muted: false, archived: false, pinned: false })
    expect(body.unreadBefore).toBe(1)
  })

  it('reading says how many it cleared, counted up to the newest message', async () => {
    const a = await newUser('read-count-a@example.com')
    const b = await newUser('read-count-b@example.com')
    const conversation = await startConversation(a, b.userId, 'one')
    const sent = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation._id}/messages`,
      headers: { cookie: a.cookie },
      payload: { body: 'two' },
    })
    expect(sent.statusCode, sent.body).toBe(200)

    const read = async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversation._id}/read`,
        headers: { cookie: b.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
      return response.json<{ unreadBefore: number; lastMessage: { createdAt: string } }>()
    }

    // The thread's "New messages" line is drawn from this pair: the count, and
    // the newest message it was counted up to.
    const first = await read()
    expect(first.unreadBefore).toBe(2)
    expect(first.lastMessage.createdAt).toBe(sent.json<{ createdAt: string }>().createdAt)
    // Only the read that cleared them can say so. A second one has nothing to report.
    expect((await read()).unreadBefore).toBe(0)
  })

  it('reading tells the sender and the reader own other devices', async () => {
    const a = await newUser('read-fanout-a@example.com')
    const b = await newUser('read-fanout-b@example.com')
    const conversation = await startConversation(a, b.userId, 'hey b')

    /*
     * Both rooms matter and they mean different things. The sender's room
     * gets a read receipt; the reader's own room gets "your unread total
     * dropped", which is what a second device of theirs needs to hear before
     * it will stop drawing a badge for a thread already read elsewhere.
     */
    const rooms: string[] = []
    const io = app.io as unknown as { to: (room: string) => { emit: (event: string) => void } }
    const realTo = io.to.bind(io)
    io.to = (room: string) => {
      rooms.push(room)
      return realTo(room)
    }

    try {
      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversation._id}/read`,
        headers: { cookie: b.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
    } finally {
      io.to = realTo
    }

    expect(rooms).toContain(`user:${a.userId}`)
    expect(rooms).toContain(`user:${b.userId}`)
  })

  it('reading over REST marks the thread delivered as well as read', async () => {
    const a = await newUser('read-implies-a@example.com')
    const b = await newUser('read-implies-b@example.com')
    const conversation = await startConversation(a, b.userId, 'opened from a push')

    // No socket anywhere in this test: opening the app straight from a
    // notification is exactly the path where nothing else can have set the
    // second tick, and a message cannot be read without having arrived.
    const read = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation._id}/read`,
      headers: { cookie: b.cookie },
    })
    expect(read.statusCode, read.body).toBe(200)

    const history = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}/messages`,
      headers: { cookie: a.cookie },
    })
    const message = history.json<{ items: { deliveredAt?: string; readAt?: string }[] }>().items[0]
    expect(message?.deliveredAt).toBeDefined()
    expect(message?.readAt).toBeDefined()
  })

  it('refuses history access once the two participants have blocked each other', async () => {
    const a = await newUser('blocked-history-a@example.com')
    const b = await newUser('blocked-history-b@example.com')
    const conversation = await startConversation(a, b.userId, 'before the block')

    await handle.db
      .collection(COLLECTIONS.blocks)
      .insertOne({ blockerId: a.userId, blockedId: b.userId })

    const response = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation._id}/messages`,
      headers: { cookie: b.cookie },
    })
    expect(response.statusCode).toBe(403)
    expect(response.json()).toMatchObject({ code: 'BLOCKED' })
  })

  describe('the free tier is limited in conversations opened, never in talking', () => {
    it('spends no quota replying, however many messages arrive', async () => {
      // The product's core promise: 5 new conversations a day, unlimited
      // replies. If replying ever charged quota, that promise is broken.
      const me = await newUser('reply-quota-me@example.com')
      const them = await newUser('reply-quota-them@example.com')

      const conversation = await startConversation(them, me.userId, 'they opened it')
      const { sendTextMessage } = await import('../modules/chat/messages')

      for (let i = 0; i < 20; i++) {
        await sendTextMessage(handle.db, them.userId, {
          conversationId: conversation._id,
          body: `inbound ${i}`,
        })
        await sendTextMessage(handle.db, me.userId, {
          conversationId: conversation._id,
          body: `reply ${i}`,
        })
      }

      const quota = await app.inject({
        method: 'GET',
        url: '/me/quota',
        headers: { cookie: me.cookie },
      })
      const initiations = quota.json<{ initiations: { limit: number; remaining: number } }>()
        .initiations
      // Untouched: this user never opened a conversation.
      expect(initiations.remaining).toBe(initiations.limit)
    })

    it('lets a free account write far more corrections than any quota would allow', async () => {
      // PLAN_LIMITS.correctionsPer24h is null on both tiers, deliberately:
      // rate-limiting corrections would shrink what a free user gives a Pro one.
      const teacher = await newUser('corrections-teacher@example.com')
      const learner = await newUser('corrections-learner@example.com')
      const conversation = await startConversation(learner, teacher.userId, 'I has a apple')

      const { sendTextMessage, sendCorrection } = await import('../modules/chat/messages')
      const target = await sendTextMessage(handle.db, learner.userId, {
        conversationId: conversation._id,
        body: 'I has a apple',
      })

      expect(PLAN_LIMITS.free.correctionsPer24h).toBeNull()
      for (let i = 0; i < 50; i++) {
        const result = await sendCorrection(handle.db, teacher.userId, {
          conversationId: conversation._id,
          targetMessageId: String(target.message._id),
          corrected: `I have an apple (${i})`,
        })
        expect(result.message.type).toBe('correction')
      }

      const quota = await app.inject({
        method: 'GET',
        url: '/me/quota',
        headers: { cookie: teacher.cookie },
      })
      const initiations = quota.json<{ initiations: { limit: number; remaining: number } }>()
        .initiations
      // Corrections are not a tracked bucket at all, so nothing moved.
      expect(initiations.remaining).toBe(initiations.limit)
    })
  })

  /**
   * Replying to, or correcting, one sentence of a longer message. What the
   * client names is shown to the other person as their own words, so the
   * server holds it against the message rather than taking it on trust.
   */
  describe('quoting or correcting part of a message', () => {
    const BODY = 'I goed to the market. It was very crowded. We buyed apples.'

    async function thread(prefix: string) {
      const learner = await newUser(`${prefix}-learner@example.com`)
      const teacher = await newUser(`${prefix}-teacher@example.com`)
      const conversation = await startConversation(learner, teacher.userId, 'hello')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const target = await sendTextMessage(handle.db, learner.userId, {
        conversationId: conversation._id,
        body: BODY,
      })
      return {
        learner,
        teacher,
        conversationId: conversation._id,
        targetId: target.message._id.toHexString(),
      }
    }

    it('quotes the chosen sentence instead of the start of the message', async () => {
      const { teacher, conversationId, targetId } = await thread('quote-part')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const reply = await sendTextMessage(handle.db, teacher.userId, {
        conversationId,
        body: 'What did you buy?',
        replyToMessageId: targetId,
        quote: 'We buyed apples.',
      })
      expect(reply.message.replyTo?.preview).toBe('We buyed apples.')
    })

    it('refuses a quote the message does not contain, and one with nothing to quote', async () => {
      const { teacher, conversationId, targetId } = await thread('quote-forged')
      const { sendTextMessage } = await import('../modules/chat/messages')
      await expect(
        sendTextMessage(handle.db, teacher.userId, {
          conversationId,
          body: 'Really?',
          replyToMessageId: targetId,
          quote: 'I hate apples.',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      await expect(
        sendTextMessage(handle.db, teacher.userId, {
          conversationId,
          body: 'Really?',
          quote: 'We buyed apples.',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })

    it('quotes the whole message, as before, when no part is named', async () => {
      const { teacher, conversationId, targetId } = await thread('quote-whole')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const reply = await sendTextMessage(handle.db, teacher.userId, {
        conversationId,
        body: 'Nice',
        replyToMessageId: targetId,
      })
      expect(reply.message.replyTo?.preview).toBe(BODY)
    })

    it('corrects one sentence, and keeps only that sentence as the original', async () => {
      const { teacher, conversationId, targetId } = await thread('correct-part')
      const { sendCorrection } = await import('../modules/chat/messages')
      const result = await sendCorrection(handle.db, teacher.userId, {
        conversationId,
        targetMessageId: targetId,
        corrected: 'I went to the market.',
        original: 'I goed to the market.',
      })
      expect(result.message.correction).toMatchObject({
        original: 'I goed to the market.',
        corrected: 'I went to the market.',
      })
    })

    it('refuses an original the message does not contain, and leaves it editable', async () => {
      const { teacher, conversationId, targetId } = await thread('correct-forged')
      const { sendCorrection } = await import('../modules/chat/messages')
      await expect(
        sendCorrection(handle.db, teacher.userId, {
          conversationId,
          targetMessageId: targetId,
          corrected: 'I went home.',
          original: 'I goed home.',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      // Refused before anything was written: a failed correction must not
      // lock the sentence against its author's edits.
      const target = await handle.db
        .collection(COLLECTIONS.messages)
        .findOne({ _id: new ObjectId(targetId) })
      expect(target?.correctedAt).toBeUndefined()
    })

    it('keeps the whole message as the original, as before, when no part is named', async () => {
      const { teacher, conversationId, targetId } = await thread('correct-whole')
      const { sendCorrection } = await import('../modules/chat/messages')
      const result = await sendCorrection(handle.db, teacher.userId, {
        conversationId,
        targetMessageId: targetId,
        corrected: 'I went to the market. It was very crowded. We bought apples.',
      })
      expect(result.message.correction?.original).toBe(BODY)
    })
  })

  describe('image, video and voice messages', () => {
    const BUCKET = 'https://cdn.example.com'
    // `messages/<conversationId>/` is the key `/messages/upload-url` really
    // mints, and the prefix the send now checks: an attachment may only name a
    // file uploaded for *this* thread.
    const image = (conversationId: string) => ({
      url: `${BUCKET}/messages/${conversationId}/a.jpg`,
      contentType: 'image/jpeg',
      sizeBytes: 1024,
      width: 800,
      height: 600,
    })
    const video = (conversationId: string) => ({
      url: `${BUCKET}/messages/${conversationId}/a.mp4`,
      contentType: 'video/mp4',
      sizeBytes: 4 * 1024 * 1024,
      durationSeconds: 30,
      width: 1280,
      height: 720,
    })

    /**
     * A conversation warmed past the media gate, because these tests are about
     * content types, ceilings and quota rather than about the gate — and a
     * fresh thread cannot carry an attachment at all. `warm: false` gives back
     * the one-message thread the gate's own tests need.
     */
    async function pair(prefix: string, { warm = true }: { warm?: boolean } = {}) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const conversation = await startConversation(a, b.userId, 'hi')
      if (warm) await warmPast(conversation._id, a.userId, b.userId)
      return { a, b, conversationId: conversation._id }
    }

    /**
     * `b` writes back until `a` may send an attachment. The gate counts what
     * `a` has *received*, so it is `b` who has to do the talking — `a`'s own
     * opener counts for nothing.
     */
    async function warmPast(conversationId: string, _aId: string, bId: string) {
      const { sendTextMessage } = await import('../modules/chat/messages')
      for (let sent = 1; sent <= MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES; sent++) {
        await sendTextMessage(handle.db, bId, { conversationId, body: `filler ${sent}` })
      }
    }

    it('sends an image and shows a label in the chat list instead of an empty line', async () => {
      const { a, conversationId } = await pair('media-image')
      const { sendMediaMessage } = await import('../modules/chat/messages')

      const result = await sendMediaMessage(
        handle.db,
        a.userId,
        { conversationId, attachments: [image(conversationId)] },
        BUCKET,
      )
      expect(result.message.type).toBe('image')
      expect(result.message.media?.url).toBe(image(conversationId).url)
      // A caption-less attachment would otherwise render as a blank row.
      expect(result.conversation.lastMessage.body).toBe('📷 Photo')
    })

    it('keeps a caption on the message rather than splitting it in two', async () => {
      const { a, conversationId } = await pair('media-caption')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      const result = await sendMediaMessage(
        handle.db,
        a.userId,
        { conversationId, attachments: [image(conversationId)], body: 'look at this' },
        BUCKET,
      )
      expect(result.message.body).toBe('look at this')
      expect(result.conversation.lastMessage.body).toBe('look at this')
    })

    it('refuses an attachment that points outside our bucket', async () => {
      // Otherwise a message can embed an arbitrary host, and the account purge
      // could never delete it.
      const { a, conversationId } = await pair('media-foreign')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          {
            conversationId,
            attachments: [{ ...image(conversationId), url: 'https://evil.example.net/x.jpg' }],
          },
          BUCKET,
        ),
      ).rejects.toThrow(/a file you uploaded/)
    })

    it("refuses an attachment uploaded for somebody else's thread", async () => {
      // In our bucket, so the bucket check passes — and still not this
      // sender's to name. The purge deletes what a thread points at, so
      // pointing at another thread's file makes its deletion someone else's
      // to trigger.
      const mine = await pair('media-otherthread-mine')
      const theirs = await pair('media-otherthread-theirs')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      await expect(
        sendMediaMessage(
          handle.db,
          mine.a.userId,
          {
            conversationId: mine.conversationId,
            attachments: [image(theirs.conversationId)],
          },
          BUCKET,
        ),
      ).rejects.toThrow(/a file you uploaded/)
    })

    it('refuses a content type we do not serve', async () => {
      const { a, conversationId } = await pair('media-mismatch')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      // The kind is no longer taken from the sender — it comes off the bytes —
      // so the mismatch that used to be expressible here is now impossible to
      // state, and what is left is a type we never agreed to host. The sign
      // route still takes a kind, and its own test covers the disagreement.
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          {
            conversationId,
            attachments: [{ ...image(conversationId), contentType: 'application/pdf' }],
          },
          BUCKET,
        ),
      ).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: /not a supported attachment type/,
      })
    })

    it('refuses an oversized attachment', async () => {
      const { a, conversationId } = await pair('media-huge')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          {
            conversationId,
            attachments: [{ ...image(conversationId), sizeBytes: MAX_IMAGE_BYTES + 1 }],
          },
          BUCKET,
        ),
      ).rejects.toMatchObject({ code: 'MEDIA_TOO_LARGE', message: /too large/ })
    })

    /**
     * The rule with no exceptions: no photo and no voice note to somebody until
     * they have sent you `MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES` messages. Not
     * a Pro feature, not a setting, not something a report has to catch after
     * the fact — the first message from a stranger cannot be a photograph, of
     * anybody, ever. And not something the stranger can talk their own way
     * past: the count is theirs to raise, not yours.
     */
    describe('view-once photos and videos', () => {
      async function sendViewOnce(
        a: SignedUpUser,
        conversationId: string,
        file: ReturnType<typeof image> | ReturnType<typeof video>,
        replay: boolean,
      ) {
        const { sendMediaMessage } = await import('../modules/chat/messages')
        const input = sendMediaMessageSchema.parse({
          conversationId,
          attachments: [file],
          viewOnce: { replay },
        })
        return sendMediaMessage(handle.db, a.userId, input, BUCKET)
      }

      function open(user: SignedUpUser, conversationId: string, messageId: string) {
        return app.inject({
          method: 'POST',
          url: `/conversations/${conversationId}/messages/${messageId}/view-once`,
          headers: { cookie: user.cookie },
        })
      }

      function screenshot(user: SignedUpUser, conversationId: string, messageId: string) {
        return app.inject({
          method: 'POST',
          url: `/conversations/${conversationId}/messages/${messageId}/view-once/screenshot`,
          headers: { cookie: user.cookie },
        })
      }

      async function history(user: SignedUpUser, conversationId: string) {
        const response = await app.inject({
          method: 'GET',
          url: `/conversations/${conversationId}/messages`,
          headers: { cookie: user.cookie },
        })
        expect(response.statusCode, response.body).toBe(200)
        return response
      }

      it('reaches neither of them as a file, and says what it is in the list', async () => {
        const { a, b, conversationId } = await pair('vo-hidden')
        const file = image(conversationId)
        const { message, conversation } = await sendViewOnce(a, conversationId, file, false)
        expect(conversation.lastMessage.body).toBe('📷 View-once photo')

        for (const user of [a, b]) {
          const response = await history(user, conversationId)
          // Anywhere in the page, not just on the row: a URL in any field is a leak.
          expect(response.body).not.toContain(file.url)
          const row = response
            .json<{
              items: { _id: string; body: string; viewOnce?: unknown; attachments?: unknown }[]
            }>()
            .items.find((item) => item._id === message._id.toHexString())
          expect(row?.attachments).toBeUndefined()
          // What an installed build that predates view-once draws instead of an empty bubble.
          expect(row?.body).toContain('update LangX')
          expect(row?.viewOnce).toEqual({ kind: 'image', replay: false, opens: 0, opensLeft: 1 })
        }
      })

      it('opens once for the recipient, then is gone — and the file stays stored', async () => {
        const { a, b, conversationId } = await pair('vo-once')
        const file = image(conversationId)
        const { message } = await sendViewOnce(a, conversationId, file, false)
        const id = message._id.toHexString()

        const first = await open(b, conversationId, id)
        expect(first.statusCode, first.body).toBe(200)
        expect(first.headers['cache-control']).toBe('no-store')
        expect(first.json()).toMatchObject({
          media: { url: file.url, contentType: 'image/jpeg', width: 800, height: 600 },
          message: { viewOnce: { opens: 1, opensLeft: 0 } },
        })

        const second = await open(b, conversationId, id)
        expect(second.statusCode).toBe(410)
        expect(second.json()).toMatchObject({ code: 'VIEW_ONCE_GONE' })

        // Hidden, not deleted: a report has to be able to look at it.
        const row = await handle.db
          .collection<Message>(COLLECTIONS.messages)
          .findOne({ _id: message._id })
        expect(row?.attachments?.[0]?.url).toBe(file.url)
        expect((await history(b, conversationId)).body).not.toContain(file.url)
      })

      it('allows exactly one replay', async () => {
        const { a, b, conversationId } = await pair('vo-replay')
        const file = video(conversationId)
        const { message, conversation } = await sendViewOnce(a, conversationId, file, true)
        expect(conversation.lastMessage.body).toBe('🎬 View-once video')
        const id = message._id.toHexString()

        const first = await open(b, conversationId, id)
        expect(first.json()).toMatchObject({
          message: {
            viewOnce: { kind: 'video', replay: true, opens: 1, opensLeft: 1, durationSeconds: 30 },
          },
        })
        expect((await open(b, conversationId, id)).statusCode).toBe(200)
        expect((await open(b, conversationId, id)).statusCode).toBe(410)
      })

      it('gives two devices one open each, never a third between them', async () => {
        const { a, b, conversationId } = await pair('vo-race')
        const { message } = await sendViewOnce(a, conversationId, image(conversationId), true)
        const id = message._id.toHexString()
        const codes = await Promise.all(
          [1, 2, 3, 4].map(async () => (await open(b, conversationId, id)).statusCode),
        )
        expect(codes.filter((code) => code === 200)).toHaveLength(2)
        expect(codes.filter((code) => code === 410)).toHaveLength(2)
      })

      it('cannot be opened by the person who sent it, or by a stranger', async () => {
        const { a, conversationId } = await pair('vo-sender')
        const stranger = await newUser('vo-sender-c@example.com')
        const { message } = await sendViewOnce(a, conversationId, image(conversationId), false)
        const id = message._id.toHexString()
        expect((await open(a, conversationId, id)).statusCode).toBe(403)
        expect((await open(stranger, conversationId, id)).statusCode).toBe(404)
      })

      it('is not a view-once door onto an ordinary photo', async () => {
        const { a, b, conversationId } = await pair('vo-ordinary')
        const { sendMediaMessage } = await import('../modules/chat/messages')
        const { message } = await sendMediaMessage(
          handle.db,
          a.userId,
          { conversationId, attachments: [image(conversationId)] },
          BUCKET,
        )
        expect((await open(b, conversationId, message._id.toHexString())).statusCode).toBe(404)
      })

      it('stays out of the media grid, the starred list, forwarding and Echo', async () => {
        const { a, b, conversationId } = await pair('vo-elsewhere')
        const file = image(conversationId)
        const { message } = await sendViewOnce(a, conversationId, file, true)
        const id = message._id.toHexString()

        const grid = await app.inject({
          method: 'GET',
          url: `/conversations/${conversationId}/media?tab=visual`,
          headers: { cookie: b.cookie },
        })
        expect(grid.statusCode, grid.body).toBe(200)
        expect(grid.json<{ items: unknown[] }>().items).toHaveLength(0)

        const { starMessage } = await import('../modules/chat/mutations')
        await starMessage(handle.db, b.userId, { conversationId, messageId: id, starred: true })
        const starred = await app.inject({
          method: 'GET',
          url: '/me/starred',
          headers: { cookie: b.cookie },
        })
        expect(starred.statusCode).toBe(200)
        expect(starred.body).toContain(id)
        expect(starred.body).not.toContain(file.url)

        const other = await newUser('vo-elsewhere-c@example.com')
        const elsewhere = await startConversation(b, other.userId, 'hello')
        const { forwardMessage } = await import('../modules/chat/messages')
        await expect(
          forwardMessage(handle.db, b.userId, {
            conversationId: elsewhere._id,
            messageId: id,
          }),
        ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })

        const { captureFromMessage } = await import('../modules/echo/cards')
        const translation = createTranslationProvider(
          loadEnv({
            NODE_ENV: 'test',
            MONGODB_URI: 'mongodb://unused',
            BETTER_AUTH_SECRET: 'a'.repeat(32),
            BETTER_AUTH_URL: 'http://localhost:4000',
          }),
        )
        await expect(
          captureFromMessage(handle.db, { translation }, b.userId, {
            conversationId,
            messageId: id,
          }),
        ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
      })

      it('tells the sender about a screenshot, once, and only after an open', async () => {
        const { a, b, conversationId } = await pair('vo-screenshot')
        const { message } = await sendViewOnce(a, conversationId, image(conversationId), true)
        const id = message._id.toHexString()

        expect((await screenshot(b, conversationId, id)).statusCode).toBe(400)
        await open(b, conversationId, id)
        const taken = await screenshot(b, conversationId, id)
        expect(taken.statusCode, taken.body).toBe(200)
        const at = taken.json<{ viewOnce: { screenshotAt?: string } }>().viewOnce.screenshotAt
        expect(at).toBeDefined()

        const again = await screenshot(b, conversationId, id)
        expect(again.json<{ viewOnce: { screenshotAt?: string } }>().viewOnce.screenshotAt).toBe(at)
        // The sender's own copy says so; the sender cannot report one.
        expect((await screenshot(a, conversationId, id)).statusCode).toBe(403)
        const seen = (await history(a, conversationId))
          .json<{ items: { _id: string; viewOnce?: { screenshotAt?: string } }[] }>()
          .items.find((item) => item._id === id)
        expect(seen?.viewOnce?.screenshotAt).toBe(at)
      })

      it('shows the operator the file a report names, after it is gone', async () => {
        const { a, b, conversationId } = await pair('vo-report')
        const file = image(conversationId)
        const { message } = await sendViewOnce(a, conversationId, file, false)
        await open(b, conversationId, message._id.toHexString())

        const report = await app.inject({
          method: 'POST',
          url: '/reports',
          headers: { cookie: b.cookie },
          payload: {
            userId: a.userId,
            reason: 'harassment',
            conversationId,
            messageId: message._id.toHexString(),
          },
        })
        expect(report.statusCode, report.body).toBeLessThan(300)
        const row = await handle.db
          .collection<{ _id: ObjectId; messageId?: ObjectId }>(COLLECTIONS.reports)
          .findOne({ messageId: message._id })
        expect(row).not.toBeNull()

        const { getReport } = await import('../modules/admin/reports')
        const detail = await getReport(handle.db, row!._id.toHexString())
        expect(detail?.message).toMatchObject({
          id: message._id.toHexString(),
          attachments: [{ url: file.url }],
          viewOnce: { replay: false, opens: 1, screenshotAt: null },
          deletedAt: null,
        })
      })
    })

    describe('attachments are locked until the other person has written to you', () => {
      async function uploadUrl(user: SignedUpUser, conversationId: string) {
        return app.inject({
          method: 'POST',
          url: '/messages/upload-url',
          headers: { cookie: user.cookie },
          payload: { conversationId, kind: 'image', contentType: 'image/jpeg' },
        })
      }

      /**
       * Whether the *gate* refused, which is the only thing these tests are
       * about. Storage is not configured in this suite, so a request that gets
       * past the gate fails later for an unrelated reason — asserting a 200
       * would be asserting that R2 credentials exist.
       */
      async function locked(user: SignedUpUser, conversationId: string) {
        const response = await uploadUrl(user, conversationId)
        return response.json<{ code?: string }>().code === 'MEDIA_LOCKED'
      }

      /**
       * The upload URL is the check that matters. The client PUTs straight to
       * the bucket and only then sends the message, so refusing at send time
       * would refuse a message pointing at a photograph already stored.
       */
      it('refuses to sign an upload URL into a brand new conversation', async () => {
        const { a, conversationId } = await pair('media-gate-new', { warm: false })
        const response = await uploadUrl(a, conversationId)
        expect(response.statusCode, response.body).toBe(409)
        expect(response.json()).toMatchObject({
          code: 'MEDIA_LOCKED',
          max: MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES,
        })
      })

      it('refuses the send itself too, for a URL signed before the gate closed', async () => {
        const { a, conversationId } = await pair('media-gate-send', { warm: false })
        const { sendMediaMessage } = await import('../modules/chat/messages')
        await expect(
          sendMediaMessage(
            handle.db,
            a.userId,
            { conversationId, attachments: [image(conversationId)] },
            BUCKET,
          ),
        ).rejects.toThrow(/unlock after/)
      })

      it('opens on the reply that reaches the threshold, not the one after', async () => {
        const { a, b, conversationId } = await pair('media-gate-open', { warm: false })
        const { sendTextMessage } = await import('../modules/chat/messages')

        for (let received = 0; received < MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES; received++) {
          expect(await locked(a, conversationId), `after ${received}`).toBe(true)
          await sendTextMessage(handle.db, b.userId, { conversationId, body: `b ${received}` })
        }

        expect(await locked(a, conversationId)).toBe(false)
      })

      /**
       * The loophole the shared count had: five messages of your own used to
       * open the gate. They open nothing now — not for you, and not for the
       * person you sent them to either.
       */
      it('does not open for somebody who only talked to themselves', async () => {
        const { a, b, conversationId } = await pair('media-gate-monologue', { warm: false })
        const { sendTextMessage } = await import('../modules/chat/messages')
        for (let sent = 1; sent <= MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES * 2; sent++) {
          await sendTextMessage(handle.db, a.userId, { conversationId, body: `a ${sent}` })
        }
        expect(await locked(a, conversationId)).toBe(true)
        // `b` has received plenty, though: the gate is per side.
        expect(await locked(b, conversationId)).toBe(false)
      })

      /**
       * The slogan is "nobody", and a paid tier would make it false. This is
       * the assertion that keeps it true.
       */
      it('applies to a paid account exactly as it does to a free one', async () => {
        const { a, conversationId } = await pair('media-gate-pro', { warm: false })
        await handle.db
          .collection<Profile>(COLLECTIONS.profiles)
          .updateOne(
            { _id: a.userId },
            { $set: { entitlement: { tier: 'pro_plus', updatedAt: new Date() } } },
          )
        expect(await locked(a, conversationId)).toBe(true)
      })

      /**
       * A conversation written before the counter existed has no
       * `messageCount`, and reading that as zero would lock a two-year-old
       * thread out of sending a photo. It is counted instead.
       */
      it('counts the messages of a conversation that predates the counter', async () => {
        const { a, b, conversationId } = await pair('media-gate-legacy', { warm: false })
        const { sendTextMessage } = await import('../modules/chat/messages')
        for (let sent = 1; sent <= MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES; sent++) {
          await sendTextMessage(handle.db, b.userId, { conversationId, body: `b ${sent}` })
        }
        await handle.db
          .collection(COLLECTIONS.conversations)
          .updateOne(
            { _id: new ObjectId(conversationId) },
            { $unset: { messageCount: '', messageCountBy: '' } },
          )

        expect(await locked(a, conversationId)).toBe(false)
        // Their own messages, counted the same way, still open nothing.
        const { conversationId: other, a: c } = await pair('media-gate-legacy-self', {
          warm: false,
        })
        await handle.db
          .collection(COLLECTIONS.conversations)
          .updateOne({ _id: new ObjectId(other) }, { $unset: { messageCountBy: '' } })
        expect(await locked(c, other)).toBe(true)
      })

      it('tells the client how many more are needed, so it can say so', async () => {
        const { a, conversationId } = await pair('media-gate-count', { warm: false })
        const page = await app.inject({
          method: 'GET',
          url: `/conversations/${conversationId}/messages`,
          headers: { cookie: a.cookie },
        })
        // The opener was theirs, so nothing has been received yet.
        expect(page.json<{ mediaLockedFor: number }>().mediaLockedFor).toBe(
          MEDIA_UNLOCKS_AFTER_RECEIVED_MESSAGES,
        )
      })
    })

    it('will not sign an upload URL for a conversation you are not in', async () => {
      // The signed URL is a capability: handing one out would let an outsider
      // write into our bucket for free.
      const { conversationId } = await pair('media-outsider')
      const outsider = await newUser('media-outsider-c@example.com')
      const response = await app.inject({
        method: 'POST',
        url: '/messages/upload-url',
        headers: { cookie: outsider.cookie },
        payload: { conversationId, kind: 'image', contentType: 'image/jpeg' },
      })
      expect(response.statusCode).toBe(404)
    })

    /*
     * Refused before the bytes. A refusal from `recordMessage` alone came after
     * the upload was claimed, and left the file in the bucket with nothing to
     * name it and no row for the sweep.
     */
    it('will not sign an upload URL, or claim a file, for a deleted account', async () => {
      const { a, b, conversationId } = await pair('media-deleted')
      await handle.db
        .collection<Profile>(COLLECTIONS.profiles)
        .updateOne({ _id: b.userId }, { $set: { deletedAt: new Date() } })

      const signing = await app.inject({
        method: 'POST',
        url: '/messages/upload-url',
        headers: { cookie: a.cookie },
        payload: { conversationId, kind: 'image', contentType: 'image/jpeg' },
      })
      expect(signing.statusCode).toBe(403)
      expect(signing.json()).toMatchObject({ code: 'RECIPIENT_DELETED' })

      // A URL signed a moment before the deletion: the sweep keeps its row.
      const { recordPendingUpload } = await import('../modules/chat/pendingUploads')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      const file = image(conversationId)
      await recordPendingUpload(handle.db, {
        url: file.url,
        key: `messages/${conversationId}/a.jpg`,
      })
      await expect(
        sendMediaMessage(handle.db, a.userId, { conversationId, attachments: [file] }, BUCKET),
      ).rejects.toMatchObject({ code: 'RECIPIENT_DELETED' })
      const pending = handle.db.collection<{ _id: string }>(COLLECTIONS.pendingUploads)
      expect(await pending.countDocuments({ _id: file.url })).toBe(1)
      // The sweep's own tests count every row in the collection.
      await pending.deleteOne({ _id: file.url })
    })

    it('sends a video and labels it in the chat list', async () => {
      const { a, conversationId } = await pair('media-video')
      const { sendMediaMessage } = await import('../modules/chat/messages')

      const result = await sendMediaMessage(
        handle.db,
        a.userId,
        { conversationId, attachments: [video(conversationId)] },
        BUCKET,
      )
      expect(result.message.type).toBe('video')
      expect(result.conversation.lastMessage.body).toBe('🎬 Video')
    })

    it('carries a gallery, and counts it in the chat list', async () => {
      const { a, conversationId } = await pair('media-gallery')
      const { sendMediaMessage } = await import('../modules/chat/messages')

      const result = await sendMediaMessage(
        handle.db,
        a.userId,
        {
          conversationId,
          attachments: [
            image(conversationId),
            { ...image(conversationId), url: `${BUCKET}/messages/${conversationId}/b.jpg` },
            video(conversationId),
          ],
        },
        BUCKET,
      )
      expect(result.message.attachments).toHaveLength(3)
      // The kind of the first file decides the type, and so the label.
      expect(result.message.type).toBe('image')
      expect(result.conversation.lastMessage.body).toBe('📷 3 photos')
      // Repeated for a build that predates the list; it shows the first file
      // rather than an empty bubble.
      expect(result.message.media?.url).toBe(image(conversationId).url)
    })

    it('stores a browser voice note as what the normaliser made of it', async () => {
      const { a, conversationId } = await pair('media-transcode')
      const { sendMediaMessage } = await import('../modules/chat/messages')

      /*
       * The real one shells out to ffmpeg and reads the bucket back, neither
       * of which belongs in this suite — what matters here is that the send
       * stores the converted attachment rather than the picked one, in both
       * the list and the field repeated beside it.
       */
      const waveform = Array.from({ length: WAVEFORM_BARS }, (_, i) => i * 2)
      const webm = {
        url: `${BUCKET}/messages/${conversationId}/a.webm`,
        contentType: 'audio/webm',
        sizeBytes: 40_000,
        durationSeconds: 7,
      }
      const result = await sendMediaMessage(
        handle.db,
        a.userId,
        { conversationId, attachments: [webm] },
        BUCKET,
        () =>
          Promise.resolve([
            {
              ...webm,
              url: `${BUCKET}/messages/${conversationId}/a.m4a`,
              contentType: 'audio/mp4',
              sizeBytes: 9_000,
              waveform,
            },
          ]),
      )

      expect(result.message.attachments?.[0]?.contentType).toBe('audio/mp4')
      expect(result.message.media?.url).toBe(`${BUCKET}/messages/${conversationId}/a.m4a`)
      // The bars ride on the attachment, so the bubble draws them from the
      // same row it plays — in the list and in the field repeated beside it.
      expect(result.message.attachments?.[0]?.waveform).toHaveLength(WAVEFORM_BARS)
      expect(result.message.media?.waveform).toEqual(waveform)
      // Still a voice note: the kind came from the bytes before the swap, and
      // AAC and Opus are both audio.
      expect(result.message.type).toBe('audio')
    })

    it('refuses a voice note sent alongside a photo', async () => {
      const { a, conversationId } = await pair('media-mixed')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      const voice = {
        url: `${BUCKET}/messages/${conversationId}/a.m4a`,
        contentType: 'audio/m4a',
        sizeBytes: 2048,
        durationSeconds: 7,
      }
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          { conversationId, attachments: [image(conversationId), voice] },
          BUCKET,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED', message: /on its own/ })
    })

    it('refuses more attachments than one message may carry', () => {
      const tooMany = Array.from({ length: MAX_ATTACHMENTS + 1 }, () => image('c1'))
      expect(() =>
        sendMediaMessageSchema.parse({ conversationId: 'c1', attachments: tooMany }),
      ).toThrow()
    })

    it('still accepts the one-attachment body an installed build sends', async () => {
      const { a, conversationId } = await pair('media-legacy')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      // Binaries in the wild emit `{ kind, media }` and cannot be updated in
      // step with the server.
      const input = sendMediaMessageSchema.parse({
        conversationId,
        kind: 'image',
        media: image(conversationId),
      })
      const result = await sendMediaMessage(handle.db, a.userId, input, BUCKET)
      expect(result.message.attachments).toEqual([image(conversationId)])
    })

    it('refuses a video longer than the ceiling', async () => {
      const { a, conversationId } = await pair('media-long')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      // Well within the schema's outer bound, which is the audio ceiling — the
      // per-kind check is the only thing that can refuse this.
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          {
            conversationId,
            attachments: [{ ...video(conversationId), durationSeconds: MAX_VIDEO_SECONDS + 1 }],
          },
          BUCKET,
        ),
      ).rejects.toMatchObject({ code: 'MEDIA_TOO_LONG', message: /longer than/ })
    })

    it('refuses a video heavier than the ceiling', async () => {
      const { a, conversationId } = await pair('media-heavy')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          {
            conversationId,
            attachments: [{ ...video(conversationId), sizeBytes: MAX_VIDEO_BYTES + 1 }],
          },
          BUCKET,
        ),
      ).rejects.toMatchObject({ code: 'MEDIA_TOO_LARGE' })
    })

    it('refuses a video that does not say how long it is', async () => {
      const { a, conversationId } = await pair('media-nodur')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      const { durationSeconds: _omitted, ...withoutDuration } = video(conversationId)
      // A ceiling that can be bypassed by omitting the field is not a ceiling.
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          { conversationId, attachments: [withoutDuration] },
          BUCKET,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED', message: /how long/ })
    })

    it('refuses a video container we cannot serve everywhere', async () => {
      const { a, conversationId } = await pair('media-webm')
      const { sendMediaMessage } = await import('../modules/chat/messages')
      // iOS has no VP8 or VP9 decoder, so a webm would be unplayable for half
      // the people it was sent to.
      await expect(
        sendMediaMessage(
          handle.db,
          a.userId,
          {
            conversationId,
            attachments: [{ ...video(conversationId), contentType: 'video/webm' }],
          },
          BUCKET,
        ),
      ).rejects.toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE' })
    })

    it('signs a video URL only for a video content type', async () => {
      const { a, conversationId } = await pair('media-signvideo')
      const wrongWay = await app.inject({
        method: 'POST',
        url: '/messages/upload-url',
        headers: { cookie: a.cookie },
        payload: { conversationId, kind: 'video', contentType: 'image/jpeg' },
      })
      expect(wrongWay.statusCode).toBe(415)

      const otherWay = await app.inject({
        method: 'POST',
        url: '/messages/upload-url',
        headers: { cookie: a.cookie },
        payload: { conversationId, kind: 'image', contentType: 'video/mp4' },
      })
      expect(otherWay.statusCode).toBe(415)
    })

    /**
     * Refused before a URL exists, not after the bytes are stored. The suite
     * has no bucket, so a size within the ceiling gets past this check and
     * fails later — the code is what tells the two apart.
     */
    it('will not sign an upload URL for a file over its ceiling', async () => {
      const { a, conversationId } = await pair('media-signsize')
      const sign = (kind: string, contentType: string, sizeBytes: number) =>
        app.inject({
          method: 'POST',
          url: '/messages/upload-url',
          headers: { cookie: a.cookie },
          payload: { conversationId, kind, contentType, sizeBytes },
        })

      const tooBig = await sign('video', 'video/mp4', MAX_VIDEO_BYTES + 1)
      expect(tooBig.statusCode).toBe(413)
      expect(tooBig.json<{ code: string }>().code).toBe('MEDIA_TOO_LARGE')

      const atCeiling = await sign('image', 'image/jpeg', MAX_IMAGE_BYTES)
      expect(atCeiling.json<{ code?: string }>().code).not.toBe('MEDIA_TOO_LARGE')
    })

    describe('uploads nobody sent', () => {
      function fakeStorage() {
        const deleted: string[] = []
        return {
          deleted,
          storage: {
            getUploadUrl: () => Promise.reject(new Error('not used')),
            putObject: () => Promise.reject(new Error('not used')),
            getObject: () => Promise.reject(new Error('not used')),
            deleteObject: (key: string) => {
              deleted.push(key)
              return Promise.resolve()
            },
            keyFromPublicUrl: () => null,
          },
        }
      }

      /**
       * The whole lifecycle: two files signed for, one sent. A day later the
       * sweep deletes the other one and leaves the sent one alone.
       */
      it('deletes what was never sent, and only that', async () => {
        const { a, conversationId } = await pair('media-unsent')
        const { recordPendingUpload, sweepUnsentUploads, UNSENT_UPLOAD_GRACE_MS } =
          await import('../modules/chat/pendingUploads')
        const { sendMediaMessage } = await import('../modules/chat/messages')

        const signedAt = new Date()
        const sent = image(conversationId)
        const sentKey = `messages/${conversationId}/a.jpg`
        const unsentKey = `messages/${conversationId}/never.jpg`
        await recordPendingUpload(handle.db, { url: sent.url, key: sentKey }, signedAt)
        await recordPendingUpload(
          handle.db,
          { url: `${BUCKET}/${unsentKey}`, key: unsentKey },
          signedAt,
        )
        await sendMediaMessage(handle.db, a.userId, { conversationId, attachments: [sent] }, BUCKET)

        const { deleted, storage } = fakeStorage()
        // Inside the grace period nothing goes, sent or not.
        expect(await sweepUnsentUploads(handle.db, storage, { now: signedAt })).toEqual({
          deleted: 0,
        })

        const later = new Date(signedAt.getTime() + UNSENT_UPLOAD_GRACE_MS + 1000)
        expect(await sweepUnsentUploads(handle.db, storage, { now: later })).toEqual({
          deleted: 1,
        })
        expect(deleted).toEqual([unsentKey])

        // And the row went with the file, so the next tick has nothing to do.
        expect(await sweepUnsentUploads(handle.db, storage, { now: later })).toEqual({
          deleted: 0,
        })
      })

      it('keeps the row when the bucket would not delete, so the next tick retries', async () => {
        const { conversationId } = await pair('media-unsent-retry')
        const { recordPendingUpload, sweepUnsentUploads, UNSENT_UPLOAD_GRACE_MS } =
          await import('../modules/chat/pendingUploads')
        const key = `messages/${conversationId}/stuck.jpg`
        const signedAt = new Date()
        await recordPendingUpload(handle.db, { url: `${BUCKET}/${key}`, key }, signedAt)
        const later = new Date(signedAt.getTime() + UNSENT_UPLOAD_GRACE_MS + 1000)

        const { storage } = fakeStorage()
        const failing = { ...storage, deleteObject: () => Promise.reject(new Error('B2 down')) }
        expect(await sweepUnsentUploads(handle.db, failing, { now: later })).toEqual({ deleted: 0 })

        const { deleted, storage: working } = fakeStorage()
        await sweepUnsentUploads(handle.db, working, { now: later })
        expect(deleted).toContain(key)
      })
    })

    it('quotes a caption-less video with its label rather than an empty line', async () => {
      const { a, b, conversationId } = await pair('media-replyvideo')
      const { sendMediaMessage, sendTextMessage } = await import('../modules/chat/messages')
      const sent = await sendMediaMessage(
        handle.db,
        a.userId,
        { conversationId, attachments: [video(conversationId)] },
        BUCKET,
      )
      const reply = await sendTextMessage(handle.db, b.userId, {
        conversationId,
        body: 'nice',
        replyToMessageId: sent.message._id.toHexString(),
      })
      expect(reply.message.replyTo?.preview).toBe('🎬 Video')
    })

    it('charges the media quota, which text and corrections do not', async () => {
      const { a, conversationId } = await pair('media-quota')
      const { sendMediaMessage, sendTextMessage } = await import('../modules/chat/messages')
      const { consumeQuota } = await import('../lib/quota')

      await sendTextMessage(handle.db, a.userId, { conversationId, body: 'free of charge' })
      await sendMediaMessage(
        handle.db,
        a.userId,
        { conversationId, attachments: [image(conversationId)] },
        BUCKET,
      )
      // The send path itself does not spend it — the socket handler does, so
      // spend one here and check the bucket is the media one.
      await consumeQuota(handle.db, a.userId, 'free', 'media')

      const profile = await handle.db
        .collection<Profile>(COLLECTIONS.profiles)
        .findOne({ _id: a.userId })
      expect(profile?.quota.media).toHaveLength(1)
      expect(profile?.quota.initiations).toHaveLength(1) // just the conversation they opened
    })

    describe('GET /conversations/:id/media', () => {
      const audio = (conversationId: string) => ({
        url: `${BUCKET}/messages/${conversationId}/a.m4a`,
        contentType: 'audio/m4a',
        sizeBytes: 64 * 1024,
        durationSeconds: 12,
      })

      /** One thread with a photo, then a video, then a voice note. */
      async function withMedia(prefix: string) {
        const fixture = await pair(prefix)
        const { sendMediaMessage } = await import('../modules/chat/messages')
        const send = async (attachment: ReturnType<typeof image | typeof video | typeof audio>) => {
          const { message } = await sendMediaMessage(
            handle.db,
            fixture.a.userId,
            { conversationId: fixture.conversationId, attachments: [attachment] },
            BUCKET,
          )
          return message._id.toHexString()
        }
        const imageId = await send(image(fixture.conversationId))
        const videoId = await send(video(fixture.conversationId))
        const audioId = await send(audio(fixture.conversationId))
        return { ...fixture, imageId, videoId, audioId }
      }

      /** Annotated rather than inferred: `inject().json()` is `any`. */
      interface MediaBody {
        items: { _id: string; type: string }[]
        nextCursor: string | null
      }

      async function media(
        user: { cookie: string },
        conversationId: string,
        query = 'tab=visual',
      ): Promise<{ statusCode: number; body: MediaBody }> {
        const response = await app.inject({
          method: 'GET',
          url: `/conversations/${conversationId}/media?${query}`,
          headers: { cookie: user.cookie },
        })
        const body: MediaBody = response.json()
        return { statusCode: response.statusCode, body }
      }

      it('puts photos and videos in one tab and leaves the voice note out', async () => {
        const { a, conversationId, imageId, videoId } = await withMedia('media-tab-visual')

        const { statusCode, body } = await media(a, conversationId)
        expect(statusCode).toBe(200)
        // Newest first: the video was sent after the photo.
        expect(body.items.map((m) => m._id)).toEqual([videoId, imageId])
        expect(body.nextCursor).toBeNull()
      })

      it('puts the voice note in its own tab and nothing else', async () => {
        const { a, conversationId, audioId } = await withMedia('media-tab-audio')

        const { body } = await media(a, conversationId, 'tab=audio')
        expect(body.items.map((m) => m._id)).toEqual([audioId])
      })

      /**
       * A tombstone holds its place in the thread and must not hold one in the
       * grid, where it would be a blank square. Asserted on the `_id` rather
       * than on the attachments: withdrawing unsets those anyway, so an
       * emptied row would pass a check that only looked at what it carries.
       */
      it('leaves a withdrawn message out of both tabs', async () => {
        const { a, conversationId, imageId, videoId } = await withMedia('media-withdrawn')
        const { deleteMessage } = await import('../modules/chat/mutations')
        await deleteMessage(handle.db, a.userId, {
          conversationId,
          messageId: imageId,
          scope: 'everyone',
        })

        const { body } = await media(a, conversationId)
        expect(body.items.map((m) => m._id)).toEqual([videoId])
      })

      /** "Delete for me" is one-sided, so the grid has to be one-sided too. */
      it('hides a message from the reader who hid it and from nobody else', async () => {
        const { a, b, conversationId, imageId, videoId } = await withMedia('media-hidden')
        const { deleteMessage } = await import('../modules/chat/mutations')
        await deleteMessage(handle.db, b.userId, {
          conversationId,
          messageId: imageId,
          scope: 'me',
        })

        const hidden = await media(b, conversationId)
        expect(hidden.body.items.map((m) => m._id)).toEqual([videoId])

        const untouched = await media(a, conversationId)
        expect(untouched.body.items.map((m) => m._id)).toEqual([videoId, imageId])
      })

      it('tells a stranger nothing, with the same 404 as a missing thread', async () => {
        const { conversationId } = await withMedia('media-stranger')
        const outsider = await newUser('media-outsider@example.com')

        const { statusCode, body } = await media(outsider, conversationId)
        expect(statusCode).toBe(404)
        expect(JSON.stringify(body)).not.toContain(conversationId)
      })

      /**
       * The gate is `assertConversationAccess`, which re-checks blocks on
       * every call — not a participancy test that would keep serving a thread
       * after one of them blocked the other.
       */
      it('refuses a thread with someone who has blocked the reader', async () => {
        const { a, b, conversationId } = await withMedia('media-blocked')
        const { blockUser } = await import('../modules/moderation/blocks')
        await blockUser(handle.db, b.userId, a.userId)

        const { statusCode } = await media(a, conversationId)
        expect(statusCode).toBe(403)
      })

      it('pages with a cursor without repeating or dropping a tile', async () => {
        const fixture = await pair('media-paging')
        const { sendMediaMessage } = await import('../modules/chat/messages')
        const wanted: string[] = []
        for (let n = 0; n < 5; n++) {
          const { message } = await sendMediaMessage(
            handle.db,
            fixture.a.userId,
            {
              conversationId: fixture.conversationId,
              attachments: [
                {
                  ...image(fixture.conversationId),
                  url: `${BUCKET}/messages/${fixture.conversationId}/page-${n}.jpg`,
                },
              ],
            },
            BUCKET,
          )
          wanted.push(message._id.toHexString())
        }

        const seen: string[] = []
        let cursor: string | null = null
        for (let guard = 0; guard < 10; guard++) {
          const query = `tab=visual&limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
          const { body } = await media(fixture.a, fixture.conversationId, query)
          seen.push(...body.items.map((m) => m._id))
          cursor = body.nextCursor
          if (!cursor) break
        }

        expect(seen).toHaveLength(wanted.length)
        // A set, so a cursor that overlapped would fail here rather than pass
        // on the count alone.
        expect(new Set(seen).size).toBe(wanted.length)
        expect([...seen].sort()).toEqual([...wanted].sort())
      })

      it('answers a cursor it did not mint with a 400, not a 500', async () => {
        const { a, conversationId } = await withMedia('media-bad-cursor')

        const { statusCode } = await media(a, conversationId, 'tab=visual&cursor=nonsense')
        expect(statusCode).toBe(400)
      })

      /**
       * Keeps the reasoning on `conversation_type_created` honest: the comment
       * there claims the placement of `type` buys a bounded scan and that
       * neither tab sorts in memory. Precedent for asserting a plan in a test
       * is `discovery.test.ts`.
       */
      it('serves both tabs from the media index, without a blocking sort', async () => {
        const { conversationId, a } = await withMedia('media-explain')

        for (const type of [{ $in: ['image', 'video'] }, 'audio']) {
          const plan = await handle.db
            .collection(COLLECTIONS.messages)
            .find({
              conversationId: new ObjectId(conversationId),
              type,
              deletedAt: { $exists: false },
              hiddenFor: { $ne: a.userId },
            })
            .sort({ createdAt: -1, _id: -1 })
            .explain('queryPlanner')
          /*
           * The *winning* plan only. `queryPlanner` also carries
           * `rejectedPlans`, and one of those legitimately is a collection
           * scan — asserting over the whole object passes when run alone and
           * fails the moment the planner has a second candidate to reject.
           */
          const { queryPlanner } = plan as { queryPlanner: { winningPlan: unknown } }
          const shape = JSON.stringify(queryPlanner.winningPlan)
          expect(shape).toContain('conversation_type_created')
          expect(shape).not.toContain('COLLSCAN')
          expect(shape).not.toContain('"stage":"SORT"')
        }
      })
    })
  })

  describe('GET /conversations/:id/search', () => {
    async function pair(prefix: string) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const conversationId = (await startConversation(a, b.userId, 'hey'))._id
      return { a, b, conversationId }
    }

    async function say(from: { userId: string }, conversationId: string, body: string) {
      const { sendTextMessage } = await import('../modules/chat/messages')
      const { message } = await sendTextMessage(handle.db, from.userId, { conversationId, body })
      return message._id.toHexString()
    }

    /** Annotated rather than inferred: `inject().json()` is `any`. */
    interface SearchBody {
      items: { _id: string; body: string }[]
      nextCursor: string | null
    }

    async function search(
      user: { cookie: string },
      conversationId: string,
      q: string,
      cursor?: string,
    ): Promise<{ statusCode: number; body: SearchBody }> {
      const response = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/search?q=${encodeURIComponent(q)}${
          cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
        }`,
        headers: { cookie: user.cookie },
      })
      const body: SearchBody = response.json()
      return { statusCode: response.statusCode, body }
    }

    it('finds a word in any case, newest first, and nothing else', async () => {
      const { a, b, conversationId } = await pair('search-basic')
      const older = await say(a, conversationId, 'Shall we meet in Berlin?')
      await say(b, conversationId, 'Sounds good')
      const newer = await say(b, conversationId, 'BERLIN it is')

      const { statusCode, body } = await search(a, conversationId, 'berlin')
      expect(statusCode).toBe(200)
      expect(body.items.map((m) => m._id)).toEqual([newer, older])
      expect(body.nextCursor).toBeNull()
    })

    it('tells a stranger nothing, with the same 404 as a missing thread', async () => {
      const { a, conversationId } = await pair('search-stranger')
      await say(a, conversationId, 'a secret plan')
      const outsider = await newUser('search-outsider@example.com')

      const { statusCode, body } = await search(outsider, conversationId, 'secret')
      expect(statusCode).toBe(404)
      expect(JSON.stringify(body)).not.toContain('secret plan')
    })

    it('leaves out a withdrawn message, and one the reader hid only for the reader', async () => {
      const { a, b, conversationId } = await pair('search-hidden')
      const withdrawn = await say(a, conversationId, 'coffee at nine')
      const hidden = await say(a, conversationId, 'coffee at ten')
      const kept = await say(a, conversationId, 'coffee at eleven')
      const { deleteMessage } = await import('../modules/chat/mutations')
      await deleteMessage(handle.db, a.userId, {
        conversationId,
        messageId: withdrawn,
        scope: 'everyone',
      })
      await deleteMessage(handle.db, b.userId, { conversationId, messageId: hidden, scope: 'me' })

      const forB = await search(b, conversationId, 'coffee')
      expect(forB.body.items.map((m) => m._id)).toEqual([kept])

      // "Delete for me" is one-sided, so the search has to be too.
      const forA = await search(a, conversationId, 'coffee')
      expect(forA.body.items.map((m) => m._id)).toEqual([kept, hidden])
    })

    /**
     * The term is matched as the characters typed. Unescaped, `a.c` would
     * also find "abc", and a nested quantifier would be a pattern the server
     * spends its whole time budget on.
     */
    it('treats regex metacharacters as the characters themselves', async () => {
      const { a, conversationId } = await pair('search-escape')
      const literal = await say(a, conversationId, 'the file is a.c, not abc')
      await say(a, conversationId, 'abc only')
      const brackets = await say(a, conversationId, 'costs $5 (roughly) [maybe]')

      const dot = await search(a, conversationId, 'a.c')
      expect(dot.body.items.map((m) => m._id)).toEqual([literal])

      const meta = await search(a, conversationId, '(roughly) [maybe]')
      expect(meta.body.items.map((m) => m._id)).toEqual([brackets])

      const evil = await search(a, conversationId, '(a+)+$')
      expect(evil.statusCode).toBe(200)
      expect(evil.body.items).toEqual([])
    })

    it('refuses a term too short to mean anything', async () => {
      const { a, conversationId } = await pair('search-short')
      const { statusCode } = await search(a, conversationId, ' x ')
      expect(statusCode).toBe(400)
    })

    it('pages with a cursor without repeating or dropping a hit', async () => {
      const { a, b, conversationId } = await pair('search-paging')
      const wanted: string[] = []
      for (let n = 0; n < CONVERSATION_SEARCH_PAGE_SIZE + 3; n++) {
        wanted.push(await say(n % 2 ? a : b, conversationId, `needle ${n}`))
        // Noise between the hits, so a page is not simply the last N rows.
        await say(a, conversationId, 'hay')
      }

      const first = await search(a, conversationId, 'needle')
      expect(first.body.items).toHaveLength(CONVERSATION_SEARCH_PAGE_SIZE)
      expect(first.body.nextCursor).not.toBeNull()

      const second = await search(a, conversationId, 'needle', first.body.nextCursor ?? '')
      expect(second.body.nextCursor).toBeNull()

      const seen = [...first.body.items, ...second.body.items].map((m) => m._id)
      expect(seen).toEqual([...wanted].reverse())
    })

    it('answers a cursor it did not mint with a 400, not a 500', async () => {
      const { a, conversationId } = await pair('search-bad-cursor')
      const { statusCode } = await search(a, conversationId, 'hey', 'nonsense')
      expect(statusCode).toBe(400)
    })

    /**
     * Keeps the claim in `searchConversation` honest: the regex cannot use an
     * index, but the scan it runs over must still be one thread's keys walked
     * in order — never the collection, and never a sort in memory.
     */
    it('walks one thread through its index, without a blocking sort', async () => {
      const { a, conversationId } = await pair('search-explain')
      const plan = await handle.db
        .collection(COLLECTIONS.messages)
        .find({
          conversationId: new ObjectId(conversationId),
          deletedAt: { $exists: false },
          hiddenFor: { $ne: a.userId },
          body: { $regex: 'hey', $options: 'i' },
        })
        .sort({ createdAt: -1, _id: -1 })
        .explain('queryPlanner')
      // The winning plan only, for the reason the media test spells out.
      const { queryPlanner } = plan as { queryPlanner: { winningPlan: unknown } }
      const shape = JSON.stringify(queryPlanner.winningPlan)
      expect(shape).toContain('conversation_created_id')
      expect(shape).not.toContain('COLLSCAN')
      expect(shape).not.toContain('"stage":"SORT"')
    })
  })

  describe('replies and the around window', () => {
    async function thread(prefix: string, count: number) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const { _id: conversationId } = await startConversation(a, b.userId, 'opening')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const ids: string[] = []
      for (let i = 1; i <= count; i++) {
        const sender = i % 2 === 0 ? b : a
        const { message } = await sendTextMessage(handle.db, sender.userId, {
          conversationId,
          body: `m${i}`,
        })
        ids.push(message._id.toHexString())
      }
      return { a, b, conversationId, ids }
    }

    it('snapshots the quoted message rather than joining to it', async () => {
      const { a, b, conversationId, ids } = await thread('reply-snap', 2)
      const { sendTextMessage } = await import('../modules/chat/messages')

      const { message } = await sendTextMessage(handle.db, b.userId, {
        conversationId,
        body: 'answering that',
        replyToMessageId: ids[0],
      })

      expect(message.replyTo?.messageId.toHexString()).toBe(ids[0])
      expect(message.replyTo?.senderId).toBe(a.userId)
      expect(message.replyTo?.preview).toBe('m1')
    })

    /** The reason it is a snapshot: the quote has to outlive its target. */
    it('keeps the quote readable after the target is blanked', async () => {
      const { b, conversationId, ids } = await thread('reply-outlive', 1)
      const { sendTextMessage } = await import('../modules/chat/messages')
      const { message } = await sendTextMessage(handle.db, b.userId, {
        conversationId,
        body: 'answering',
        replyToMessageId: ids[0],
      })

      const targetId = message.replyTo?.messageId
      if (!targetId) throw new Error('the reply carried no snapshot to begin with')
      await handle.db
        .collection(COLLECTIONS.messages)
        .updateOne({ _id: targetId }, { $set: { body: '' } })

      const stored = await handle.db
        .collection<{ replyTo?: { preview: string } }>(COLLECTIONS.messages)
        .findOne({ _id: message._id })
      expect(stored?.replyTo?.preview).toBe('m1')
    })

    it('refuses a reply target from another conversation', async () => {
      const first = await thread('reply-cross-1', 1)
      const second = await thread('reply-cross-2', 1)
      const { sendTextMessage } = await import('../modules/chat/messages')

      await expect(
        sendTextMessage(handle.db, second.a.userId, {
          conversationId: second.conversationId,
          body: 'wrong thread',
          replyToMessageId: first.ids[0],
        }),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    })

    it('centres the window on the anchor and offers a cursor both ways', async () => {
      const { a, conversationId, ids } = await thread('around-centre', 40)
      const anchor = ids[20]

      const response = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages?around=${anchor}&limit=10`,
        headers: { cookie: a.cookie },
      })
      expect(response.statusCode, response.body).toBe(200)
      const body = response.json<{
        items: { _id: string; body: string }[]
        nextCursor: string | null
        prevCursor: string | null
        anchorId: string
      }>()

      expect(body.anchorId).toBe(anchor)
      expect(body.items.map((m) => m._id)).toContain(anchor)
      // Older on one side, newer on the other, oldest-first on the wire.
      const at = body.items.findIndex((m) => m._id === anchor)
      expect(at).toBeGreaterThan(0)
      expect(at).toBeLessThan(body.items.length - 1)
      expect(body.nextCursor).not.toBeNull()
      expect(body.prevCursor).not.toBeNull()
    })

    it('walks forwards to the tail with after, and says when it gets there', async () => {
      const { a, conversationId, ids } = await thread('around-forward', 12)

      const start = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages?around=${ids[0]}&limit=4`,
        headers: { cookie: a.cookie },
      })
      let body = start.json<{
        items: { body: string }[]
        prevCursor: string | null
      }>()

      const seen = body.items.map((m) => m.body)
      let guard = 0
      while (body.prevCursor && guard++ < 10) {
        const next = await app.inject({
          method: 'GET',
          url: `/conversations/${conversationId}/messages?after=${encodeURIComponent(body.prevCursor)}&limit=4`,
          headers: { cookie: a.cookie },
        })
        expect(next.statusCode, next.body).toBe(200)
        body = next.json<{ items: { body: string }[]; prevCursor: string | null }>()
        seen.push(...body.items.map((m) => m.body))
      }

      // A null prevCursor is the claim that this page reaches the live tail,
      // which is what a client trusts before splicing a new message into it.
      expect(body.prevCursor).toBeNull()
      expect(seen).toContain('m12')
      expect(new Set(seen).size).toBe(seen.length)
    })

    it('reports no newer page on the default page, which is already the tail', async () => {
      const { a, conversationId } = await thread('around-tail', 3)
      const response = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
      })
      expect(response.json<{ prevCursor: string | null }>().prevCursor).toBeNull()
    })

    it('refuses around together with cursor', async () => {
      const { a, conversationId, ids } = await thread('around-both', 2)
      const response = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages?around=${ids[0]}&cursor=anything`,
        headers: { cookie: a.cookie },
      })
      expect(response.statusCode).toBe(400)
    })

    it('404s an anchor that is not in this conversation', async () => {
      const first = await thread('around-foreign-1', 1)
      const second = await thread('around-foreign-2', 1)
      const response = await app.inject({
        method: 'GET',
        url: `/conversations/${second.conversationId}/messages?around=${first.ids[0]}`,
        headers: { cookie: second.a.cookie },
      })
      expect(response.statusCode).toBe(404)
    })
  })

  describe('reactions and deletion', () => {
    async function pair(prefix: string) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const { _id: conversationId } = await startConversation(a, b.userId, 'opening')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const { message } = await sendTextMessage(handle.db, a.userId, {
        conversationId,
        body: 'the message',
      })
      return { a, b, conversationId, messageId: message._id.toHexString(), message }
    }

    it('moves a reaction rather than stacking them, and clears on a repeat', async () => {
      const { b, conversationId, messageId } = await pair('react-toggle')
      const { reactToMessage } = await import('../modules/chat/mutations')

      const first = await reactToMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        emoji: '👍',
      })
      expect(first.message.reactions?.['👍']).toEqual([b.userId])

      const moved = await reactToMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        emoji: '🔥',
      })
      // Nobody is left on it, so the emoji goes rather than staying as `[]`.
      expect(moved.message.reactions?.['👍']).toBeUndefined()
      expect(moved.message.reactions?.['🔥']).toEqual([b.userId])

      const cleared = await reactToMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        emoji: '🔥',
      })
      expect(cleared.message.reactions?.['🔥']).toBeUndefined()
    })

    /** The picker offers the whole keyboard, not only the strip. */
    it('stores any single emoji, beside the other person on the same one', async () => {
      const { a, b, conversationId, messageId } = await pair('react-any')
      const { reactToMessage } = await import('../modules/chat/mutations')

      await reactToMessage(handle.db, a.userId, { conversationId, messageId, emoji: '🦄' })
      const both = await reactToMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        emoji: '🦄',
      })
      expect(both.message.reactions?.['🦄']).toEqual([a.userId, b.userId])

      const moved = await reactToMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        emoji: '👩🏻‍❤️‍💋‍👨🏼',
      })
      expect(moved.message.reactions).toEqual({
        '🦄': [a.userId],
        '👩🏻‍❤️‍💋‍👨🏼': [b.userId],
      })
    })

    /** One tap must never be a payout, or the emoji strip becomes a farm. */
    it('pays nothing for a reaction', async () => {
      const { b, conversationId, messageId } = await pair('react-free')
      const { reactToMessage } = await import('../modules/chat/mutations')

      const before = await handle.db
        .collection(COLLECTIONS.tokenLedger)
        .countDocuments({ userId: b.userId })
      await reactToMessage(handle.db, b.userId, { conversationId, messageId, emoji: '❤️' })
      const after = await handle.db
        .collection(COLLECTIONS.tokenLedger)
        .countDocuments({ userId: b.userId })

      expect(after).toBe(before)
    })

    it('hides a message for the person who hid it and nobody else', async () => {
      const { a, b, conversationId, messageId } = await pair('delete-mine')
      const { deleteMessage } = await import('../modules/chat/mutations')

      const result = await deleteMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        scope: 'me',
      })
      expect(result.audience).toBe('actor')

      const forThem = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: b.cookie },
      })
      const forSender = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
      })

      const theirs = forThem.json<{ items: { _id: string; hidden?: boolean }[] }>().items
      const senders = forSender.json<{ items: { _id: string; hidden?: boolean }[] }>().items
      expect(theirs.find((m) => m._id === messageId)?.hidden).toBe(true)
      expect(senders.find((m) => m._id === messageId)?.hidden).toBeUndefined()
    })

    it('refuses to withdraw a message you did not send', async () => {
      const { b, conversationId, messageId } = await pair('delete-not-mine')
      const { deleteMessage } = await import('../modules/chat/mutations')

      await expect(
        deleteMessage(handle.db, b.userId, { conversationId, messageId, scope: 'everyone' }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })

    it('refuses to withdraw a message older than the window', async () => {
      const { a, conversationId, messageId, message } = await pair('delete-stale')
      const { deleteMessage } = await import('../modules/chat/mutations')

      const longAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
      await handle.db
        .collection(COLLECTIONS.messages)
        .updateOne({ _id: message._id }, { $set: { createdAt: longAgo } })

      await expect(
        deleteMessage(handle.db, a.userId, { conversationId, messageId, scope: 'everyone' }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })

    it('empties the message, the chat-list preview and the unread count', async () => {
      const { a, b, conversationId, messageId } = await pair('delete-everyone')
      const { deleteMessage } = await import('../modules/chat/mutations')

      const before = await handle.db
        .collection<{ unread: Record<string, number> }>(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(conversationId) })
      expect(before?.unread[b.userId]).toBeGreaterThan(0)

      await deleteMessage(handle.db, a.userId, { conversationId, messageId, scope: 'everyone' })

      const after = await handle.db
        .collection<{
          unread: Record<string, number>
          lastMessage: { body: string; deleted?: boolean }
        }>(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(conversationId) })
      expect(after?.lastMessage.body).toBe('')
      expect(after?.lastMessage.deleted).toBe(true)
      expect(after?.unread[b.userId]).toBe((before?.unread[b.userId] ?? 1) - 1)

      const page = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: b.cookie },
      })
      const row = page
        .json<{ items: { _id: string; body: string; deleted?: boolean }[] }>()
        .items.find((m) => m._id === messageId)
      // The row stays: it is half of someone else's thread.
      expect(row?.deleted).toBe(true)
      expect(row?.body).toBe('')
    })

    /** Two devices pressing delete at once must not decrement unread twice. */
    it('is idempotent, so a second withdrawal changes nothing', async () => {
      const { a, b, conversationId, messageId } = await pair('delete-twice')
      const { deleteMessage } = await import('../modules/chat/mutations')

      await deleteMessage(handle.db, a.userId, { conversationId, messageId, scope: 'everyone' })
      const once = await handle.db
        .collection<{ unread: Record<string, number> }>(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(conversationId) })

      await deleteMessage(handle.db, a.userId, { conversationId, messageId, scope: 'everyone' })
      const twice = await handle.db
        .collection<{ unread: Record<string, number> }>(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(conversationId) })

      expect(twice?.unread[b.userId]).toBe(once?.unread[b.userId])
    })

    /**
     * A newer message wins the race by making the `lastMessage` filter stop
     * matching — no transaction, and no read-modify-write to lose.
     */
    it('leaves the chat-list preview alone when a newer message arrived first', async () => {
      const { a, conversationId, messageId } = await pair('delete-raced')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const { deleteMessage } = await import('../modules/chat/mutations')

      await sendTextMessage(handle.db, a.userId, { conversationId, body: 'came after' })
      await deleteMessage(handle.db, a.userId, { conversationId, messageId, scope: 'everyone' })

      const conversation = await handle.db
        .collection<{ lastMessage: { body: string } }>(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(conversationId) })
      expect(conversation?.lastMessage.body).toBe('came after')
    })

    it('404s a message id from another conversation', async () => {
      const first = await pair('mutate-foreign-1')
      const second = await pair('mutate-foreign-2')
      const { reactToMessage } = await import('../modules/chat/mutations')

      await expect(
        reactToMessage(handle.db, second.a.userId, {
          conversationId: second.conversationId,
          messageId: first.messageId,
          emoji: '👍',
        }),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    })
  })

  describe('editing, starring and pinning', () => {
    async function pair(prefix: string, body = 'the original sentence') {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const { _id: conversationId } = await startConversation(a, b.userId, 'opening')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const { message } = await sendTextMessage(handle.db, a.userId, { conversationId, body })
      return { a, b, conversationId, message, messageId: message._id.toHexString() }
    }

    it('rewrites the message and the chat-list preview together', async () => {
      const { a, conversationId, messageId } = await pair('edit-basic')
      const { editMessage } = await import('../modules/chat/mutations')

      const { message } = await editMessage(handle.db, a.userId, {
        conversationId,
        messageId,
        body: 'the corrected sentence',
      })
      expect(message.body).toBe('the corrected sentence')
      expect(message.editedAt).toBeInstanceOf(Date)

      const conversation = await handle.db
        .collection<{ lastMessage: { body: string } }>(COLLECTIONS.conversations)
        .findOne({ _id: new ObjectId(conversationId) })
      expect(conversation?.lastMessage.body).toBe('the corrected sentence')
    })

    it('refuses to edit someone else message', async () => {
      const { b, conversationId, messageId } = await pair('edit-not-mine')
      const { editMessage } = await import('../modules/chat/mutations')

      await expect(
        editMessage(handle.db, b.userId, { conversationId, messageId, body: 'not yours' }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })

    it('refuses to edit one past the window', async () => {
      const { a, conversationId, messageId, message } = await pair('edit-stale')
      const { editMessage } = await import('../modules/chat/mutations')

      await handle.db
        .collection(COLLECTIONS.messages)
        .updateOne(
          { _id: message._id },
          { $set: { createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) } },
        )

      await expect(
        editMessage(handle.db, a.userId, { conversationId, messageId, body: 'too late' }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })

    /**
     * The lock that keeps `correction.original` honest. Editing a sentence
     * someone has already corrected would leave their correction quoting
     * something that exists nowhere.
     */
    it('locks a message once the other person has corrected it', async () => {
      const { a, b, conversationId, messageId } = await pair('edit-corrected', 'I has a book')
      const { sendCorrection } = await import('../modules/chat/messages')
      const { editMessage } = await import('../modules/chat/mutations')

      await sendCorrection(handle.db, b.userId, {
        conversationId,
        targetMessageId: messageId,
        corrected: 'I have a book',
      })

      // The stamp is on the target, so the client can grey the row out too.
      const page = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
      })
      const target = page
        .json<{ items: { _id: string; corrected?: boolean }[] }>()
        .items.find((m) => m._id === messageId)
      expect(target?.corrected).toBe(true)

      await expect(
        editMessage(handle.db, a.userId, { conversationId, messageId, body: 'I have a book' }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })

    it('keeps a star to the person who set it', async () => {
      const { a, b, conversationId, messageId } = await pair('star-private')
      const { starMessage } = await import('../modules/chat/mutations')

      const result = await starMessage(handle.db, b.userId, {
        conversationId,
        messageId,
        starred: true,
      })
      expect(result.audience).toBe('actor')

      const forStarrer = await app.inject({
        method: 'GET',
        url: '/me/starred',
        headers: { cookie: b.cookie },
      })
      const forSender = await app.inject({
        method: 'GET',
        url: '/me/starred',
        headers: { cookie: a.cookie },
      })
      expect(forStarrer.json<{ items: { _id: string }[] }>().items.map((m) => m._id)).toEqual([
        messageId,
      ])
      expect(forSender.json<{ items: unknown[] }>().items).toEqual([])

      // And the flag is per viewer, not a list of who starred it.
      const thread = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
      })
      const row = thread
        .json<{ items: { _id: string; starred?: boolean }[] }>()
        .items.find((m) => m._id === messageId)
      expect(row?.starred).toBeUndefined()
      expect(thread.body).not.toContain('starredBy')
    })

    it('unstars, and drops it off the list', async () => {
      const { b, conversationId, messageId } = await pair('star-toggle')
      const { starMessage } = await import('../modules/chat/mutations')

      await starMessage(handle.db, b.userId, { conversationId, messageId, starred: true })
      await starMessage(handle.db, b.userId, { conversationId, messageId, starred: false })

      const list = await app.inject({
        method: 'GET',
        url: '/me/starred',
        headers: { cookie: b.cookie },
      })
      expect(list.json<{ items: unknown[] }>().items).toEqual([])
    })

    /**
     * The star points at the message; it does not copy it. So it may only
     * outlive what the reader can still see — and hiding a message never
     * unstars it, by either route: "delete for me" on the one message, or
     * deleting the thread it is in.
     */
    it('leaves out a message the reader has hidden', async () => {
      const { b, conversationId, messageId } = await pair('star-hidden')
      const { deleteMessage, starMessage } = await import('../modules/chat/mutations')

      await starMessage(handle.db, b.userId, { conversationId, messageId, starred: true })
      await deleteMessage(handle.db, b.userId, { conversationId, messageId, scope: 'me' })

      const list = await app.inject({
        method: 'GET',
        url: '/me/starred',
        headers: { cookie: b.cookie },
      })
      expect(list.json<{ items: unknown[] }>().items).toEqual([])
    })

    it('leaves out one whose whole thread the reader deleted', async () => {
      const { a, b, conversationId, messageId } = await pair('star-thread-deleted')
      const { starMessage } = await import('../modules/chat/mutations')

      await starMessage(handle.db, b.userId, { conversationId, messageId, starred: true })

      const deleted = await app.inject({
        method: 'DELETE',
        url: `/conversations/${conversationId}`,
        headers: { cookie: b.cookie },
      })
      expect(deleted.statusCode, deleted.body).toBe(204)

      const list = await app.inject({
        method: 'GET',
        url: '/me/starred',
        headers: { cookie: b.cookie },
      })
      expect(list.json<{ items: unknown[] }>().items).toEqual([])

      // The other side deleted nothing, so their own star is untouched.
      await starMessage(handle.db, a.userId, { conversationId, messageId, starred: true })
      const theirs = await app.inject({
        method: 'GET',
        url: '/me/starred',
        headers: { cookie: a.cookie },
      })
      expect(theirs.json<{ items: { _id: string }[] }>().items.map((m) => m._id)).toEqual([
        messageId,
      ])
    })

    it('pins one message at a time, and either person can change it', async () => {
      const { a, b, conversationId, messageId } = await pair('pin-one')
      const { sendTextMessage } = await import('../modules/chat/messages')
      const { pinMessage } = await import('../modules/chat/mutations')

      const second = await sendTextMessage(handle.db, b.userId, {
        conversationId,
        body: 'the second one',
      })

      await pinMessage(handle.db, a.userId, { conversationId, messageId })
      // The other person replaces it rather than being locked out of it.
      const replaced = await pinMessage(handle.db, b.userId, {
        conversationId,
        messageId: second.message._id.toHexString(),
      })
      expect(replaced.conversation.pinned?.messageId.toHexString()).toBe(
        second.message._id.toHexString(),
      )
      expect(replaced.conversation.pinned?.byUserId).toBe(b.userId)

      const cleared = await pinMessage(handle.db, a.userId, { conversationId, messageId: null })
      expect(cleared.conversation.pinned).toBeUndefined()
    })

    it('refuses to pin a withdrawn message', async () => {
      const { a, conversationId, messageId } = await pair('pin-deleted')
      const { deleteMessage, pinMessage } = await import('../modules/chat/mutations')

      await deleteMessage(handle.db, a.userId, { conversationId, messageId, scope: 'everyone' })
      await expect(
        pinMessage(handle.db, a.userId, { conversationId, messageId }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' })
    })
  })

  describe('deleting a conversation', () => {
    async function twoWay(prefix: string) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const { _id: conversationId } = await startConversation(a, b.userId, 'from a')
      const { sendTextMessage } = await import('../modules/chat/messages')
      await sendTextMessage(handle.db, b.userId, { conversationId, body: 'from b' })
      return { a, b, conversationId }
    }

    async function listFor(user: SignedUpUser, filter = 'all') {
      const response = await app.inject({
        method: 'GET',
        url: `/conversations?filter=${filter}`,
        headers: { cookie: user.cookie },
      })
      expect(response.statusCode).toBe(200)
      return response.json<{ items: { _id: string }[] }>().items
    }

    /**
     * Hidden rows come back flagged rather than missing — `listMessages` says
     * why, and `messageCache` is what drops them on the client — so "gone for
     * me" is asserted on the flag.
     */
    async function messagesFor(user: SignedUpUser, conversationId: string) {
      const response = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: user.cookie },
      })
      expect(response.statusCode).toBe(200)
      return response.json<{ items: { body: string; hidden?: boolean }[] }>().items
    }

    const visible = (items: { body: string; hidden?: boolean }[]) =>
      items.filter((row) => !row.hidden).map((row) => row.body)

    it('takes the thread off my list and leaves theirs alone', async () => {
      const { a, b, conversationId } = await twoWay('del-basic')

      const deleted = await app.inject({
        method: 'DELETE',
        url: `/conversations/${conversationId}`,
        headers: { cookie: a.cookie },
      })
      expect(deleted.statusCode).toBe(204)

      expect(await listFor(a)).toHaveLength(0)
      expect((await listFor(b)).map((row) => row._id)).toEqual([conversationId])
      // Their copy is untouched — both messages, neither hidden.
      expect(visible(await messagesFor(b, conversationId))).toEqual(['from a', 'from b'])
    })

    /** Gone means gone: the archive tab is not a hiding place for it either. */
    it('is gone from the archive tab as well', async () => {
      const { a, conversationId } = await twoWay('del-archived')
      await app.inject({
        method: 'PATCH',
        url: `/conversations/${conversationId}/flags`,
        headers: { cookie: a.cookie },
        payload: { archived: true },
      })
      await app.inject({
        method: 'DELETE',
        url: `/conversations/${conversationId}`,
        headers: { cookie: a.cookie },
      })
      expect(await listFor(a, 'archived')).toHaveLength(0)
    })

    /**
     * The whole point of "for me": writing again has to reach somebody, so the
     * thread comes back — carrying only what was said after the delete.
     */
    it('comes back empty when they write again', async () => {
      const { a, b, conversationId } = await twoWay('del-revived')
      await app.inject({
        method: 'DELETE',
        url: `/conversations/${conversationId}`,
        headers: { cookie: a.cookie },
      })

      const { sendTextMessage } = await import('../modules/chat/messages')
      await sendTextMessage(handle.db, b.userId, { conversationId, body: 'still there?' })

      expect((await listFor(a)).map((row) => row._id)).toEqual([conversationId])
      expect(visible(await messagesFor(a, conversationId))).toEqual(['still there?'])
      // And nothing was taken from them.
      expect(visible(await messagesFor(b, conversationId))).toEqual([
        'from a',
        'from b',
        'still there?',
      ])
    })

    it('refuses a conversation that is not mine', async () => {
      const { conversationId } = await twoWay('del-outsider')
      const outsider = await newUser('del-outsider-c@example.com')
      const response = await app.inject({
        method: 'DELETE',
        url: `/conversations/${conversationId}`,
        headers: { cookie: outsider.cookie },
      })
      expect(response.statusCode).toBe(404)
    })

    it('is a 404 for an id that is not one', async () => {
      const a = await newUser('del-badid-a@example.com')
      const response = await app.inject({
        method: 'DELETE',
        url: '/conversations/not-an-object-id',
        headers: { cookie: a.cookie },
      })
      expect(response.statusCode).toBe(404)
    })
  })
  /*
   * The REST send twin, which exists for callers that cannot hold a socket —
   * the Apple Watch reply reaching an iPhone woken in the background, and
   * later CarPlay. What these check is not that a row appears: it is that the
   * two transports are the same door. A guard that holds on the socket and
   * not here would be the whole risk of having two.
   */
  describe('sending a message over REST', () => {
    async function pair(prefix: string) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const conversationId = (await startConversation(a, b.userId, 'hey'))._id
      return { a, b, conversationId }
    }

    it('writes the message and returns it the way the socket ack does', async () => {
      const { a, conversationId } = await pair('rest-send')

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload: { body: 'from my wrist' },
      })

      expect(response.statusCode).toBe(200)
      const message = response.json<{ _id: string; body: string; senderId: string }>()
      expect(message.body).toBe('from my wrist')
      expect(message.senderId).toBe(a.userId)

      const stored = await handle.db
        .collection(COLLECTIONS.messages)
        .findOne({ _id: new ObjectId(message._id) })
      expect(stored?.body).toBe('from my wrist')
    })

    describe('what the send earned', () => {
      const send = (user: SignedUpUser, conversationId: string, payload: Record<string, unknown>) =>
        app.inject({
          method: 'POST',
          url: `/conversations/${conversationId}/messages`,
          headers: { cookie: user.cookie },
          payload,
        })

      const awardOf = (response: { json: () => unknown }) =>
        sendAwardSchema.parse((response.json() as { award?: unknown }).award)

      /** The books for one sender, to hold the response against. */
      const earnedBy = async (userId: string) =>
        (
          await handle.db
            .collection<{ amount: number }>(COLLECTIONS.tokenLedger)
            .find({ userId, kind: 'message' })
            .toArray()
        ).reduce((sum, row) => sum + row.amount, 0)

      const dayKey = (offsetDays: number) =>
        new Date(Date.now() - offsetDays * 86_400_000).toISOString().slice(0, 10)

      /** The streak as it stood `daysAgo` days back, so today's send is the one that moves it. */
      const rewindStreak = (userId: string, current: number, daysAgo: number, freezes = 0) =>
        handle.db.collection<Profile>(COLLECTIONS.profiles).updateOne(
          { _id: userId },
          {
            $set: {
              'streak.current': current,
              'streak.longest': current,
              'streak.lastQualifiedDay': dayKey(daysAgo),
              'streak.lastActionDay': dayKey(daysAgo),
              streakFreezes: freezes,
            },
          },
        )

      it('returns it beside the message, with the message unchanged', async () => {
        const { a, b, conversationId } = await pair('rest-award')

        // Their first reply makes the thread two-way: the message, the
        // reciprocity bonus, and the day's streak.
        const reply = await send(b, conversationId, { body: 'merhaba' })
        expect(reply.statusCode, reply.body).toBe(200)
        expect(reply.json()).toMatchObject({ body: 'merhaba', senderId: b.userId })
        const award = awardOf(reply)
        expect(award).toEqual({
          tokens: TOKEN_RULES.award.message + TOKEN_RULES.award.mutualConversation,
          streak: {
            current: 1,
            longest: 1,
            lastQualifiedDay: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as string,
            advanced: true,
            milestoneXp: 0,
            freezeUsed: false,
          },
          capped: false,
        })
        expect(await earnedBy(b.userId)).toBe(award.tokens)

        // The opener already has today's streak and was paid the mutual
        // bonus when this reply landed, so their next send is the message alone.
        const next = await send(a, conversationId, { body: 'nasılsın' })
        expect(awardOf(next)).toMatchObject({
          tokens: TOKEN_RULES.award.message,
          streak: { current: 1, advanced: false },
          capped: false,
        })
      })

      it('says so when the send crossed the per-partner cap', async () => {
        const { a, b, conversationId } = await pair('rest-award-capped')
        // Opening the thread already wrote today's row for this sender, so the
        // partner's tally is moved up to the cap rather than sixty sends made.
        await handle.db
          .collection<DailyActivity>(COLLECTIONS.dailyActivity)
          .updateOne(
            { _id: dailyActivityId(a.userId, utcDayKey(new Date())) },
            { $set: { [`perPartner.${b.userId}`]: TOKEN_RULES.caps.messagesPerPartnerPerDay } },
          )
        const before = await earnedBy(a.userId)

        const response = await send(a, conversationId, { body: 'one over' })
        expect(response.statusCode, response.body).toBe(200)
        expect(awardOf(response)).toMatchObject({ tokens: 0, capped: true })
        expect(await earnedBy(a.userId)).toBe(before)
      })

      it('says a banked freeze bridged the missed day', async () => {
        const { a, conversationId } = await pair('rest-award-freeze')
        await rewindStreak(a.userId, 5, 2, 1)

        const response = await send(a, conversationId, { body: 'back again' })
        expect(response.statusCode, response.body).toBe(200)
        const award = awardOf(response)
        expect(award.streak).toMatchObject({ current: 6, advanced: true, freezeUsed: true })

        // The freeze is gone from the profile the response describes.
        const profile = await handle.db
          .collection<Profile>(COLLECTIONS.profiles)
          .findOne({ _id: a.userId })
        expect(profile?.streakFreezes).toBe(0)
        expect(profile?.streak.current).toBe(6)
      })

      it('counts a streak milestone in the tokens and names it in the streak', async () => {
        const { a, conversationId } = await pair('rest-award-milestone')
        await rewindStreak(a.userId, 6, 1)

        const response = await send(a, conversationId, { body: 'seven days' })
        expect(response.statusCode, response.body).toBe(200)
        const award = awardOf(response)
        expect(award.streak).toMatchObject({
          current: 7,
          advanced: true,
          milestoneXp: streakMilestoneBonus(7),
          freezeUsed: false,
        })
        expect(award.tokens).toBe(TOKEN_RULES.award.message + streakMilestoneBonus(7))
      })

      // A resent send is the first attempt's message and was paid with it, so
      // the second answer carries the message and no award, and the books show
      // one payment rather than two.
      it('answers a retry from its clientId without an award', async () => {
        const { a, conversationId } = await pair('rest-award-retry')
        const payload = { body: 'sent once', clientId: new ObjectId().toHexString() }

        const first = await send(a, conversationId, payload)
        const afterFirst = await earnedBy(a.userId)
        const second = await send(a, conversationId, payload)

        expect(awardOf(first).tokens).toBe(TOKEN_RULES.award.message)
        expect(second.statusCode).toBe(200)
        expect(second.json<{ _id: string }>()._id).toBe(first.json<{ _id: string }>()._id)
        expect(second.json()).not.toHaveProperty('award')
        expect(await earnedBy(a.userId)).toBe(afterFirst)
      })
    })

    /*
     * The one that matters most. `assertConversationAccess` is what stops a
     * stranger writing into a thread, and it lives in `sendTextMessage` rather
     * than in either handler — so this asserts the module is actually being
     * asked, not that the route re-checks.
     */
    it('refuses a thread the sender is not in', async () => {
      const { conversationId } = await pair('rest-send-outsider')
      const outsider = await newUser('rest-send-outsider-c@example.com')

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: outsider.cookie },
        payload: { body: 'let me in' },
      })

      expect(response.statusCode).toBe(404)
    })

    /*
     * The check lives in `recordMessage`, which every message type and both
     * transports go through — so this one REST send stands for the socket's
     * too. What it must not do is lock the thread: the history stays readable.
     */
    it('refuses a message to a suspended account, and leaves the history readable', async () => {
      const { a, b, conversationId } = await pair('rest-send-suspended')
      await handle.db.collection<Profile>(COLLECTIONS.profiles).updateOne(
        { _id: b.userId },
        {
          $set: {
            suspension: {
              at: new Date(),
              until: new Date(Date.now() + 24 * 60 * 60 * 1000),
              permanent: false,
              reason: 'spam',
            },
          },
        },
      )

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload: { body: 'are you there?' },
      })
      expect(response.statusCode).toBe(403)
      expect(response.json()).toMatchObject({ code: 'RECIPIENT_SUSPENDED' })

      const history = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
      })
      expect(history.statusCode).toBe(200)
      expect(history.json<{ items: { body: string }[] }>().items.map((m) => m.body)).toEqual([
        'hey',
      ])
    })

    /*
     * The same check for an account its owner deleted. It was missing: the
     * message was written, the thread said "Sent", and nobody was there to
     * read it. Deletion wins over a suspension, as it does in `accountStatus`.
     */
    it('refuses a message to a deleted account, and leaves the history readable', async () => {
      const { a, b, conversationId } = await pair('rest-send-deleted')
      await handle.db.collection<Profile>(COLLECTIONS.profiles).updateOne(
        { _id: b.userId },
        {
          $set: {
            deletedAt: new Date(),
            suspension: {
              at: new Date(),
              until: new Date(Date.now() + 24 * 60 * 60 * 1000),
              permanent: false,
              reason: 'spam',
            },
          },
        },
      )

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload: { body: 'are you there?' },
      })
      expect(response.statusCode).toBe(403)
      expect(response.json()).toMatchObject({ code: 'RECIPIENT_DELETED' })

      const history = await app.inject({
        method: 'GET',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
      })
      expect(history.statusCode).toBe(200)
      expect(history.json<{ items: { body: string }[] }>().items.map((m) => m.body)).toEqual([
        'hey',
      ])
    })

    // Past the grace period the profile is gone and the thread is left behind.
    it('refuses a message to a purged account', async () => {
      const { a, b, conversationId } = await pair('rest-send-purged')
      await handle.db.collection<Profile>(COLLECTIONS.profiles).deleteOne({ _id: b.userId })

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload: { body: 'are you there?' },
      })
      expect(response.statusCode).toBe(403)
      expect(response.json()).toMatchObject({ code: 'RECIPIENT_DELETED' })
    })

    it('refuses an empty body, as the schema does on the socket', async () => {
      const { a, conversationId } = await pair('rest-send-empty')

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload: { body: '   ' },
      })

      expect(response.statusCode).toBe(400)
    })

    it('needs a session', async () => {
      const { conversationId } = await pair('rest-send-anon')

      const response = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        payload: { body: 'hello?' },
      })

      expect(response.statusCode).toBe(401)
    })

    /*
     * The retry story the socket already has. A watch reply whose reply-handler
     * never came back is resent by the phone, and `sender_client_id_unique` is
     * what makes that safe — the second write is refused by the index, not by
     * a prior read. Without this the wrist would be the one place in the app
     * that double-sends.
     */
    it('is idempotent on clientId, so a resent reply is not a second message', async () => {
      const { a, conversationId } = await pair('rest-send-retry')
      const clientId = new ObjectId().toHexString()
      const payload = { body: 'sent once', clientId }

      const first = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload,
      })
      const second = await app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages`,
        headers: { cookie: a.cookie },
        payload,
      })

      expect(first.statusCode).toBe(200)
      expect(second.statusCode).toBe(200)
      expect(second.json<{ _id: string }>()._id).toBe(first.json<{ _id: string }>()._id)

      const count = await handle.db
        .collection(COLLECTIONS.messages)
        .countDocuments({ conversationId: new ObjectId(conversationId), body: 'sent once' })
      expect(count).toBe(1)
    })
  })

  /*
   * A poll under a broadcast. The row is written straight into the thread
   * rather than through the queue — what is under test is the answer, which
   * is the same function whether it came over REST or the socket.
   */
  describe('answering a poll', () => {
    async function pollIn(prefix: string, pollId: string) {
      const a = await newUser(`${prefix}-a@example.com`)
      const b = await newUser(`${prefix}-b@example.com`)
      const conversationId = (await startConversation(a, b.userId, 'hey'))._id
      const messageId = new ObjectId()
      await handle.db.collection<Message>(COLLECTIONS.messages).insertOne({
        _id: messageId,
        conversationId: new ObjectId(conversationId),
        senderId: a.userId,
        type: 'text',
        body: 'Where did you hear about us?',
        interactive: {
          kind: 'poll',
          pollId,
          options: [
            { id: 'friend', label: 'A friend' },
            { id: 'reddit', label: 'Reddit' },
          ],
        },
        createdAt: new Date(),
      })
      return { a, b, conversationId, messageId: messageId.toHexString() }
    }

    function answer(
      user: SignedUpUser,
      conversationId: string,
      messageId: string,
      optionId: string,
    ) {
      return app.inject({
        method: 'POST',
        url: `/conversations/${conversationId}/messages/${messageId}/poll-answer`,
        headers: { cookie: user.cookie },
        payload: { optionId },
      })
    }

    it("records the pick once and writes it onto the reader's message", async () => {
      const { b, conversationId, messageId } = await pollIn('poll-once', 'poll-once')

      const first = await answer(b, conversationId, messageId, 'reddit')
      expect(first.statusCode).toBe(200)
      expect(first.json<{ interactive: { answer?: string } }>().interactive.answer).toBe('reddit')

      // A second tap, on a different chip, keeps the first answer.
      const second = await answer(b, conversationId, messageId, 'friend')
      expect(second.statusCode).toBe(200)
      expect(second.json<{ interactive: { answer?: string } }>().interactive.answer).toBe('reddit')

      const rows = await handle.db
        .collection(COLLECTIONS.pollAnswers)
        .find({ pollId: 'poll-once' })
        .toArray()
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ userId: b.userId, optionId: 'reddit' })

      const stored = await handle.db
        .collection<Message>(COLLECTIONS.messages)
        .findOne({ _id: new ObjectId(messageId) })
      expect(stored?.interactive).toMatchObject({ kind: 'poll', answer: 'reddit' })
    })

    it('refuses the sender, an outsider and an option the poll does not have', async () => {
      const { a, b, conversationId, messageId } = await pollIn('poll-guards', 'poll-guards')
      const outsider = await newUser('poll-guards-c@example.com')

      expect((await answer(a, conversationId, messageId, 'friend')).statusCode).toBe(403)
      expect((await answer(outsider, conversationId, messageId, 'friend')).statusCode).toBe(404)
      expect((await answer(b, conversationId, messageId, 'tiktok')).statusCode).toBe(400)
      expect(
        await handle.db
          .collection(COLLECTIONS.pollAnswers)
          .countDocuments({ pollId: 'poll-guards' }),
      ).toBe(0)
    })

    it('counts answers per option for the panel', async () => {
      const one = await pollIn('poll-count-1', 'poll-count')
      const two = await pollIn('poll-count-2', 'poll-count')
      await answer(one.b, one.conversationId, one.messageId, 'friend')
      await answer(two.b, two.conversationId, two.messageId, 'friend')

      expect(await pollResults(handle.db, 'poll-count', ['friend', 'reddit'])).toEqual({
        pollId: 'poll-count',
        total: 2,
        counts: { friend: 2, reddit: 0 },
      })
    })
  })
})
