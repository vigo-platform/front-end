import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { playHeaderRailMotion, readHeaderRailPose, remainingHeaderRailMotion, type HeaderRailTransition } from './header-rail-motion'
import './selection-rail.css'

type RailMode = 'header' | 'sidebar' | 'tabs' | 'underline'
interface Props {
  value: string
  mode?: RailMode
  previousRef?: RefObject<string | null> | null
}

// Offset coordinates stay local to the group, independent of scrolling and press transforms.
function place(rail: HTMLElement, group: HTMLElement, target: HTMLElement, animateHeader = false) {
  if (!target.offsetWidth) return
  let x = 0, y = 0
  for (let item: HTMLElement | null = target; item && item !== group; item = item.offsetParent as HTMLElement | null) {
    x += item.offsetLeft
    y += item.offsetTop
  }
  const width = target.offsetWidth, height = target.offsetHeight
  const geometry = { '--rail-x': x, '--rail-y': y, '--rail-w': width, '--rail-h': height }
  if (Object.entries(geometry).every(([name, value]) => rail.style.getPropertyValue(name) === value + 'px')) return

  let transition: HeaderRailTransition | undefined
  if (group.dataset.selection === 'header') {
    // Measure the animated edges, not the previous destination: a second click
    // can reverse the motion before the first one has finished.
    if (animateHeader && rail.hasAttribute('style') &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !group.closest('[data-hidden="true"]')) {
      const from = readHeaderRailPose(rail)
      const center = x + width / 2
      if (from) transition = {
        from, to: { left: x, right: x + width, markerLeft: center - 11, markerRight: center + 11 },
        trackWidth: group.clientWidth,
      }
    }
  }
  for (const [name, value] of Object.entries(geometry)) rail.style.setProperty(name, value + 'px')
  return { transition }
}

/** One moving surface per group. The selected link/button remains the source of truth. */
export default function SelectionRail({ value, mode = 'tabs', previousRef }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const lastHeaderValue = useRef<string | null>(null)
  const headerAnimations = useRef<Animation[]>([])
  const { i18n } = useTranslation()

  // Keep the surface mounted and visible during selection changes, even with rapid input.
  useLayoutEffect(() => {
    const group = ref.current!.parentElement!
    const motionPreference = mode === 'header' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    const stopMotion = () => {
      headerAnimations.current.forEach(animation => animation.cancel())
      headerAnimations.current = []
    }
    motionPreference?.addEventListener('change', stopMotion)
    return () => {
      delete group.dataset.selection
      motionPreference?.removeEventListener('change', stopMotion)
      stopMotion()
    }
  }, [mode])

  useLayoutEffect(() => {
    const rail = ref.current!
    const group = rail.parentElement!
    group.dataset.selection = mode
    // A tab can live inside a wrapper with a separate help button (archived plans).
    // Only the owning group's navigation controls contribute to the moving surface.
    const items = Array.from(group.querySelectorAll<HTMLElement>('a[href], button[aria-pressed], button[aria-current]'))
      .filter(item => item.closest('[data-selection]') === group)
    const active = items.find(item => item.matches('[aria-current="page"],[aria-pressed="true"]'))
    if (!active) {
      delete group.dataset.selection
      return
    }

    if (previousRef) {
      const previous = previousRef.current
      previousRef.current = value
      if (previous && previous !== value && !rail.hasAttribute('style')) {
        const from = items.find(item => item.dataset.section === previous)
        if (from && getComputedStyle(group).visibility === 'visible' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          place(rail, group, from)
          // Commit the starting clip before a newly mounted sidebar moves to its destination.
          void getComputedStyle(rail, '::before').clipPath
        }
      }
    }

    const animateHeader = mode === 'header' && lastHeaderValue.current !== null && lastHeaderValue.current !== value
    if (mode === 'header') lastHeaderValue.current = value
    const placement = place(rail, group, active, animateHeader)
    if (placement?.transition) {
      headerAnimations.current = playHeaderRailMotion(rail, placement.transition, headerAnimations.current)
    } else if (mode === 'header' && (placement || animateHeader)) {
      headerAnimations.current.forEach(animation => animation.cancel())
      headerAnimations.current = []
    }
    const measure = () => {
      const remaining = mode === 'header' ? remainingHeaderRailMotion(headerAnimations.current) : undefined
      const next = place(rail, group, active, remaining !== undefined)
      if (next && mode === 'header') {
        // A route swap, scrollbar or font reflow can change the target box
        // halfway through the glide. Retarget from its live pose, rather than
        // cancelling the animation and snapping all the way to the new tab.
        if (next.transition && remaining !== undefined) {
          headerAnimations.current = playHeaderRailMotion(rail, next.transition, headerAnimations.current, remaining)
        } else {
          headerAnimations.current.forEach(animation => animation.cancel())
          headerAnimations.current = []
        }
      }
    }
    if (mode === 'sidebar' && getComputedStyle(group).visibility === 'visible') {
      active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    }
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(group)
    items.forEach(item => observer?.observe(item))
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [value, mode, previousRef, i18n.resolvedLanguage])

  return (
    <span ref={ref} className="selection-rail" aria-hidden="true">
      {mode === 'header' ? <>
        <span className="header-selection-pill" />
        <span className="header-selection-marker" />
      </> : <span className="selection-stroke" />}
    </span>
  )
}
