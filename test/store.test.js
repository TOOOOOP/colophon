import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../lib/store.js'
import { appendJsonl, readJson, readJsonl, writeJson, writeJsonSync } from '../lib/files.js'

test('store round-trips digests, checkpoints and queue state', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-'))
  try {
    const store = new Store(root)
    await store.init()
    assert.equal(store.crashDetected, true)

    await store.saveDigest({ v: 1, sessionId: 's1', title: 't', updatedAt: 10, seq: 5, markdown: '# x' })
    assert.equal((await store.getDigest('s1')).title, 't')
    const listed = await store.listDigests()
    assert.equal(listed.length, 1)
    assert.equal(listed[0].markdown, undefined)

    await store.saveCheckpoint({ v: 1, sessionId: 's1', seq: 3 })
    assert.equal((await store.getCheckpoint('s1')).seq, 3)

    store.queueJob('s2', 'over-cap')
    store.queueJob('s2', 'over-cap')
    assert.equal(store.queue.length, 1)
    store.dequeueJob('s2')
    assert.equal(store.queue.length, 0)

    await store.settled()
    store.markClean()
    await store.settled()

    const reopened = new Store(root)
    await reopened.init()
    assert.equal(reopened.crashDetected, false)
    assert.equal(reopened.sessions.s1.title, 't')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('json helpers survive torn files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'colophon-files-'))
  try {
    const file = join(root, 'a.json')
    await writeJson(file, { a: 1 })
    assert.deepEqual(await readJson(file, {}), { a: 1 })

    const sync = join(root, 'b.json')
    writeJsonSync(sync, { b: 2 })
    assert.deepEqual(await readJson(sync, {}), { b: 2 })

    const jsonl = join(root, 'rows.jsonl')
    await appendJsonl(jsonl, { n: 1 })
    await appendJsonl(jsonl, { n: 2 })
    await appendFileTorn(jsonl)
    const rows = await readJsonl(jsonl)
    assert.equal(rows.length, 2)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

/** Append a torn line, as a crash would. */
async function appendFileTorn(file) {
  const { appendFile } = await import('node:fs/promises')
  await appendFile(file, '{"n":3', 'utf8')
}
