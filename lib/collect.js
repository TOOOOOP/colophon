/**
 * Live per-session tail collector.
 *
 * Colophon never stores the full history: it keeps a bounded tail (goal,
 * latest replies, file and command footprint, errors) that the rules engine
 * turns into a digest. Every `session/event` feeds this collector, so a crash
 * between turns loses at most the in-flight turn.
 * @module dsh-colophon/lib/collect
 */

import { firstLine, isContinuation, isInjectedText, messageText } from './text.js'

/** Bounded tail sizes. */
const MAX_USER_TEXTS = 8
const MAX_ASSISTANT_TEXTS = 4
const MAX_ASSISTANT_CHARS = 6000
const MAX_FILES = 24
const MAX_COMMANDS = 12
const MAX_ERRORS = 12

/**
 * Parse a tool call's JSON arguments.
 * @param {unknown} raw event arguments string.
 * @returns {Record<string, unknown>}
 */
export function toolArguments(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return {}
  try {
    const value = JSON.parse(raw)
    return value !== null && typeof value === 'object' ? /** @type {Record<string, unknown>} */ (value) : {}
  } catch {
    return {}
  }
}

/**
 * The file path a tool call touches, when it touches one.
 * @param {string} name tool name.
 * @param {Record<string, unknown>} args parsed arguments.
 * @returns {string|undefined}
 */
export function filePathOf(name, args) {
  for (const key of ['file_path', 'filePath', 'path', 'notebook_path']) {
    const value = args[key]
    if (typeof value === 'string' && value.trim() !== '') return value.trim()
  }
  return undefined
}

/**
 * The shell command a tool call runs, when it runs one.
 * @param {Record<string, unknown>} args parsed arguments.
 * @returns {string|undefined}
 */
