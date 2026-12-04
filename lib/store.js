/**
 * Durable Colophon state: digests, per-session checkpoints, the pending API
 * queue and the process lifecycle marker used for crash detection.
 * @module dsh-colophon/lib/store
 */

import { readdir, stat, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { readJson, writeJson, writeJsonSync } from './files.js'

/**
 * A crash marker: `clean` when the host exited through its exit hook,
 * anything else (missing or `running`) means the last shutdown was not clean.
 */
export class Store {
  /**
   * @param {string} root data root (`<DSH_HOME>/storages/colophon`).
   */
  constructor(root) {
    this.root = root
    this.digestsDir = join(root, 'digests')
    this.checkpointsDir = join(root, 'checkpoints')
    this.statePath = join(root, 'state.json')
    this.lifecyclePath = join(root, 'lifecycle.json')
    /** @type {Record<string, {title?: string|null, digestAt?: number, digestEvents?: number, updatedAt?: number}>} */
    this.sessions = {}
    /** @type {{sessionId: string, reason: string, queuedAt: number}[]} */
    this.queue = []
    /** Persisted setting overrides from the settings page (P2). */
    this.settings = {}
    /** When the last unclean shutdown was observed, if any. */
    this.crashAt = null
    /** @type {Promise<void>} */
    this.#persistChain = Promise.resolve()
    this.crashDetected = false
    this.cleanShutdown = false
  }

  /** @type {Promise<void>} */
  #persistChain

  /**
   * Load state and classify the previous shutdown.
   * @returns {Promise<void>}
   */
  async init() {
    const lifecycle = await readJson(this.lifecyclePath, null)
    this.cleanShutdown = lifecycle?.state === 'clean'
    this.crashDetected = !this.cleanShutdown
    this.crashAt = this.crashDetected && typeof lifecycle?.at === 'number' ? lifecycle.at : null
    const state = await readJson(this.statePath, null)
    if (state && typeof state === 'object') {
      if (state.sessions && typeof state.sessions === 'object') this.sessions = state.sessions
      if (Array.isArray(state.queue)) this.queue = state.queue.filter(item => item && typeof item.sessionId === 'string')
      if (state.settings && typeof state.settings === 'object') this.settings = state.settings
    }
    // From here on a crash leaves `running` behind, which the next start reads
    // as unclean.
    this.markRunning()
  }

  /**
   * Synchronously mark the process as running (called from `apply` and init).
   */
  markRunning() {
    writeJsonSync(this.lifecyclePath, { v: 1, state: 'running', pid: process.pid, at: Date.now() })
  }

  /**
   * Synchronously mark a clean shutdown (called from `process.on('exit')`).
   */
  markClean() {
    writeJsonSync(this.lifecyclePath, { v: 1, state: 'clean', pid: process.pid, at: Date.now() })
  }

  /**
   * Path of one session's digest.
   * @param {string} sessionId session id.
   * @returns {string}
   */
  digestPath(sessionId) {
    return join(this.digestsDir, `${sessionId}.json`)
  }

  /**
   * Path of one session's checkpoint.
   * @param {string} sessionId session id.
   * @returns {string}
   */
  checkpointPath(sessionId) {
    return join(this.checkpointsDir, `${sessionId}.json`)
  }

  /**
   * Read a digest.
   * @param {string} sessionId session id.
   * @returns {Promise<object|null>}
   */
  async getDigest(sessionId) {
    const digest = await readJson(this.digestPath(sessionId), null)
    return digest && typeof digest === 'object' ? digest : null
  }

  /**
   * Persist a digest and update the session index.
   * @param {object} digest digest record.
   * @returns {Promise<void>}
   */
  async saveDigest(digest) {
    await writeJson(this.digestPath(digest.sessionId), digest)
    this.sessions[digest.sessionId] = {
      title: digest.title ?? null,
      digestAt: digest.updatedAt,
      digestEvents: digest.seq ?? 0,
      updatedAt: Date.now(),
    }
    this.persist()
  }

  /**
   * Remove one digest (the checkpoint stays; the conversation is untouched).
   * @param {string} sessionId session id.
   * @returns {Promise<boolean>}
   */
  async deleteDigest(sessionId) {
    let removed = false
    try {
      await unlink(this.digestPath(sessionId))
      removed = true
    } catch { /* already gone */ }
    if (this.sessions[sessionId]) {
      this.sessions[sessionId] = { ...this.sessions[sessionId], digestAt: null, digestEvents: 0, updatedAt: Date.now() }
      this.persist()
    }
    return removed
  }

  /**
   * Persist a checkpoint (no state mutation).
   * @param {object} checkpoint session tail snapshot.
   * @returns {Promise<void>}
   */
  async saveCheckpoint(checkpoint) {
    await writeJson(this.checkpointPath(checkpoint.sessionId), checkpoint)
  }

  /**
   * Synchronous checkpoint write for the process exit path.
   * @param {string} sessionId session id.
   * @param {object} checkpoint session tail snapshot.
   */
  saveCheckpointSync(sessionId, checkpoint) {
    writeJsonSync(this.checkpointPath(sessionId), checkpoint)
  }

  /**
   * Read a checkpoint.
   * @param {string} sessionId session id.
   * @returns {Promise<object|null>}
   */
  async getCheckpoint(sessionId) {
    const checkpoint = await readJson(this.checkpointPath(sessionId), null)
    return checkpoint && typeof checkpoint === 'object' ? checkpoint : null
  }

  /**
   * Digests, newest first, without their Markdown body.
   * @param {{limit?: number}} [options] paging.
   * @returns {Promise<object[]>}
   */
  async listDigests(options = {}) {
    const limit = Math.max(1, Math.min(200, Number(options.limit ?? 50)))
    let names
    try {
      names = await readdir(this.digestsDir)
    } catch {
      return []
    }
    const rows = []
    for (const name of names) {
      if (!name.endsWith('.json')) continue
      const digest = await readJson(join(this.digestsDir, name), null)
      if (digest && typeof digest === 'object') {
        const { markdown, ...rest } = digest
        rows.push(rest)
      }
    }
    rows.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    return rows.slice(0, limit)
  }

  /**
   * Persist the full effective configuration as settings overrides (P2).
   * @param {object} settings effective config snapshot.
   */
  saveSettings(settings) {
    this.settings = settings
    writeJsonSync(this.statePath, { v: 1, sessions: this.sessions, queue: this.queue, settings: this.settings })
  }

  /**
   * Queue an API summary for a later confirmed run.
   * @param {string} sessionId session id.
   * @param {string} reason queue reason.
   */
  queueJob(sessionId, reason) {
    if (this.queue.some(item => item.sessionId === sessionId)) return
    this.queue.push({ sessionId, reason, queuedAt: Date.now() })
    this.persist()
  }

  /**
   * Remove a queued job.
   * @param {string} sessionId session id.
   */
  dequeueJob(sessionId) {
    this.queue = this.queue.filter(item => item.sessionId !== sessionId)
    this.persist()
  }

  /**
   * Schedule a state write; writes are serialized and coalesced.
   */
  persist() {
    this.#persistChain = this.#persistChain
      .then(() => writeJson(this.statePath, { v: 1, sessions: this.sessions, queue: this.queue, settings: this.settings }))
      .catch(() => {})
  }

  /**
   * Wait for pending state writes.
   * @returns {Promise<void>}
   */
  async settled() {
    await this.#persistChain
  }

  /**
   * Delete the oldest digests beyond the retention count.
   * @param {number} keep digests to keep.
   * @returns {Promise<number>} number removed.
   */
  async prune(keep) {
    let names
    try {
      names = await readdir(this.digestsDir)
    } catch {
      return 0
    }
    const entries = []
    for (const name of names) {
      if (!name.endsWith('.json')) continue
      const file = join(this.digestsDir, name)
      try {
        const info = await stat(file)
        entries.push({ file, at: info.mtimeMs })
      } catch {
        // removed concurrently
      }
    }
    entries.sort((a, b) => b.at - a.at)
    let removed = 0
    for (const entry of entries.slice(Math.max(0, keep))) {
      try {
        await unlink(entry.file)
        removed += 1
      } catch {
        // already gone
      }
    }
    return removed
  }
}
