import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './programs.css'

type Placement = { style: CSSProperties; dir: 'rtl' | 'ltr'; side: 'above' | 'below' }
const enabledActions = 'button:not(:disabled),a[href]'

export default function ActionMenu({ id, label, disabled, children }: {
  id?: number | string; label: string; disabled: boolean; children: ReactNode
}) {
  const uniqueId = useId()
  const menuId = id == null ? uniqueId : 'vg-sub-menu-' + id
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [popup, setPopup] = useState<Placement>()
  const [closing, setClosing] = useState(false)
  const open = !!popup && !closing && !disabled
  if (disabled && popup && !closing) setClosing(true)

  const close = useCallback((restore = false) => {
    if (restore) trigger.current?.focus({ preventScroll: true })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPopup(undefined)
    else setClosing(true)
  }, [])

  function show() {
    const element = trigger.current
    if (!element || disabled) return
    const rect = element.getBoundingClientRect()
    const dir = getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr'
    const width = Math.min(226, window.innerWidth - 20)
    const left = Math.max(10, Math.min(dir === 'rtl' ? rect.left : rect.right - width, window.innerWidth - width - 10))
    const below = window.innerHeight - rect.bottom - 16
    const above = rect.top - 16
    const upward = below < 280 && above > below
    const origin = rect.left + rect.width / 2 - left
    setClosing(false)
    setPopup({
      dir, side: upward ? 'above' : 'below',
      style: {
        width, left, maxHeight: Math.max(40, upward ? above : below),
        transformOrigin: origin + 'px ' + (upward ? 'bottom' : 'top'),
        ...(upward ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      },
    })
  }

  useLayoutEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>(enabledActions)?.focus({ preventScroll: true })
    const outside = (event: Event) => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !trigger.current?.contains(target)) close()
    }
    const dismiss = () => setPopup(undefined)
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !menu.current?.contains(event.target)) dismiss()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', scroll, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [open, close])

  useEffect(() => {
    if (!popup || open) return
    // Keep the portal mounted for the exit transition. A quick reopen cancels cleanup.
    const timer = window.setTimeout(() => setPopup(undefined), 150)
    return () => window.clearTimeout(timer)
  }, [popup, open])

  const content = <div ref={menu} id={menuId} hidden={!popup} className="vg-sub-more-menu"
    inert={!open} data-open={open} data-placement={popup?.side} role="group" aria-label={label} dir={popup?.dir} style={popup?.style}
    onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true) }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault()
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(enabledActions))
        const index = buttons.indexOf(document.activeElement as HTMLElement)
        const step = event.key === 'ArrowDown' ? 1 : -1
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + step + buttons.length) % buttons.length
        buttons[next]?.focus()
      }
    }}
    onClick={event => { if ((event.target as Element).closest(enabledActions)) close(true) }}>
    {children}
  </div>
  return <div className="vg-sub-more-anchor">
    <button ref={trigger} type="button" className="vg-sub-action vg-sub-more" aria-label={label} aria-expanded={open} aria-controls={menuId} disabled={disabled}
      onClick={() => open ? close() : show()} onKeyDown={event => {
        if (event.key === 'ArrowDown' && !open) { event.preventDefault(); show() }
        else if (event.key === 'Escape' && open) { event.preventDefault(); close(true) }
      }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
    </button>
    {popup ? createPortal(content, document.body) : content}
  </div>
}
