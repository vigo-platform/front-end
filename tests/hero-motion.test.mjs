import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tokenizeLine } from '../src/features/landing/data/heroMotion.ts'
import { slides } from '../src/features/landing/data/landingContent.ts'

test('word motion preserves Persian half-spaces, punctuation and ordinary spaces', () => {
  const title = 'برنامه‌ای برای مربی‌های حرفه‌ای.'
  const tokens = tokenizeLine(title)
  assert.equal(tokens.map(token => token.text).join(''), title)
  assert.deepEqual(tokens.filter(token => token.kind === 'word').map(token => token.text), ['برنامه‌ای', 'برای', 'مربی‌های', 'حرفه‌ای.'])
})
test('an accent phrase becomes a single indivisible token while all words remain intact', () => {
  const tokens = tokenizeLine('مدیریت با ویگو.', 'با ویگو.')
  assert.deepEqual(tokens, [
    { kind: 'word', text: 'مدیریت' },
    { kind: 'space', text: ' ' },
    { kind: 'accent', text: 'با ویگو.' },
  ])
  assert.equal(tokenizeLine('coaching', 'coach')[0].kind, 'word')
  assert.equal(tokenizeLine('متن بدون تاکید', 'عبارت ناموجود').filter(token => token.kind === 'accent').length, 0)
})
test('every configured slide has a valid two-language knockout and a distinct shape', () => {
  assert.equal(new Set(slides.map(slide => slide.shape)).size, slides.length)
  for (const slide of slides) {
    for (const lang of ['fa', 'en']) {
      const copy = slide[lang]
      const tokens = tokenizeLine(copy.emphasis, copy.accent)
      assert.equal(tokens.filter(token => token.kind === 'accent').length, 1, slide.id + '/' + lang)
      assert.equal(tokens.map(token => token.text).join(''), copy.emphasis)
      assert.ok(copy.accent.split(/\s+/).length <= 2)
    }
  }
})
