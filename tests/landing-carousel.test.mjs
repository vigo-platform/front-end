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


test('full-width hero photos reveal from the selected control under one stationary directional veil', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const photoCss = css.slice(css.indexOf('.hero-background {'), css.indexOf('.hero-inner {'))
  const stationaryLayers = photoCss.slice(0, photoCss.indexOf('.hero-soften {'))
  assert.doesNotMatch(stationaryLayers, /(?:backdrop-filter|mask-image|transform|animation):/)
  assert.match(photoCss, /\.hero-soften\s*\{[^}]*backdrop-filter: blur\(18px\)[^}]*--hero-soften-mask: linear-gradient\(var\(--hero-fade-direction\)/)
  assert.match(photoCss, /mask-image: var\(--hero-soften-mask\);/)
  assert.match(photoCss, /\.hero-background\s*\{\s*position:\s*absolute;\s*inset:\s*0;/)
  assert.match(photoCss, /\.hero-photos\s*\{[^}]*width:\s*100%/)
  assert.match(css, /--hero-fade-start: 38%;/)
  assert.match(css, /--hero-fade-range: calc\(100% - var\(--hero-fade-start\)\);/)
  for (const selector of ['.hero-photos::after', '.hero-soften', '.hero-background::before']) {
    const start = css.indexOf(`${selector} {`)
    const rule = css.slice(start, css.indexOf('}', start))
    assert.match(rule, /linear-gradient\(var\(--hero-fade-direction\),\s*transparent var\(--hero-fade-start\)/, selector)
  }
  assert.match(photoCss, /background-color: color-mix\(in srgb, var\(--banner-surface\) var\(--hero-fade-strength\), transparent\);/)
  assert.match(css, /--hero-fade-strength: 90%/)
  assert.doesNotMatch(photoCss, /hero-soften--(?:near|far)|\.hero-background::after/)
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  assert.equal((component.match(/className="hero-soften"/g) ?? []).length, 1)
  assert.doesNotMatch(component, /hero-soften--(?:near|far)/)
  assert.match(css, /\.sport-hero:dir\(rtl\) \{\s*--hero-fade-direction: to right;/)
  assert.match(photoCss, /\.hero-art\[data-active='previous'\]\s*\{[^}]*opacity: 1/)
  assert.doesNotMatch(stationaryLayers, /transform-origin:|scale:/)
  assert.doesNotMatch(css, /hero-settle|hero-recede/)
  assert.match(css, /@keyframes hero-unveil \{ from \{ --hero-reveal: -13%; \} to \{ --hero-reveal: 105%; \} \}/)
  assert.match(css, /radial-gradient\(circle farthest-corner at var\(--ox, 80%\) var\(--oy, 100%\)/)
  assert.match(css, /--hero-reveal-duration: \.89s;/)
  assert.match(css, /--hero-reveal-ease: cubic-bezier\(\.55, \.055, \.675, \.30\);/)
  assert.match(css, /animation: hero-unveil var\(--hero-reveal-duration\) var\(--hero-reveal-ease\)/)
  assert.match(css, /\.hero-reveal-front \{[^}]*animation: hero-unveil var\(--hero-reveal-duration\) var\(--hero-reveal-ease\)/)
  assert.match(photoCss, /object-fit: cover;[^}]*object-position: var\(--hero-photo-x, 0px\) var\(--hero-photo-y, 0px\)/)
})

test('veil opacity increases gradually from 38% to a maximum of 90%, without a steep edge', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const start = Number(css.match(/--hero-fade-start: (\d+)%/)[1])
  const strength = Number(css.match(/--hero-fade-strength: (\d+)%/)[1]) / 100
  const mask = css.slice(css.indexOf('--hero-soften-mask: linear-gradient'), css.indexOf('-webkit-mask-image: var(--hero-soften-mask)'))
  const stops = [[start, 0], ...[...mask.matchAll(/rgb\(0 0 0 \/ ([\d.]+)%\) calc\(var\(--hero-fade-start\) \+ var\(--hero-fade-range\) \* ([\d.]+)\)/g)].map(([, opacity, offset]) => [start + (100 - start) * Number(offset), strength * Number(opacity) / 100]), [100, strength]]
  assert.ok(stops.length >= 10)
  let maxSlope = 0
  for (let i = 1; i < stops.length; i++) {
    const [x0, a0] = stops[i - 1], [x1, a1] = stops[i]
    assert.ok(x1 > x0 && a1 >= a0 && a1 <= .9)
    maxSlope = Math.max(maxSlope, (a1 - a0) / (x1 - x0))
  }
  // The previous 40%-wide band reached just over 7 opacity points per 1%
  // of image width. The new, wider ramp must stay below 4.
  assert.ok(maxSlope < .04, `peak slope ${maxSlope}`)
  assert.equal(stops.at(-1)[1], .9)
})

test('square photos maximise the requested grid region at every desktop and phone aspect ratio', async () => {
  const { heroPhotoOffset } = await import('../src/features/landing/pages/heroFraming.ts')
  const near = (a, b) => assert.ok(Math.abs(a - b) < .001, `${a} vs ${b}`)
  for (const [width, height, phone] of [
    [1320, 536, false], [1200, 680, false], [960, 520, false],
    [840, 730, true], [540, 540, true], [400, 610, true],
    [354, 540, true], [284, 540, true], [250, 700, true], [650, 540, true],
  ]) {
    const side = Math.max(width, height)
    const { x, y } = heroPhotoOffset(width, height, phone)
    for (const [viewport, offset, target] of [
      [width, x, side * (phone ? 2 / 3 : 1)],
      [height, y, side * 2 / 3],
    ]) {
      const start = -offset, end = start + viewport
      assert.ok(start >= 0 && end <= side + .001, 'cover must not expose an empty edge')
      near(Math.min(end, target) - start, Math.min(viewport, target))
      if (viewport < target) near(start + viewport / 2, target / 2)
      else near(start, 0)
    }
  }
  const hook = readFileSync(new URL('../src/features/landing/pages/useHeroFrameShape.ts', import.meta.url), 'utf8')
  assert.match(hook, /heroPhotoOffset\(box.width, box.height, phone.matches\)/)
  assert.match(hook, /hero.style.setProperty\('--hero-photo-x'/)
  assert.match(hook, /hero.style.setProperty\('--hero-photo-y'/)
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
    const { srcSet, width, height } = getHeroImageSources(slide.image)
    assert.equal(width, height)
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
  assert.doesNotMatch(css, /:root\[data-theme='dark'\] \.hero-background::after\s*\{/)
  const keys = [
    '--banner-surface', '--hero-foreground', '--hero-secondary', '--hero-muted',
    '--hero-accent', '--hero-on-accent', '--hero-accent-hover', '--hero-border',
    '--hero-control-surface', '--hero-control-hover',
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
    for (const face of ['--action-peak', '--action-face', '--action-heel']) {
      assert.ok(contrast(palette['--hero-on-accent'], palette[face]) >= 4.5, face)
    }
    for (const face of ['--material-peak', '--material-face', '--material-heel']) {
      assert.ok(contrast(palette['--hero-foreground'], palette[face]) >= 4.5, face)
    }
    for (const type of ['action', 'secondary']) {
      for (const shade of ['light', 'dark']) {
        assert.ok(contrast(palette[`--${type}-icon-ink`], palette[`--${type}-icon-${shade}`]) >= 4.5, `${type} arrow on ${shade}`)
      }
    }
    for (const face of ['--capsule-peak', '--hero-pager-active', '--capsule-heel']) {
      assert.ok(contrast(palette['--hero-pager-active-ink'], palette[face]) >= 4.5, face)
    }
    for (const face of ['--hero-pager-peak', '--hero-pager-surface', '--hero-pager-heel']) {
      assert.ok(contrast(palette['--hero-pager-ink'], palette[face]) >= 4.5, face)
    }
    assert.ok(contrast(palette['--hero-pager-progress'], palette['--hero-pager-progress-track']) >= 7, 'desktop timer')
  }
  assert.ok(luminance(light['--banner-surface']) > 0.85)
  assert.ok(luminance(dark['--banner-surface']) < 0.04)
  assert.match(css, /\.hero-photos\s*\{[^}]*filter: var\(--hero-photo-grade\)/)
  assert.match(css, /\.hero-photos::after\s*\{[^}]*var\(--hero-photo-highlight\)[^}]*var\(--hero-photo-tint\)/)
  const sharedMobile = css.slice(css.indexOf('/* Rotate the shared photo treatment'), css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
  assert.match(sharedMobile, /--hero-fade-direction: to bottom;/)
  assert.match(css, /\.hero-soften \{[^}]*inset: 0;/)
  assert.doesNotMatch(sharedMobile, /--phone-veil|--phone-opacity|\.hero-background::after|\.hero-soften--(?:near|far)/)
  assert.match(css, /\.hero-message \{[^}]*text-shadow: none;/)
  assert.match(css, /\.hero-background::before\s*\{[^}]*var\(--hero-ambient\)/)
})

test('hero pager keeps all hit targets fixed and positions selection independently of motion', async () => {
  const { slides } = await import('../src/features/landing/data/landingContent.ts')
  assert.deepEqual(slides.map(slide => slide.id), ['coaching', 'training', 'discovery'])
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const pager = css.slice(css.indexOf('.hero-pager {'), css.indexOf('.hero-arrows {'))
  assert.match(pager, /\.hero-pager-track\s*\{[^}]*display: flex/)
  assert.match(pager, /\.hero-pager button, \.hero-pager-ink > span\s*\{[^}]*flex: 1 1 0/)
  assert.doesNotMatch(pager, /flex-grow: 4|data-slot|row-reverse|transition: (?:width|inset-inline-start)|\.hero-tab-label\s*\{[^}]*transform:/)
  assert.match(pager, /\.hero-pager-indicator\s*\{[^}]*width: var\(--pill-w\);[^}]*transform: translateX\(var\(--pill-l\)\);[^}]*overflow: hidden/)
  assert.match(pager, /\.hero-pager-track\[data-gel-ready\] \.hero-pager-indicator \{ visibility: visible; \}/)
  assert.match(pager, /\.hero-pager-track:not\(\[data-gel-ready\]\) button\[aria-pressed='true'\] \{[^}]*background: var\(--hero-pager-active\)/)
  assert.match(pager, /\.hero-dock \.hero-progress-track \{[^}]*inset: auto 20% 5px;[^}]*height: 2\.4px;[^}]*background: var\(--hero-pager-progress-track\)/)
  assert.match(pager, /\.hero-pager-indicator:dir\(rtl\) \{ --pill-l: calc\(66\.6667%/)
  assert.match(pager, /\.hero-pager-ink \{[^}]*width: var\(--track-w\);[^}]*transform: translateX\(calc\(-1 \* var\(--pill-l\)\)\);[^}]*display: flex/)
  assert.match(pager, /\.hero-progress-fill \{[^}]*transform-origin: left/)
  assert.match(pager, /\.hero-progress-fill:dir\(rtl\) \{ transform-origin: right/)
  assert.doesNotMatch(pager, /button \+ button::before/)
})

test('desktop recess stays on the right, with an inset dock toward its curved shoulder', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  const hook = readFileSync(new URL('../src/features/landing/pages/useHeroFrameShape.ts', import.meta.url), 'utf8')
  assert.match(component, /className="hero-frame" aria-hidden="true">\s*<div className="hero-background">/)
  assert.match(css, /\.hero-frame \{[^}]*overflow: hidden/)
  assert.match(css, /\.hero-background \{[^}]*inset: 0;/)
  assert.match(hook, /framePath\(box.width, box.height, r, phone.matches \? null : \{ x: d.left - box.left, height: d.height \}\)/)
  assert.match(hook, /frame.style.clipPath = `path\('\$\{shape.outline\}'\)`/)
  assert.match(hook, /line\?\.setAttribute\('d', shape.outline\)/)
  assert.match(hook, /shade\?\.setAttribute\('d', shape.outline\)/)
  // The border must be a sibling of the clipped photo, not its child.
  assert.match(component, /<HeroContours[^>]*\/>\s*<\/div>\s*<\/div>\s*\{\/\*[^]*?\*\/\}\s*<svg className="hero-frame-line"/)
  assert.match(css, /\.hero-frame-line \{[^}]*overflow: visible;[^}]*pointer-events: none/)
  assert.match(css, /\.hero-frame-outline \{[^}]*stroke: url\(#vigo-outline\)/)
  assert.match(css, /\.hero-frame-outline \{[^}]*stroke-width: 1;[^}]*stroke-opacity: \.74;/)
  assert.match(css, /--hero-dock-width: clamp\(252px, 23vw, 304px\)/)
  assert.match(css, /--hero-dock-height: 46px/)
  assert.match(css, /\.hero-dock \{[^}]*right: 0;[^}]*inset-block-end: 0;/)
  assert.match(css, /\.hero-arrows \{[^}]*left: 22px/)
})

