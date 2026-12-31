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


test('full-width hero photos crossfade on fixed layers with separate directional blur overlays', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const photoCss = css.slice(css.indexOf('.hero-background {'), css.indexOf('.hero-inner {'))
  const stationaryLayers = photoCss.slice(0, photoCss.indexOf('.hero-soften {'))
  assert.doesNotMatch(stationaryLayers, /(?:backdrop-filter|mask-image|transform|animation):/)
  assert.match(photoCss, /\.hero-soften--near\s*\{[^}]*backdrop-filter: blur\(6px\)[^}]*mask-image: linear-gradient\(var\(--hero-fade-direction\)/)
  assert.match(photoCss, /\.hero-soften--far\s*\{[^}]*backdrop-filter: blur\(17px\)[^}]*mask-image: linear-gradient\(var\(--hero-fade-direction\)/)
  assert.match(photoCss, /\.hero-background\s*\{\s*position:\s*absolute;\s*inset:\s*0;/)
  assert.match(photoCss, /\.hero-photos\s*\{[^}]*width:\s*100%/)
  assert.match(photoCss, /transparent 29%/)
  assert.match(photoCss, /var\(--banner-surface\) var\(--hero-fade-strength\), transparent\) 100%/)
  assert.match(css, /--hero-fade-strength: 94%/)
  assert.match(css, /\.sport-hero:dir\(rtl\) \{ --hero-fade-direction: to right;/)
  assert.match(photoCss, /transition:\s*opacity 0s linear \.6s/)
  assert.match(photoCss, /\.hero-art\[data-active='true'\]\s*\{[^}]*transition:\s*opacity \.6s ease/)
})

test('the first responsive image matches the preload and all slider candidates exist', async () => {
  const { slides } = await import('../src/features/landing/data/landingContent.ts')
  const { getHeroImageSources } = await import('../src/features/landing/data/heroImages.ts')
  const { HOME_HERO_PRELOAD } = await import('../src/shared/seo/site.ts')
  const first = getHeroImageSources(slides[0].image)
  assert.equal(first.srcSet, HOME_HERO_PRELOAD.srcSet)
  assert.equal(first.sizes, HOME_HERO_PRELOAD.sizes)
  assert.equal(HOME_HERO_PRELOAD.type, 'image/avif')
  for (const slide of slides) {
    const { srcSet } = getHeroImageSources(slide.image)
    assert.ok(readFileSync(new URL('../public' + slide.image, import.meta.url)).length)
    for (const candidate of srcSet.split(', ')) {
      const [path] = candidate.split(' ')
      const bytes = readFileSync(new URL('../public' + path, import.meta.url))
      assert.equal(bytes.toString('ascii', 4, 12), 'ftypavif')
    }
  }
})

