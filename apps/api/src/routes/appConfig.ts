import {
  APP_PLATFORM_HEADER,
  APP_VERSION_HEADER,
  isUpdateAvailable,
  isUpdateRequired,
  versionForPlatform,
  type AppConfigResponse,
} from '@langx/shared'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { NotConfiguredSttProvider } from '../stt/createSttProvider'
import { NotConfiguredTtsProvider } from '../tts/createTtsProvider'
import { getAppConfig } from '../modules/appConfig/appConfig'

// eslint-disable-next-line @typescript-eslint/require-await -- Fastify plugin signature
export const appConfigRoutes: FastifyPluginAsyncZod = async (app) => {
  /**
   * Unauthenticated on purpose, and exempt from the maintenance gate: this is
   * how a client finds out *why* everything else is refusing it. Requiring a
   * session would mean a signed-out user sees a generic failure instead of the
   * maintenance message.
   */
  app.get('/app-config', { config: { rateLimit: false } }, async (request, reply) => {
    const config = await getAppConfig(app.mongo.db)

    const version = request.headers[APP_VERSION_HEADER] as string | undefined
    const platform = request.headers[APP_PLATFORM_HEADER] as string | undefined
    const minimum = versionForPlatform(config.minVersion, platform)
    const latest = versionForPlatform(config.latestVersion, platform)

    /**
     * Read off Better Auth rather than off `env`, because the two can
     * disagree: Apple only registers if the client secret JWT was actually
     * signed from the key, so a malformed `APPLE_PRIVATE_KEY` leaves the
     * variables set and the provider absent. What the client needs to know is
     * whether a sign-in would complete, which is this.
     */
    const registered = app.auth.options.socialProviders ?? {}

    const body: AppConfigResponse = {
      ...config,
      // See `appConfigResponseSchema`: installed builds older than the
      // redesign's removal of the switch still read it.
      flags: { ...config.flags, v3Home: true, proPerks: true },
      updateRequired: isUpdateRequired(version, minimum),
      updateAvailable: isUpdateAvailable(version, latest),
      authProviders: {
        google: Boolean(registered.google),
        apple: Boolean(registered.apple),
        facebook: Boolean(registered.facebook),
        discord: Boolean(registered.discord),
      },
      voiceService: !(app.tts instanceof NotConfiguredTtsProvider),
      transcriptService: !(app.stt instanceof NotConfiguredSttProvider),
      // A relay to carry calls, and the operator's switch left on. The config
      // is the one already read above, so this costs nothing.
      callService: app.ice.configured && config.flags.callsEnabled,
      // Both switches: a key, and the operator's flag, which starts off. The
      // key alone is shared with the assistant and turns nothing on.
      copilotService: app.copilot !== null && config.flags.copilotEnabled,
    }
    // Short cache: long enough to absorb a launch stampede, short enough that
    // turning maintenance on is not stuck behind a CDN.
    return reply.header('cache-control', 'public, max-age=10').send(body)
  })
}
