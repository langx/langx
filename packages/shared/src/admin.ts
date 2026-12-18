import { z } from 'zod'
import { appConfigSchema, isVersion, minVersionSchema } from './appConfig'
import { mediaSchema } from './media'
import {
  MODERATION_PAGE_SIZE_DEFAULT,
  MODERATION_PAGE_SIZE_MAX,
  REPORT_REASONS,
  SUSPENSION_MAX_DAYS,
} from './moderation'

/**
 * What the operator panel sends.
 *
 * The decisions themselves are not here: `reviewDecisionSchema` in
 * `moderation.ts` is the shape the emailed review form already posts, and the
 * panel posts the same object to the same function. A second schema saying the
 * same thing is how the two surfaces would start to disagree.
 *
 * What is here is everything the panel needs that a mailbox never did —
 * paging, searching, and the two actions a report was never behind.
 */

export const ADMIN_REPORT_TABS = ['open', 'reviewing', 'actioned', 'dismissed'] as const
export type AdminReportTab = (typeof ADMIN_REPORT_TABS)[number]

export const adminListQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MODERATION_PAGE_SIZE_MAX)
    .default(MODERATION_PAGE_SIZE_DEFAULT),
})
export type AdminListQuery = z.infer<typeof adminListQuerySchema>

export const adminReportListQuerySchema = adminListQuerySchema.extend({
  status: z.enum(ADMIN_REPORT_TABS).default('open'),
})
export type AdminReportListQuery = z.infer<typeof adminReportListQuerySchema>

export const ADMIN_FEEDBACK_TABS = ['open', 'triaged', 'closed'] as const
export type AdminFeedbackTab = (typeof ADMIN_FEEDBACK_TABS)[number]

export const adminFeedbackListQuerySchema = adminListQuerySchema.extend({
  status: z.enum(ADMIN_FEEDBACK_TABS).default('open'),
})
export type AdminFeedbackListQuery = z.infer<typeof adminFeedbackListQuerySchema>

/**
 * The people behind one number in the dashboard's money row — each segment is
 * one tile, and the server lists it with the same filter the tile counts, so
 * the two cannot disagree.
 *
 * `free` and `all` were left out once on the grounds that a list of everybody
 * is a search box. They are here because a number nobody can open is a number
 * nobody can check; newest first and paged, they answer "who joined lately"
 * rather than pretending to be a directory.
 *
 * A panel built before segments sends `tier=pro` (or the retired `pro_plus`).
 * The object strips the unknown key and the default answers it with the Pro
 * list, which is what it asked for.
 */
export const ADMIN_MEMBER_SEGMENTS = ['pro', 'paid', 'trial', 'gifted', 'free', 'all'] as const
export type AdminMemberSegment = (typeof ADMIN_MEMBER_SEGMENTS)[number]

export const adminMemberListQuerySchema = adminListQuerySchema.extend({
  segment: z.enum(ADMIN_MEMBER_SEGMENTS).default('pro'),
})
export type AdminMemberListQuery = z.infer<typeof adminMemberListQuerySchema>

/**
 * Finding one person. A handle, a previous handle, a user id or an email
 * address — whichever the operator happens to have, which in a support thread
 * is usually the address.
 */
export const adminUserSearchSchema = z.object({
  q: z.string().trim().min(2).max(120),
})
export type AdminUserSearch = z.infer<typeof adminUserSearchSchema>

/**
 * Suspending somebody the panel found rather than somebody a report named.
 *
 * No `permanent` here, deliberately. A suspension that never ends should be
 * reached from the report that justifies it, where the reason and the evidence
 * are on the same screen — not from a search box. The panel offers permanence
 * on the report screen and a number of days here.
 */
export const adminSuspendSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  days: z.coerce.number().int().min(1).max(SUSPENSION_MAX_DAYS),
})
export type AdminSuspendInput = z.infer<typeof adminSuspendSchema>