test('both hero themes grade the photos and keep text and controls readable', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const theme = selector => {
    const declarations = css.slice(css.indexOf(selector) + selector.length).split('}')[0]
    return Object.fromEntries([...declarations.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]))
  }
  const light = theme('.sport-hero {')
  const dark = theme(":root[data-theme='dark'] .sport-hero {")
  assert.equal(css.match(/:root\[data-theme='dark'\] \.sport-hero\s*\{/g)?.length, 1)
  assert.doesNotMatch(css, /:root\[data-theme='dark'\] \.hero-background::after\s*\{/)
  const keys = [
    '--banner-surface', '--hero-foreground', '--hero-secondary', '--hero-muted',
    '--hero-accent', '--hero-on-accent', '--hero-accent-hover', '--hero-border',
    '--hero-control-surface', '--hero-control-hover', '--hero-progress-track',
    '--hero-photo-grade', '--hero-photo-tint', '--hero-photo-highlight', '--hero-ambient',
  ]
  for (const key of keys) {
    assert.ok(light[key] && dark[key], key)
    assert.notEqual(light[key], dark[key], key)
  }

  const luminance = hex => {
    const rgb = hex.length === 4 ? hex.slice(1).split('').map(v => v + v) : hex.slice(1).match(/../g)
    const linear = rgb.map(value => {
      const component = parseInt(value, 16) / 255
      return component <= 0.04045 ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  }
  const contrast = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (high + 0.05) / (low + 0.05)
  }
  for (const palette of [light, dark]) {
    for (const foreground of ['--hero-foreground', '--hero-secondary', '--hero-muted', '--hero-accent']) {
      assert.ok(contrast(palette[foreground], palette['--banner-surface']) >= 4.5, foreground)
    }
    for (const background of ['--hero-accent', '--hero-accent-hover']) {
      assert.ok(contrast(palette['--hero-on-accent'], palette[background]) >= 4.5, background)
    }
    assert.ok(contrast(palette['--hero-foreground'], palette['--hero-control-surface']) >= 4.5)
  }
  assert.ok(luminance(light['--banner-surface']) > 0.85)
  assert.ok(luminance(dark['--banner-surface']) < 0.04)
  assert.match(css, /\.hero-photos\s*\{[^}]*filter: var\(--hero-photo-grade\)/)
  assert.match(css, /\.hero-photos::after\s*\{[^}]*var\(--hero-photo-highlight\)[^}]*var\(--hero-photo-tint\)/)
  assert.match(css, /@media \(max-width: 900px\)\s*\{[^]*?\.hero-background::after\s*\{[^}]*linear-gradient\(to bottom,\s*transparent 26%/)
  assert.match(css, /\.hero-background::before\s*\{[^}]*var\(--hero-ambient\)/)
})

test('hero pager keeps all hit targets fixed and positions selection independently of motion', async () => {
  const { slides } = await import('../src/features/landing/data/landingContent.ts')
  assert.deepEqual(slides.map(slide => slide.id), ['coaching', 'training', 'discovery'])
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const pager = css.slice(css.indexOf('.hero-pager {'), css.indexOf('.hero-arrows {'))
  assert.match(pager, /\.hero-pager-track\s*\{[^}]*display: flex/)
  assert.match(pager, /\.hero-pager button\s*\{[^}]*flex: 1 1 0/)
  assert.doesNotMatch(pager, /flex-grow: 4|data-slot|row-reverse|transition: (?:width|inset-inline-start)|\.hero-tab-label\s*\{[^}]*transform:/)
  assert.match(pager, /\.hero-pager-indicator\s*\{[^}]*width: calc\(100% \/ 3\)/)
  assert.match(pager, /\.hero-pager-indicator:dir\(rtl\) \{ --step: -100%/)
  // Critical: the CSS target must use the individual translate property.
  // Animating "transform" alone would replace a CSS transform destination.
  assert.match(pager, /\.hero-pager-indicator\s*\{[^}]*translate: calc\(var\(--step\) \* var\(--motion-index, var\(--active-index, 0\)\)\) 0;/)
  assert.match(pager, /\.hero-progress-fill \{[^}]*transform-origin: center/)
  assert.match(pager, /var\(--navigation-track\)/)
  assert.match(pager, /background: var\(--selection-surface\)/)
})

test('desktop recess stays on the right, with an inset dock toward its curved shoulder', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  assert.match(component, /className="hero-frame" aria-hidden="true">\s*<div className="hero-background">/)
  assert.match(css, /\.hero-frame \{[^}]*overflow: hidden/)
  assert.match(css, /\.hero-background \{[^}]*inset: 0;/)
  assert.match(css, /@supports \(mask-composite: exclude\) \{\s*@media \(min-width: 901px\)/)
  assert.match(css, /\.hero-frame \{[^}]*mask-image: linear-gradient\(#000 0 0\), var\(--hero-notch-mask\);[^}]*mask-composite: exclude;/)
  assert.doesNotMatch(css, /\.hero-frame, \.hero-background|--hero-outline-width/)
  assert.match(css, /mask-position: center, right bottom/)
  assert.equal(css.match(/--hero-notch-mask: url/g)?.length, 1)
  assert.match(css, /--hero-dock-inset: 20px;/)
  assert.match(css, /\.hero-dock \{[^}]*right: var\(--hero-dock-inset\);[^}]*inset-block-end: 4px;/)
  assert.match(css, /\.hero-arrows \{[^}]*left: 22px/)
})

test('mobile hero blends into a compact text area with lightweight right-hand controls and glass arrows', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const mobile = css.slice(css.indexOf('@media (max-width: 900px)'), css.indexOf('/* Coach tooling'))
  assert.match(mobile, /--hero-mobile-photo-height: clamp\(320px, 87vw, 470px\)/)
  assert.match(mobile, /\.hero-inner \{[^}]*min-height: clamp\(530px/)
  assert.match(mobile, /\.hero-photos, \.hero-soften, \.hero-background::after \{[^}]*height: var\(--hero-mobile-photo-height\)/)
  assert.match(mobile, /\.hero-soften--far \{ display: none; \}/)
  assert.match(mobile, /\.hero-dock \{[^}]*right: 12px;[^}]*inset-block: 12px auto;[^}]*width: 132px;[^}]*height: 44px;/)
  assert.match(mobile, /\.hero-pager \{[^}]*background: transparent;[^}]*box-shadow: none/)
  assert.match(mobile, /\.hero-tab-label \{ display: none; \}/)
  assert.match(mobile, /\.hero-arrows \{[^}]*left: 12px/)
  assert.match(mobile, /\.hero-arrows button \{[^}]*width: 44px;[^}]*height: 44px;/)
  assert.match(mobile, /\.hero-arrows button::before \{[^}]*inset: 5px;[^}]*backdrop-filter: blur\(12px\)/)
  assert.match(mobile, /\.hero-actions \.sport-button \{[^}]*min-width: 0;[^}]*white-space: normal/)
})

