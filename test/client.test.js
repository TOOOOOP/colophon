import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

/** Minimal React stand-in: components receive plain element objects. */
const ReactStub = {
  Fragment: Symbol.for('react.fragment'),
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: value => [typeof value === 'function' ? value() : value, () => {}],
  useEffect: () => {},
  useCallback: fn => fn,
}

test('client bundle registers the composer dock and the settings section', async () => {
  let loaded
  globalThis.window = { __ModuleLoader__: { load(definition) { loaded = definition } } }
  globalThis.localStorage = { getItem: () => null, setItem: () => {} }
  await import(pathToFileURL(join(import.meta.dirname, '..', 'client.js')).href + `?v=${Date.now()}`)
  assert.ok(loaded, 'loader received a definition')
  assert.equal(loaded.id, 'dsh-colophon')

  const plugin = loaded.factory(name => {
    if (name === 'react') return ReactStub
    throw new Error(`unexpected external ${name}`)
  })
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'sessions'])

  const registrations = []
  const ctx = {
    slots: {
      inject(_name, create) { return create() },
      register(definition, component) { registrations.push({ definition, component }); return () => {} },
    },
    locale: { register: () => {} },
  }
  plugin.apply(ctx)

  assert.equal(registrations.length, 2)
  const [dock, settings] = registrations
  assert.equal(dock.definition.name, 'conversation.input.dock')
  assert.equal(dock.definition.id, 'colophon')
  assert.equal(settings.definition.name, 'settings.section')
  assert.equal(settings.definition.id, 'colophon')
  assert.match(String(settings.definition.label()), /colophon/u)

  // The hero (new session) must not render the chip.
  assert.equal(dock.component({ variant: 'hero', sessionId: 's1' }), null)

  // A normal composer render returns a fragment tree without network calls.
  const tree = dock.component({ variant: 'composer', sessionId: 's1', hasContent: true })
  assert.equal(tree.type, ReactStub.Fragment)
  assert.ok(Array.isArray(tree.children))

  // The settings component renders its loading state before data arrives.
  const section = settings.component({})
  assert.equal(section.type, 'div')
})