test('mobile hero retains its lower photo fade and reveals from the upper pager', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const hook = readFileSync(new URL('../src/features/landing/pages/useHeroFrameShape.ts', import.meta.url), 'utf8')
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  const mobile = css.slice(css.indexOf('/* Phones: the dock stays fixed'), css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
  assert.match(mobile, /\.hero-inner \{[^}]*grid-template-rows: minmax\(clamp\(224px, 59vw, 350px\), 1fr\) auto;[^}]*min-height: clamp\(510px/)
  assert.match(mobile, /--hero-fade-direction: to bottom;/)
  assert.match(mobile, /\.hero-dock \{[^}]*left: 50%;[^}]*width: 124px;[^}]*inset-block: 10px auto;[^}]*height: 44px;/)
  assert.match(mobile, /\.hero-pager \{[^}]*padding: 0 4px;/)
  assert.match(mobile, /\.hero-mobile-mark \{[^}]*left: 50%;[^}]*width: var\(--mark-width\);[^}]*height: var\(--dot-size\);[^}]*transform: translate\(-50%, -50%\);[^}]*transition: width var\(--mark-motion\)/)
  assert.match(mobile, /button\[aria-pressed='true'\] \{ --mark-width: var\(--active-mark-width\); \}/)
  assert.match(mobile, /:is\(\.hero-tab-label, \.hero-pager-indicator\) \{ display: none; \}/)
  assert.match(component, /ref=\{progressRef\} className="hero-pager-track"/)
  assert.match(component, /className="hero-mobile-mark" aria-hidden="true"><span className="hero-progress-fill"/)
  assert.match(hook, /!animate \|\| s.phone/)
  assert.match(mobile, /\.hero-pager button \{[^}]*flex: 1 1 var\(--mark-width\);[^}]*transition: flex-basis var\(--mark-motion\)/)
  assert.doesNotMatch(mobile, /\.hero-art[^{}]*\{[^}]*animation: none/)
  assert.match(hook, /'--ox', `\$\{b.left \+ b.width \/ 2 - box.left\}px`/)
  assert.match(hook, /'--oy', `\$\{b.top \+ b.height \/ 2 - box.top\}px`/)
  assert.match(mobile, /\.hero-copy \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*align-items: start;[^}]*row-gap:[^}]*justify-self: center;[^}]*text-align: start/)
  assert.match(mobile, /\.hero-copy :is\([^)]*\) \{[^}]*justify-content: flex-start;[^}]*text-align: start;[^}]*margin-inline: 0;/)
  assert.match(mobile, /\.sport-hero \.hero-actions \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*align-self: start;[^}]*justify-self: center;[^}]*margin: 0/)
  assert.match(mobile, /\.hero-action-set \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1\.16fr\) minmax\(0, 1fr\);[^}]*align-items: stretch;/)
  assert.match(mobile, /@media \(max-width: 340px\) \{[^]*?\.hero-copy \{[^}]*row-gap: 12px;/)
  assert.match(mobile, /\.hero-arrows \{ display: none; \}/)
  assert.match(mobile, /\.hero-actions \.sport-button \{[^}]*min-width: 0;[^}]*white-space: normal/)
})

