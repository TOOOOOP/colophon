import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { install } from '../lib/app.js'

/** A fake Host context covering only what Colophon touches. */
function fakeContext(persistence, liveSessions = {}, options = {}) {
  const listeners = new Map()
  const routes = new Map()
  const ctx = {
    logger: { info() {}, warn() {} },
    effect(callback) { return callback() },
    on(name, callback) {
      const list = listeners.get(name) ?? []
      list.push(callback)
      listeners.set(name, list)
      return () => { listeners.set(name, (listeners.get(name) ?? []).filter(item => item !== callback)) }
    },
    emit(name, ...args) { for (const callback of listeners.get(name) ?? []) callback(...args) },
    sessions: { get(id) { return liveSessions[id] } },
    connection: { fetch: { register(route) { routes.set(`${route.path}:${(route.methods ?? ['GET']).join(',')}`, route); return () => routes.delete(`${route.path}:${(route.methods ?? ['GET']).join(',')}`) } } },
    sessionPersistence: persistence,
    llm: options.llm,
  }
  return { ctx, listeners, routes }
}

/** A long enough assistant reply. */
const LONG_REPLY = '## 结论\n\n完成 P1 骨架。\n\n## 下一步\n\n- 做 P2 客户端\n\n注意：需要兼容旧版本。\n'

test('install collects events, writes a digest and serves the api', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const { ctx } = fakeContext({
    list: async () => [],
    open: async () => ({ read: async () => ({ events: [] }), close: async () => {} }),
  })
  const runtime = install(ctx, { filter: { minMessages: 4, minTokens: 10 } })
  try {
    const session = { id: 's1', header: { createdAt: 1_000 } }
    const events = [
      { type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: '实现卷末插件' }] } },
      { type: 'assistant/message', seq: 2, data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: LONG_REPLY }] }, stream: [] } },
      { type: 'user/message', seq: 3, data: { role: 'user', content: [{ type: 'text', text: '继续' }] } },
      { type: 'assistant/message', seq: 4, data: { turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: LONG_REPLY }] }, stream: [] } },
      { type: 'turn/end', seq: 5, data: { turn: 2, reason: { kind: 'completed' } } },
    ]
    for (const event of events) ctx.emit('session/event', session, event)

    await runtime.app.flushSession('s1', session)
    const digest = await runtime.app.store.getDigest('s1')
    assert.ok(digest, 'digest written')
    assert.equal(digest.goal, '实现卷末插件')
    assert.equal(digest.conclusion, '完成 P1 骨架。')
    assert.ok(digest.nextSteps.includes('做 P2 客户端'))

    const status = await runtime.app.status()
    assert.equal(status.engine, 'rules')
    assert.equal(status.enabled, true)
    assert.equal(status.usage.day.tokens, 0)
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})

test('backfill rebuilds a digest for a stored session', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const events = []
  for (let turn = 1; turn <= 3; turn += 1) {
    events.push({ type: 'user/message', seq: turn * 2 - 1, data: { role: 'user', content: [{ type: 'text', text: `第 ${turn} 步：推进实现` }] } })
    events.push({ type: 'assistant/message', seq: turn * 2, data: { turn, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: LONG_REPLY }] }, stream: [] } })
  }
  const { ctx } = fakeContext({
    list: async () => [{ header: { id: 'old-1', createdAt: Date.now() }, eventCount: events.length, sizeBytes: 2_000 }],
    open: async () => ({ read: async () => ({ events }), close: async () => {} }),
  })
  const runtime = install(ctx, { filter: { minMessages: 2, minTokens: 10 } })
  try {
    await runtime.app.backfill()
    const digest = await runtime.app.store.getDigest('old-1')
    assert.ok(digest, 'backfilled digest written')
    assert.equal(runtime.app.recovery.created, 1)
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})

test('settings route persists overrides across restarts', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const { ctx, routes } = fakeContext({ list: async () => [], open: async () => ({ read: async () => ({ events: [] }), close: async () => {} }) })
  const runtime = install(ctx, { filter: { minMessages: 4, minTokens: 10 } })
  try {
    const route = routes.get('/api/colophon/config:GET,POST')
    const initial = await (await route.fetch(new Request('http://x/api/colophon/config'))).json()
    assert.equal(initial.value.config.engine, 'rules')
    const saved = await (await routes.get('/api/colophon/settings:POST').fetch(new Request('http://x/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ patch: { engine: 'api', filter: { minMessages: 7 } } }),
    }))).json()
    assert.equal(saved.value.config.engine, 'api')
    assert.equal(saved.value.config.filter.minMessages, 7)
    await runtime.dispose()

    const next = install(ctx, {})
    try {
      const status = await next.app.status()
      assert.equal(status.engine, 'api')
    } finally {
      await next.dispose()
    }
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})

