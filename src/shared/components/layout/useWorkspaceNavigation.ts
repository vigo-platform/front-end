import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import './workspace-navigation.css'

export function useWorkspaceDrawer() {
  const [drawer, setDrawer] = useState(false)
  const menuRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const openDrawer = () => setDrawer(true)
  const closeDrawer = useCallback(() => setDrawer(false), [])

  useEffect(() => {
    if (!drawer) return
    const sidebar = sidebarRef.current!
    const trigger = menuRef.current
    const targets = () => Array.from(sidebar.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)'))
      .filter(item => item.getClientRects().length)
    const current = sidebar.querySelector<HTMLElement>('[aria-current="page"]')
    if (current) current.focus()
    else targets()[0]?.focus({ preventScroll: true })
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
      if (event.key !== 'Tab') return
      const items = targets()
      const first = items[0], last = items.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    const desktop = window.matchMedia('(min-width: 761px)')
    const resize = () => { if (desktop.matches) closeDrawer() }
    window.addEventListener('keydown', keydown)
    window.addEventListener('popstate', closeDrawer)
    desktop.addEventListener('change', resize)
    return () => {
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('popstate', closeDrawer)
      desktop.removeEventListener('change', resize)
      trigger?.focus({ preventScroll: true })
    }
  }, [drawer, closeDrawer])

  return { drawer, openDrawer, closeDrawer, menuRef, sidebarRef }
}

/** Reveal the committed view without moving the scrolling viewport or remounting forms. */
export function useWorkspaceTransition(content: RefObject<HTMLElement | null>, view: string, resetScroll = true) {
  useLayoutEffect(() => {
    const node = content.current
    if (!node) return
    if (resetScroll) node.scrollTo({ top: 0, behavior: 'instant' })
    if (!node.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Keep sticky elements, dialogs and menu positioning independent of the transition.
    // Only the first visible blocks participate; the rest of the page stays immediately usable.
    const viewport = node.getBoundingClientRect()
    const targets = Array.from(node.children).filter((child): child is HTMLElement => {
      if (!(child instanceof HTMLElement) || child.matches('footer, dialog, [role="dialog"], [role="alert"], [role="status"]')) return false
      const style = getComputedStyle(child)
      if (['absolute', 'fixed', 'sticky'].includes(style.position) || style.animationName !== 'none') return false
      const rect = child.getBoundingClientRect()
      return rect.width > 0 && rect.height > 0 && rect.bottom > viewport.top && rect.top < viewport.bottom
    }).slice(0, 4)
    const animations = targets.map((target, index) => target.animate([
      { opacity: .68, translate: '0 7px' },
      { opacity: 1, translate: '0 0' },
    ], { duration: 215, delay: index * 22, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }))
    return () => animations.forEach(animation => animation.cancel())
  }, [content, view, resetScroll])
}