/**
 * Other accounts that look like the same person: one that signed in from the
 * same network recently, or one registered from the same installation.
 *
 * A lead, not a verdict. A network is often a household, a campus or a mobile
 * carrier's shared address, so "same network" alone says little; "same
 * device" says a great deal more. The panel shows which it was for each row.
 */
export const ADMIN_LINK_VIAS = ['network', 'device'] as const
export type AdminLinkVia = (typeof ADMIN_LINK_VIAS)[number]

/** How far back a shared network counts. Sessions older than this are ignored. */
export const ADMIN_LINK_NETWORK_DAYS = 30
/** The most linked accounts one lookup returns, and the most one bulk suspension takes. */
export const ADMIN_LINKED_MAX = 50

/**
 * One linked account. No address in it: the IPs stay on the server, and the
 * panel is told how many networks were shared rather than which.
 */
export interface AdminLinkedAccount {
  userId: string
  handle: string
  displayName: string
  createdAt: string
  suspended: boolean
  /** Reports against them still waiting for a decision. */
  openReports: number
  via: AdminLinkVia[]
  sharedNetworks: number
  sharedDevices: number
}

export interface AdminLinkedAccounts {
  items: AdminLinkedAccount[]
  /** More were found than `ADMIN_LINKED_MAX`; the strongest links are the ones kept. */
  truncated: boolean
}

/**
 * Suspending several linked accounts at once, with one reason and one length.
 *
 * Days only, like `adminSuspendSchema` and for the same reason: a suspension
 * that never ends should be reached from the report that justifies it.
 */
export const adminBulkSuspendSchema = adminSuspendSchema.extend({
  userIds: z
    .array(z.string().trim().min(1))
    .min(1)
    .max(ADMIN_LINKED_MAX)
    // A repeated id would be suspended, mailed and logged twice.
    .transform((ids) => [...new Set(ids)]),
})
export type AdminBulkSuspendInput = z.infer<typeof adminBulkSuspendSchema>

/**
 * Why one id in a bulk suspension was left alone. `suspended` because a
 * suspension replaces the one before it: sweeping a permanently suspended
 * account into a list would quietly shorten it to the list's days.
 */
export const ADMIN_BULK_SKIPS = [
  'self',
  'admin',
  'official',
  'suspended',
  'not_found',
  'failed',
] as const
export type AdminBulkSkip = (typeof ADMIN_BULK_SKIPS)[number]

export type AdminBulkSuspendResult =
  { userId: string; suspended: true } | { userId: string; suspended: false; skipped: AdminBulkSkip }

export interface AdminBulkSuspendResponse {
  results: AdminBulkSuspendResult[]
}

/** A message sent from `@langx` to one person, from the panel. */
export const ADMIN_MESSAGE_MAX_LENGTH = 2000
export const adminMessageSchema = z.object({
  body: z.string().trim().min(1).max(ADMIN_MESSAGE_MAX_LENGTH),
})
export type AdminMessageInput = z.infer<typeof adminMessageSchema>

/**
 * Setting one platform's entry in `latestVersion` or `minVersion`.
 *
 * `latestVersion` shows a dismissible banner to people on something older;
 * `minVersion` puts the "update to continue" screen in front of them. The panel
 * writes both — `maintenance` and the flags stay in `scripts/maintenance.ts`,
 * which talks to Mongo directly and so still works when the API does not.
 * `minVersion` crossed that line because it is raised the day a breaking store
 * release goes live, not in an incident; the route refuses a minimum above the
 * platform's `latestVersion`, which is what keeps a typo from being an outage.
 *
 * The platform comes from `minVersionSchema`'s own keys for the reason the
 * script checks it the same way: the value becomes a property name, and a typo
 * should be a validation error rather than a fourth platform nobody reads.
 */
export const adminLatestVersionSchema = z.object({
  platform: minVersionSchema.keyof(),
  version: z.string().trim().refine(isVersion, 'Use a version like 2.3 or 2.3.0'),
})
export type AdminLatestVersionInput = z.infer<typeof adminLatestVersionSchema>

