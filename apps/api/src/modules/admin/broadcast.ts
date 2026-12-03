import {
  resolveInteractive,
  type BroadcastAudience,
  type BroadcastInteractive,
  type BroadcastStatus,
  type Locale,
  type MessageInteractive,
  type MessageMedia,
} from '@langx/shared'
import type { Db } from 'mongodb'
import { COLLECTIONS } from '../../db/collections'
import { notSuspended } from '../moderation/suspension'
import type { Profile } from '../profiles/profiles'

/**
 * One message from `@langx` to everybody, as a queued job the API works
 * through rather than a loop on somebody's laptop.
 *
 * `scripts/send-announcement.ts` did this well enough to keep its doctrine
 * whole — the idempotency, the per-locale bodies, the push as a knock rather
 * than the message — and badly in exactly two ways: the machine had to stay
 * awake, and there was no pacing at all. This is the same send, moved into the
 * scheduler.
 *
 * **No claim collection**, unlike `campaignQueue`. That one needs
 * `emailCampaigns` because an SMTP send leaves no row we own, so there is
 * nothing to ask afterwards whether a person was already written to. A chat
 * message *is* the row: `messages.sender_client_id_unique` on
 * `{senderId, clientId}` refuses the second write for a recipient and lets
 * every other one through. The cursor below paces the work; that index is what
 * makes it exactly once.
 */
export interface BroadcastJob {
  /** The slug. Being the primary key is what stops the same one running twice. */
  _id: string
  /** One body per locale; `en` is required and is the fallback. */
  bodies: Record<string, string>
  /**
   * The picture, per locale and read with the same fallback as `bodies`.
   *
   * Per locale because the one we send has words drawn on it — a chart is a
   * translation too. The panel only ever writes `en`; the announcement script
   * writes whichever `<locale>.png` sit next to the bodies.
   */
  images?: Record<string, MessageMedia>
  /**
   * A poll or a one-button card under every copy, authored in all eight
   * languages and resolved per reader. Written by the announcement script
   * from `poll.json` / `card.json`; the panel has no editor for it.
   */
  interactive?: BroadcastInteractive
  /**
   * Send to each person at this hour on their own clock, 0-23, rather than
   * as fast as the UTC window allows.
   *
   * The UTC window keeps a push out of the night only for the half of the
   * world it was drawn around: 07:00 UTC is 3am in Toronto. With this set the
   * window is not consulted at all — every tick asks who is in this hour now
   * (`profilesInLocalHour`) and writes to whoever of them has no copy yet, so
   * a broadcast takes a full day to go round. The cursor is not used: people
   * come due in timezone order, not `_id` order.
   */
  localHour?: number
  pushTitle: string
  status: BroadcastStatus
  createdAt: Date
  createdBy: string
  startedAt?: Date
  finishedAt?: Date
  /**
   * When the operator last sent it to themselves. Nothing can be armed without
   * it — and it is a field rather than a toast because a toast is gone on the
   * next render, so it cannot be asked afterwards whether anybody read this.
   */
  testedAt?: Date
  /**
   * Bumped by every edit, and part of the **test** clientId.
   *
   * Without it the second test send is refused as a duplicate of the first and
   * the operator reads the body they already fixed — `deliverOfficialMessage`
   * hands back the message it found, so a stale copy looks exactly like a
   * fresh one. The real send's clientId has no rev in it on purpose: a person
   * gets one copy of a broadcast whatever it was called on the way here.
   *
   * Optional because rows written before this field existed have none. Those
   * read as `0` and their first edit makes them `1`, so the two are still
   * different clientIds — which is the only thing the rev is for.
   *
   * It does not tell two *drafts* apart: one deleted and written again under
   * the same slug starts at 1 again. `createdAt` is in the test clientId for
   * that, and the reason is in `sendBroadcastTest`.
   */
  rev?: number
  /** `free` skips anybody holding Pro. Absent on rows from before it existed: everyone. */
  audience?: BroadcastAudience
  /** The audience counted at create — a number to watch progress against. */
  total: number
  sent: number
  failed: number
  /**
   * The highest profile `_id` delivered to. Paging by primary key needs no
   * index and resumes after a crash; the batch that was in flight is simply
   * retried, and the clientId index refuses its duplicates.
   */
  cursorUserId?: string
}

/**
 * Who a broadcast goes to.
 *
 * The script's filter plus `notSuspended()`, which it did not have. Pushing an
 * announcement at somebody we suspended last week is the wrong call, and
 * `requireAuth` would refuse them the app it invited them into.
 */
export function broadcastAudience(
  now: Date = new Date(),
  audience: BroadcastAudience = 'everyone',
) {
  return {
    deletedAt: { $exists: false },
    guest: { $exists: false },
    official: { $exists: false },
    ...notSuspended(now),
    // `null` in `$in` also matches a profile with no entitlement at all,
    // which is what every account that never bought anything looks like.
    ...(audience === 'free' ? { 'entitlement.tier': { $in: [null, 'free'] } } : {}),
  }
}

export function broadcasts(db: Db) {
  return db.collection<BroadcastJob>(COLLECTIONS.broadcastQueue)
}

export async function countBroadcastAudience(
  db: Db,
  now: Date = new Date(),
  audience: BroadcastAudience = 'everyone',
): Promise<number> {
  return db
    .collection<Profile>(COLLECTIONS.profiles)
    .countDocuments(broadcastAudience(now, audience))
}