test('mobile pager keeps a fixed outer width and equal marker gaps throughout interrupted transitions', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const mobile = css.slice(css.indexOf('/* Phones: the dock stays fixed'))
  const dockWidth = Number(mobile.match(/\.hero-dock \{[^}]*width: (\d+)px/)[1])
  const padding = Number(mobile.match(/\.hero-pager \{[^}]*padding: 0 (\d+)px/)[1])
  const dot = Number(mobile.match(/--dot-size: (\d+)px/)[1])
  const capsule = Number(mobile.match(/--active-mark-width: (\d+)px/)[1])
  const innerWidth = dockWidth - 2 * padding
  assert.ok(dockWidth < 136 && dot > 9)
  const selection = index => Array.from({ length: 3 }, (_, i) => i === index ? capsule : dot)
  for (const rtl of [false, true]) {
    const check = widths => {
      const free = (innerWidth - widths.reduce((sum, w) => sum + w, 0)) / 3
      let edge = padding
      let previousRight
      const ordered = rtl ? [...widths].reverse() : widths
      for (const width of ordered) {
        const slot = width + free
        const left = edge + free / 2
        const right = left + width
        assert.ok(slot >= 24)
        assert.ok(left >= padding && right <= dockWidth - padding)
        if (previousRight !== undefined) assert.ok(Math.abs(left - previousRight - free) < 1e-8)
        previousRight = right
        edge += slot
      }
      assert.ok(Math.abs(edge - (dockWidth - padding)) < 1e-8)
    }
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let step = 0; step <= 20; step++) {
          const widths = selection(i).map((w, index) => w + (selection(j)[index] - w) * step / 20)
          check(widths)
          // Retarget before the previous transition finishes, including a third selection.
          for (let k = 0; k < 3; k++) {
            for (let next = 0; next <= 10; next++) {
              check(widths.map((w, index) => w + (selection(k)[index] - w) * next / 10))
            }
          }
        }
      }
    }
  }
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
  assert.match(reduced, /\.hero-mobile-mark, [^{]+\{ transition: background-color 140ms ease, opacity 140ms ease; \}/)
  assert.doesNotMatch(reduced, /transition[^;]*(?:clip-path|flex-basis|width)/)
})

