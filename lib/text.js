/**
 * Small, dependency-free text helpers shared by the collector, the rules
 * engine and the renderer.
 * @module dsh-colophon/lib/text
 */

/** Markers a user types to mean "keep going", not a new goal. */
const CONTINUATION_WORDS = /^(?:继续|接着|好的?|嗯+|ok|okay|行|可以|对|是的|没问题|go on|continue|proceed|go ahead|keep going)+$/iu

/**
 * Whether a user message is a continuation of the previous goal.
 * @param {string} text user message text.
 * @returns {boolean}
 */
export function isContinuation(text) {
  const normalized = String(text ?? '')
    .toLowerCase()
    .replace(/[\s。.!！?？，,、~～:：;；"“”'‘’]/gu, '')
  if (normalized === '' || normalized.length > 24) return false
  return CONTINUATION_WORDS.test(normalized)
}

/**
 * Host-injected text that arrives with the user role (reminders, runtime
 * context, skill catalogs, background-job notices, bili markers). It must
 * never be mistaken for the user's goal.
 * @param {string} text message text.
 * @returns {boolean}
 */
export function isInjectedText(text) {
  const value = String(text ?? '').trim()
  if (value === '') return false
  return INJECTED_PATTERNS.some(pattern => pattern.test(value))
}

const INJECTED_PATTERNS = [
  /^Time sampled/i,
  /^Current session/i,
  /^Current working directory/i,
  /^Current DeepSeek Harness/i,
  /^This session is/i,
  /^The following skills/i,
  /^Workspace/i,
  /^Session history/i,
  /^background job/i,
  /^\[bili\]/,
  /^<skill_content>/,
  /^Reminder:/i,
]

/**
 * Flatten a message's content blocks into plain text (text blocks only).
 * @param {readonly unknown[]|undefined} content message content blocks.
 * @returns {string}
 */
export function contentText(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n').trim()
}

/**
 * Text of a session event payload message.
 * @param {unknown} message a UserMessage / AssistantMessage.
 * @returns {string}
 */
export function messageText(message) {
  if (!message || typeof message !== 'object') return ''
  return contentText(message.content)
}

/**
 * First non-empty line of a text, normalized and clipped.
 * @param {string} text source text.
 * @param {number} max maximum characters.
 * @returns {string}
 */
export function firstLine(text, max = 60) {
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.replace(/^[#>\-*\s`]+/u, '').trim()
    if (line !== '') return clip(line, max)
  }
  return ''
}

/**
 * Clip a single-line string with an ellipsis.
 * @param {string} text source text.
 * @param {number} max maximum characters (>= 8).
 * @returns {string}
 */
export function clip(text, max) {
  const value = String(text ?? '').replace(/\s+/gu, ' ').trim()
  if (value.length <= max) return value
  return `${value.slice(0, Math.max(1, max - 1))}…`
}

/**
 * The last non-empty paragraph of a text (used as the default conclusion).
 * @param {string} text source text.
 * @returns {string}
 */
export function lastParagraph(text) {
  const paragraphs = String(text ?? '')
    .replace(/\r\n/gu, '\n')
    .split(/\n{2,}/u)
    .map(part => part.trim())
    .filter(part => part !== '')
  return paragraphs.at(-1) ?? ''
}

/**
 * Text following a markdown heading matching `pattern`, up to the next heading.
 * @param {string} text source markdown.
 * @param {RegExp} pattern heading matcher.
 * @returns {string} the section body, or '' when the heading is absent.
 */
export function section(text, pattern) {
  const lines = String(text ?? '').split('\n')
  const start = lines.findIndex(line => /^#{1,6}\s/u.test(line) && pattern.test(line))
  if (start === -1) return ''
  const body = []
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/u.test(line)) break
    body.push(line)
  }
  return body.join('\n').trim()
}

/**
 * Bullet lines of a section body, or of the whole text when no section exists.
 * @param {string} text source markdown.
 * @param {RegExp} [heading] optional heading to restrict to.
 * @param {number} [limit] maximum items.
 * @param {number} [maxChars] per-item clip.
 * @returns {string[]}
 */
export function bullets(text, heading, limit = 5, maxChars = 120) {
  const scope = heading === undefined ? String(text ?? '') : section(text, heading)
  if (scope === '') return []
  const items = []
  for (const raw of scope.split('\n')) {
    if (raw.trim() === '') continue
    const isBullet = /^\s*(?:[-*+]|\d+[.)])\s+/u.test(raw)
    if (!isBullet) {
      if (items.length > 0) break
      continue
    }
    const line = raw.replace(/^\s*(?:[-*+]|\d+[.)])\s+/u, '').trim()
    if (line === '' || /^#{1,6}\s/u.test(line)) continue
    items.push(clip(line, maxChars))
    if (items.length >= limit) break
  }
  return items
}

/**
 * Redact credential-shaped strings before a digest is written to disk or
 * pasted into another conversation.
 * @param {string} text source text.
 * @returns {string}
 */
export function redactSecrets(text) {
  return String(text ?? '')
    .replace(/\b(?:sk|rk|pk)-[A-Za-z0-9_-]{12,}\b/gu, '[redacted-key]')
    .replace(/\bgh[pousr]_[A-Za-z0-9]{16,}\b/gu, '[redacted-token]')
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/gu, '[redacted-aws-key]')
    .replace(/\b(Bearer)\s+[A-Za-z0-9._-]{12,}/giu, '$1 [redacted]')
    .replace(/\b(password|passwd|secret|token|api[_-]?key)\s*[=:]\s*['"]?[^\s'"]{6,}/giu, '$1=[redacted]')
}

/**
 * Whether a text is predominantly Chinese (used to pick the digest wording).
 * @param {string} text source text.
 * @returns {boolean}
 */
export function isChinese(text) {
  const value = String(text ?? '')
  const cjk = (value.match(/[\u3400-\u9fff]/gu) ?? []).length
  return cjk >= Math.max(2, value.length / 8)
}

/**
 * Rough token estimate for a string (the 4-chars-per-token heuristic used by
 * the context dashboards).
 * @param {string} text source text.
 * @returns {number}
 */
export function estimateTokens(text) {
  const length = String(text ?? '').length
  return length === 0 ? 0 : Math.ceil(length / 4) + 4
}

/**
 * Remove a leading fenced code block (used when a reply ends with code only).
 * @param {string} text source text.
 * @returns {string}
 */
export function withoutTrailingFence(text) {
  const value = String(text ?? '').trim()
  if (!/^```/u.test(value)) return value
  const end = value.indexOf('```', 3)
  return end === -1 ? '' : value.slice(end + 3).trim()
}