test('hero pager starts at the live pose, stays bounded, and ends at the CSS destination in either direction', async () => {
  const { heroPagerFrames } = await import('../src/features/landing/pages/heroPagerMotion.ts')
  const near = (a, b) => assert.ok(Math.abs(a - b) < .001, `${a} vs ${b}`)
  const composed = (frame, to) => {
    const [delta, scale] = frame.transform.match(/translate3d\(([-.\de+]+)px, 0, 0\) scaleX\(([-.\de+]+)\)/).slice(1).map(Number)
    const center = (to.left + to.right) / 2 + delta
    const half = (to.right - to.left) * scale / 2
    return { left: center - half, right: center + half }
  }
  for (const width of [338, 334.5, 132]) {
    const third = width / 3
    for (const rtl of [false, true]) {
      const pose = i => {
        const slot = rtl ? 2 - i : i
        return { left: slot * third, right: (slot + 1) * third }
      }
      for (const [start, end] of [[0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1]]) {
        const from = pose(start), to = pose(end)
        const frames = heroPagerFrames(from, to, width)
        const first = composed(frames[0], to), last = composed(frames.at(-1), to)
        near(first.left, from.left)
        near(first.right, from.right)
        near(last.left, to.left)
        near(last.right, to.right)
        assert.equal(frames.at(-1).transform, 'translate3d(0px, 0, 0) scaleX(1)')
        for (const frame of frames) {
          const live = composed(frame, to)
          assert.ok(live.left >= -.001 && live.right <= width + .001)
          // Interrupt at arbitrary points (including wraparound). The new
          // first frame must equal the actual current pose, not the old tab.
          const interrupted = heroPagerFrames(live, from, width)
          const restart = composed(interrupted[0], from)
          near(restart.left, live.left)
          near(restart.right, live.right)
        }
      }
    }
  }
  const motion = readFileSync(new URL('../src/features/landing/pages/useHeroPagerMotion.ts', import.meta.url), 'utf8')
  assert.match(motion, /const from = pose\(\)[^]*animation.current\?\.cancel\(\)[^]*setProperty\('--motion-index'/)
  assert.match(motion, /prefers-reduced-motion: reduce/)
  assert.match(motion, /max-width: 900px/)
  assert.match(motion, /track.querySelector\(':focus-visible'\)/)
})