/** The same body, for the minimum — see above. */
export const adminMinVersionSchema = adminLatestVersionSchema
export type AdminMinVersionInput = AdminLatestVersionInput

/**
 * Turning `flags.captchaRequired` on or off. The other flags are switched on
 * the Flags page through `adminFlagSchema`; this one stays on the system screen.
 *
 * It sits with `minVersion` rather than with the kill switches in
 * `scripts/maintenance.ts` for `minVersion`'s reason: it is thrown on a release
 * day, the day the minimum moves everybody to a build that sends a Turnstile
 * token, not in an incident. Off is always the undo.
 */
export const adminCaptchaRequiredSchema = z.object({ required: z.boolean() })
export type AdminCaptchaRequiredInput = z.infer<typeof adminCaptchaRequiredSchema>

/**
 * The flags the panel's Flags page may switch: every key of the flags schema
 * but `captchaRequired`, which keeps its own route beside the minimum version
 * because it is thrown in step with it.
 *
 * Drawn from the schema's own keys rather than listed, so a flag added there
 * is switchable here without a second edit, and a name the schema does not
 * know is a 400 rather than a new field in the stored document.
 */
export const adminFlagNameSchema = appConfigSchema.shape.flags.keyof().exclude(['captchaRequired'])
export type AdminFlagName = z.infer<typeof adminFlagNameSchema>
export const ADMIN_FLAG_NAMES = adminFlagNameSchema.options

/**
 * Switching one flag. Strict, so the body is a name and a boolean and nothing
 * else: no second key rides along into the write, and `"true"` is not `true`.
 */
export const adminFlagSchema = z.strictObject({ flag: adminFlagNameSchema, value: z.boolean() })
export type AdminFlagInput = z.infer<typeof adminFlagSchema>

/**
 * Every mutating thing the panel can do, as the audit log names it.
 *
 * A closed list rather than free text: these end up in a collection nobody
 * deletes from, and "what has been done to this account" is only answerable if
 * the answers are drawn from a fixed vocabulary.
 */
export const ADMIN_ACTIONS = [
  'report.decide',
  'report.reward',
  'report.warn',
  'appeal.decide',
  'user.suspend',
  'user.lift',
  'user.unfreeze',
  'user.signOut',
  'user.removeAvatar',
  'user.removePhoto',
  'user.message',
  'user.giftPro',
  'user.giftTokens',
  // No longer written: Copilot's per-account allow-list was removed on 25
  // October 2026. Kept because the rows already in the log still carry them.
  'copilot.allow',
  'copilot.revoke',
  'giftCode.create',
  'giftCode.activate',
  'giftCode.deactivate',
  'post.hide',
  'post.unhide',
  'feedback.update',
  'feedback.award',
  'feedback.reply',
  'broadcast.create',
  'broadcast.edit',
  'broadcast.image',
  'broadcast.test',
  'broadcast.start',
  'broadcast.pause',
  'broadcast.resume',
  'broadcast.delete',
  'appConfig.latestVersion',
  'appConfig.minVersion',
  'appConfig.captchaRequired',
  'appConfig.flag',
  'moderator.grant',
  'moderator.revoke',
  'modAction.approve',
  'modAction.revert',
  'modAction.reward',
  'socialPost.approve',
  'socialPost.skip',
  'socialPost.retry',
] as const
export type AdminActionName = (typeof ADMIN_ACTIONS)[number]

/**
 * How many people one scheduler tick messages.
 *
 * Not a deliverability ramp. `campaignDayBudget` exists because mailbox
 * providers judge a domain by how suddenly it starts sending, and an in-app
 * message has no reputation to warm up — copying that ramp here would be
 * cargo cult. What this bounds is the Expo relay, the write rate, and the
 * blast radius of a broadcast somebody wants to stop halfway.
 */
export const BROADCAST_PER_TICK = 500

