/**
 * The local `rules` engine: turn a bounded session tail into a conclusion
 * digest. Pure functions, no model calls, no token spend.
 * @module dsh-colophon/lib/digest
 */

import { bullets, clip, lastParagraph, redactSecrets, section, withoutTrailingFence } from './text.js'

/** Bump when summary extraction rules change; startup backfill rebuilds stale rules digests. */
export const RULES_VERSION = 4

/** Defaults for the length filter (also mirrored in the Config schema). */
export const FILTER_DEFAULTS = Object.freeze({ minMessages: 2, minTokens: 100 })

/** Every block a digest can contain; the settings page lets users pick. */
export const SECTION_IDS = Object.freeze(['goal', 'conclusion', 'decisions', 'files', 'progress', 'nextSteps', 'risks', 'keywords', 'questions'])

/** Blocks shown when the user has not chosen anything (no intermediate actions). */
export const DEFAULT_SECTIONS = Object.freeze(['goal', 'conclusion', 'decisions', 'nextSteps', 'risks'])

const STOPWORDS = new Set(['这个', '那个', '我们', '你们', '他们', '可以', '需要', '现在', '就是', '因为', '所以', '如果', '然后', '并且', '或者', '一个', '没有', '已经', '还是', '这样', '那样', '这里', '那里', '什么', '怎么', '如何', 'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'will', 'should', 'would', 'could'])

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

  const keywords = extractKeywords(`${checkpoint.title ?? ''} ${goal} ${conclusion}`)
  const questions = []
  for (const line of assistantText.split('\n')) {
    const item = line.replace(/^[#>*\-\s`]+/u, '').trim()
    if (item === '' || item.length > 160) continue
    if (!/[?？]|是否|要不要|待确认/u.test(item)) continue
    const question = clip(redactSecrets(item), 140)
    if (!questions.includes(question)) questions.push(question)
    if (questions.length >= 4) break
  }
  const sections = Array.isArray(options.sections) && options.sections.length > 0
    ? options.sections.filter(id => SECTION_IDS.includes(id))
    : [...DEFAULT_SECTIONS]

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
    keywords,
    questions,
    sections,
    params: { minMessages: FILTER_DEFAULTS.minMessages, minTokens: FILTER_DEFAULTS.minTokens },
  }
  digest.markdown = renderDigest(digest)
  return digest
}

/**
 * Pick up to six salient terms for the keyword block.
 * @param {string} text combined title/goal/conclusion.
 * @returns {string[]}
 */
export function extractKeywords(text) {
  const seen = new Set()
  const out = []
  for (const raw of String(text ?? '').split(/[^\p{L}\p{N}_\-+.]+/u)) {
    const token = raw.trim()
    if (token.length < 2 || token.length > 32) continue
    const key = token.toLowerCase()
    if (STOPWORDS.has(key) || seen.has(key)) continue
    seen.add(key)
    out.push(token)
    if (out.length >= 6) break
  }
  return out
}

/**
 * Render a digest as the Markdown block a user reads (and can paste).
 * Only the sections selected in the config are rendered; intermediate tool
 * actions are never part of the default set.
 * @param {object} digest a digest record.
 * @returns {string}
 */
export function renderDigest(digest) {
  const enabled = Array.isArray(digest.sections) && digest.sections.length > 0
    ? digest.sections.filter(id => SECTION_IDS.includes(id))
    : [...DEFAULT_SECTIONS]
  const has = id => enabled.includes(id)
  const lines = []
  lines.push(`# 卷末 · ${digest.title ?? digest.sessionId}`)
  lines.push('')
  const meta = [digest.engine === 'api' ? 'API 摘要' : '本地规则', `更新 ${new Date(digest.updatedAt).toISOString().replace('T', ' ').slice(0, 16)}`]
  if (digest.messageCount) meta.push(`${digest.messageCount} 条消息`)
  lines.push(`> ${meta.join(' · ')}`)
  lines.push('')

  const block = (heading, body) => {
    if (body === '' || body === undefined || body === null) return
    lines.push(`## ${heading}`)
    lines.push('')
    if (Array.isArray(body)) {
      for (const item of body) lines.push(`- ${item}`)
    } else {
      lines.push(body)
    }
    lines.push('')
  }

  if (has('goal')) block('目标', digest.goal)
  if (has('conclusion')) block('结论', digest.conclusion)
  if (has('decisions')) block('决策', Array.isArray(digest.decisions) && digest.decisions.length > 0 ? digest.decisions : '')
  if (has('files')) block('涉及文件', Array.isArray(digest.writes) && digest.writes.length > 0 ? digest.writes : '')
  if (has('progress')) block('完成情况', Array.isArray(digest.done) && digest.done.length > 0 ? digest.done : '')
  if (has('nextSteps')) block('下一步', Array.isArray(digest.nextSteps) && digest.nextSteps.length > 0 ? digest.nextSteps : '')
  if (has('risks')) block('风险与注意', Array.isArray(digest.risks) && digest.risks.length > 0 ? digest.risks : '')
  if (has('keywords')) block('关键词', Array.isArray(digest.keywords) && digest.keywords.length > 0 ? digest.keywords : '')
  if (has('questions')) block('待确认问题', Array.isArray(digest.questions) && digest.questions.length > 0 ? digest.questions : '')
  return `${lines.join('\n')}\n`
}