test('mobile countdown has a distinct selected track and full-bleed high-contrast fill in both themes', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const light = css.slice(css.indexOf('.sport-hero {'), css.indexOf(":root[data-theme='dark'] .sport-hero"))
  const dark = css.slice(css.indexOf(":root[data-theme='dark'] .sport-hero"), css.indexOf('.sport-hero:dir(rtl)'))
  const luminance = hex => {
    const rgb = hex.match(/\w{2}/g).map(value => parseInt(value, 16) / 255)
    return rgb.reduce((sum, channel, index) => sum + [.2126, .7152, .0722][index] * (channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4), 0)
  }
  for (const theme of [light, dark]) {
    const track = luminance(theme.match(/--mobile-mark-track: #([\da-f]{6});/)[1])
    const fill = luminance(theme.match(/--mobile-mark-fill: #([\da-f]{6});/)[1])
    assert.ok((Math.max(track, fill) + .05) / (Math.min(track, fill) + .05) >= 4.5)
  }
  assert.match(css, /\.hero-mobile-mark \{[^}]*padding: 0;[^}]*overflow: hidden;/)
  assert.match(css, /button\[aria-pressed='true'\] \.hero-mobile-mark \{[^}]*background-color: var\(--mobile-mark-track\);/)
  assert.match(css, /\.hero-mobile-mark \.hero-progress-fill \{[^}]*position: absolute;[^}]*inset: 0;[^}]*border-radius: 0;[^}]*background: var\(--mobile-mark-fill\);[^}]*opacity: 0;/)
})

