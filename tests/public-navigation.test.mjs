import { test } from 'node:test'
import assert from 'node:assert/strict'
import { destinationFor, headerMovement, swipeStep, visibleDestination } from '../src/features/landing/data/publicNavigation.ts'
import { headerRailFrames, playHeaderRailMotion, readHeaderRailPose, remainingHeaderRailMotion } from '../src/shared/components/ui/header-rail-motion.ts'

test('public navigation resolves the parent tab for guide, directory, plan and legacy URLs', () => {
  for (const [location, tab] of [
    ['/', '/'], ['/#coaches', '/#coaches'], ['/#product', '/#coaches'],
    ['/#athletes', '/#how-it-works'], ['/#how-it-works', '/#how-it-works'],
    ['/for-athletes/', '/#how-it-works'], ['/for-coaches', '/#coaches'],
    ['/coaches/apply/', '/#coaches'], ['/coaches/', '/coaches'],
    ['/coaches/2', '/coaches'], ['/coaches/2/plans/4#details', '/coaches'],
  ]) {
    const { pathname, hash } = new URL(location, 'https://example.test')
    assert.equal(destinationFor(pathname, hash), tab, location)
  }
})

test('the visible section follows scrolling in either direction and resets at home', () => {
  const section = scroll => visibleDestination(scroll, 800,
    ['coaches', 'how-it-works', 'faq'].map((id, i) => ({ id, top: (i+1)*1000 - scroll })))
  assert.deepEqual([0, 900, 1900, 2900, 2000, 1000, 0].map(section),
    ['/', '/#coaches', '/#how-it-works', '/', '/#how-it-works', '/#coaches', '/'])
  assert.equal(visibleDestination(0, 900, [{ id: 'coaches', top: 0 }]), '/')
  assert.equal(visibleDestination(600, 300, [{ id: 'coaches', top: 100 }]), '/#coaches')
})

test('the header ignores jitter, hides on deliberate travel and returns on a short upward scroll', () => {
  let state = { y: 0, hidden: false, travel: 0 }
  const scroll = y => (state = headerMovement(state, y)).hidden
  assert.deepEqual([80, 107, 111, 110, 112, 109, 105, 103].map(scroll),
    [false, false, true, true, true, true, false, false])
  assert.deepEqual([116, 121, 133, 146, 200, 197, 194, 191, 190, 210, 0].map(scroll),
    [false, false, false, true, true, true, true, false, false, false, false])
})

test('carousel gestures respect RTL and ignore short or primarily vertical movement', () => {
  for (const rtl of [true, false]) {
    assert.equal(swipeStep(65, -12, rtl), rtl ? 1 : -1)
    assert.equal(swipeStep(-60, 10, rtl), rtl ? -1 : 1)
    assert.equal(swipeStep(22, 1, rtl), 0)
    assert.equal(swipeStep(-60, 55, rtl), 0)
  }
})

