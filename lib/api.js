/**
 * The optional `api` engine: one bounded prompt per session tail, parsed back
 * into the same digest shape the `rules` engine produces. Nothing here talks to
 * a model; `lib/app.js` owns the `ctx.llm.stream()` call and the budget gate.
 * @module dsh-colophon/lib/api
 */

import { bullets, clip, estimateTokens, lastParagraph, redactSecrets, section, withoutTrailingFence } from './text.js'
import { costCNY } from './usage.js'
import { renderDigest } from './digest.js'

/** Per-block instructions; only the user-selected blocks are requested. */
export const SECTION_PROMPTS = {
  goal: ['## 目标', '一段话，说明用户最终想要什么。'],
  conclusion: ['## 结论', '一段话，说明现在处于什么状态、结论是什么；没有结论就写“尚无结论”。'],
  decisions: ['## 决策', '- 条目列表（最多 4 条），列出关键决定及一句话理由；没有就省略该小节。'],
  files: ['## 涉及文件', '- 条目列表（最多 8 条），列出被修改的文件路径；没有就省略该小节。'],
  progress: ['## 完成情况', '- 条目列表（最多 8 条），只列已确认完成的事。'],
  nextSteps: ['## 下一步', '- 条目列表（最多 5 条），来自未完成项；没有就省略该小节。'],
  risks: ['## 风险与注意', '- 条目列表（最多 4 条），来自报错、限制、未验证的假设；没有就省略该小节。'],
  keywords: ['## 关键词', '- 3 到 6 个短词，便于检索；没有就省略该小节。'],
  questions: ['## 待确认问题', '- 条目列表（最多 4 条），列出仍需用户确认的问题；没有就省略该小节。'],
}

/** Instruction sent to the summarizer. Short by design: the tail carries the facts. */
export const API_PROMPT = [
  '你是「卷末」撰写器：为一个即将结束的编码会话写一份最终交接摘要。',
  '只依据用户消息、最后一条助手回复和工具足迹，不要编造未发生的事。',
  '输出严格使用以下小节（不要额外前言）：',
  '## 目标',
  '一段话，说明用户最终想要什么。',
  '## 结论',
  '一段话，说明现在处于什么状态、结论是什么；没有结论就写“尚无结论”。',
  '## 决策',
  '- 条目列表（最多 4 条），列出会话中做出的关键决定及一句话理由；没有就省略该小节。',
  '## 已完成',
  '- 条目列表（最多 8 条），只列已确认完成的事。',
  '## 下一步',
  '- 条目列表（最多 5 条），来自未完成项；没有就省略该小节。',
  '## 风险与注意',
  '- 条目列表（最多 4 条），来自报错、限制、未验证的假设；没有就省略该小节。',
  '保持中文、简洁、可执行；不要复述整段对话。',
].join('\n')

/**
 * Build the instruction for the blocks the user enabled.
 * @param {string[]} [sections] enabled block ids.
 * @returns {string}
 */
export function buildApiPrompt(sections) {
  const ids = Array.isArray(sections) && sections.length > 0 ? sections.filter(id => SECTION_PROMPTS[id]) : ['goal', 'conclusion', 'decisions', 'nextSteps', 'risks']
  const lines = [
    '你是「卷末」撰写器：为一个即将结束的编码会话写一份最终交接摘要。',
    '只依据用户消息、最后一条助手回复和工具足迹，不要编造未发生的事。',
    '输出严格使用以下小节（不要输出未列出的小节，也不要在小节前加任何前言）：',
  ]
  for (const id of ids) lines.push(...SECTION_PROMPTS[id])
  lines.push('保持中文、简洁、可执行；不要复述整段对话。')
  return lines.join('\n')
}

/**
 * Compose the summarizer messages for one checkpoint.
 * @param {ReturnType<import('./collect.js').SessionTail['snapshot']>} checkpoint session tail.
 * @param {any} config effective config.
 * @returns {{system: string, messages: {role: 'system'|'user', content: string}[], inputTokens: number, userText: string}}
 */