test('desktop hero description wraps inside the denser text-side portion of the fade', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const desktop = css.slice(css.indexOf('/* Keep the last word'), css.indexOf('/* Coach tooling'))
  assert.match(css, /\.hero-copy \{[^}]*width: calc\(100% \* var\(--hero-copy-ratio\)\)/)
  assert.match(css, /\.hero-inner \{[^}]*padding-inline: var\(--hero-copy-padding\)/)
  assert.match(desktop, /max-width: min\(390px, calc\(100% \/ var\(--hero-copy-ratio\) \* \.37 - var\(--hero-copy-padding\) \* \.26\)\)/)
  assert.match(desktop, /overflow-wrap: anywhere/)
  const clamp = (lo, value, hi) => Math.min(hi, Math.max(lo, value))
  for (const viewport of [901, 960, 1000, 1001, 1100, 1280, 1440, 1920]) {
    const frame = Math.min(viewport - clamp(36, viewport * .07, 112), 1320)
    const padding = clamp(32, viewport * .045, 72)
    const ratio = viewport <= 1000 ? .62 : .57
    const copy = (frame - 2 * padding) * ratio
    const description = Math.min(390, copy / ratio * .37 - padding * .26)
    assert.ok(description > 240 && description < copy)
    assert.ok(padding + description <= frame * .37 + 1e-8)
    // Direction only mirrors the frame, leaving the same safe text width.
    assert.ok(frame - padding - description >= frame * .63 - 1e-8)
  }
  const mobile = css.slice(css.indexOf('/* Rotate the shared photo treatment'))
  assert.match(mobile, /\.hero-description \{[^}]*max-width: min\(100%, 43ch\)/)
})

