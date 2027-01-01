import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createGlassFilters, createGlassLensFilter, glassItemDeformation, glassLensDeformation, glassMenuGeometry, glassMenuWidth, type GlassViewport } from './action-menu-glass'
import '@fontsource-variable/vazirmatn'
import './action-menu.css'

const actions = '.vg-sub-menu-action'
const enabledActions = `${actions}:is(button:not(:disabled),a[href]):not([aria-disabled=true])`
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const EXIT_MS = 480

type Placement = { dir: 'rtl' | 'ltr' }
function visibleViewport(): GlassViewport {
  const visual = window.visualViewport
  const width = document.documentElement.clientWidth || window.innerWidth
  const height = document.documentElement.clientHeight || window.innerHeight
  const left = Math.max(0, visual?.offsetLeft ?? 0), top = Math.max(0, visual?.offsetTop ?? 0)
  return { left, top, width: Math.max(1, Math.min(visual?.width ?? width, width - left)), height: Math.max(1, Math.min(visual?.height ?? height, height - top)) }
}
type LensMotion = { centers: number[]; sizes: number[]; items: HTMLElement[]; on: boolean; y: number; v: number; target: number; halfHeight: number; opacity: number; frame: number; last: number }
const createMotion = (): LensMotion => ({ centers: [], sizes: [], items: [], on: false, y: 0, v: 0, target: 0, halfHeight: 26, opacity: 0, frame: 0, last: 0 })

const menuIcons = {
  program: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9.5 8h5M9.5 12h5M9.5 16h3',
  history: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.8',
  assessment: 'M9 5H7a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 3h6v4H9zM9 14l2 2 4-4',
  edit: 'M4 20l1-4L16 5a2.1 2.1 0 0 1 3 3L8 19zM14 7l3 3',
  athlete: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 21c0-4 3-6 7-6s7 2 7 6',
  end: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  delete: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
} as const

export function ActionMenuIcon({ name }: { name: keyof typeof menuIcons }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d={menuIcons[name]}/></svg>
}

