import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_PRICE, UsageLedger, costCNY, rangeOf } from '../lib/usage.js'

test('costCNY prices input and output separately', () => {
  assert.equal(costCNY({ inputTokens: 1_000_000, outputTokens: 0 }), DEFAULT_PRICE.inCNYPerM)
  assert.equal(costCNY({ inputTokens: 0, outputTokens: 1_000_000 }), DEFAULT_PRICE.outCNYPerM)
  assert.equal(costCNY({}, { inCNYPerM: 1, outCNYPerM: 1 }), 0)
  assert.equal(costCNY({ inputTokens: 1_000_000 }, { inCNYPerM: 1, outCNYPerM: 9 }), 1)
})

test('rangeOf aligns hour, day, week and month windows', () => {
  const now = new Date('2026-03-11T15:42:33+08:00').getTime()
  const hour = rangeOf(now, 'hour')
  assert.equal(new Date(hour.from).getMinutes(), 0)
  assert.equal(hour.to, now)

  const day = rangeOf(now, 'day')
  assert.equal(new Date(day.from).getHours(), 0)

  const week = rangeOf(now, 'week')
  assert.equal(new Date(week.from).getDay(), 1) // Monday

  const month = rangeOf(now, 'month')
  assert.equal(new Date(month.from).getDate(), 1)
})

test('the ledger records calls and aggregates only inside the window', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-usage-'))
  try {
    const ledger = new UsageLedger(root)
    await ledger.init(3650)
    await ledger.record({ sessionId: 's1', engine: 'api', usage: { inputTokens: 100, outputTokens: 10 }, costCNY: 0.001, trigger: 'idle' })
    await ledger.record({ sessionId: 's2', engine: 'api', usage: { inputTokens: 200, outputTokens: 20 }, costCNY: 0.002, trigger: 'switch' })
    const all = ledger.aggregate({ from: 0, to: Date.now() + 1 })
    assert.equal(all.calls, 2)
    assert.equal(all.tokens, 330)
    assert.equal(all.costCNY, 0.003)

    const none = ledger.aggregate({ from: Date.now() + 10, to: Date.now() + 20 })
    assert.equal(none.calls, 0)

    const summary = ledger.summary()
    assert.ok(summary.day.calls >= 2)
    assert.ok(summary.hour.calls >= 2)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