test('hero action buttons have a sculpted face, optical end lens and compact mobile row below the copy', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const button = css.slice(css.indexOf('/* A sculpted action'), css.indexOf('/* Phones: the dock stays fixed'))
  // The face is opaque, and the bevel is independent of the highlight.
  assert.match(button, /\.sport-button \{[^}]*--cap-face: var\(--action-face\);/)
  assert.match(button, /\.sport-button\.secondary \{[^}]*--cap-face: var\(--material-face\);/)
  assert.match(button, /linear-gradient\(176deg, var\(--cap-peak\)[^;]*var\(--cap-heel\) 100%\) padding-box,\s*linear-gradient\(145deg, var\(--cap-rim-light\), var\(--cap-rim-dark\) 84%\) border-box/)
  assert.match(button, /\.sport-button::before \{[^}]*pointer-events: none;/)
  assert.match(button, /\.hero-cta-end \{[^}]*flex: 0 0 auto;[^}]*border-radius: 50%;[^}]*background:\s*radial-gradient[^}]*border-box/)
  assert.match(button, /\.hero-cta-end \{[^}]*color: var\(--cap-icon-ink\);/)
  assert.match(button, /\.sport-button \{[^}]*--cap-icon-ink: var\(--action-icon-ink\);/)
  assert.match(button, /\.sport-button\.secondary \{[^}]*--cap-icon-ink: var\(--secondary-icon-ink\);/)
  assert.match(button, /\.sport-button \{[^}]*border-radius: 17px;[^}]*transform-origin: center;/)
  assert.match(button, /\.sport-button:hover \{[^}]*transform: scale\(1\.025\);/)
  assert.match(button, /\.sport-button:hover .hero-cta-end svg \{[^}]*transform: scale\(1\.1\)/)
  assert.doesNotMatch(button, /\.sport-button:hover .hero-cta-end \{[^}]*(transform:|border-radius:)/)
  assert.match(button, /@keyframes hero-edge-sweep/)
  assert.match(button, /\.sport-button:is\(:active, :hover:active\) \{[^}]*transform: scale\(\.975\)/)
  assert.doesNotMatch(button, /--cta-warm|--cta-halo|mask-composite|drop-shadow\(/)
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  assert.equal((component.match(/className="hero-cta-end" aria-hidden="true"/g) ?? []).length, 2)
  const mobile = css.slice(css.indexOf('/* Rotate the shared photo treatment'))
  assert.match(mobile, /--hero-mobile-cta-height: clamp\(40px, 10\.5vw, 44px\)/)
  assert.match(mobile, /min-height: var\(--hero-mobile-cta-height\);/)
  assert.match(mobile, /\.hero-cta-motion \{[^}]*display: flex;[^}]*width: 100%;/)
  assert.match(mobile, /\.hero-actions \.sport-button \{[^}]*width: 100%;[^}]*padding: 4px[^}]*line-height: 1\.4;/)
  assert.match(mobile, /\.hero-actions \.sport-button \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) auto;/)
  assert.match(mobile, /\.hero-message \{[^}]*align-items: end/)
  assert.match(mobile, /@media \(max-width: 340px\) \{[^]*?\.hero-actions \.hero-cta-end \{ display: none; \}/)
  const clamp = (lo, value, hi) => Math.min(hi, Math.max(lo, value))
  for (const viewport of [280, 320, 340, 360, 375, 390, 430, 540, 768, 900]) {
    const inner = viewport - clamp(36, viewport * .07, 112) - 2 * (viewport <= 340 ? 12 : clamp(16, viewport * .05, 36))
    const copy = Math.min(inner, 460)
    const actions = Math.min(copy, 352)
    const gap = clamp(8, viewport * .024, 12)
    const proportion = viewport <= 340 ? 1 : 1.16
    const secondary = (actions - gap) / (1 + proportion)
    const primary = secondary * proportion
    const edge = (inner - actions) / 2
    const height = clamp(40, viewport * .105, 44)
    assert.ok(copy >= 220 && height >= 40 && height <= 44, `width ${viewport}`)
    assert.ok(secondary >= 100 && primary >= secondary && Math.abs(inner - (edge + primary + secondary + gap) - edge) < .001)
  }
})

