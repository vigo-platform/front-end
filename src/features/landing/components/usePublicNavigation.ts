import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { destinationFor, headerMovement, visibleDestination } from '../data/publicNavigation'

/** One scroll owner for deep links, repeat visits to the same hash and browser history. */
export function usePublicNavigation() {
  const { pathname, hash, key } = useLocation()
  const navigationType = useNavigationType()
  const previousPath = useRef<string | null>(null)
  const positions = useRef(new Map<string, number>())
  const destination = destinationFor(pathname, hash)
  const [state, setState] = useState({ key, active: destination, hidden: false, scrolled: false })

  useLayoutEffect(() => {
    const restoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => { window.history.scrollRestoration = restoration }
  }, [])

  useLayoutEffect(() => {
    const home = pathname === '/'
    const sections = home ? Array.from(document.querySelectorAll<HTMLElement>('[data-home-section]')) : []
    const target = hash && document.getElementById(hash.slice(1))
    const saved = navigationType === 'POP' ? positions.current.get(key) : undefined
    const samePage = previousPath.current === pathname
    previousPath.current = pathname
    const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scroll = (y: number) => window.scrollTo({ top: y, behavior: 'instant' })
    const currentY = () => Math.min(Math.max(window.scrollY, 0), Math.max(0, document.documentElement.scrollHeight - window.innerHeight))
    let pending = false
    let frame = 0
    let settleTimer = 0
    let movement = { y: currentY(), travel: 0, hidden: false }
    let lastY = movement.y
    const update = () => {
      frame = 0
      lastY = currentY()
      movement = pending ? { y: lastY, travel: 0, hidden: false } : headerMovement(movement, lastY)
      const active = home && !pending
        ? visibleDestination(lastY, window.innerHeight, sections.map(section => ({ id: section.id, top: section.getBoundingClientRect().top })))
        : destination
      const { hidden } = movement
      const scrolled = lastY > 24
      setState(old => old.key === key && old.hidden === hidden && old.scrolled === scrolled && old.active === active
        ? old : { key, active, hidden, scrolled })
    }
    const settle = () => {
      pending = false
      movement = { y: currentY(), travel: 0, hidden: false }
      schedule()
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
      if (pending) {
        clearTimeout(settleTimer)
        settleTimer = window.setTimeout(settle, 130)
      }
    }
    const interrupt = () => {
      if (!pending) return
      clearTimeout(settleTimer)
      settle()
    }
    if (saved !== undefined) scroll(saved)
    else if (!samePage || home || target) {
      // The selected destination is locked during both hash scrolling and
      // route changes. Swapping the page underneath the sticky header must
      // not run the scroll spy or hide/show logic partway through its motion.
      pending = motion && navigationType !== 'POP'
      const behavior = pending && samePage && home ? 'smooth' : 'instant'
      if (target) target.scrollIntoView({ behavior })
      else window.scrollTo({ top: 0, behavior })
    }
    lastY = movement.y = currentY()
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('wheel', interrupt, { passive: true })
    window.addEventListener('touchstart', interrupt, { passive: true })
    window.addEventListener('keydown', interrupt)
    const resize = home && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    sections.forEach(section => resize?.observe(section))
    const history = positions.current
    return () => {
      history.set(key, lastY)
      if (history.size > 64) history.delete(history.keys().next().value!)
      cancelAnimationFrame(frame)
      clearTimeout(settleTimer)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('wheel', interrupt)
      window.removeEventListener('touchstart', interrupt)
      window.removeEventListener('keydown', interrupt)
      resize?.disconnect()
    }
  }, [key, pathname, hash, destination, navigationType])

  // Keep the existing surface/shadow until the actual new scroll position is
  // measured; otherwise every route key briefly renders an unscrolled header.
  return state.key === key ? state : { active: destination, scrolled: state.scrolled, hidden: false }
}
