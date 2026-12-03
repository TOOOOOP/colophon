import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseApiDigest } from '../lib/api.js'

function checkpoint(overrides = {}) {
  return {
    sessionId: 'session-a',
    title: '做插件',
    goal: '实现卷末插件',
    messageCount: 42,
    turns: 7,
    estTokens: 5000,
    seq: 30,
    files: [{ op: 'write', path: '/tmp/x.js' }],
    commands: [],
    toolErrors: [],
    assistantText: '',
    ...overrides,
  }
}

test('parseApiDigest accepts a JSON object reply', () => {
  const digest = parseApiDigest(JSON.stringify({
    goal: '发布 dsh-colophon',
    conclusion: '0.1.0 已上线 npm。',
    decisions: ['用 rules 作为默认引擎'],
    done: ['建好仓库', '通过 31 个测试'],
    nextSteps: ['提交市场 PR'],
    risks: ['npm token 需要轮换'],
  }), checkpoint(), { usage: { inputTokens: 900, outputTokens: 120 } })
  assert.equal(digest.engine, 'api')
  assert.equal(digest.goal, '发布 dsh-colophon')
  assert.equal(digest.conclusion, '0.1.0 已上线 npm。')
  assert.deepEqual(digest.decisions, ['用 rules 作为默认引擎'])
  assert.deepEqual(digest.done, ['建好仓库', '通过 31 个测试'])
  assert.deepEqual(digest.nextSteps, ['提交市场 PR'])
  assert.deepEqual(digest.risks, ['npm token 需要轮换'])
  assert.equal(digest.tokens.input, 900)
  assert.equal(digest.tokens.output, 120)
})

test('parseApiDigest falls back to checkpoint files and sections', () => {
  const digest = parseApiDigest('## 目标\n\n写好摘要。\n\n## 结论\n\n做完了。\n\n## 已完成\n\n- 写了测试', checkpoint())
  assert.equal(digest.goal, '写好摘要。')
  assert.equal(digest.conclusion, '做完了。')
  assert.deepEqual(digest.writes, ['/tmp/x.js'])
  assert.deepEqual(digest.done, ['写了测试'])
})

test('parseApiDigest redacts secrets the model may echo', () => {
  const digest = parseApiDigest('## 结论\n\n使用 sk-abcdefghijklmnop 推送。', checkpoint())
  assert.match(digest.conclusion, /\[redacted-key\]/u)
  assert.doesNotMatch(digest.conclusion, /sk-abcdefghijklmnop/u)
})
