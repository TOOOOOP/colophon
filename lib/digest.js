/**
 * The local `rules` engine: turn a bounded session tail into a conclusion
 * digest. Pure functions, no model calls, no token spend.
 * @module dsh-colophon/lib/digest
 */

import { bullets, clip, lastParagraph, section, withoutTrailingFence } from './text.js'

/** Bump when summary extraction rules change; startup backfill rebuilds stale rules digests. */
export const RULES_VERSION = 2

/** Defaults for the length filter (also mirrored in the Config schema). */
export const FILTER_DEFAULTS = Object.freeze({ minMessages: 20, minTokens: 4000 })

const CONCLUSION_HEADING = /(结论|总结|conclusion|summary|完成情况)/iu
const NEXT_HEADING = /(下一步|后续|待办|next step|next steps|todo|follow[- ]?up)/iu
const RISK_HEADING = /(注意|风险|警告|warning|caution|limitation|限制|blocker)/iu
const RISK_LINE = /(注意|风险|警告|warning|caution|blocker|无法|失败|cannot|can't)/iu

/**
 * Decide whether a session is long enough to deserve a digest.
 * @param {{messageCount: number, estTokens: number}} checkpoint session tail.
 * @param {{minMessages?: number, minTokens?: number}} [filter] configured thresholds.
 * @returns {{ok: boolean, reason?: string}}
 */
export function shouldSummarize(checkpoint, filter = {}) {
  const minMessages = Number(filter.minMessages ?? FILTER_DEFAULTS.minMessages)
  const minTokens = Number(filter.minTokens ?? FILTER_DEFAULTS.minTokens)
  if (Number(checkpoint?.messageCount ?? 0) < minMessages) return { ok: false, reason: 'too-short' }
  if (Number(checkpoint?.estTokens ?? 0) < minTokens) return { ok: false, reason: 'too-few-tokens' }
  return { ok: true }
}

/**
 * The conclusion of a session tail: an explicit conclusion section wins, then
 * the last paragraph of the last reply.
 * @param {string} assistantText last assistant reply.
 * @returns {string}
 */
export function conclusionOf(assistantText) {
  const explicit = section(assistantText, CONCLUSION_HEADING)
  if (explicit !== '') return clip(explicit, 700)
  const paragraph = withoutTrailingFence(lastParagraph(assistantText))
  return paragraph === '' ? '' : clip(paragraph, 700)
}

/**
 * Build a digest from a checkpoint snapshot.
 * @param {ReturnType<import('./collect.js').SessionTail['snapshot']>} checkpoint session tail.
 * @param {{engine?: 'rules'|'api', model?: string, now?: number}} [options] provenance.
 * @returns {object}
 */
export function buildDigest(checkpoint, options = {}) {
  const engine = options.engine ?? 'rules'
  const now = options.now ?? Date.now()
  const files = Array.isArray(checkpoint.files) ? checkpoint.files : []
  const commands = Array.isArray(checkpoint.commands) ? checkpoint.commands : []
  const errors = Array.isArray(checkpoint.toolErrors) ? checkpoint.toolErrors : []
  const assistantText = String(checkpoint.assistantText ?? '')

  const done = []
  for (const file of files) {
    if (done.length >= 8) break
    if (file && typeof file.path === 'string') done.push(`${file.op === 'write' ? '写入' : '读取'} ${clip(file.path, 120)}`)
  }
  for (const command of commands) {
    if (done.length >= 8) break
    done.push(`运行 ${clip(command, 120)}`)
  }

  let nextSteps = bullets(assistantText, NEXT_HEADING, 5, 140)
  if (nextSteps.length === 0) {
    for (const line of assistantText.split('\n')) {
      const item = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/u, '').trim()
      if (item !== '' && /^(?:下一步|待办|todo|next)[:：]/iu.test(item)) nextSteps.push(clip(item, 140))
      if (nextSteps.length >= 5) break
    }
  }

  const risks = []
  const seenErrors = new Set()
  for (const error of errors) {
    const name = typeof error?.name === 'string' ? error.name : 'tool'
    if (seenErrors.has(name)) continue
    seenErrors.add(name)
    risks.push(`工具 ${clip(name, 60)} 报错${typeof error?.reason === 'string' ? `：${clip(error.reason, 80)}` : ''}`)
    if (risks.length >= 3) break
  }
  for (const line of assistantText.split('\n')) {
    if (risks.length >= 4) break
    const item = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/u, '').trim()
    if (item !== '' && item.length <= 160 && RISK_LINE.test(item) && !risks.includes(clip(item, 140))) {
      risks.push(clip(item, 140))
    }
  }

  const goal = typeof checkpoint.goal === 'string' && checkpoint.goal !== '' ? checkpoint.goal : '(未捕捉到目标)'
  const conclusion = conclusionOf(assistantText) || (checkpoint.messageCount === 0 ? '(空会话)' : '(本次对话没有留下文字结论)')

  const digest = {
    v: 1,
    rulesVersion: RULES_VERSION,
    sessionId: checkpoint.sessionId,
    title: checkpoint.title ?? null,
    engine,
    model: options.model ?? null,
    createdAt: checkpoint.createdAt ?? null,
    updatedAt: now,
    turns: checkpoint.turns ?? 0,
    messageCount: checkpoint.messageCount ?? 0,
    estTokens: checkpoint.estTokens ?? 0,
    seq: checkpoint.seq ?? 0,
    goal,
    conclusion,
    done,
    nextSteps,
    risks,
    params: { minMessages: FILTER_DEFAULTS.minMessages, minTokens: FILTER_DEFAULTS.minTokens },
  }
  digest.markdown = renderDigest(digest)
  return digest
}

/**
 * Render a digest as the Markdown block a user reads (and can paste).
 * @param {object} digest a digest record.
 * @returns {string}
 */
export function renderDigest(digest) {
  const lines = []
  lines.push(`# 卷末 · ${digest.title ?? digest.sessionId}`)
  lines.push('')
  const meta = [
    `会话 \`${digest.sessionId}\``,
    `引擎 ${digest.engine}`,
    `更新 ${new Date(digest.updatedAt).toISOString().replace('T', ' ').slice(0, 19)}`,
  ]
  if (digest.messageCount) meta.push(`${digest.messageCount} 条消息`)
  lines.push(`> ${meta.join(' · ')}`)
  lines.push('')
  lines.push('## 目标')
  lines.push('')
  lines.push(digest.goal)
  lines.push('')
  lines.push('## 结论')
  lines.push('')
  lines.push(digest.conclusion)
  if (digest.done.length > 0) {
    lines.push('')
    lines.push('## 已完成')
    lines.push('')
    for (const item of digest.done) lines.push(`- ${item}`)
  }
  if (digest.nextSteps.length > 0) {
    lines.push('')
    lines.push('## 下一步')
    lines.push('')
    for (const item of digest.nextSteps) lines.push(`- ${item}`)
  }
  if (digest.risks.length > 0) {
    lines.push('')
    lines.push('## 风险与注意')
    lines.push('')
    for (const item of digest.risks) lines.push(`- ${item}`)
  }
  lines.push('')
  return `${lines.join('\n')}\n`
}
