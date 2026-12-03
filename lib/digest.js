/**
 * The local `rules` engine: turn a bounded session tail into a conclusion
 * digest. Pure functions, no model calls, no token spend.
 * @module dsh-colophon/lib/digest
 */

import { bullets, clip, lastParagraph, redactSecrets, section, withoutTrailingFence } from './text.js'

/** Bump when summary extraction rules change; startup backfill rebuilds stale rules digests. */
export const RULES_VERSION = 3

/** Defaults for the length filter (also mirrored in the Config schema). */
export const FILTER_DEFAULTS = Object.freeze({ minMessages: 20, minTokens: 4000 })

const CONCLUSION_HEADING = /(结论|总结|完成情况|conclusion|summary|outcome)/iu
const NEXT_HEADING = /(下一步|后续|待办|next step|next steps|todo|follow[- ]?up)/iu
const RISK_HEADING = /(注意|风险|警告|warning|caution|limitation|限制|blocker)/iu
const RISK_LINE = /(注意|风险|警告|warning|caution|blocker|无法|失败|cannot|can't)/iu
const DECISION_HEADING = /(决策|方案|决定|取舍|design|decision)/iu
const DONE_WORDS = /(完成|已完成|已实现|已修复|已更新|已通过|fixed|done|implemented|shipped)/iu
const CHECKBOX = /^\s*[-*]\s*\[ \]\s+\S/u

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
 * the last paragraph that reports completion, then the last paragraph.
 * @param {string} assistantText last assistant reply.
 * @returns {string}
 */
export function conclusionOf(assistantText) {
  const explicit = section(assistantText, CONCLUSION_HEADING)
  if (explicit !== '') return clip(redactSecrets(explicit), 700)
  const paragraphs = String(assistantText ?? '')
    .replace(/\r\n/gu, '\n')
    .split(/\n{2,}/u)
    .map(part => part.trim())
    .filter(part => part !== '')
  const finished = [...paragraphs].reverse().find(part => DONE_WORDS.test(part))
  if (finished !== undefined) return clip(redactSecrets(withoutTrailingFence(finished)), 700)
  const paragraph = withoutTrailingFence(lastParagraph(assistantText))
  return paragraph === '' ? '' : clip(redactSecrets(paragraph), 700)
}

/**
 * Unchecked markdown checkboxes of a reply, i.e. the author's own todo list.
 * @param {string} text assistant reply.
 * @param {number} [limit] maximum items.
 * @returns {string[]}
 */
export function uncheckedTodos(text, limit = 4) {
  const items = []
  for (const line of String(text ?? '').split('\n')) {
    if (!CHECKBOX.test(line)) continue
    const item = line.replace(/^\s*[-*]\s*\[ \]\s+/u, '').trim()
    if (item !== '') items.push(clip(redactSecrets(item), 140))
    if (items.length >= limit) break
  }
  return items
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

  const writes = []
  const done = []
  for (const file of files) {
    if (!file || typeof file.path !== 'string') continue
    const path = clip(file.path, 120)
    if (file.op === 'write' && !writes.includes(path)) writes.push(path)
    if (done.length >= 8) continue
    done.push(`${file.op === 'write' ? '修改' : '读取'} ${path}`)
  }
  for (const command of commands) {
    if (done.length >= 8) break
    done.push(`运行 ${clip(command, 120)}`)
  }

  const nextSteps = uncheckedTodos(assistantText)
  if (nextSteps.length === 0) nextSteps.push(...bullets(assistantText, NEXT_HEADING, 5, 140))
  if (nextSteps.length === 0) {
    for (const line of assistantText.split('\n')) {
      const item = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/u, '').trim()
      if (item !== '' && /^(?:下一步|待办|todo|next)[:：]/iu.test(item)) nextSteps.push(clip(redactSecrets(item), 140))
      if (nextSteps.length >= 5) break
    }
  }

  const decisions = bullets(assistantText, DECISION_HEADING, 4, 140)
  if (decisions.length === 0) {
    for (const line of assistantText.split('\n')) {
      const item = line.trim()
      if (item !== '' && item.length <= 160 && /(决定|采用|选择|取舍|改用)/u.test(item)) {
        decisions.push(clip(redactSecrets(item.replace(/^[#>\-*\s`]+/u, '')), 140))
      }
      if (decisions.length >= 3) break
    }
  }

  const risks = []
  const seenErrors = new Set()
  for (const error of errors) {
    const name = typeof error?.name === 'string' ? error.name : 'tool'
    if (seenErrors.has(name)) continue
    seenErrors.add(name)
    risks.push(`工具 ${clip(name, 60)} 报错${typeof error?.reason === 'string' ? `：${clip(redactSecrets(error.reason), 80)}` : ''}`)
    if (risks.length >= 3) break
  }
  for (const line of assistantText.split('\n')) {
    if (risks.length >= 4) break
    const item = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/u, '').trim()
    if (item !== '' && item.length <= 160 && RISK_LINE.test(item)) {
      const risk = clip(redactSecrets(item), 140)
      if (!risks.includes(risk)) risks.push(risk)
    }
  }

  const goal = redactSecrets(typeof checkpoint.goal === 'string' && checkpoint.goal !== '' ? checkpoint.goal : '(未捕捉到目标)')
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
    decisions,
    writes,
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
  if (Array.isArray(digest.decisions) && digest.decisions.length > 0) {
    lines.push('')
    lines.push('## 决策')
    lines.push('')
    for (const item of digest.decisions) lines.push(`- ${item}`)
  }
  if (Array.isArray(digest.writes) && digest.writes.length > 0) {
    lines.push('')
    lines.push('## 涉及文件')
    lines.push('')
    for (const item of digest.writes) lines.push(`- ${item}`)
  }
  if (Array.isArray(digest.done) && digest.done.length > 0) {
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