test('the glass lens and corner reflections follow the actual clipped frame without washing out its face', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  const hook = readFileSync(new URL('../src/features/landing/pages/useHeroFrameShape.ts', import.meta.url), 'utf8')
  assert.match(component, /className="hero-soften" \/>\s*<div className="hero-glass-lens" \/>\s*<svg className="hero-relief"[^]*?<\/svg>\s*<HeroContours/)
  assert.equal((component.match(/<use href="#vigo-relief-shape"/g) ?? []).length, 4)
  assert.match(hook, /relief\?\.setAttribute\('d', shape.outline\)/)
  assert.match(css, /\.hero-relief \{[^}]*pointer-events: none;/)
  assert.match(css, /\.hero-frame\[data-shaped='true'\] \.hero-glass-lens \{[^}]*backdrop-filter: blur\(1\.7px\)[^}]*mask-image: url\(#vigo-glass-rim-mask\)/)
  assert.match(component, /<filter id="vigo-glass-feather"[^>]*>\s*<feGaussianBlur stdDeviation="4\.5" \/>/)
  assert.match(component, /<mask id="vigo-glass-rim-mask"[^>]*>\s*<use href="#vigo-relief-shape" stroke="white" strokeWidth="13"[^>]*fill="none" filter="url\(#vigo-glass-feather\)"/)
  assert.match(component, /className="hero-glass-caustic" mask="url\(#vigo-glass-corners\)"/)
  assert.match(component, /className="hero-glass-glint" mask="url\(#vigo-glass-corners\)"/)
  assert.match(css, /\.hero-glass-bevel \{[^}]*stroke: url\(#vigo-glass-bevel\);[^}]*stroke-width: 10px;[^}]*filter: blur\(3\.2px\)/)
  assert.doesNotMatch(css, /--sculpt-strength:|\.hero-relief-sculpt|--satin-face/)
  assert.doesNotMatch(component, /feSpecularLighting/)
  assert.match(css, /\.hero-frame:not\(\[data-shaped='true'\]\) \.hero-relief \{[^}]*box-shadow: inset/)
  assert.match(css, /\.hero-dock \.hero-pager-indicator,\s*\.hero-dock \.hero-pager-track:not\(\[data-gel-ready\]\) button\[aria-pressed='true'\] \{[^}]*linear-gradient\(177deg, var\(--capsule-peak\)[^}]*box-shadow: inset/)
  assert.match(css, /\.hero-mobile-mark::after \{[^}]*pointer-events: none;[^}]*box-shadow: inset/)
  assert.match(css, /\.hero-actions \.sport-button:is\(:active, :hover:active\) \{[^}]*box-shadow: inset/)
  assert.match(css, /\.hero-arrows button:active \{[^}]*box-shadow:[^}]*inset/)
})