const pose = (left, right) => ({ left, right, markerLeft: (left + right) / 2 - 11, markerRight: (left + right) / 2 + 11 })
const center = ({ left, right }) => (left + right) / 2
const width = ({ left, right }) => right - left
const translate = frame => Number(frame.transform.match(/translate3d\(([^p]+)px, 0, 0\)/)[1])
const scale = frame => Number(frame.transform.match(/scaleX\(([^)]+)\)/)[1])
const heightScale = frame => Number(frame.transform.match(/scaleY\(([^)]+)\)/)[1])
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`)

function samplePose(frames, index, to) {
  const c = center(to) + translate(frames.pill[index])
  const w = width(to) * scale(frames.pill[index])
  const mc = (to.markerLeft + to.markerRight) / 2 + translate(frames.marker[index])
  const mw = (to.markerRight - to.markerLeft) * scale(frames.marker[index])
  return { left: c - w / 2, right: c + w / 2, markerLeft: mc - mw / 2, markerRight: mc + mw / 2, chromeScale: scale(frames.chrome[index]), heightScale: heightScale(frames.pill[index]) }
}

test('header motion glides continuously with a visible width stretch, late recoil and no vertical shake', () => {
  const from = pose(4, 104), to = pose(270, 370)
  const frames = headerRailFrames({ from, to, trackWidth: 400 })
  const poses = frames.pill.map((_, i) => samplePose(frames, i, to))
  const widths = poses.map(width)
  assert.ok(Math.max(...widths) > 115 && Math.max(...widths) < 130)
  assert.ok(Math.min(...widths) < 96 && Math.min(...widths) > 90)
  const markerWidths = poses.map(p => p.markerRight - p.markerLeft)
  assert.ok(Math.max(...markerWidths) > 27 && Math.max(...markerWidths) <= 32 + 1e-8)
  const halfway = poses[Math.floor(poses.length / 2)]
  assert.ok((halfway.markerLeft + halfway.markerRight) / 2 < center(halfway) - 3)
  assert.ok(center(poses[widths.indexOf(Math.min(...widths))]) > center(from) + (center(to) - center(from)) * .90)
  assert.deepEqual(Object.keys(frames).sort(), ['chrome', 'marker', 'pill']) // only decorative layers
  assert.ok(Math.min(...poses.map(p => p.chromeScale)) < .99)
  assert.ok(poses.every(p => p.chromeScale <= 1 && p.chromeScale >= .97))
  assert.ok(Math.min(...poses.map(p => p.heightScale)) < .97)
  assert.ok(poses.every(p => p.heightScale <= 1 && p.heightScale >= .94))
  near(poses[0].heightScale, 1)
  near(poses.at(-1).heightScale, 1)
  assert.ok(frames.chrome.every(frame => /^scaleX\([^)]+\)$/.test(frame.transform)))
  near(center(poses[0]), center(from))
  near(center(poses.at(-1)), center(to))
  for (let i = 1; i < poses.length; i++) assert.ok(center(poses[i]) >= center(poses[i - 1]))
  const steps = poses.slice(1).map((current, i) => center(current) - center(poses[i]))
  assert.ok(steps[0] < Math.max(...steps) / 5 && steps.at(-1) < Math.max(...steps) / 5)
  for (const frame of [...frames.pill, ...frames.marker]) {
    assert.match(frame.transform, /^translate3d\([^,]+, 0, 0\) scaleX\([^)]+\)( scaleY\([^)]+\))?$/)
    assert.equal(frame.easing, undefined) // no velocity resets at intermediate samples
  }
  near(width(poses.at(-1)), width(to))
})

test('header rebound is bounded for unequal tabs, opposite directions and interrupted motion', () => {
  for (const trackWidth of [280, 400, 640]) {
    const first = pose(4, 88), last = pose(trackWidth - 142, trackWidth - 4), middle = pose(trackWidth * .32, trackWidth * .59)
    for (const [from, to] of [[first, last], [last, first], [middle, last], [middle, first]]) {
      const frames = headerRailFrames({ from, to, trackWidth })
      const poses = frames.pill.map((_, i) => samplePose(frames, i, to))
      const direction = Math.sign(center(to) - center(from))
      for (const [i, p] of poses.entries()) {
        assert.ok(p.left >= -1e-8 && p.right <= trackWidth + 1e-8 && p.left < p.right, JSON.stringify(p))
        assert.ok(p.markerLeft >= p.left - 1e-8 && p.markerRight <= p.right + 1e-8)
        const chromeInset = (trackWidth + 2) * (1 - p.chromeScale) / 2
        assert.ok(chromeInset <= Math.min(3.2, p.left, trackWidth - p.right) + 1e-8)
        if (i) assert.ok(direction * (center(p) - center(poses[i - 1])) >= -1e-8)
      }
      near(poses.at(-1).left, to.left)
      near(poses.at(-1).right, to.right)
    }
    const moving = headerRailFrames({ from: first, to: last, trackWidth })
    const interrupted = samplePose(moving, 12, last)
    const reverse = headerRailFrames({ from: interrupted, to: first, trackWidth })
    const resumed = samplePose(reverse, 0, first)
    for (const property of ['left', 'right', 'markerLeft', 'markerRight', 'chromeScale', 'heightScale']) near(resumed[property], interrupted[property])
  }
})

test('header motion measures the currently rendered decorations and animates those alone', () => {
  const calls = []
  const selection = (left, right, name) => ({
    offsetWidth: right - left, offsetHeight: 40,
    getBoundingClientRect: () => ({ left, right, width: right - left, height: name === 'pill' ? 39 : 40 }),
    animate: (frames, options) => { calls.push({ name, frames, options }); return { cancel() {} } },
  })
  const pill = selection(140, 230, 'pill'), marker = selection(174, 196, 'marker'), chrome = selection(99, 501, 'chrome')
  const rail = {
    offsetWidth: 400, offsetHeight: 50,
    getBoundingClientRect: () => ({ left: 100, right: 500, width: 400, height: 50 }),
    querySelector: name => name === '.header-selection-pill' ? pill : marker,
    parentElement: { querySelector: () => chrome },
  }
  const from = readHeaderRailPose(rail)
  assert.deepEqual(from, { ...pose(40, 130), chromeScale: 1, heightScale: .975 })
  let cancelled = false
  const animations = playHeaderRailMotion(rail, { from, to: pose(200, 320), trackWidth: 400 }, [{ cancel: () => { cancelled = true } }])
  assert.ok(cancelled)
  assert.equal(animations.length, 3)
  assert.deepEqual(calls.map(call => call.name), ['pill', 'marker', 'chrome'])
  assert.ok(calls.every(call => call.options.easing === 'linear' && call.options.duration === 360))
})


test('route remeasurement can retain the remaining transition instead of snapping', () => {
  const animation = (currentTime, playState = 'running', pending = false) => ({
    currentTime, playState, pending, effect: { getTiming: () => ({ duration: 360 }) },
  })
  assert.equal(remainingHeaderRailMotion([animation(110)]), 250)
  assert.equal(remainingHeaderRailMotion([animation(null, 'idle', true)]), 360)
  assert.equal(remainingHeaderRailMotion([animation(350)]), 130)
  assert.equal(remainingHeaderRailMotion([animation(360, 'finished')]), undefined)
  assert.equal(remainingHeaderRailMotion([]), undefined)
})
