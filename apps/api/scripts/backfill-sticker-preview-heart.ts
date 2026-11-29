/**
 * Rewrites the stored "🩷 Sticker" preview to "💛 Sticker".
 *
 * `previewFor` changed its sticker line in #2143, but the line is not
 * computed when it is read: it is copied onto the conversation as
 * `lastMessage.body` when the sticker is sent, and onto a reply as
 * `replyTo.preview` when somebody answers one. Both kept the pink heart, so
 * the chat list went on showing it until somebody wrote again.
 *
 * Only the exact old string is touched, so a text message that happens to
 * start with the same emoji is left alone — a sticker's own `body` is empty,
 * which is why the preview stands in for it.
 *
 * Idempotent: once rewritten, nothing matches the filter.
 *
 * Usage:
 *   pnpm --filter @langx/api exec tsx scripts/backfill-sticker-preview-heart.ts          # dry run
 *   pnpm --filter @langx/api exec tsx scripts/backfill-sticker-preview-heart.ts --apply
 *
 * Against production, per docs/self-host.md (from apps/api):
 *   npx tsx --env-file=../../.env --env-file=../../.env.prod \
 *     scripts/backfill-sticker-preview-heart.ts
 */
import { connectToDatabase } from '../src/db/client'
import { COLLECTIONS } from '../src/db/collections'
import { loadEnv } from '../src/env'

const OLD = '🩷 Sticker'
const NEW = '💛 Sticker'

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply')
  const env = loadEnv(process.env)
  const handle = await connectToDatabase(env.MONGODB_URI, env.MONGODB_DB)
  const { db } = handle
  try {
    const conversations = db.collection(COLLECTIONS.conversations)
    const messages = db.collection(COLLECTIONS.messages)
    const lastFilter = { 'lastMessage.body': OLD }
    const replyFilter = { 'replyTo.preview': OLD }

    const lastCount = await conversations.countDocuments(lastFilter)
    const replyCount = await messages.countDocuments(replyFilter)
    console.log(`conversations with "${OLD}" as lastMessage: ${lastCount}`)
    console.log(`replies quoting "${OLD}": ${replyCount}`)

    if (!apply) {
      console.log('Dry run. Pass --apply to rewrite them.')
      return
    }
    const last = await conversations.updateMany(lastFilter, { $set: { 'lastMessage.body': NEW } })
    const reply = await messages.updateMany(replyFilter, { $set: { 'replyTo.preview': NEW } })
    console.log(`rewrote ${last.modifiedCount} conversations, ${reply.modifiedCount} replies`)
  } finally {
    await handle.close()
  }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
