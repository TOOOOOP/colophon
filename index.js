/**
 * Colophon（卷末）— a Host plugin that keeps a local, token-free conclusion
 * digest for every conversation, so reopening an old session can start from
 * its final state instead of replaying its full history.
 *
 * The Client half (composer card, settings page, recovery banner) is P2; this
 * entry only mounts the host runtime and its read-only `/api/colophon/*`
 * surface.
 * @module dsh-colophon
 */

import Schema from '@deepseek-ai/schemastery'
import { install } from './lib/app.js'

/** Cordis plugin name. */
export const name = 'colophon'

/** Required Host services. */
export const inject = ['sessions', 'sessionPersistence', 'connection', 'llm']

/** Plugin configuration. */
export const Config = Schema.object({
  /** Master switch. */
  enabled: Schema.boolean().default(true),
  /** Summary engine: `rules` is local and free; `api` spends model tokens. */
  engine: Schema.union([Schema.const('rules'), Schema.const('api')]).default('rules'),
  api: Schema.object({
    provider: Schema.string().default('deepseek-official'),
    model: Schema.string().default('deepseek-chat'),
    maxInputTokens: Schema.number().default(32_000),
    maxOutputTokens: Schema.number().default(1_024),
    temperature: Schema.number().default(0.2),
    priceInCNYPerM: Schema.number().default(2),
    priceOutCNYPerM: Schema.number().default(8),
    maxCostPerSummaryCNY: Schema.number().default(0.05),
    dailyTokenBudget: Schema.number().default(200_000),
    overCap: Schema.union([Schema.const('queue'), Schema.const('skip')]).default('queue'),
  }),
  triggers: Schema.object({
    onIdle: Schema.any().default({ enabled: true, engine: 'inherit' }),
    onSwitch: Schema.any().default({ enabled: true, engine: 'inherit' }),
    closeBatch: Schema.any().default({ enabled: false, engine: 'inherit' }),
    closeBatchMaxSessions: Schema.number().default(10),
  }),
  /** Blocks shown in the digest, in the order the settings page lists them. */
  sections: Schema.array(Schema.string()).default(['goal', 'conclusion', 'decisions', 'nextSteps', 'risks']),
  filter: Schema.object({
    minMessages: Schema.number().default(2),
    minTokens: Schema.number().default(100),
    maxAgeDays: Schema.number().default(30),
    sessionTypes: Schema.array(Schema.string()).default(['root']),
  }),
  retention: Schema.object({
    digests: Schema.number().default(500),
    usageDays: Schema.number().default(180),
  }),
  debug: Schema.boolean().default(false),
})

/**
 * Mount the Colophon runtime.
 * @param {import('@deepseek-ai/cordis').Context} ctx Host plugin context.
 * @param {any} config validated Config value.
 */
export function apply(ctx, config) {
  const runtime = install(ctx, config)
  ctx.effect(() => () => { void runtime.dispose() }, 'colophon: runtime')
}