export function buildApiMessages(checkpoint, config) {
  const api = config?.api ?? {}
  const maxInputTokens = Math.max(1500, Number(api.maxInputTokens) || 32000)
  // ~3 chars per token is the safe side for mixed Chinese/English.
  const maxChars = Math.max(3000, Math.floor(maxInputTokens * 3))
  const parts = []
  if (checkpoint?.title) parts.push(`标题：${clip(String(checkpoint.title), 120)}`)
  parts.push(`消息数：${Number(checkpoint?.messageCount) || 0} · 轮次：${Number(checkpoint?.turns) || 0}`)
  if (typeof checkpoint?.goal === 'string' && checkpoint.goal !== '') {
    parts.push(`用户最初的目标（原话，可能不完整）：\n${clip(checkpoint.goal, 600)}`)
  }
  const assistantText = String(checkpoint?.assistantText ?? '')
  if (assistantText !== '') {
    parts.push(`最后一条助手回复：\n${clip(assistantText, Math.floor(maxChars * 0.65))}`)
  }
  const files = Array.isArray(checkpoint?.files) ? checkpoint.files : []
  if (files.length > 0) {
    parts.push(`文件足迹：\n${files.slice(0, 20).map(file => `- ${file.op === 'write' ? '写入' : '读取'} ${clip(file.path, 160)}`).join('\n')}`)
  }
  const commands = Array.isArray(checkpoint?.commands) ? checkpoint.commands : []
  if (commands.length > 0) {
    parts.push(`运行过的命令：\n${commands.slice(0, 10).map(command => `- ${clip(command, 160)}`).join('\n')}`)
  }
  const errors = Array.isArray(checkpoint?.toolErrors) ? checkpoint.toolErrors : []
  if (errors.length > 0) {
    parts.push(`工具错误：\n${errors.slice(0, 6).map(error => `- ${clip(error?.name ?? 'tool', 60)}${error?.reason ? `：${clip(error.reason, 120)}` : ''}`).join('\n')}`)
  }
  const userText = parts.join('\n\n')
  const system = buildApiPrompt(Array.isArray(config?.sections) ? config.sections : undefined)
  const messages = [
    { role: /** @type {const} */ ('system'), content: system },
    { role: /** @type {const} */ ('user'), content: userText },
  ]
  const inputTokens = estimateTokens(system) + estimateTokens(userText)
  return { system, messages, inputTokens, userText }
}

/**
 * Estimate what one call may cost before it runs (input measured, output at
 * the configured cap — the budget gate must never under-estimate).
 * @param {{inputTokens: number}} built result of `buildApiMessages`.
 * @param {any} config effective config.
 * @returns {{inputTokens: number, outputTokens: number, costCNY: number}}
 */
export function estimateCost(built, config) {
  const api = config?.api ?? {}
  const inputTokens = Number(built?.inputTokens) || 0
  const outputTokens = Math.max(16, Number(api.maxOutputTokens) || 1024)
  const cost = costCNY({ inputTokens, outputTokens }, {
    inCNYPerM: api.priceInCNYPerM,
    outCNYPerM: api.priceOutCNYPerM,
  })
  return { inputTokens, outputTokens, costCNY: cost }
}

/**
 * Parse the model reply into the digest record shape (`renderDigest` renders it).
 * Missing sections fall back to the checkpoint facts instead of guessing.
 * @param {string} text model reply.
 * @param {ReturnType<import('./collect.js').SessionTail['snapshot']>} checkpoint session tail.
 * @param {{model?: string, usage?: {inputTokens?: number, outputTokens?: number}, now?: number}} [meta] provenance.
 * @returns {object}
 */
