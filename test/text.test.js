import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bullets, clip, contentText, estimateTokens, firstLine, isContinuation,
  lastParagraph, messageText, section, withoutTrailingFence,
} from '../lib/text.js'

test('isContinuation recognizes short acknowledgements only', () => {
  assert.equal(isContinuation('继续'), true)
  assert.equal(isContinuation('好的，可以'), true)
  assert.equal(isContinuation('continue'), true)
  assert.equal(isContinuation('继续做 P1 host 实现'), false)
})

test('contentText and messageText flatten text blocks', () => {
  assert.equal(contentText([{ type: 'text', text: ' a ' }, { type: 'text', text: 'b' }]), 'a \nb')
  assert.equal(contentText([{ type: 'reasoning', text: 'x' }]), '')
  assert.equal(messageText({ role: 'user', content: [{ type: 'text', text: 'hello' }] }), 'hello')
  assert.equal(messageText(undefined), '')
})

test('firstLine skips blank and decorated lines', () => {
  assert.equal(firstLine('\n## 目标\n正文', 20), '目标')
  assert.equal(firstLine('', 20), '')
})

test('clip trims and ellipsizes', () => {
  assert.equal(clip('abc', 10), 'abc')
  assert.equal(clip('abcdefghij', 5), 'abcd…')
})

test('lastParagraph returns the final block', () => {
  assert.equal(lastParagraph('one\n\ntwo\n\nthree'), 'three')
  assert.equal(lastParagraph(''), '')
})

test('section and bullets respect headings', () => {
  const text = '## 结论\nalpha\n- beta\n\n## 下一步\n- one\n- two\n\nend'
  assert.equal(section(text, /结论/), 'alpha\n- beta')
  assert.deepEqual(bullets(text, /下一步/), ['one', 'two'])
  assert.deepEqual(bullets(text, /missing/), [])
})

test('estimateTokens is a stable heuristic', () => {
  assert.equal(estimateTokens(''), 0)
  assert.equal(estimateTokens('abcd'), 5)
})

test('withoutTrailingFence strips a leading fence', () => {
  assert.equal(withoutTrailingFence('```js\nx\n```\nafter'), 'after')
  assert.equal(withoutTrailingFence('plain'), 'plain')
})
