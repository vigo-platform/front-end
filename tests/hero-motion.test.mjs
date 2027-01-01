import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heroCopyTiming, tokenizeLine } from '../src/features/landing/data/heroMotion.ts'
import { slides } from '../src/features/landing/data/landingContent.ts'
import { landingTranslation } from './helpers/landing-i18n.mjs'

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
test('every configured slide has a valid two-language accent and a distinct shape', () => {
  assert.equal(new Set(slides.map(slide => slide.shape)).size, slides.length)
  for (const slide of slides) {
    for (const lang of ['fa', 'en']) {
      const emphasis = landingTranslation(lang, `landing.slides.${slide.id}.emphasis`)
      const accent = landingTranslation(lang, `landing.slides.${slide.id}.accent`)
      const tokens = tokenizeLine(emphasis, accent)
      assert.equal(tokens.filter(token => token.kind === 'accent').length, 1, slide.id + '/' + lang)
      assert.equal(tokens.map(token => token.text).join(''), emphasis)
      assert.ok(accent.split(/\s+/).length <= 2)
    }
  }
})

test('every slide starts its action reveal just before the last animated word settles in both languages', () => {
  const count = (text, accent) => tokenizeLine(text, accent).filter(token => token.kind !== 'space').length
  for (const slide of slides) {
    for (const lang of ['fa', 'en']) {
      const read = field => landingTranslation(lang, `landing.slides.${slide.id}.${field}`)
      const title = read('title'), emphasis = read('emphasis'), accent = read('accent'), description = read('description')
      const timing = heroCopyTiming(title, emphasis, accent, description)
      const lastTitle = timing.titleDelay + (count(title) - 1) * timing.titleStep + timing.titleDuration
      const lastEmphasis = timing.emphasisDelay + (count(emphasis, accent) - 1) * timing.emphasisStep + timing.titleDuration
      const lastBody = timing.bodyDelay + (count(description) - 1) * timing.bodyStep + timing.bodyDuration
      assert.equal(timing.copyEnd, Math.max(380, lastTitle, lastEmphasis, lastBody))
      assert.equal(timing.actionDelay, timing.copyEnd - 35, slide.id + '/' + lang)
      assert.ok(timing.actionDelay < 2000, 'keep the actual actions available well before auto-advance')
    }
  }
  const short = heroCopyTiming('a', 'b', '', 'c')
  const long = heroCopyTiming('a', 'b', '', 'word '.repeat(80))
  assert.ok(long.actionDelay > short.actionDelay, 'long translations extend the cue')
})
