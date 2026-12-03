import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Collector, SessionTail, commandOf, filePathOf, toolArguments } from '../lib/collect.js'

/** Build an assistant message event. */
function assistant(turn, text, usage) {
  return {
    type: 'assistant/message',
    seq: turn * 10 + 1,
    data: {
      turn,
      step: 1,
      message: { role: 'assistant', content: [{ type: 'text', text }] },
      stream: [],
      usage,
    },
  }
}

test('toolArguments tolerates torn JSON', () => {
  assert.deepEqual(toolArguments('{"a":1}'), { a: 1 })
  assert.deepEqual(toolArguments('not json'), {})
  assert.deepEqual(toolArguments(undefined), {})
})

test('filePathOf and commandOf read the common argument keys', () => {
  assert.equal(filePathOf('write', { file_path: '/tmp/a' }), '/tmp/a')
  assert.equal(filePathOf('bash', { command: 'ls' }), undefined)
  assert.equal(commandOf({ command: 'pnpm test' }), 'pnpm test')
  assert.equal(commandOf({}), undefined)
})

test('a tail records goal, reply, files, commands, errors and usage', () => {
  const tail = new SessionTail('s1', 1000)
  tail.handle({ type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: '帮我实现卷末插件' }] } })
  tail.handle({
    type: 'tool/call', seq: 2,
    data: { turn: 1, step: 1, callId: 'c1', name: 'write', arguments: '{"file_path":"/tmp/a.js"}' },
  })
  tail.handle({
    type: 'tool/call', seq: 3,
    data: { turn: 1, step: 1, callId: 'c2', name: 'bash', arguments: '{"command":"node --test"}' },
  })
  tail.handle({
    type: 'tool/result', seq: 4,
    data: { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c2', content: [] }, error: { name: 'ExitError', reason: 'exit 1' } },
  })
  tail.handle(assistant(1, '完成 P1', { inputTokens: 100, outputTokens: 20 }))
  tail.handle({ type: 'turn/end', seq: 5, data: { turn: 1, reason: { kind: 'completed' } } })

  const snapshot = tail.snapshot()
  assert.equal(snapshot.title, '帮我实现卷末插件')
  assert.equal(snapshot.goal, '帮我实现卷末插件')
  assert.equal(snapshot.turns, 1)
  assert.equal(snapshot.messageCount, 2)
  assert.equal(snapshot.estTokens, 124)
  assert.deepEqual(snapshot.files, [{ path: '/tmp/a.js', op: 'write' }])
  assert.deepEqual(snapshot.commands, ['node --test'])
  assert.deepEqual(snapshot.toolErrors, [{ name: 'bash', reason: 'exit 1' }])
  assert.equal(snapshot.lastTurnEnd, 'completed')
  assert.equal(snapshot.seq, 11)
})

test('goal skips a continuation and falls back to the first message', () => {
  const tail = new SessionTail('s2')
  tail.handle({ type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: '第一目标' }] } })
  tail.handle({ type: 'user/message', seq: 2, data: { role: 'user', content: [{ type: 'text', text: '继续' }] } })
  assert.equal(tail.goal(), '第一目标')

  const empty = new SessionTail('s3')
  assert.equal(empty.goal(), '')
})

test('the collector keys tails by session', () => {
  const collector = new Collector()
  collector.handle('a', { type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: 'x' }] } })
  collector.handle('b', { type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: 'y' }] } })
  assert.deepEqual(collector.ids(), ['a', 'b'])
  collector.forget('a')
  assert.deepEqual(collector.ids(), ['b'])
})


test('injected host reminders never become the goal', () => {
  const tail = new SessionTail('s4')
  tail.handle({ type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: 'Time sampled while preparing turn 1, step 1.' }] } })
  tail.handle({ type: 'user/message', seq: 2, data: { role: 'user', content: [{ type: 'text', text: '帮我实现插件' }] } })
  tail.handle({ type: 'user/message', seq: 3, data: { role: 'user', content: [{ type: 'text', text: '继续' }] } })
  assert.equal(tail.goal(), '帮我实现插件')
})