/**
 * The hours a broadcast may go out in, UTC.
 *
 * The *message* could land at any hour; the push beside it could not, and
 * there is one push per message. Recipients have timezones on file, but
 * batching by timezone would mean an audience query per zone per tick for a
 * gain nobody has asked for — so this is the same blunt compromise
 * `CAMPAIGN_SEND_WINDOW_UTC` makes, widened by an hour at each end because a
 * chat message is a smaller intrusion than a marketing mail.
 */
export const BROADCAST_SEND_WINDOW_UTC = { from: 7, to: 21 } as const

/**
 * How many this tick may send: the per-tick ceiling inside the window, zero
 * outside it.
 */
export function broadcastTickShare(now: Date): number {
  const hour = now.getUTCHours()
  if (hour < BROADCAST_SEND_WINDOW_UTC.from || hour >= BROADCAST_SEND_WINDOW_UTC.to) return 0
  return BROADCAST_PER_TICK
}

export const BROADCAST_STATUSES = ['draft', 'queued', 'sending', 'paused', 'done'] as const
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number]

/** Who a broadcast may reach; see `broadcastCreateSchema`. */
export const BROADCAST_AUDIENCES = ['everyone', 'free'] as const
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number]

/**
 * The slug is the primary key, so "you cannot start the same broadcast twice"
 * is the database's answer rather than a check. Same shape as the `--id` the
 * announcement script has always taken.
 */
export const broadcastCreateSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .regex(/^[a-z0-9][a-z0-9-]*$/, 'Lower case, digits and dashes'),
    /** One body per locale. `en` is required — it is the fallback. */
    bodies: z.record(z.string(), z.string().trim().min(1).max(4000)),
    pushTitle: z.string().trim().min(1).max(60).default('LangX'),
    /**
     * `free` leaves out every account that holds Pro, paid for or given — an
     * announcement of a sale is not for somebody who already bought what is
     * on sale. Fixed at create, like the slug: the count the panel shows is
     * the audience it was armed with.
     */
    audience: z.enum(BROADCAST_AUDIENCES).default('everyone'),
  })
  .refine((input) => typeof input.bodies.en === 'string', {
    message: 'An English body is required — it is the fallback',
    path: ['bodies', 'en'],
  })
export type BroadcastCreateInput = z.infer<typeof broadcastCreateSchema>

/**
 * Rewriting a draft. The slug is the primary key and the thing that stops it
 * sending twice, so it is the one field an edit cannot touch — a broadcast
 * under a new name is a new broadcast.
 *
 * `bodies` **replaces** rather than merges. Merging would leave a Turkish body
 * saying last week's thing under an English one that was just fixed, and a
 * reader only ever sees one of the two, so the mismatch would never show up
 * here. The panel writes English alone, which is why it refuses to edit a
 * broadcast that has translations at all — those are authored in files.
 */
export const broadcastUpdateSchema = z
  .object({
    bodies: z.record(z.string(), z.string().trim().min(1).max(4000)),
  })
  .refine((input) => typeof input.bodies.en === 'string', {
    message: 'An English body is required — it is the fallback',
    path: ['bodies', 'en'],
  })
export type BroadcastUpdateInput = z.infer<typeof broadcastUpdateSchema>

/**
 * The picture on a draft, or `null` to take it off again.
 *
 * One file, not a gallery: an announcement that needs two pictures needs a
 * second announcement. It rides on the message as an attachment with the body
 * as its caption, so the reader gets one bubble rather than a picture and then
 * a wall of text underneath it.
 *
 * Stored per locale like `bodies` and read with the same fallback, because a
 * chart with words on it is as much a translation as the sentence under it.
 * The panel writes `en` alone — it has one upload button and no way to say
 * which language the file is in — and the announcement script writes all eight
 * from the files next to the bodies.
 */
export const broadcastImageSchema = z.object({
  media: mediaSchema.nullable(),
})
export type BroadcastImageInput = z.infer<typeof broadcastImageSchema>