test('the action set waits for the current text cue, retains the exiting links and reserves its layout', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const component = readFileSync(new URL('../src/features/landing/pages/PublicLandingPage.tsx', import.meta.url), 'utf8')
  assert.match(component, /revision: state.revision \+ 1/)
  assert.match(component, /const actionCue = `\$\{revision\}:\$\{i18n.resolvedLanguage\}`/)
  assert.match(component, /setTimeout\(\(\) => setReadyCue\(actionCue\), current.timing.actionDelay\)/)
  assert.match(component, /return \(\) => window.clearTimeout\(timeout\)/)
  assert.match(component, /className="hero-action-set" key=\{slide.id\} data-active=\{i === index\} data-ready=\{i === index && readyCue === actionCue\}/)
  assert.match(component, /data-exiting=\{i === previous\} aria-hidden=\{i !== index\} inert=\{i !== index\}/)
  assert.match(component, /to=\{slide.primaryPath\}/)
  assert.match(component, /to=\{slide.secondary\}/)
  assert.match(css, /\.hero-action-set \{[^}]*grid-area: 1 \/ 1;[^}]*pointer-events: none/)
  assert.match(css, /\.hero-cta-motion \{[^}]*visibility: hidden;[^}]*opacity: 0;[^}]*transition:/)
  assert.match(css, /\.hero-cta-motion \{[^}]*will-change: transform, opacity;[^}]*transform: translate3d\(0, 20px, 0\) scale\(\.94, \.9\);/)
  assert.match(css, /\.hero-action-set\[data-ready='true'\] \.hero-cta-motion \{[^}]*visibility: visible;[^}]*opacity: 1;[^}]*transform: translate3d\(0, 0, 0\) scale\(1\);[^}]*pointer-events: auto;/)
  assert.match(css, /\.hero-cta-motion \+ \.hero-cta-motion \{ --hero-cta-stagger: 85ms; \}/)
  assert.match(css, /\.hero-action-set\[data-ready='true'\] \.hero-cta-motion \{[^}]*transform \.72s var\(--hero-cta-spring\)[^}]*transition-delay: var\(--hero-cta-stagger\), var\(--hero-cta-stagger\), 0s;/)
  assert.match(css, /\.hero-action-set\[data-ready='true'\] \.hero-cta-end \{[^}]*transform: translate3d\(0, 0, 0\) scale\(1\);[^}]*transition-delay: calc\(var\(--hero-cta-stagger\) \+ 60ms\);/)
  assert.match(css, /\.hero-action-set\[data-exiting='true'\]\[data-active='false'\] \.hero-cta-motion \{[^}]*transform: translate3d\(0, -5px, 0\) scale\(\.975\)/)
  assert.match(css, /\.hero-action-set\[data-exiting='true'\]\[data-active='false'\] \.hero-cta-motion \{[^}]*transform: translate3d\(0, -4px, 0\) scale\(\.985\)/)
  assert.match(css, /@media \(scripting: none\) \{\s*\.hero-action-set\[data-active='true'\]/)
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
  assert.match(reduced, /\.hero-cta-motion \{[^}]*transition: none;[^}]*will-change: auto;/)
  assert.match(reduced, /\.hero-action-set\[data-active='true'\] \.hero-cta-motion \{[^}]*visibility: visible;[^}]*transition: none/)
  assert.match(reduced, /\.hero-cta-motion \.hero-cta-end, \.hero-action-set\[data-ready='true'\] \.hero-cta-end \{ transform: none; transition: none; will-change: auto; \}/)
})

test('hero CTA spring overshoots gently and reaches a stationary final frame', () => {
  const css = readFileSync(new URL('../src/features/landing/pages/landing.css', import.meta.url), 'utf8')
  const samples = css.match(/--hero-cta-spring: linear\(([^)]+)\)/)[1].split(',').map(Number)
  assert.equal(samples[0], 0)
  assert.ok(Math.max(...samples) > 1.1 && Math.max(...samples) < 1.15)
  assert.ok(Math.min(...samples.slice(samples.indexOf(Math.max(...samples)))) > .97)
  assert.deepEqual(samples.slice(-2), [1, 1])
  assert.ok(samples.slice(-6).every((sample, i, tail) => i === 0 || sample >= tail[i - 1]))
})

test('liquid indicator stretches and squashes, stays bounded, and settles after fast reversals', async () => {
  const { stepHeroGel, heroGelGeometry } = await import('../src/features/landing/pages/heroPagerMotion.ts')
  for (const [track, phone] of [[288, false], [114, true]]) {
    const tab = track / 3
    const inset = phone ? (tab - 20) / 2 : 2
    const target = i => [tab * i + inset, tab * (i + 1) - inset]
    const baseWidth = target(0)[1] - target(0)[0]
    for (const [start, end] of [[0, 2], [2, 0], [0, 1], [1, 0]]) {
      const state = { x: target(start), v: [0, 0] }
      let widest = baseWidth
      let squashed = false
      const run = (goal, frames) => {
        const front = goal[0] + goal[1] > state.x[0] + state.x[1] ? 1 : 0
        for (let i = 0; i < frames; i++) {
          stepHeroGel(state, goal, front, 1 / 60)
          const pose = heroGelGeometry(state, goal, track, phone)
          assert.ok(pose.left >= 0 && pose.left + pose.width <= track + .001)
          assert.ok(pose.width >= baseWidth * .7 - .001)
          widest = Math.max(widest, pose.width)
          squashed ||= pose.squash > 0
        }
      }
      run(target(end), 5)
      run(target(start), 5) // reverse while the old spring is still moving
      run(target(end), 60)
      assert.ok(widest > baseWidth * 1.15, `Expected visible stretch: ${widest} vs ${baseWidth}`)
      assert.ok(squashed)
      assert.ok(state.x.every((edge, i) => Math.abs(edge - target(end)[i]) < .2))
      assert.ok(state.v.every(v => Math.abs(v) < 3))
    }
  }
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