export async function createBroadcast(
  db: Db,
  input: {
    id: string
    bodies: Record<string, string>
    images?: Record<string, MessageMedia>
    interactive?: BroadcastInteractive
    localHour?: number
    pushTitle: string
    createdBy: string
    audience?: BroadcastAudience
  },
  now: Date = new Date(),
): Promise<BroadcastJob> {
  const audience = input.audience ?? 'everyone'
  const job: BroadcastJob = {
    _id: input.id,
    bodies: input.bodies,
    ...(input.images && Object.keys(input.images).length > 0 ? { images: input.images } : {}),
    ...(input.interactive ? { interactive: input.interactive } : {}),
    ...(input.localHour !== undefined ? { localHour: input.localHour } : {}),
    pushTitle: input.pushTitle,
    // A draft sends nothing. Starting it is a second, separate request — which
    // is the only reason a back button or a double tap cannot broadcast.
    status: 'draft',
    createdAt: now,
    createdBy: input.createdBy,
    ...(audience === 'everyone' ? {} : { audience }),
    total: await countBroadcastAudience(db, now, audience),
    sent: 0,
    failed: 0,
    rev: 1,
  }
  await broadcasts(db).insertOne(job)
  return job
}

export async function listBroadcasts(db: Db, limit = 20): Promise<BroadcastJob[]> {
  return broadcasts(db).find({}).sort({ createdAt: -1 }).limit(limit).toArray()
}

export async function getBroadcast(db: Db, id: string): Promise<BroadcastJob | null> {
  return broadcasts(db).findOne({ _id: id })
}

/** The test send landed. The latest one, not the first: both prove the same thing. */
export async function markBroadcastTested(
  db: Db,
  id: string,
  now: Date = new Date(),
): Promise<void> {
  await broadcasts(db).updateOne({ _id: id }, { $set: { testedAt: now } })
}

/**
 * Rewriting a draft, which un-tests it.
 *
 * Only a draft: past that there may be messages out, and they say what they
 * said. Clearing `testedAt` is the load-bearing half — an edit after a test
 * would otherwise leave the arming controls up for a body nobody has read,
 * which is the exact hole the test send was made to close.
 */
export async function updateBroadcastBodies(
  db: Db,
  id: string,
  bodies: Record<string, string>,
): Promise<BroadcastJob | null> {
  return broadcasts(db).findOneAndUpdate(
    { _id: id, status: 'draft' },
    { $set: { bodies }, $unset: { testedAt: '' }, $inc: { rev: 1 } },
    { returnDocument: 'after' },
  )
}

/**
 * Putting a picture on a draft, or taking it off.
 *
 * Draft-only and it clears `testedAt`, for the same reason an edit does: the
 * picture is part of what the message says, and nobody has read this version
 * of it. `rev` moves too, so the next test send is a new message rather than a
 * duplicate of the one without the picture — `deliverOfficialMessage` hands
 * back the message it found, and a stale copy looks exactly like a fresh one.
 *
 * Writes `en` and nothing else, because the panel has one upload button and no
 * way to say which language the file is in. The eight-language version is
 * authored in files, where the bodies are.
 */
export async function setBroadcastImage(
  db: Db,
  id: string,
  media: MessageMedia | null,
): Promise<BroadcastJob | null> {
  return broadcasts(db).findOneAndUpdate(
    { _id: id, status: 'draft' },
    {
      ...(media ? { $set: { images: { en: media } } } : {}),
      $unset: { testedAt: '', ...(media ? {} : { images: '' }) },
      $inc: { rev: 1 },
    },
    { returnDocument: 'after' },
  )
}

/**
 * The state machine, as a table rather than a pile of conditionals.
 *
 * `done` is terminal and only the queue writes it. Everything else is the
 * operator: arm a draft, stop a send, let it go again.
 */
const ALLOWED: Record<string, BroadcastStatus[]> = {
  draft: ['queued'],
  queued: ['paused'],
  sending: ['paused'],
  paused: ['queued'],
}

/**
 * The one precondition the table cannot express: arming a draft nobody has
 * read in the app.
 *
 * The typed recipient count proves the operator read the *screen*. Only a test
 * send proves somebody read the *message* — which is where a broken line break
 * in a translated body actually shows up, and the last moment it costs
 * nothing. It sits here rather than in the route so that the script cannot
 * arm one either.
 */
export function isUntestedDraft(job: BroadcastJob): boolean {
  return job.status === 'draft' && !job.testedAt
}

export async function setBroadcastStatus(
  db: Db,
  id: string,
  next: BroadcastStatus,
): Promise<BroadcastJob | null> {
  const job = await getBroadcast(db, id)
  if (!job) return null
  if (!ALLOWED[job.status]?.includes(next)) return null
  if (next === 'queued' && isUntestedDraft(job)) return null
  return broadcasts(db).findOneAndUpdate(
    { _id: id, status: job.status },
    { $set: { status: next } },
    { returnDocument: 'after' },
  )
}

/** Only while it is a draft: once it has been armed there may be messages out. */
export async function deleteBroadcast(db: Db, id: string): Promise<boolean> {
  const { deletedCount } = await broadcasts(db).deleteOne({ _id: id, status: 'draft' })
  return deletedCount > 0
}

/** Part of the test clientId. See `rev`. */
export function revOf(job: BroadcastJob): number {
  return job.rev ?? 0
}

/** The body for one reader, in their own language, falling back to English. */
export function bodyFor(job: BroadcastJob, locale: Locale): string {
  return job.bodies[locale] ?? job.bodies.en ?? ''
}

/**
 * The picture for one reader, by the same rule as `bodyFor` — so a locale with
 * its own body and no picture of its own still gets the English one rather
 * than nothing.
 */
export function mediaFor(job: BroadcastJob, locale: Locale): MessageMedia | undefined {
  return job.images?.[locale] ?? job.images?.en
}

/** The poll or card for one reader, in their language. */
export function interactiveFor(job: BroadcastJob, locale: Locale): MessageInteractive | undefined {
  return job.interactive ? resolveInteractive(job.interactive, locale) : undefined
}