test('summarize route rebuilds one digest on demand', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const live = { id: 'live-1', header: { createdAt: 1_000 } }
  const { ctx, routes } = fakeContext({
    list: async () => [],
    open: async () => ({ read: async () => ({ events: [] }), close: async () => {} }),
  }, { 'live-1': live })
  const runtime = install(ctx, { filter: { minMessages: 1, minTokens: 1 } })
  try {
    const session = live
    for (const event of [
      { type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: '实现卷末' }] } },
      { type: 'assistant/message', seq: 2, data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: LONG_REPLY }] }, stream: [] } },
    ]) ctx.emit('session/event', session, event)
    const response = await routes.get('/api/colophon/summarize:POST').fetch(new Request('http://x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'live-1' }),
    }))
    const payload = await response.json()
    assert.equal(payload.ok, true)
    assert.equal(payload.value.digest.sessionId, 'live-1')
    assert.equal(payload.value.digest.engine, 'rules')
    assert.equal(payload.value.digest.goal, '实现卷末')
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})


/** A scripted model service: two text deltas, one usage chunk, a finish. */
function fakeLlm(reply = '## 目标\n修复登录\n## 结论\n已完成\n## 已完成\n- 改 a.js\n## 下一步\n- 部署\n') {
  const calls = []
  return {
    calls,
    stream: async function* (options) {
      calls.push(options)
      yield { type: 'text-delta', text: '## 目标\n修复登录\n' }
      yield { type: 'text-delta', text: reply.replace('## 目标\n修复登录\n', '') }
      yield { type: 'usage', usage: { inputTokens: 800, outputTokens: 120 } }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
}

/** Feed the smallest conversation that passes the default min-messages gate. */
function feedTinyConversation(ctx, sessionId = 'api-1') {
  const session = { id: sessionId, header: { createdAt: 1_000 } }
  const events = [
    { type: 'user/message', seq: 1, data: { role: 'user', content: [{ type: 'text', text: '修复登录' }] } },
    { type: 'assistant/message', seq: 2, data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: LONG_REPLY }] }, stream: [] } },
    { type: 'user/message', seq: 3, data: { role: 'user', content: [{ type: 'text', text: '继续' }] } },
    { type: 'assistant/message', seq: 4, data: { turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: LONG_REPLY }] }, stream: [] } },
    { type: 'turn/end', seq: 5, data: { turn: 2, reason: { kind: 'completed' } } },
  ]
  for (const event of events) ctx.emit('session/event', session, event)
  return session
}

test('api engine writes a model digest and records usage', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const llm = fakeLlm()
  const { ctx } = fakeContext({ list: async () => [], open: async () => ({ read: async () => ({ events: [] }), close: async () => {} }) }, {}, { llm })
  const runtime = install(ctx, { engine: 'api', filter: { minMessages: 4, minTokens: 10 } })
  try {
    const session = feedTinyConversation(ctx)
    await runtime.app.flushSession('api-1', session)
    const digest = await runtime.app.store.getDigest('api-1')
    assert.ok(digest, 'digest written')
    assert.equal(digest.engine, 'api')
    assert.equal(digest.goal, '修复登录')
    assert.ok(digest.nextSteps.includes('部署'))
    assert.equal(digest.tokens.output, 120)
    const status = await runtime.app.status()
    assert.equal(status.usage.day.tokens, 920)
    assert.equal(llm.calls.length, 1)
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})

test('over-cap summaries queue instead of calling the model', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const llm = fakeLlm()
  const { ctx } = fakeContext({ list: async () => [], open: async () => ({ read: async () => ({ events: [] }), close: async () => {} }) }, {}, { llm })
  const runtime = install(ctx, { engine: 'api', api: { maxCostPerSummaryCNY: 0.0001 }, filter: { minMessages: 4, minTokens: 10 } })
  try {
    const session = feedTinyConversation(ctx, 'api-2')
    await runtime.app.flushSession('api-2', session)
    const digest = await runtime.app.store.getDigest('api-2')
    assert.equal(digest.engine, 'rules', 'falls back to the free engine')
    const status = await runtime.app.status()
    assert.equal(status.queueCount, 1)
    assert.equal(status.queueItems[0].reason, 'over-cap')
    assert.equal(llm.calls.length, 0)
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})

test('runQueue drains a queued session once the model is available', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-app-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = root
  const llm = fakeLlm()
  const { ctx } = fakeContext({ list: async () => [], open: async () => ({ read: async () => ({ events: [] }), close: async () => {} }) }, {}, { llm })
  const runtime = install(ctx, { engine: 'rules', filter: { minMessages: 4, minTokens: 10 } })
  try {
    const session = feedTinyConversation(ctx, 'api-3')
    await runtime.app.flushSession('api-3', session)
    runtime.app.store.queueJob('api-3', 'close-batch')
    await runtime.app.applySettingsPatch({ engine: 'api' })
    const results = await runtime.app.runQueue()
    assert.equal(results.length, 1)
    assert.equal(results[0].ok, true)
    const digest = await runtime.app.store.getDigest('api-3')
    assert.equal(digest.engine, 'api')
    assert.equal((await runtime.app.status()).queueCount, 0)
  } finally {
    await runtime.dispose()
    process.env.DSH_HOME = previousHome
    await rm(root, { recursive: true, force: true })
  }
})