export function commandOf(args) {
  const value = args.command ?? args.cmd
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

/** Tool names that mutate a file. */
const WRITE_TOOLS = new Set(['write', 'edit', 'str_replace_based_edit_tool', 'str_replace_editor', 'apply_patch', 'patch', 'multiedit'])
/** Tool names that execute a shell command. */
const SHELL_TOOLS = new Set(['bash', 'shell', 'run', 'exec', 'terminal', 'run_command'])

/**
 * One session's bounded tail.
 */
export class SessionTail {
  /**
   * @param {string} sessionId session id.
   * @param {number} [createdAt] session creation time (epoch ms).
   */
  constructor(sessionId, createdAt = Date.now()) {
    this.sessionId = sessionId
    this.createdAt = createdAt
    /** @type {string|null} */
    this.title = null
    this.turns = 0
    this.messageCount = 0
    this.estTokens = 0
    this.seq = 0
    /** @type {string[]} */
    this.userTexts = []
    this.assistantText = ''
    /** @type {string[]} */
    this.assistantTexts = []
    /** @type {Map<string, 'read'|'write'>} */
    this.files = new Map()
    /** @type {string[]} */
    this.commands = []
    /** @type {{name: string, reason?: string}[]} */
    this.toolErrors = []
    /** @type {Map<string, string>} */
    this.callNames = new Map()
    /** @type {string|null} */
    this.lastTurnEnd = null
    this.updatedAt = createdAt
  }

  /**
   * Feed one session event.
   * @param {{type: string, data: any, seq: number}} event append-only event.
   */
  handle(event) {
    const data = event.data
    this.seq = Math.max(this.seq, Number(event.seq) || 0)
    this.updatedAt = Date.now()
    switch (event.type) {
      case 'user/message': {
        const text = messageText(data)
        if (text === '') break
        this.messageCount += 1
        this.estTokens += Math.ceil(text.length / 4)
        if (isInjectedText(text)) break
        if (this.userTexts.length >= MAX_USER_TEXTS) {
          // Keep the first two messages (where the goal usually lives) and the
          // newest ones; drop from the middle.
          this.userTexts.splice(2, this.userTexts.length - MAX_USER_TEXTS + 1)
        }
        this.userTexts.push(text.slice(0, MAX_ASSISTANT_CHARS))
        this.title ??= firstLine(text, 60)
        break
      }
      case 'assistant/message': {
        const text = messageText(data.message)
        this.messageCount += 1
        const usage = data.usage
        if (usage && typeof usage === 'object') {
          const total = Number(usage.totalTokens) || Number(usage.inputTokens) + Number(usage.outputTokens)
          if (Number.isFinite(total) && total > 0) this.estTokens += total
        }
        if (text !== '') {
          this.assistantText = text.slice(-MAX_ASSISTANT_CHARS)
          this.assistantTexts.push(this.assistantText)
          if (this.assistantTexts.length > MAX_ASSISTANT_TEXTS) this.assistantTexts.shift()
          this.estTokens += Math.ceil(text.length / 4)
        }
        break
      }
      case 'tool/call': {
        const name = String(data.name ?? '')
        this.callNames.set(String(data.callId), name)
        const args = toolArguments(data.arguments)
        const path = filePathOf(name, args)
        if (path !== undefined && (WRITE_TOOLS.has(name) || name === 'read' || name === 'read_image' || name === 'grep' || name === 'glob')) {
          const op = WRITE_TOOLS.has(name) ? 'write' : 'read'
          if (this.files.get(path) !== 'write') this.files.set(path, op)
          if (this.files.size > MAX_FILES) this.files.delete(this.files.keys().next().value)
        }
        if (SHELL_TOOLS.has(name)) {
          const command = commandOf(args)
          if (command !== undefined) {
            this.commands.push(command.slice(0, 240))
            if (this.commands.length > MAX_COMMANDS) this.commands.shift()
          }
        }
        break
      }
      case 'tool/result': {
        const error = data.error
        if (error && typeof error === 'object') {
          const name = this.callNames.get(String(data.message?.toolCallId ?? '')) ?? 'tool'
          const reason = typeof error.reason === 'string' ? error.reason : typeof error.code === 'string' ? error.code : undefined
          this.toolErrors.push({ name, reason })
          if (this.toolErrors.length > MAX_ERRORS) this.toolErrors.shift()
        }
        break
      }
      case 'turn/end': {
        this.turns += 1
        const reason = data.reason
        this.lastTurnEnd = reason && typeof reason.kind === 'string' ? reason.kind : null
        this.messageCount += 0
        break
      }
      default:
        break
    }
  }

  /**
   * The goal: the oldest real user message — that is where a session's intent
   * is stated. Injected reminders are filtered before they reach the buffer.
   * @returns {string}
   */
  goal() {
    for (let index = 0; index < this.userTexts.length; index += 1) {
      if (!isContinuation(this.userTexts[index]) && !isInjectedText(this.userTexts[index])) {
        return firstLine(this.userTexts[index], 240)
      }
    }
    for (let index = this.userTexts.length - 1; index >= 0; index -= 1) {
      if (!isContinuation(this.userTexts[index])) return firstLine(this.userTexts[index], 240)
    }
    return this.userTexts.length > 0 ? firstLine(this.userTexts[0], 240) : ''
  }

  /**
   * A plain-data checkpoint, written every turn so a crash loses little.
   * @returns {object}
   */
  snapshot() {
    return {
      v: 1,
      sessionId: this.sessionId,
      title: this.title,
      createdAt: this.createdAt,
      updatedAt: Date.now(),
      seq: this.seq,
      turns: this.turns,
      messageCount: this.messageCount,
      estTokens: this.estTokens,
      goal: this.goal(),
      userTexts: [...this.userTexts],
      assistantText: this.assistantText,
      files: [...this.files.entries()].map(([path, op]) => ({ path, op })),
      commands: [...this.commands],
      toolErrors: [...this.toolErrors],
      lastTurnEnd: this.lastTurnEnd,
    }
  }
}

/**
 * A collector keyed by session id.
 */
export class Collector {
  /** @type {Map<string, SessionTail>} */
  #tails = new Map()

  /**
   * Tail of one session, creating it on first sight.
   * @param {string} sessionId session id.
   * @param {number} [createdAt] creation time for a fresh tail.
   * @returns {SessionTail}
   */
  tail(sessionId, createdAt) {
    let tail = this.#tails.get(sessionId)
    if (tail === undefined) {
      tail = new SessionTail(sessionId, createdAt)
      this.#tails.set(sessionId, tail)
    }
    return tail
  }

  /**
   * Feed one event of one session.
   * @param {string} sessionId session id.
   * @param {{type: string, data: any, seq: number}} event the appended event.
   * @param {number} [createdAt] creation time when the tail is new.
   */
  handle(sessionId, event, createdAt) {
    this.tail(sessionId, createdAt).handle(event)
  }

  /**
   * Live session ids in creation order.
   * @returns {string[]}
   */
  ids() {
    return [...this.#tails.keys()]
  }

  /**
   * Drop a tail (session closed for good).
   * @param {string} sessionId session id.
   */
  forget(sessionId) {
    this.#tails.delete(sessionId)
  }
}
