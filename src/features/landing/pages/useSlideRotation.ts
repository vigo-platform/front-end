import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { resetSlideClock, SLIDE_DURATION, startSlideCountdown } from './slideCountdown'

export function useSlideRotation(index: number, advance: () => void) {
  const carouselRef = useRef<HTMLElement>(null)
  const progressRef = useRef<HTMLSpanElement>(null)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [actionFocused, setActionFocused] = useState(false)
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  const [inView, setInView] = useState(true)
  const clock = useRef({ index, remaining: SLIDE_DURATION })
  const rotating = !reducedMotion && !actionFocused && visible && inView

  useEffect(() => {
    const updateVisibility = () => setVisible(!document.hidden)
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotion = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    media.addEventListener('change', updateMotion)
    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio > 0), { threshold: 0 })
      : null
    if (carouselRef.current) observer?.observe(carouselRef.current)
    return () => {
      document.removeEventListener('visibilitychange', updateVisibility)
      media.removeEventListener('change', updateMotion)
      observer?.disconnect()
    }
  }, [])

  // Reset the newly mounted active progress bar before the browser paints it.
  // A single frame loop updates the bar and advances at exactly 100%.
  useLayoutEffect(() => {
    resetSlideClock(clock.current, index)
    const indicator = progressRef.current
    const paint = (progress: number) => indicator?.style.setProperty('--slide-progress', String(progress))
    paint(reducedMotion ? 1 : 1 - clock.current.remaining / SLIDE_DURATION)
    if (!rotating) return
    return startSlideCountdown(clock.current, advance, paint, {
      now: () => performance.now(),
      requestFrame: callback => window.requestAnimationFrame(callback),
      cancelFrame: frame => window.cancelAnimationFrame(frame),
    })
  }, [index, rotating, reducedMotion, advance])

  return { carouselRef, progressRef, setActionFocused, rotating }
}
