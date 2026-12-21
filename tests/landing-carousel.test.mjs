import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { moveSlide, resetSlideClock, SLIDE_DURATION, startSlideCountdown } from '../src/features/landing/pages/slideCountdown.ts'

function setup() {
  let now = 0
  let nextId = 0
  let advances = 0
  let progress = 0
  const frames = new Map()
  const clock = { index: 0, remaining: SLIDE_DURATION }
  const runtime = {
    now: () => now,
    requestFrame(callback) {
      frames.set(++nextId, callback)
      return nextId
    },
    cancelFrame: id => frames.delete(id),
  }
  return {
    clock,
    advances: () => advances,
    progress: () => progress,
    pending: () => frames.size,
    start: () => startSlideCountdown(clock, () => advances++, value => { progress = value }, runtime),
    tick(ms) {
      now += ms
      // Frames queued during one paint belong to the next paint.
      const currentFrames = [...frames.entries()]
      for (const [id, callback] of currentFrames) {
        if (frames.delete(id)) callback(now)
      }
    },
  }
}

test('carousel progress reaches 100% on the same frame that advances', () => {
  const timer = setup()
  const cancel = timer.start()
  timer.tick(3500)
  assert.equal(timer.progress(), 0.5)
  assert.equal(timer.advances(), 0)
  timer.tick(3499)
  assert.ok(timer.progress() < 1)
  assert.equal(timer.advances(), 0)
  timer.tick(1)
  assert.equal(timer.progress(), 1)
  assert.equal(timer.advances(), 1)
  timer.tick(7000)
  cancel()
  assert.equal(timer.advances(), 1)
  assert.equal(timer.pending(), 0)
})

test('invisible carousel resumes at the same progress without counting time offscreen', () => {
  const timer = setup()
  const pause = timer.start()
  timer.tick(2500)
  pause()
  const heldProgress = timer.progress()
  assert.equal(timer.clock.remaining, 4500)
  timer.tick(20000)
  pause()
  assert.equal(timer.advances(), 0)
  assert.equal(timer.progress(), heldProgress)
  timer.start()
  assert.equal(timer.progress(), heldProgress)
  timer.tick(4499)
  assert.equal(timer.advances(), 0)
  timer.tick(1)
  assert.equal(timer.advances(), 1)
})

test('manual slide selection cancels the last frame and restarts the bar at zero', () => {
  const timer = setup()
  const cancel = timer.start()
  timer.tick(6000)
  cancel()
  resetSlideClock(timer.clock, 2)
  assert.deepEqual(timer.clock, { index: 2, remaining: 7000 })
  timer.start()
  assert.equal(timer.progress(), 0)
  assert.equal(timer.pending(), 1)
  timer.tick(1000)
  assert.equal(timer.advances(), 0)
  timer.tick(6000)
  assert.equal(timer.advances(), 1)
})

test('auto rotation resets the progress bar on every slide, including after wraparound', () => {
  const timer = setup()
  const slideOrder = [1, 2, 0, 1, 2, 0]
  timer.start()
  for (const [i, slide] of slideOrder.entries()) {
    timer.tick(SLIDE_DURATION)
    assert.equal(timer.progress(), 1)
    assert.equal(timer.advances(), i + 1)
    assert.equal(timer.pending(), 0)
    resetSlideClock(timer.clock, slide)
    timer.start()
    assert.equal(timer.progress(), 0)
    assert.equal(timer.pending(), 1)
  }
})

test('the same slide retains its countdown and arrows wrap in both directions', () => {
  const clock = { index: 1, remaining: 3000 }
  resetSlideClock(clock, 1)
  assert.equal(clock.remaining, 3000)
  assert.equal(moveSlide(0, 3, -1), 2)
  assert.equal(moveSlide(2, 3), 0)
  assert.equal(moveSlide(0, 3), 1)
})


test('hero photos crossfade on fixed layers without backdrop filters, masks or transforms', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const photoCss = css.slice(css.indexOf('.hero-background {'), css.indexOf('.hero-inner {'))
  assert.doesNotMatch(photoCss, /(?:backdrop-filter|mask-image|transform|animation):/)
  assert.match(photoCss, /\.hero-background\s*\{\s*position:\s*absolute;\s*inset:\s*0;/)
  assert.match(photoCss, /\.hero-photos\s*\{[^}]*width:\s*57%/)
  assert.match(photoCss, /var\(--banner-surface\) 44%/)
  assert.match(photoCss, /transition:\s*opacity 0s linear \.6s/)
  assert.match(photoCss, /\.hero-art\[data-active='true'\]\s*\{[^}]*transition:\s*opacity \.6s ease/)
})
