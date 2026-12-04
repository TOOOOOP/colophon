import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_SECTIONS, buildDigest, conclusionOf, renderDigest, shouldSummarize } from '../lib/digest.js'
import { sanitizeSettings } from '../lib/app.js'

/** A checkpoint long enough to summarize. */
function checkpoint(overrides = {}) {
  return {
    v: 1,
    sessionId: 'session-1',
    title: '给插件取名',
    createdAt: 1_000,
    updatedAt: 2_000,
    seq: 10,
    turns: 3,
    messageCount: 30,
    estTokens: 9_000,
    goal: '给插件取名并实现',
    userTexts: ['给插件取名并实现'],
    assistantText: [
      '## 结论',
      '',
      '最终名字定为 Colophon。',
      '',
      '## 下一步',
      '',
      '- 写 P1 host 实现',
      '- 补 P2 客户端卡片',
      '',
      '注意：兼容 DSH 0.2 之前的版本需要降级。',
    ].join('\n'),
    files: [{ path: '/tmp/a.js', op: 'write' }],
    commands: ['node --test'],
    toolErrors: [{ name: 'bash', reason: 'exit 1' }],
    lastTurnEnd: 'completed',
    ...overrides,
  }
}

test('shouldSummarize applies both thresholds', () => {
  assert.deepEqual(shouldSummarize(checkpoint()), { ok: true })
  assert.deepEqual(shouldSummarize(checkpoint({ messageCount: 1 })), { ok: false, reason: 'too-short' })
  assert.deepEqual(shouldSummarize(checkpoint({ estTokens: 10 })), { ok: false, reason: 'too-few-tokens' })
})

test('conclusionOf prefers an explicit conclusion section', () => {
  assert.equal(conclusionOf('## 结论\n\n完成。\n\n## 下一步\n- x'), '完成。')
  assert.equal(conclusionOf('just text'), 'just text')
  assert.equal(conclusionOf('```\ncode\n```'), '')
})

test('buildDigest extracts goal, conclusion, steps, files, commands, risks', () => {
  const digest = buildDigest(checkpoint(), { now: 5_000 })
  assert.equal(digest.engine, 'rules')
  assert.equal(digest.sessionId, 'session-1')
  assert.equal(digest.goal, '给插件取名并实现')
  assert.equal(digest.conclusion, '最终名字定为 Colophon。')
  assert.deepEqual(digest.nextSteps, ['写 P1 host 实现', '补 P2 客户端卡片'])
  assert.ok(digest.done.includes('修改 /tmp/a.js'))
  assert.ok(digest.done.includes('运行 node --test'))
  assert.deepEqual(digest.writes, ['/tmp/a.js'])
  assert.ok(digest.risks.includes('工具 bash 报错：exit 1'))
  assert.ok(digest.risks.some(item => item.startsWith('注意：')))
  assert.equal(digest.updatedAt, 5_000)
  assert.match(digest.markdown, /# 卷末 · 给插件取名/u)
  assert.match(digest.markdown, /## 结论/u)
})

test('renderDigest omits empty sections and is deterministic', () => {
  const digest = buildDigest(checkpoint({
    files: [], commands: [], toolErrors: [],
    assistantText: '## 结论\n\n完成。\n\n## 下一步\n\n- 继续 P2',
  }), { now: 5_000 })
  const markdown = renderDigest(digest)
  assert.doesNotMatch(markdown, /## 已完成/u)
  assert.doesNotMatch(markdown, /## 风险与注意/u)
  assert.match(markdown, /## 下一步/u)
})

test('conclusionOf prefers the last paragraph that reports completion', () => {
  assert.equal(conclusionOf('分析中。\n\n已经完成 P1 的全部检查。\n\n谢谢。'), '已经完成 P1 的全部检查。')
})

test('buildDigest extracts decisions and unchecked todos', () => {
  const digest = buildDigest(checkpoint({
    assistantText: [
      '## 决策',
      '',
      '- 采用 rules 为默认引擎，因为 0 token',
      '',
      '## 下一步',
      '',
      '- [ ] 补 P2 客户端卡片',
    ].join('\n'),
  }), { now: 5_000 })
  assert.deepEqual(digest.decisions, ['采用 rules 为默认引擎，因为 0 token'])
  assert.deepEqual(digest.nextSteps, ['补 P2 客户端卡片'])
  assert.match(digest.markdown, /## 决策/u)
})

test('renderDigest only renders the selected blocks, keywords and questions included', () => {
  const digest = buildDigest(checkpoint(), { now: 7_000, sections: ['goal', 'keywords', 'questions'] })
  const markdown = renderDigest(digest)
  assert.match(markdown, /## 目标/)
  assert.match(markdown, /## 关键词/)
  assert.doesNotMatch(markdown, /## 结论/)
  assert.doesNotMatch(markdown, /## 已完成/)
})

test('sanitizeSettings accepts only known section ids', () => {
  const clean = sanitizeSettings({ sections: ['goal', 'bogus', 'risks', 'goal'] })
  assert.deepEqual(clean.sections, ['goal', 'risks'])
  assert.deepEqual(sanitizeSettings({ sections: ['bogus'] }).sections, DEFAULT_SECTIONS)
})