export default function ActionMenu({ id, label, tooltip, disabled, children, triggerId, onClose }: {
  id?: number | string; label: string; tooltip?: string; disabled: boolean; children: ReactNode; triggerId?: string; onClose?: () => void
}) {
  const uniqueId = useId()
  const menuId = id == null ? uniqueId : 'vg-sub-menu-' + id
  const trigger = useRef<HTMLButtonElement>(null)
  const portal = useRef<HTMLDivElement>(null)
  const positioner = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const items = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const [placement, setPlacement] = useState<Placement>()
  const [active, setActive] = useState(false)
  const hideTimer = useRef<number>(0)
  const pickTimer = useRef<number>(0)
  const openFrame = useRef<number>(0)
  const requestedOpen = useRef(false)
  const selection = useRef(false)
  const suppressDragClick = useRef(0)
  const keyboardFocus = useRef<'first' | 'last' | null>(null)
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const motion = useRef(createMotion())
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])
  const open = active

  const resetLens = useCallback(() => {
    cancelAnimationFrame(motion.current.frame)
    for (const item of motion.current.items) {
      item.style.removeProperty('scale'); item.style.removeProperty('translate')
      if (item.firstElementChild instanceof SVGElement) item.firstElementChild.style.removeProperty('scale')
    }
    if (lens.current) { lens.current.style.opacity = '0'; lens.current.style.removeProperty('scale'); lens.current.style.removeProperty('translate'); lens.current.style.removeProperty('height'); lens.current.getAnimations?.().forEach(animation => animation.cancel()) }
    motion.current = createMotion()
  }, [])

  const tick = useCallback(function animateLens(time: number) {
    const state = motion.current
    if (!lens.current) { state.frame = 0; return }
    const dt = state.last ? Math.min(Math.max(time - state.last, 0), 40) / 1000 : 1 / 60
    state.last = time
    // Critically damped spring and lens deformation from the supplied design.
    const w = 38, e = Math.exp(-w * dt), d = state.y - state.target, m = (state.v + w * d) * dt
    state.v = (state.v - w * m) * e; state.y = state.target + (d + m) * e
    state.opacity += (Number(state.on) - state.opacity) * (1 - Math.exp(-dt / .07))
    const rest = reduceMotion() || (Math.abs(state.target - state.y) < .05 && Math.abs(state.v) < 1 && Math.abs(Number(state.on) - state.opacity) < .005)
    if (rest) { state.y = state.target; state.v = 0; state.opacity = Number(state.on) }
    const k = state.opacity, { scaleX, scaleY } = glassLensDeformation(state.v, k)
    lens.current.style.translate = `0 ${state.y - state.halfHeight}px`
    lens.current.style.opacity = String(k)
    lens.current.style.scale = `${scaleX} ${scaleY}`
    state.items.forEach((el, i) => {
      const deformation = glassItemDeformation(state.centers[i], state.y, state.sizes[i], k)
      el.style.scale = String(deformation.scale)
      el.style.translate = `0 ${deformation.translate}px`
      if (el.firstElementChild instanceof SVGElement) el.firstElementChild.style.scale = String(deformation.iconScale)
    })
    if (rest) { state.frame = 0; state.last = 0 } else state.frame = requestAnimationFrame(animateLens)
  }, [])

  const close = useCallback((restore = false, immediate = false) => {
    if (!requestedOpen.current) return
    requestedOpen.current = false
    cancelAnimationFrame(openFrame.current)
    window.clearTimeout(pickTimer.current)
    window.clearTimeout(hideTimer.current)
    selection.current = false; press.current = null
    if (restore) trigger.current?.focus({ preventScroll: true })
    motion.current.on = false
    if (!motion.current.frame && motion.current.opacity > 0) motion.current.frame = requestAnimationFrame(tick)
    setActive(false)
    onCloseRef.current?.()
    if (immediate || reduceMotion()) { resetLens(); setPlacement(undefined) }
    else hideTimer.current = window.setTimeout(() => { resetLens(); setPlacement(undefined) }, EXIT_MS)
  }, [resetLens, tick])

  const focusItem = useCallback((target: HTMLElement | undefined) => {
    if (!target) return
    target.focus({ preventScroll: true })
    const region = items.current
    if (region && menu.current?.dataset.scroll === 'true') {
      if (target.offsetTop < region.scrollTop) region.scrollTop = target.offsetTop
      else if (target.offsetTop + target.offsetHeight > region.scrollTop + region.clientHeight) region.scrollTop = target.offsetTop + target.offsetHeight - region.clientHeight
    }
  }, [])

  function show(focus: 'first' | 'last' | null = null) {
    const element = trigger.current
    if (!element || disabled) return
    window.clearTimeout(hideTimer.current); window.clearTimeout(pickTimer.current)
    cancelAnimationFrame(openFrame.current)
    requestedOpen.current = true
    selection.current = false; suppressDragClick.current = 0; keyboardFocus.current = focus
    resetLens()
    setActive(false)
    setPlacement({ dir: getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr' })
  }

  useLayoutEffect(() => {
    if (!placement || !portal.current || !positioner.current || !menu.current || !list.current || !trigger.current) return
    const root = portal.current, shell = positioner.current, panel = menu.current, content = list.current
    // Position using the non-animated trigger wrapper, not its scaled glass face.
    const anchor = trigger.current.parentElement ?? trigger.current
    let measureFrame = 0, first = true, previousFilterSize = '', lastAnchor = '', trackerFrame = 0
    const measure = () => {
      measureFrame = 0
      if (!requestedOpen.current) return
      const viewport = visibleViewport(), ratio = window.devicePixelRatio || 1
      const rect = anchor.getBoundingClientRect()
      const width = glassMenuWidth(viewport.width, ratio)
      shell.style.width = `${width}px`
      const snap = (n: number) => Math.round(n * ratio) / ratio
      const even = (n: number) => snap(n / 2) * 2
      Object.entries({ 'item-height': even(44), 'line-height': even(22), 'icon-size': even(18), pad: snap(7), 'divider-height': snap(1), 'divider-margin': snap(5) })
        .forEach(([name, value]) => shell.style.setProperty(`--vg-menu-${name}`, `${value}px`))
      // offsetHeight is intrinsic and unaffected by the reveal scale/rotation.
      // Measuring the list (not scrollHeight on a transformed/scrolling panel)
      // also handles multiline labels and expanding help in the plans menu.
      const naturalHeight = content.offsetHeight
      const geometry = glassMenuGeometry(rect, viewport, naturalHeight, placement.dir, ratio)
      if (!geometry.visible) { close(false, true); return }
      const rootRect = root.getBoundingClientRect()
      shell.style.left = `${geometry.left - rootRect.left}px`
      shell.style.top = `${geometry.top - rootRect.top}px`
      shell.style.height = `${geometry.height}px`
      shell.style.setProperty('--vg-menu-origin-x', `${geometry.originX}px`)
      shell.style.setProperty('--vg-menu-origin-y', `${geometry.originY}px`)
      panel.dataset.placement = geometry.up ? 'above' : 'below'
      panel.dataset.scroll = String(geometry.scroll)
      const filterSize = `${Math.round(width)}-${Math.round(geometry.height)}`
      if (previousFilterSize !== filterSize) {
        previousFilterSize = filterSize
        const filter = createGlassFilters(width, geometry.height)
        panel.dataset.refract = String(!!filter)
        if (filter) panel.style.setProperty('--vg-menu-filter', `url(#${filter})`)
        else panel.style.removeProperty('--vg-menu-filter')
      }
      if (panel.dataset.refract === 'true' && lens.current) {
        const lensFilter = createGlassLensFilter(lens.current.offsetWidth, lens.current.offsetHeight)
        if (lensFilter) lens.current.style.setProperty('--vg-menu-lens-filter', `url(#${lensFilter})`)
        else lens.current.style.removeProperty('--vg-menu-lens-filter')
      }
      const divider = content.querySelector<HTMLElement>('.vg-sub-menu-action:not(.is-delete,.is-danger) + :is(.is-delete,.is-danger)')
      content.dataset.divider = String(!!divider)
      if (divider) content.style.setProperty('--vg-menu-divider-top', `${divider.offsetTop - snap(5) - snap(1)}px`)
      const delayItems = Array.from(content.querySelectorAll<HTMLElement>(actions))
      delayItems.forEach((item, index) => item.style.setProperty('--d', `${50 + 26 * (geometry.up ? delayItems.length - 1 - index : index)}ms`))
      shell.dataset.ready = 'true'
      lastAnchor = `${rect.left},${rect.top},${rect.width},${rect.height}`
      if (first) {
        first = false
        // The fixed geometry is committed before the spring starts. Reopening
        // never displays a single frame at the previous menu's coordinates.
        openFrame.current = requestAnimationFrame(() => {
          if (requestedOpen.current) setActive(true)
        })
      }
    }
    const schedule = () => {
      if (!measureFrame && requestedOpen.current) measureFrame = requestAnimationFrame(measure)
    }
    const trackAnchor = () => {
      if (!requestedOpen.current) return
      const rect = anchor.getBoundingClientRect()
      const key = `${rect.left},${rect.top},${rect.width},${rect.height}`
      if (key !== lastAnchor) schedule()
      trackerFrame = requestAnimationFrame(trackAnchor)
    }
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : undefined
    observer?.observe(content)
    observer?.observe(anchor)
    window.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    measure()
    trackerFrame = requestAnimationFrame(trackAnchor)
    return () => {
      observer?.disconnect()
      cancelAnimationFrame(measureFrame); cancelAnimationFrame(openFrame.current); cancelAnimationFrame(trackerFrame)
      window.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
    }
  }, [placement, close])

  useLayoutEffect(() => {
    if (!open) return
    const focus = keyboardFocus.current
    keyboardFocus.current = null
    if (focus) {
      const available = Array.from(menu.current?.querySelectorAll<HTMLElement>(enabledActions) ?? [])
      focusItem(available[focus === 'first' ? 0 : available.length - 1])
    }
  }, [open, focusItem])

  useEffect(() => {
    if (!placement) return
    const outside = (event: Event) => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !trigger.current?.contains(target)) close()
    }
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !menu.current?.contains(event.target)) close(false, true)
    }
    const escape = (event: KeyboardEvent) => { if (requestedOpen.current && event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); close(true) } }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    window.addEventListener('scroll', scroll, true)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [placement, close])

  useEffect(() => {
    if (disabled && placement && !selection.current) {
      const frame = requestAnimationFrame(() => close())
      return () => cancelAnimationFrame(frame)
    }
  }, [disabled, placement, close])

  useEffect(() => () => {
    window.clearTimeout(hideTimer.current); window.clearTimeout(pickTimer.current)
    cancelAnimationFrame(openFrame.current); resetLens()
  }, [resetLens])

  function layoutLens() {
    const state = motion.current
    state.items = Array.from(list.current?.querySelectorAll<HTMLElement>(enabledActions) ?? [])
    state.sizes = state.items.map(el => el.offsetHeight)
    state.centers = state.items.map((el, i) => el.offsetTop + state.sizes[i] / 2)
  }
  function runLens() { if (!motion.current.frame) motion.current.frame = requestAnimationFrame(tick) }
  function aim(y: number) {
    layoutLens()
    const state = motion.current
    if (!state.centers.length) return
    state.target = Math.max(state.centers[0], Math.min(state.centers[state.centers.length - 1], y))
    const nearest = state.centers.reduce((best, center, i) => Math.abs(center - state.target) < Math.abs(state.centers[best] - state.target) ? i : best, 0)
    state.halfHeight = (state.sizes[nearest] + 8) / 2
    if (lens.current) {
      const height = `${state.halfHeight * 2}px`
      if (lens.current.style.height !== height) {
        lens.current.style.height = height
        if (menu.current?.dataset.refract === 'true') {
          const filter = createGlassLensFilter(lens.current.offsetWidth, lens.current.offsetHeight)
          if (filter) lens.current.style.setProperty('--vg-menu-lens-filter', `url(#${filter})`)
          else lens.current.style.removeProperty('--vg-menu-lens-filter')
        }
      }
    }
    if (!state.on && state.opacity < .05) { state.y = state.target; state.v = 0 }
    state.on = true; runLens()
  }
  function follow(clientY: number) {
    const content = items.current
    if (!content) return
    const rect = content.getBoundingClientRect()
    // Normalize pointer coordinates while the panel is still expanding.
    aim((clientY - rect.top) * content.offsetHeight / Math.max(1, rect.height) + content.scrollTop)
  }
  function clearLens() { if (motion.current.on) { motion.current.on = false; runLens() } }
  function point(el: HTMLElement) { aim(el.offsetTop + el.offsetHeight / 2) }
  function at(element: Element | null) {
    const item = element?.closest<HTMLElement>(enabledActions)
    return item && menu.current?.contains(item) ? item : undefined
  }
  function select(item: HTMLElement) {
    if (item.hasAttribute('data-menu-keep-open')) return
    selection.current = true
    point(item)
    if (!reduceMotion()) lens.current?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(.94)' }, { transform: 'scale(1.05)' }], 230)
    // Focus first, before an action opens a dialog or navigates to another screen.
    trigger.current?.focus({ preventScroll: true })
    pickTimer.current = window.setTimeout(() => close(), reduceMotion() ? 0 : 230)
  }

  const content = <div ref={portal} className={`vg-glass-menu vg-glass-portal${open ? ' open' : ''}`} data-mounted={!!placement} dir={placement?.dir}>
    <div ref={positioner} className="vg-glass-positioner">
    <div ref={menu} id={menuId} hidden={!placement} inert={!open || disabled} className="vg-glass-panel vg-sub-more-menu" data-open={open} role="group" aria-label={label}
      onPointerDown={event => {
        const item = at(event.target as Element)
        if (event.pointerType === 'mouse' || !item || menu.current?.dataset.scroll === 'true') return
        press.current = { x: event.clientX, y: event.clientY, moved: false }; point(item)
      }}
      onScrollCapture={() => clearLens()}
      onPointerMove={event => {
        if (selection.current) return
        if (event.pointerType === 'mouse') {
          const hovered = (event.target as Element).closest(actions)
          if (hovered && !at(hovered)) clearLens(); else follow(event.clientY)
          return
        }
        if (!press.current) return
        if (Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y) > 10) press.current.moved = true
        if (at(document.elementFromPoint(event.clientX, event.clientY))) follow(event.clientY); else clearLens()
      }}
      onPointerUp={event => {
        const p = press.current; press.current = null
        if (!p?.moved) return
        const item = at(document.elementFromPoint(event.clientX, event.clientY))
        if (item) { event.preventDefault(); item.click(); suppressDragClick.current = performance.now() + 350 } else clearLens()
      }}
      onPointerCancel={() => { press.current = null; clearLens() }}
      onPointerLeave={event => { if (event.pointerType === 'mouse' && !selection.current) clearLens() }}
      onFocus={event => { const item = at(event.target); if (item?.matches(':focus-visible')) point(item) }}
      onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true) }
        if (event.key === 'Tab') close(true)
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault()
          const available = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(enabledActions))
          if (!available.length) return
          const index = available.indexOf(document.activeElement as HTMLElement)
          const step = event.key === 'ArrowDown' ? 1 : -1
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? available.length - 1 : index < 0 ? (step > 0 ? 0 : available.length - 1) : (index + step + available.length) % available.length
          focusItem(available[next])
        }
      }}
      onClickCapture={event => {
        const item = at(event.target as Element)
        if (!item) return
        if (selection.current || (event.nativeEvent.isTrusted && event.detail > 0 && performance.now() < suppressDragClick.current)) {
          suppressDragClick.current = 0; event.preventDefault(); event.stopPropagation(); return
        }
        select(item)
      }}>
      <div className="vg-glass-surface" aria-hidden="true"/>
      <div className="vg-glass-items" ref={items}>
        <div className="vg-glass-list" ref={list}>
          <div className="vg-glass-lens" ref={lens} aria-hidden="true"/>
          {children}
        </div>
      </div>
    </div>
    </div>
  </div>
  return <div className={`vg-sub-more-anchor vg-glass-menu${open ? ' open' : ''}`}>
    <button ref={trigger} id={triggerId} type="button" className="vg-glass-trigger" aria-label={label} aria-expanded={open} aria-controls={menuId} disabled={disabled} title={tooltip}
      onClick={event => requestedOpen.current ? close() : show(event.detail ? null : 'first')} onKeyDown={event => {
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); if (!requestedOpen.current) show(event.key === 'ArrowDown' ? 'first' : 'last'); else { const available = Array.from(menu.current?.querySelectorAll<HTMLElement>(enabledActions) ?? []); focusItem(available[event.key === 'ArrowDown' ? 0 : available.length - 1]) } }
        else if (event.key === 'Escape' && requestedOpen.current) { event.preventDefault(); close(true) }
      }}>
      <span className="vg-glass-beads" aria-hidden="true"><i/><i/><i/></span>
    </button>
    {placement ? createPortal(content, document.body) : content}
  </div>
}
