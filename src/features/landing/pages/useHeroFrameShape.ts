import { useLayoutEffect, useRef, type RefObject } from 'react'
import { heroGelGeometry, stepHeroGel, type HeroGelState } from './heroPagerMotion'
import { heroPhotoOffset } from './heroFraming'

const GAP = 7

// The two arcs meet vertically. The inner one follows the end of the dock
// with a constant gap, even when its height changes at a breakpoint.
function framePath(w: number, h: number, r: number, dock: { x: number; height: number } | null) {
  const head = `M0 ${r}A${r} ${r} 0 0 1 ${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}`
  const tail = `H${r}A${r} ${r} 0 0 1 0 ${h - r}Z`
  if (!dock) return { outline: `${head}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}${tail}`, crest: '' }

  const half = dock.height / 2
  const inner = half + GAP
  const top = h - dock.height - GAP
  const x = dock.x - GAP
  const shoulderRadius = Math.min(r, dock.height * .42)
  const exit = half + GAP
  const shoulder = `A${shoulderRadius} ${shoulderRadius} 0 0 1 ${w - shoulderRadius} ${top}H${x + inner}`
  // The return curve has a slightly longer horizontal tangent for a soft,
  // continuous S-shaped shoulder rather than a conspicuous square cut-out.
  const bend = `A${inner} ${inner} 0 0 0 ${x} ${h - half}A${exit} ${half} 0 0 1 ${x - exit} ${h}`
  return {
    outline: `${head}V${top - shoulderRadius}${shoulder}${bend}${tail}`,
    crest: `M${w} ${top - shoulderRadius}${shoulder}${bend}`,
  }
}

type Motion = HeroGelState & { phone: boolean; language?: string }

export function useHeroFrameShape(dockRef: RefObject<HTMLDivElement | null>, index: number, language?: string) {
  const spring = useRef<Motion | null>(null)

  useLayoutEffect(() => {
    const dock = dockRef.current
    const hero = dock?.closest<HTMLElement>('.sport-hero')
    const track = dock?.querySelector<HTMLElement>('.hero-pager-track')
    const pill = dock?.querySelector<HTMLElement>('.hero-pager-indicator')
    const button = track?.querySelectorAll('button')[index]
    if (!dock || !hero || !track || !pill || !button) return

    const frame = hero.querySelector<HTMLElement>('.hero-frame')
    const line = hero.querySelector<SVGPathElement>('.hero-frame-outline')
    const shade = hero.querySelector<SVGPathElement>('.hero-shadow-shape path')
    const relief = hero.querySelector<SVGPathElement>('#vigo-relief-shape')
    const crest = hero.querySelector<SVGPathElement>('.hero-frame-crest')
    const fade = hero.querySelector<SVGLinearGradientElement>('#vigo-crest')
    const phone = window.matchMedia('(max-width: 900px)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const initial = spring.current === null
    const s = (spring.current ??= { x: [0, 0], v: [0, 0], phone: phone.matches, language })
    let goal: number[]
    let trackLeft = 0
    let trackWidth = 0
    let front = 0
    let raf = 0
    let last = 0

    const draw = () => {
      // The more it stretches horizontally, the more the capsule squashes
      // vertically. Its real dimensions also contain the timer and text.
      const { left, width, squash } = heroGelGeometry(s, goal, trackWidth, s.phone)
      pill.style.setProperty('--pill-l', `${left}px`)
      pill.style.setProperty('--pill-w', `${width}px`)
      pill.style.setProperty('--pill-y', `${squash}px`)
      pill.style.setProperty('--track-w', `${trackWidth}px`)
      if (width > 0) track.dataset.gelReady = 'true'
      else delete track.dataset.gelReady
      if (!s.phone) {
        const light = trackLeft + left + width / 2
        fade?.setAttribute('x1', String(light - width * .7))
        fade?.setAttribute('x2', String(light + width * .7))
      }
    }

    const snap = () => {
      s.x = [...goal]
      s.v = [0, 0]
      draw()
    }

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(.05, (now - last) / 1000))
      last = now
      stepHeroGel(s, goal, front, dt)
      const moving = goal.some((edge, i) => Math.abs(edge - s.x[i]) > .2 || Math.abs(s.v[i]) > 3)
      if (!moving) return snap()
      draw()
      raf = requestAnimationFrame(tick)
    }

    // ResizeObserver also delivers the initial size after each tab switch.
    // Do not cancel a running animation for that redundant notification.
    let previousSize = ''
    const measure = (animate: boolean, onlyIfResized = false) => {
      const box = hero.getBoundingClientRect()
      const d = dock.getBoundingClientRect()
      const size = [box.width, box.height, d.width, d.height].join('/')
      if (onlyIfResized && size === previousSize) return
      previousSize = size
      cancelAnimationFrame(raf)
      const t = track.getBoundingClientRect()
      const b = button.getBoundingClientRect()
      const r = parseFloat(getComputedStyle(hero).borderTopLeftRadius) || 24
      const shape = framePath(box.width, box.height, r, phone.matches ? null : { x: d.left - box.left, height: d.height })
      const crop = heroPhotoOffset(box.width, box.height, phone.matches)
      hero.style.setProperty('--hero-photo-x', `${crop.x}px`)
      hero.style.setProperty('--hero-photo-y', `${crop.y}px`)
      const changedMode = s.phone !== phone.matches || s.language !== language
      s.phone = phone.matches
      s.language = language
      trackLeft = t.left - box.left
      trackWidth = t.width
      const inset = s.phone ? Math.max(0, (b.width - 22) / 2) : 2
      goal = [b.left - t.left + inset, b.right - t.left - inset]
      front = goal[0] + goal[1] > s.x[0] + s.x[1] ? 1 : 0
      hero.style.setProperty('--ox', `${b.left + b.width / 2 - box.left}px`)
      hero.style.setProperty('--oy', `${b.top + b.height / 2 - box.top}px`)
      if (frame) {
        frame.style.clipPath = `path('${shape.outline}')`
        frame.dataset.shaped = 'true'
      }
      line?.setAttribute('d', shape.outline)
      shade?.setAttribute('d', shape.outline)
      // The glass mask and corner reflections share this stationary contour.
      if (relief?.getAttribute('d') !== shape.outline) relief?.setAttribute('d', shape.outline)
      crest?.setAttribute('d', shape.crest)
      // On phones, CSS redistributes the inner marker widths in a fixed dock,
      // so the desktop liquid rail never sweeps over the other dots.
      if (!animate || s.phone || changedMode || reduced.matches || !trackWidth || !b.width) return snap()
      draw()
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }

    const realign = () => measure(false)
    const resize = () => measure(false, true)
    measure(!initial)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(dock)
    observer?.observe(hero)
    if (!observer) window.addEventListener('resize', resize)
    reduced.addEventListener('change', realign)
    phone.addEventListener('change', realign)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      reduced.removeEventListener('change', realign)
      phone.removeEventListener('change', realign)
      cancelAnimationFrame(raf)
    }
  }, [dockRef, index, language])
}
