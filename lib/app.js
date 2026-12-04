/**
 * Colophon host wiring: event collection, turn-end checkpoints, local rules
 * digests, crash recovery and the read-only HTTP surface the Client half uses
 * in P2.
 * @module dsh-colophon/lib/app
 */

import { ensureDir } from './files.js'
import { dataRoot } from './files.js'
import { Collector, SessionTail } from './collect.js'
import { buildApiMessages, estimateCost, parseApiDigest } from './api.js'
import { DEFAULT_SECTIONS, RULES_VERSION, SECTION_IDS, buildDigest, shouldSummarize } from './digest.js'
import { Store } from './store.js'
import { UsageLedger, costCNY, rangeOf } from './usage.js'
import { isInjectedText } from './text.js'

/** Engines a single trigger may use; `inherit` follows the global engine. */
export const TRIGGER_ENGINES = ['inherit', 'rules', 'api', 'smart']

/** Read a trigger setting that may be a legacy boolean or an object. */
function readTrigger(value, fallbackEnabled) {
  if (typeof value === 'boolean') return { enabled: value, engine: 'inherit' }
  if (value && typeof value === 'object') {
    const engine = TRIGGER_ENGINES.includes(value.engine) ? value.engine : 'inherit'
    return { enabled: value.enabled !== false, engine }
  }
  return { enabled: fallbackEnabled, engine: 'inherit' }
}

import { estimateTokens } from './text.js'

/** Turn-end digest delay. */
const DIGEST_DELAY_MS = 1_200
/** Periodic checkpoint flush, so a hard kill loses little. */
const CHECKPOINT_INTERVAL_MS = 30_000
/** Backfill: skip logs larger than this (defensive, a corrupted log). */
const MAX_BACKFILL_BYTES = 24 * 1024 * 1024

/**
 * Coerce the Config service value into the shape the app uses (the schema
 * supplies defaults; tests and hand-written configs may omit parts).
 * @param {any} config parsed Config value.
 * @returns {any}
 */
export function normalizeConfig(config) {
  const source = config && typeof config === 'object' ? config : {}
  return {
    enabled: source.enabled !== false,
    engine: source.engine === 'api' ? 'api' : 'rules',
    api: {
      provider: String(source.api?.provider ?? ''),
      model: String(source.api?.model ?? 'deepseek-chat'),
      maxInputTokens: Number(source.api?.maxInputTokens ?? 32_000),
      maxOutputTokens: Number(source.api?.maxOutputTokens ?? 1_024),
      temperature: Number(source.api?.temperature ?? 0.2),
      priceInCNYPerM: Number(source.api?.priceInCNYPerM ?? 2),
      priceOutCNYPerM: Number(source.api?.priceOutCNYPerM ?? 8),
      maxCostPerSummaryCNY: Number(source.api?.maxCostPerSummaryCNY ?? 0.05),
      dailyTokenBudget: Number(source.api?.dailyTokenBudget ?? 200_000),
      overCap: ['skip', 'queue', 'force'].includes(source.api?.overCap) ? source.api.overCap : 'queue',
    },
    triggers: {
      onIdle: readTrigger(source.triggers?.onIdle, true),
      onSwitch: readTrigger(source.triggers?.onSwitch, true),
      closeBatch: readTrigger(source.triggers?.closeBatch, false),
      closeBatchMaxSessions: Number(source.triggers?.closeBatchMaxSessions ?? 10),
    },
    sections: Array.isArray(source.sections) && source.sections.length > 0
      ? [...new Set(source.sections.filter(id => typeof id === 'string' && SECTION_IDS.includes(id)))]
      : [...DEFAULT_SECTIONS],
    filter: {
      minMessages: Number(source.filter?.minMessages ?? 2),
      minTokens: Number(source.filter?.minTokens ?? 100),
      maxAgeDays: Number(source.filter?.maxAgeDays ?? 30),
      sessionTypes: Array.isArray(source.filter?.sessionTypes) ? source.filter.sessionTypes : ['root'],
    },
    retention: {
      digests: Number(source.retention?.digests ?? 500),
      usageDays: Number(source.retention?.usageDays ?? 180),
    },
    debug: source.debug === true,
  }
}