export function parseApiDigest(text, checkpoint, meta = {}) {
  const now = meta.now ?? Date.now()
  const reply = withoutTrailingFence(String(text ?? '').trim())
  const fromJson = tryParseJsonDigest(reply)
  const goal = fromJson?.goal ?? (section(reply, /(目标|goal)/iu) || (typeof checkpoint?.goal === 'string' ? checkpoint.goal : ''))
  const conclusion = fromJson?.conclusion ?? (section(reply, /(结论|总结|conclusion|summary)/iu) || lastParagraph(reply))
  const decisions = toList(fromJson?.decisions, 4, 140)
  if (decisions.length === 0) decisions.push(...bullets(reply, /(决策|方案|决定|decision)/iu, 4, 140))
  const done = toList(fromJson?.done, 8, 140)
  if (done.length === 0) done.push(...bullets(reply, /(已完成|完成情况|done)/iu, 8, 140))
  const nextSteps = toList(fromJson?.nextSteps, 5, 140)
  if (nextSteps.length === 0) nextSteps.push(...bullets(reply, /(下一步|后续|待办|next)/iu, 5, 140))
  const risks = toList(fromJson?.risks, 4, 140)
  if (risks.length === 0) risks.push(...bullets(reply, /(风险|注意|警告|warning|risk)/iu, 4, 140))
  const writes = toList(fromJson?.writes ?? fromJson?.files, 8, 160)
  if (writes.length === 0) {
    writes.push(...bullets(reply, /(涉及文件|相关文件|files|changed)/iu, 8, 160))
    if (writes.length === 0) {
      for (const file of Array.isArray(checkpoint?.files) ? checkpoint.files : []) {
        if (file?.op === 'write' && typeof file.path === 'string' && !writes.includes(clip(redactSecrets(file.path), 160))) writes.push(clip(redactSecrets(file.path), 160))
        if (writes.length >= 8) break
      }
    }
  }
  const keywords = toList(fromJson?.keywords, 6, 40)
  if (keywords.length === 0) keywords.push(...bullets(reply, /(关键词|keywords)/iu, 6, 40))
  const questions = toList(fromJson?.questions, 4, 140)
  if (questions.length === 0) questions.push(...bullets(reply, /(待确认|问题|questions)/iu, 4, 140))
  const sections = Array.isArray(meta.sections) && meta.sections.length > 0 ? meta.sections : ['goal', 'conclusion', 'decisions', 'nextSteps', 'risks']
  const usage = meta.usage ?? {}
  const digest = {
    v: 1,
    sessionId: checkpoint?.sessionId ?? null,
    title: checkpoint?.title ?? null,
    engine: 'api',
    model: meta.model ?? null,
    createdAt: checkpoint?.createdAt ?? null,
    updatedAt: now,
    turns: checkpoint?.turns ?? 0,
    messageCount: checkpoint?.messageCount ?? 0,
    estTokens: checkpoint?.estTokens ?? 0,
    seq: checkpoint?.seq ?? 0,
    goal: goal === '' ? '(未捕捉到目标)' : clip(redactSecrets(String(goal)), 900),
    conclusion: conclusion === '' ? '(本次对话没有留下文字结论)' : clip(redactSecrets(String(conclusion)), 900),
    decisions,
    writes,
    done,
    nextSteps,
    risks,
    keywords,
    questions,
    sections,
    tokens: {
      input: Number(usage.inputTokens) || 0,
      output: Number(usage.outputTokens) || 0,
    },
    params: { rulesVersion: 3 },
  }
  digest.markdown = renderDigest(digest)
  return digest
}

/**
 * Accept either the requested Markdown sections or a JSON object when the
 * model answers with one (both are common; neither must break the digest).
 * @param {string} reply trimmed reply text.
 * @returns {any}
 */
function tryParseJsonDigest(reply) {
  const start = reply.indexOf('{')
  if (start < 0) return null
  const end = reply.lastIndexOf('}')
  if (end <= start) return null
  try {
    const parsed = JSON.parse(reply.slice(start, end + 1))
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * Coerce a JSON field into a bounded list of redacted strings.
 * @param {any} value JSON field (array of strings or objects with `text`).
 * @param {number} limit maximum items.
 * @param {number} maxChars per-item character cap.
 * @returns {string[]}
 */
function toList(value, limit, maxChars) {
  if (!Array.isArray(value)) return []
  const items = []
  for (const entry of value) {
    const text = typeof entry === 'string' ? entry : entry && typeof entry.text === 'string' ? entry.text : ''
    const trimmed = text.trim()
    if (trimmed !== '') items.push(clip(redactSecrets(trimmed), maxChars))
    if (items.length >= limit) break
  }
  return items
}
