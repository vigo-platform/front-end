import { useLayoutEffect, useRef } from 'react'
import { HERO_PAGER_DURATION, heroPagerFrames } from './heroPagerMotion'

/** One composited surface on desktop; compact, stationary controls on mobile.
 * The CSS individual translate is the destination. Animation affects only the
 * relative transform, so finishing or cancelling never snaps to the first tab.
 */
export function useHeroPagerMotion(index: number, language: string | undefined) {
  const ref = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | null>(null)
  const previous = useRef<{ index: number; language: string | undefined } | null>(null)

  useLayoutEffect(() => {
    const rail = ref.current
    const track = rail?.parentElement
    if (!rail || !track) return
    const bounds = track.getBoundingClientRect()
    const pose = () => {
      const rect = rail.getBoundingClientRect()
      return { left: rect.left - bounds.left, right: rect.right - bounds.left }
    }

    // Sample the currently visible pose *before* cancelling the old flight.
    const from = pose()
    const last = previous.current
    previous.current = { index, language }
    animation.current?.cancel()
    animation.current = null
    rail.style.setProperty('--motion-index', String(index))
    const to = pose()

    if (last && last.index !== index && last.language === language &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        !window.matchMedia('(max-width: 900px)').matches &&
        !track.querySelector(':focus-visible') &&
        bounds.width > 0 && to.right > to.left &&
        CSS.supports('translate', '0px') && typeof rail.animate === 'function') {
      const flight = rail.animate(heroPagerFrames(from, to, bounds.width), {
        duration: HERO_PAGER_DURATION, easing: 'linear', fill: 'backwards',
      })
      animation.current = flight
      flight.onfinish = () => {
        if (animation.current === flight) animation.current = null
      }
    }
  }, [index, language])

  // Responsive targets use percentages. Cancel stale pixel deltas only when
  // geometry actually changes (not on the initial ResizeObserver delivery).
  useLayoutEffect(() => {
    const track = ref.current?.parentElement
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const compact = window.matchMedia('(max-width: 900px)')
    const cancel = () => {
      animation.current?.cancel()
      animation.current = null
    }
    let size = track?.getBoundingClientRect()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      const next = track?.getBoundingClientRect()
      if (next && size && (Math.abs(next.width - size.width) > .5 || Math.abs(next.height - size.height) > .5)) cancel()
      size = next
    }) : null
    if (track) observer?.observe(track)
    reduced.addEventListener('change', cancel)
    compact.addEventListener('change', cancel)
    return () => {
      observer?.disconnect()
      reduced.removeEventListener('change', cancel)
      compact.removeEventListener('change', cancel)
      cancel()
    }
  }, [])

  return ref
}