/**
 * Sanitize a settings-page patch into the whitelisted config shape (P2).
 * Unknown keys are dropped; non-finite numbers are ignored.
 * @param {any} patch raw patch.
 * @returns {any} clean patch.
 */
export function sanitizeSettings(patch) {
  const out = {}
  if (!patch || typeof patch !== 'object') return out
  if (typeof patch.enabled === 'boolean') out.enabled = patch.enabled
  if (patch.engine === 'rules' || patch.engine === 'api') out.engine = patch.engine
  const number = (value) => {
    const n = Number(value)
    return Number.isFinite(n) && n >= 0 ? n : undefined
  }
  if (patch.api && typeof patch.api === 'object') {
    const api = {}
    if (typeof patch.api.provider === 'string') api.provider = patch.api.provider.slice(0, 120)
    if (typeof patch.api.model === 'string' && patch.api.model.trim() !== '') api.model = patch.api.model.trim().slice(0, 120)
    for (const key of ['maxInputTokens', 'maxOutputTokens', 'priceInCNYPerM', 'priceOutCNYPerM', 'maxCostPerSummaryCNY', 'dailyTokenBudget']) {
      const n = number(patch.api[key])
      if (n !== undefined) api[key] = n
    }
    if (patch.api.overCap === 'queue' || patch.api.overCap === 'skip') api.overCap = patch.api.overCap
    if (Object.keys(api).length > 0) out.api = api
  }
  if (patch.triggers && typeof patch.triggers === 'object') {
    const triggers = {}
    for (const key of ['onIdle', 'onSwitch', 'closeBatch']) {
      const value = patch.triggers[key]
      if (typeof value === 'boolean') {
        triggers[key] = { enabled: value, engine: 'inherit' }
      } else if (value && typeof value === 'object') {
        const item = {}
        if (typeof value.enabled === 'boolean') item.enabled = value.enabled
        if (TRIGGER_ENGINES.includes(value.engine)) item.engine = value.engine
        if (Object.keys(item).length > 0) triggers[key] = item
      }
    }
    const max = number(patch.triggers.closeBatchMaxSessions)
    if (max !== undefined) triggers.closeBatchMaxSessions = Math.max(1, Math.min(50, Math.round(max)))
    if (Object.keys(triggers).length > 0) out.triggers = triggers
  }
  if (Array.isArray(patch.sections)) {
    const sections = [...new Set(patch.sections.filter(id => typeof id === 'string' && SECTION_IDS.includes(id)))]
    out.sections = sections.length > 0 ? sections : [...DEFAULT_SECTIONS]
  }
  if (patch.filter && typeof patch.filter === 'object') {
    const filter = {}
    for (const key of ['minMessages', 'minTokens', 'maxAgeDays']) {
      const n = number(patch.filter[key])
      if (n !== undefined) filter[key] = Math.round(n)
    }
    if (Object.keys(filter).length > 0) out.filter = filter
  }
  return out
}

/**
 * Deep-merge a sanitized patch into the live config object (so every closure
 * that reads `config.*` sees the change immediately).
 * @param {any} config live config.
 * @param {any} patch clean patch.
 */
export function mergeSettings(config, patch) {
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const target = config[key] && typeof config[key] === 'object' ? config[key] : {}
      config[key] = target
      mergeSettings(target, value)
    } else {
      config[key] = value
    }
  }
  return config
}

/** Deep clone a plain config object for transmission. */
function snapshotConfig(config) {
  return JSON.parse(JSON.stringify(config))
}

/**
 * Build the Colophon runtime and wire it onto a Host context.
 * @param {import('@deepseek-ai/cordis').Context} ctx Host plugin context.
 * @param {any} rawConfig Config service value.
 * @returns {{ app: object, dispose: () => Promise<void> }}
 */
