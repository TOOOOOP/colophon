/**
 * Token and money bookkeeping for API summaries. `rules` summaries record
 * nothing (they never call a model), so the ledger only measures real spend.
 * @module dsh-colophon/lib/usage
 */

import { join } from 'node:path'
import { appendJsonl, readJsonl } from './files.js'

/** Default DeepSeek prices, CNY per million tokens. */
export const DEFAULT_PRICE = Object.freeze({ inCNYPerM: 2, outCNYPerM: 8 })

/**
 * Price of one call's usage in CNY.
 * @param {{inputTokens?: number, outputTokens?: number, cacheReadTokens?: number}} usage token usage.
 * @param {{inCNYPerM?: number, outCNYPerM?: number}} [price] price table.
 * @returns {number}
 */
export function costCNY(usage, price = DEFAULT_PRICE) {
  const input = Number(usage?.inputTokens) || 0
  const output = Number(usage?.outputTokens) || 0
  const inPrice = Number(price.inCNYPerM ?? DEFAULT_PRICE.inCNYPerM)
  const outPrice = Number(price.outCNYPerM ?? DEFAULT_PRICE.outCNYPerM)
  return (input * inPrice + output * outPrice) / 1_000_000
}

/**
 * Start-of-window timestamps for the supported ranges.
 * @param {number} now epoch ms.
 * @param {'hour'|'day'|'week'|'month'} kind range kind.
 * @returns {{from: number, to: number}}
 */
export function rangeOf(now, kind) {
  const date = new Date(now)
  const start = new Date(now)
  switch (kind) {
    case 'hour':
      start.setMinutes(0, 0, 0)
      break
    case 'day':
      start.setHours(0, 0, 0, 0)
      break
    case 'week': {
      const day = date.getDay() === 0 ? 7 : date.getDay()
      start.setDate(date.getDate() - (day - 1))
      start.setHours(0, 0, 0, 0)
      break
    }
    case 'month':
      start.setDate(1)
      start.setHours(0, 0, 0, 0)
      break
    default:
      return { from: 0, to: now }
  }
  return { from: start.getTime(), to: now }
}

/**
 * The append-only usage ledger.
 */
export class UsageLedger {
  /**
   * @param {string} root data root.
   */
  constructor(root) {
    this.path = join(root, 'usage.jsonl')
    /** @type {Record<string, unknown>[]} */
    this.rows = []
  }

  /**
   * Load the ledger (bounded by the retention window given by the caller).
   * @param {number} [retainDays] drop rows older than this many days.
   * @returns {Promise<void>}
   */
  async init(retainDays = 180) {
    const cutoff = Date.now() - retainDays * 86_400_000
    const rows = await readJsonl(this.path)
    this.rows = rows.filter(row => typeof row.t === 'number' && row.t >= cutoff)
  }

  /**
   * Record one API call.
   * @param {{sessionId?: string, engine: string, provider?: string, model?: string, usage: {inputTokens?: number, outputTokens?: number, cacheReadTokens?: number, cacheWriteTokens?: number}, costCNY: number, trigger: string, ok?: boolean}} entry ledger entry.
   * @returns {Promise<void>}
   */
  async record(entry) {
    const row = { t: Date.now(), ...entry }
    this.rows.push(row)
    await appendJsonl(this.path, row)
  }

  /**
   * Aggregate entries in `[from, to)`.
   * @param {{from: number, to: number}} range window.
   * @returns {{calls: number, inputTokens: number, outputTokens: number, tokens: number, costCNY: number}}
   */
  aggregate({ from, to }) {
    const total = { calls: 0, inputTokens: 0, outputTokens: 0, tokens: 0, costCNY: 0 }
    for (const row of this.rows) {
      const t = Number(row.t) || 0
      if (t < from || t > to) continue
      const usage = /** @type {{inputTokens?: number, outputTokens?: number}} */ (row.usage ?? {})
      const input = Number(usage.inputTokens) || 0
      const output = Number(usage.outputTokens) || 0
      total.calls += 1
      total.inputTokens += input
      total.outputTokens += output
      total.tokens += input + output
      total.costCNY += Number(row.costCNY) || 0
    }
    total.costCNY = Math.round(total.costCNY * 10000) / 10000
    return total
  }

  /**
   * Aggregates for the standard display ranges plus custom ones.
   * @param {number} now epoch ms.
   * @param {{from: number, to: number}} [custom] custom window.
   * @returns {Record<string, ReturnType<UsageLedger['aggregate']>>}
   */
  /**
   * Bucketed series for chart display.
   * @param {'hour'|'day'} bucket bucket size.
   * @param {{from: number, to: number}} range window.
   * @returns {{t: number, tokens: number, costCNY: number, calls: number}[]}
   */
  series(bucket, { from, to }) {
    const step = bucket === 'hour' ? 3_600_000 : 86_400_000
    const startOfBucket = (t) => {
      if (bucket === 'hour') {
        const d = new Date(t)
        d.setMinutes(0, 0, 0)
        return d.getTime()
      }
      const d = new Date(t)
      d.setHours(0, 0, 0, 0)
      return d.getTime()
    }
    const start = startOfBucket(from)
    const end = startOfBucket(to)
    const points = []
    for (let t = start; t <= end; t += step) {
      points.push({ t, tokens: 0, costCNY: 0, calls: 0 })
    }
    const index = new Map(points.map((point, i) => [point.t, i]))
    for (const row of this.rows) {
      const t = Number(row.t) || 0
      if (t < from || t > to) continue
      const i = index.get(startOfBucket(t))
      if (i === undefined) continue
      const usage = row.usage ?? {}
      const tokens = (Number(usage.inputTokens) || 0) + (Number(usage.outputTokens) || 0)
      points[i].tokens += tokens
      points[i].calls += 1
      points[i].costCNY += Number(row.costCNY) || 0
    }
    for (const point of points) point.costCNY = Math.round(point.costCNY * 10000) / 10000
    return points
  }

  summary(now = Date.now(), custom) {
    const result = {}
    for (const kind of ['hour', 'day', 'week', 'month']) {
      result[kind] = this.aggregate(rangeOf(now, kind))
    }
    if (custom && Number.isFinite(custom.from) && Number.isFinite(custom.to)) {
      result.custom = this.aggregate({ from: custom.from, to: custom.to })
    }
    return result
  }
}