export function install(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const log = (message) => { try { ctx.logger?.info?.(`colophon: ${message}`) } catch { /* logger optional */ } }
  const warn = (message) => { try { ctx.logger?.warn?.(`colophon: ${message}`) } catch { /* logger optional */ } }
  const root = dataRoot()
  const store = new Store(root)
  const ledger = new UsageLedger(root)
  const collector = new Collector()
  /** @type {Map<string, object>} */
  const dirty = new Map()
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const digestTimers = new Map()
  /** @type {{crashDetected: boolean, scanned: number, created: number, skipped: number, running: boolean}} */
  const recovery = { crashDetected: false, scanned: 0, created: 0, skipped: 0, running: false }
  /** Serializes API summaries so the daily budget cannot be raced. */
  let apiLock = Promise.resolve()
  /** The session that last received a user message, for the switch trigger. */
  let activeSessionId = ''

  /** @type {Promise<void>} */
  const ready = (async () => {
    await ensureDir(root)
    await store.init()
    recovery.crashDetected = store.crashDetected
    // Settings-page overrides survive restarts; they win over the yml Config.
    if (store.settings && Object.keys(store.settings).length > 0) {
      mergeSettings(config, sanitizeSettings(store.settings))
    }
    if (store.crashDetected) warn('last shutdown was not clean; rebuilding stale digests locally (0 tokens)')
    await ledger.init(config.retention.usageDays)
  })().catch(error => {
    warn(`initialization failed, running degraded: ${String(error)}`)
  })

  /**
   * Write one session's checkpoint now, and its digest when it qualifies.
   * @param {string} sessionId session id.
   * @param {any} [liveSession] live session (absent for a tail kept across turns).
   * @param {{digest?: boolean}} [options] whether to rebuild the digest.
   * @returns {Promise<void>}
   */
  async function flushSession(sessionId, liveSession, options = {}) {
    await ready
    const tail = collector.tail(sessionId, liveSession?.header?.createdAt)
    const checkpoint = tail.snapshot()
    dirty.set(sessionId, checkpoint)
    try {
      await store.saveCheckpoint(checkpoint)
    } catch (error) {
      warn(`checkpoint write failed for ${sessionId}: ${String(error)}`)
      return
    }
    if (options.digest === false) return
    try {
      await writeDigestFor(sessionId, checkpoint, 'turn-end')
    } catch (error) {
      warn(`digest build failed for ${sessionId}: ${String(error)}`)
    }
  }

  /**
   * Debounce a digest rebuild for one session.
   * @param {string} sessionId session id.
   * @param {any} liveSession live session.
   */
  function scheduleDigest(sessionId, liveSession) {
    const previous = digestTimers.get(sessionId)
    if (previous !== undefined) clearTimeout(previous)
    digestTimers.set(sessionId, setTimeout(() => {
      digestTimers.delete(sessionId)
      void flushSession(sessionId, liveSession)
    }, DIGEST_DELAY_MS))
  }

  /**
   * One-session-event listener.
   * @param {any} session the session whose log grew.
   * @param {any} event the appended event.
   */
  function onSessionEvent(session, event) {
    if (!config.enabled) return
    const sessionId = String(session?.id ?? '')
    if (sessionId === '') return
    const type = event?.type
    if (type === 'user/message' || type === 'assistant/message' || type === 'tool/call' || type === 'tool/result') {
      if (type === 'user/message') {
        const previous = activeSessionId
        activeSessionId = sessionId
        if (previous !== '' && previous !== sessionId && config.triggers.onSwitch.enabled) {
          const previousLive = ctx.sessions.get?.(previous)
          void flushSession(previous, previousLive)
        }
      }
      collector.handle(sessionId, event, session.header?.createdAt)
      return
    }
    if (type === 'turn/end') {
      collector.handle(sessionId, event, session.header?.createdAt)
      scheduleDigest(sessionId, { header: session.header })
      return
    }
    if (type === 'session/end-seed') {
      // A restored/forked log replays old messages; nothing to collect.
    }
  }

  /**
   * Agent status listener: flush on idle (covers switching sessions and the
   * end of a turn).
   * @param {{agent: {id: string}, status: 'idle'|'running'}} payload status transition.
   */
  function onAgentStatus(payload) {
    if (!config.enabled || payload?.status !== 'idle') return
    const sessionId = String(payload.agent?.id ?? '')
    if (sessionId === '') return
    const live = ctx.sessions.get?.(sessionId)
    void flushSession(sessionId, live)
  }

  /**
   * Rebuild digests for stored sessions whose log moved past their digest.
   * @returns {Promise<void>}
   */
  async function backfill() {
    if (recovery.running) return
    recovery.running = true
    try {
      await ready
      const snapshots = await ctx.sessionPersistence.list()
      const cutoff = Date.now() - config.filter.maxAgeDays * 86_400_000
      for (const snapshot of snapshots) {
        const header = snapshot.header
        const sessionId = String(header.id)
        recovery.scanned += 1
        const type = header.origin === 'subagent' ? 'subagent' : 'root'
        if (!config.filter.sessionTypes.includes(type)) { recovery.skipped += 1; continue }
        if (typeof snapshot.sizeBytes === 'number' && snapshot.sizeBytes > MAX_BACKFILL_BYTES) { recovery.skipped += 1; continue }
        const digest = await store.getDigest(sessionId)
        const events = Number(snapshot.eventCount ?? 0)
        const behind = !digest || Number(digest.seq ?? 0) < events
        const outdatedRules = digest && digest.engine !== 'api' && Number(digest.rulesVersion ?? 0) !== RULES_VERSION
        if (digest && !behind && !outdatedRules) { recovery.skipped += 1; continue }
        if (!digest && typeof header.createdAt === 'number' && header.createdAt < cutoff) { recovery.skipped += 1; continue }
        try {
          const handle = await ctx.sessionPersistence.open(sessionId, 'read')
          const result = await handle.read()
          await handle.close()
          const tail = new SessionTail(sessionId, header.createdAt ?? Date.now())
          for (const event of result.events) tail.handle(event)
          const checkpoint = tail.snapshot()
          if (!shouldSummarize(checkpoint, config.filter).ok) { recovery.skipped += 1; continue }
          await store.saveCheckpoint(checkpoint)
          await store.saveDigest(buildDigest(checkpoint, { engine: 'rules', now: Date.now(), sections: config.sections }))
          recovery.created += 1
          log(`recovered digest for ${sessionId}`)
        } catch (error) {
          warn(`backfill failed for ${sessionId}: ${String(error)}`)
        }
      }
      await store.prune(config.retention.digests)
      if (recovery.created > 0) log(`backfill done: ${recovery.created} digest(s) rebuilt, ${recovery.skipped} skipped`)
    } finally {
      recovery.running = false
    }
  }

  /**
   * Persist one session's digest through the configured engine; the API path
   * always falls back to the local rules engine when the call cannot run.
   * @param {string} sessionId session id.
   * @param {any} checkpoint session tail snapshot.
   * @param {string} trigger why the digest is being written.
   * @returns {Promise<object|null>}
   */
  /**
   * Which engine a trigger should use, honoring the global API switch.
   * @param {string} trigger trigger name.
   * @returns {'rules'|'api'|'smart'}
   */
  function resolveEngine(trigger) {
    if (config.engine !== 'api') return 'rules'
    const per = config.triggers?.[trigger]?.engine ?? 'inherit'
    if (per === 'rules') return 'rules'
    if (per === 'api') return 'api'
    if (per === 'smart') return 'smart'
    return 'api'
  }

  async function writeDigestFor(sessionId, checkpoint, trigger) {
    if (!shouldSummarize(checkpoint, config.filter).ok) return null
    const engine = resolveEngine(trigger)
    if (engine === 'api' || engine === 'smart') {
      const digest = await tryApiDigest(sessionId, checkpoint, trigger, { smart: engine === 'smart' })
      if (digest) return digest
    }
    const digest = buildDigest(checkpoint, { engine: 'rules', now: Date.now(), sections: config.sections })
    await store.saveDigest(digest)
    return digest
  }

  /**
   * One budget-gated API summary. Refusals leave a durable queue reason so the
   * user can confirm the spend later; failures fall back to `rules`.
   * @param {string} sessionId session id.
   * @param {any} checkpoint session tail snapshot.
   * @param {string} trigger why the summary is wanted.
   * @returns {Promise<object|null>}
   */
  async function tryApiDigest(sessionId, checkpoint, trigger, options = {}) {
    if (!config.enabled) return null
    const api = config.api
    if (typeof ctx.llm?.stream !== 'function') {
      store.queueJob(sessionId, 'api-unavailable')
      await store.persist()
      return null
    }
    const built = buildApiMessages(checkpoint, config)
    const estimate = estimateCost(built, config)
    if (options.smart && estimate.costCNY > api.maxCostPerSummaryCNY * 0.6) {
      log(`smart engine kept ${sessionId} local: estimate ¥${estimate.costCNY.toFixed(4)}`)
      return null
    }
    const today = ledger.summary(Date.now()).day
    const overCap = estimate.costCNY > api.maxCostPerSummaryCNY
    const overDaily = today.tokens + estimate.inputTokens + estimate.outputTokens > api.dailyTokenBudget
    if (overCap || overDaily) {
      const reason = overCap ? 'over-cap' : 'daily-budget'
      if (api.overCap === 'queue') {
        store.queueJob(sessionId, reason)
        await store.persist()
        log(`queued ${sessionId}: ${reason}`)
        return null
      }
      if (api.overCap === 'skip') {
        log(`skipped ${sessionId}: ${reason}`)
        return null
      }
      warn(`generating ${sessionId} despite ${reason} (force)`)
    }
    const run = async () => {
      const abort = new AbortController()
      let text = ''
      let usage = null
      try {
        for await (const chunk of ctx.llm.stream({
          provider: api.provider || undefined,
          model: api.model || undefined,
          messages: built.messages,
          temperature: api.temperature,
          maxTokens: api.maxOutputTokens,
          signal: abort.signal,
        })) {
          if (chunk?.type === 'text-delta') text += String(chunk.text ?? '')
          else if (chunk?.type === 'usage') usage = chunk.usage
        }
      } catch (error) {
        warn(`api summary failed for ${sessionId}: ${String(error?.message ?? error)}`)
        return null
      }
      const real = {
        inputTokens: Number(usage?.inputTokens) || estimate.inputTokens,
        outputTokens: Number(usage?.outputTokens) || estimateTokens(text),
      }
      const cost = costCNY(real, { inCNYPerM: api.priceInCNYPerM, outCNYPerM: api.priceOutCNYPerM })
      try {
        await ledger.record({ sessionId, engine: 'api', provider: api.provider, model: api.model, usage: real, costCNY: cost, trigger, ok: true })
      } catch (error) {
        warn(`usage record failed for ${sessionId}: ${String(error)}`)
      }
      const digest = parseApiDigest(text, checkpoint, { model: api.model, usage: real, now: Date.now(), sections: config.sections })
      await store.saveDigest(digest)
      store.dequeueJob(sessionId)
      await store.persist()
      log(`api digest for ${sessionId}: ${real.inputTokens} in / ${real.outputTokens} out ≈ ¥${cost.toFixed(4)}`)
      return digest
    }
    apiLock = apiLock.then(run, run)
    return apiLock
  }

  /**
   * Load a session tail for a queued job: live, stored checkpoint, then log.
   * @param {string} sessionId session id.
   * @returns {Promise<any|null>}
   */
  async function loadCheckpoint(sessionId) {
    const live = ctx.sessions.get?.(sessionId)
    if (live) return collector.tail(sessionId, live.header?.createdAt).snapshot()
    const stored = await store.getCheckpoint(sessionId)
    if (stored) return stored
    try {
      const handle = await ctx.sessionPersistence.open(sessionId, 'read')
      const result = await handle.read()
      await handle.close()
      const tail = new SessionTail(sessionId, result.events[0]?.at ?? Date.now())
      for (const event of result.events) tail.handle(event)
      return tail.snapshot()
    } catch (error) {
      warn(`queue could not read ${sessionId}: ${String(error)}`)
      return null
    }
  }

  /**
   * Work the durable queue: rules digests always succeed; API jobs respect the
   * same budget gate and stay queued when it refuses.
   * @returns {Promise<{sessionId: string, ok: boolean, engine?: string, reason?: string}[]>}
   */
  async function runQueue() {
    await ready
    const items = Array.isArray(store.queue) ? [...store.queue] : []
    const results = []
    for (const item of items) {
      const sessionId = String(item?.sessionId ?? '')
      if (sessionId === '') continue
      const checkpoint = await loadCheckpoint(sessionId)
      if (!checkpoint) {
        store.dequeueJob(sessionId)
        await store.persist()
        results.push({ sessionId, ok: false, reason: 'no-data' })
        continue
      }
      if (config.engine !== 'api') {
        await store.saveDigest(buildDigest(checkpoint, { engine: 'rules', now: Date.now(), sections: config.sections }))
        store.dequeueJob(sessionId)
        await store.persist()
        results.push({ sessionId, ok: true, engine: 'rules' })
        continue
      }
      const digest = await tryApiDigest(sessionId, checkpoint, String(item?.reason ?? 'queue'))
      results.push({ sessionId, ok: digest !== null, ...(digest === null ? { reason: 'still-blocked' } : {}) })
      await store.persist()
    }
    return results
  }

  /**
   * At a clean exit, mark the open sessions for a batch API summary next launch.
   * Synchronous by design: the `exit` hook cannot await.
   */
  function queueCloseBatchSync() {
    if (!config.enabled || !config.triggers.closeBatch.enabled) return
    for (const sessionId of collector.ids().slice(0, Math.max(1, config.triggers.closeBatchMaxSessions))) {
      store.queueJob(sessionId, 'close-batch')
    }
    try {
      store.saveSettings(config)
    } catch {
      // best effort on exit
    }
  }

  /** @param {unknown} body JSON body. @param {number} [status] HTTP status. */
  const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

  /**
   * Merge a settings-page patch into the live config and persist the snapshot.
   * @param {any} patch raw patch.
   * @returns {any} effective config snapshot.
   */
  function applySettingsPatch(patch) {
    mergeSettings(config, sanitizeSettings(patch))
    store.saveSettings(config)
    return snapshotConfig(config)
  }

  /**
   * Build (or rebuild) one session's rules digest right now: live tail when
   * the session is attached, stored checkpoint otherwise, and finally a log
   * read for sessions untouched since the last restart.
   * @param {string} sessionId session id.
   * @returns {Promise<object|null>}
   */
  async function summarizeNow(sessionId) {
    await ready
    let checkpoint = null
    const live = ctx.sessions.get?.(sessionId)
    if (live) checkpoint = collector.tail(sessionId, live.header?.createdAt).snapshot()
    if (!checkpoint) checkpoint = await store.getCheckpoint(sessionId)
    if (!checkpoint) {
      try {
        const handle = await ctx.sessionPersistence.open(sessionId, 'read')
        const result = await handle.read()
        await handle.close()
        const tail = new SessionTail(sessionId, result.events[0]?.at ?? Date.now())
        for (const event of result.events) tail.handle(event)
        checkpoint = tail.snapshot()
      } catch (error) {
        warn(`summarize failed to read ${sessionId}: ${String(error)}`)
        return null
      }
    }
    if (!checkpoint) return null
    return writeDigestFor(sessionId, checkpoint, 'manual')
  }


  /**
   * Status payload for the Client (P2) and for `/api/colophon/status`.
   * @returns {Promise<object>}
   */
  async function status() {
    await ready
    const now = Date.now()
    const summaries = ledger.summary(now)
    return {
      enabled: config.enabled,
      engine: config.engine,
      recovery: { ...recovery, crashDetected: store.crashDetected, crashAt: store.crashAt },
      apiAvailable: typeof ctx.llm?.stream === 'function',
      api: { provider: config.api.provider, model: config.api.model },
      queue: store.queue.length,
      queueCount: store.queue.length,
      queueItems: store.queue.slice(0, 50),
      sessions: Object.keys(store.sessions).length,
      usage: {
        hour: summaries.hour,
        day: summaries.day,
        week: summaries.week,
        month: summaries.month,
        price: { inCNYPerM: config.api.priceInCNYPerM, outCNYPerM: config.api.priceOutCNYPerM },
        dailyTokenBudget: config.api.dailyTokenBudget,
      },
      dataRoot: root,
    }
  }

  const disposers = []
  disposers.push(ctx.on('session/event', onSessionEvent))
  disposers.push(ctx.on('agent/status', onAgentStatus))

  // Periodic checkpoints (a hard kill between turns loses at most one turn).
  const interval = setInterval(() => {
    for (const sessionId of collector.ids()) void flushSession(sessionId, undefined, { digest: false })
  }, CHECKPOINT_INTERVAL_MS)
  interval.unref?.()


  /** Count non-empty, non-injected messages in a live session. */
  function contentMessageCount(messages) {
    let count = 0
    for (const message of messages ?? []) {
      const text = typeof message?.content === 'string'
        ? message.content
        : Array.isArray(message?.content)
          ? message.content.map(part => (part?.type === 'text' ? String(part.text ?? '') : '')).join(' ')
          : ''
      if (text.trim() !== '' && !isInjectedText(text)) count += 1
    }
    return count
  }

  /** Does a session have anything worth summarizing? */
  async function sessionHint(sessionId) {
    const digest = await store.getDigest(sessionId)
    if (digest) return { sessionId, hasContent: true, messageCount: Number(digest.messageCount ?? 0), hasDigest: true }
    const live = ctx.sessions?.get?.(sessionId)
    if (live) {
      const messages = typeof live.deriveMessages === 'function' ? live.deriveMessages() : []
      const messageCount = contentMessageCount(messages)
      return { sessionId, hasContent: messageCount > 0, messageCount, hasDigest: false }
    }
    const checkpoint = await store.getCheckpoint(sessionId)
    const messageCount = Number(checkpoint?.messageCount ?? 0)
    return { sessionId, hasContent: messageCount > 0, messageCount, hasDigest: false }
  }

  /** Provider/model catalog of the signed-in account (best effort). */
  function modelCatalog() {
    const providers = []
    try {
      for (const provider of ctx.llm?.listProviders?.() ?? []) {
        const id = String(provider?.id ?? provider?.name ?? '')
        if (id === '') continue
        const models = []
        for (const model of provider?.models ?? provider?.modelList ?? []) {
          const modelId = typeof model === 'string' ? model : String(model?.id ?? model?.name ?? '')
          if (modelId !== '') models.push({ id: modelId, label: typeof model === 'string' ? model : String(model?.title ?? model?.label ?? modelId) })
        }
        providers.push({ id, title: String(provider?.title ?? provider?.label ?? provider?.name ?? id), models })
      }
    } catch { /* llm catalog unavailable */ }
    if (providers.length === 0) {
      providers.push({ id: 'deepseek-official', title: 'DeepSeek', models: [{ id: 'deepseek-chat', label: 'deepseek-chat' }, { id: 'deepseek-reasoner', label: 'deepseek-reasoner' }] })
    }
    return providers
  }

  // Read-only HTTP surface, on the authenticated /api channel.
  const routes = [
    ctx.connection.fetch.register({
      path: '/api/colophon/status',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: () => status().then(
        value => json({ ok: true, value }),
        error => json({ ok: false, error: { code: 'status-failed', message: String(error?.message ?? error) } }),
      ),
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/summaries',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => {
        const limit = Number(new URL(request.url, 'http://colophon').searchParams.get('limit') ?? 50)
        return store.listDigests({ limit: Number.isFinite(limit) ? limit : 50 }).then(
          digests => json({ ok: true, value: { digests } }),
          error => json({ ok: false, error: { code: 'list-failed', message: String(error?.message ?? error) } }),
        )
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/summary',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => {
        const sessionId = new URL(request.url, 'http://colophon').searchParams.get('sessionId') ?? ''
        return store.getDigest(sessionId).then(
          digest => json({ ok: true, value: { digest } }),
          error => json({ ok: false, error: { code: 'read-failed', message: String(error?.message ?? error) } }),
        )
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/backfill',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: () => {
        void backfill()
        return Promise.resolve(json({ ok: true, value: { started: true } }))
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/config',
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: async request => {
        if (request.method === 'GET') return json({ ok: true, value: { config: snapshotConfig(config) } })
        try {
          const body = await request.json()
          const value = applySettingsPatch(body?.patch ?? body)
          void backfill()
          return json({ ok: true, value: { config: value } })
        } catch (error) {
          return json({ ok: false, error: { code: 'config-failed', message: String(error?.message ?? error) } })
        }
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/settings',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          const body = await request.json()
          const value = applySettingsPatch(body?.patch ?? body)
          void backfill()
          return json({ ok: true, value: { config: value } })
        } catch (error) {
          return json({ ok: false, error: { code: 'config-failed', message: String(error?.message ?? error) } })
        }
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/summarize',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          const body = await request.json()
          const sessionId = String(body?.sessionId ?? '')
          if (sessionId === '') return json({ ok: false, error: { code: 'bad-request', message: 'sessionId is required' } }, 400)
          const digest = await summarizeNow(sessionId)
          return json({ ok: true, value: { digest } })
        } catch (error) {
          return json({ ok: false, error: { code: 'summarize-failed', message: String(error?.message ?? error) } })
        }
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/queue/run',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: () => runQueue().then(
        results => json({ ok: true, value: { results, queue: store.queue } }),
        error => json({ ok: false, error: { code: 'queue-failed', message: String(error?.message ?? error) } }),
      ),
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/session-hint',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => {
        const sessionId = new URL(request.url, 'http://colophon').searchParams.get('sessionId') ?? ''
        return sessionHint(sessionId).then(
          value => json({ ok: true, value }),
          error => json({ ok: false, error: { code: 'hint-failed', message: String(error?.message ?? error) } }),
        )
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/models',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: () => Promise.resolve(json({ ok: true, value: { providers: modelCatalog() } })),
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/summary/delete',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async request => {
        try {
          const body = await request.json()
          const sessionId = String(body?.sessionId ?? '')
          if (sessionId === '') return json({ ok: false, error: { code: 'bad-request', message: 'sessionId is required' } }, 400)
          await store.deleteDigest(sessionId)
          return json({ ok: true, value: { deleted: sessionId } })
        } catch (error) {
          return json({ ok: false, error: { code: 'delete-failed', message: String(error?.message ?? error) } })
        }
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/summary/export',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => {
        const sessionId = new URL(request.url, 'http://colophon').searchParams.get('sessionId') ?? ''
        const work = sessionId === ''
          ? store.listDigests({ limit: 200 }).then(async rows => {
            const parts = []
            for (const row of rows) {
              const digest = await store.getDigest(row.sessionId)
              if (digest?.markdown) parts.push(digest.markdown)
            }
            return { markdown: parts.join('\n\n---\n\n'), count: parts.length }
          })
          : store.getDigest(sessionId).then(digest => ({ markdown: digest?.markdown ?? '', count: digest?.markdown ? 1 : 0 }))
        return work.then(
          value => json({ ok: true, value }),
          error => json({ ok: false, error: { code: 'export-failed', message: String(error?.message ?? error) } }),
        )
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/usage',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => {
        const params = new URL(request.url, 'http://colophon').searchParams
        const now = Date.now()
        const from = Number(params.get('from'))
        const to = Number(params.get('to'))
        const custom = Number.isFinite(from) && Number.isFinite(to) && from <= to ? { from, to } : undefined
        const summaries = ledger.summary(now, custom)
        return Promise.resolve(json({ ok: true, value: { now, ranges: summaries, custom: custom ?? null } }))
      },
    }),
    ctx.connection.fetch.register({
      path: '/api/colophon/usage/series',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => {
        const params = new URL(request.url, 'http://colophon').searchParams
        const now = Date.now()
        const from = Number(params.get('from'))
        const to = Number(params.get('to'))
        const kind = params.get('kind')
        const bucket = params.get('bucket') === 'hour' || kind === 'today' ? 'hour' : 'day'
        const hasCustom = params.get('from') !== null && params.get('to') !== null
        const range = hasCustom && Number.isFinite(from) && Number.isFinite(to) && from <= to
          ? { from, to }
          : ['today', 'week', 'month'].includes(kind)
            ? { from: rangeOf(now, kind).from, to: now }
            : { from: rangeOf(now, 'week').from, to: now }
        const points = ledger.series(bucket, range)
        return Promise.resolve(json({ ok: true, value: { bucket, from: range.from, to: range.to, points } }))
      },
    }),
  ]
  disposers.push(...routes)

  // Startup backfill runs behind the first turn; recovery is never blocking.
  setTimeout(() => { void backfill() }, 2_000).unref?.()

  // Mark a clean shutdown for crash detection; flush checkpoints synchronously.
  const onExit = () => {
    for (const [sessionId, checkpoint] of dirty) {
      try {
        store.saveCheckpointSync?.(sessionId, checkpoint)
      } catch {
        // best effort on exit
      }
    }
    queueCloseBatchSync()
    try {
      store.markClean()
    } catch {
      // best effort on exit
    }
  }
  process.on('exit', onExit)

  return {
    app: { store, ledger, collector, recovery, config, root, flushSession, backfill, status, summarizeNow, applySettingsPatch, writeDigestFor, tryApiDigest, runQueue },
    async dispose() {
      process.off('exit', onExit)
      clearInterval(interval)
      for (const timer of digestTimers.values()) clearTimeout(timer)
      digestTimers.clear()
      for (const dispose of disposers) {
        try { await dispose?.() } catch { /* already gone */ }
      }
      await store.settled()
    },
  }
}
