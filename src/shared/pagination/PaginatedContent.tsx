import { isPersianLanguage } from '../utils/language'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Spinner from '../components/feedback/Spinner'
import './pagination.css'

interface Props {
  /** The committed page number, never the requested destination. */
  page: number
  pendingPage?: number | null
  hasData: boolean
  children: ReactNode
  className?: string
  /** A static header can share the outer layout without entering the motion layer. */
  header?: ReactNode
  /** Keep native table headers sharp while animating the tbody. */
  table?: boolean
}

/** Keeps the old rows visible but inert until the actual new rows are committed. */
export default function PaginatedContent({ page, pendingPage = null, hasData, children, header, table = false, className = '' }: Props) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const contentKey = hasData ? `page-${page}` : 'initial'
  const busy = pendingPage !== null && hasData
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const lastHeight = useRef<number | null>(null)

  // Smooth the height difference on the last/shorter page without delaying data
  // commits or permanently assigning a fixed height to responsive content.
  useLayoutEffect(() => {
    const outer = viewport.current
    const inner = content.current
    if (!outer || !inner) return
    const before = lastHeight.current
    const after = inner.offsetHeight
    lastHeight.current = after
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let animation: Animation | undefined
    let restoreOverflow: (() => void) | undefined
    if (hasData && before !== null && before > 0 && after > 0 && Math.abs(before - after) > 2 && !reduced && typeof outer.animate === 'function') {
      const previousOverflow = outer.style.overflow
      outer.style.overflow = 'clip'
      animation = outer.animate([
        { height: `${before}px` },
        { height: `${after}px` },
      ], { duration: 300, easing: 'cubic-bezier(.22,.8,.25,1)' })
      const restore = () => { outer.style.overflow = previousOverflow }
      restoreOverflow = restore
      animation.onfinish = restore
      animation.oncancel = restore
    }
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      const next = inner.offsetHeight
      if (next !== lastHeight.current) animation?.cancel()
      lastHeight.current = next
    })
    observer?.observe(inner)
    return () => { observer?.disconnect(); if (animation) { animation.onfinish = animation.oncancel = null; animation.cancel(); restoreOverflow?.() } }
  }, [contentKey, hasData])

  // Keep the indicator in the visible part of a long list, even when the user
  // clicks its footer after scrolling through several screens of records.
  useLayoutEffect(() => {
    const layer = overlay.current
    if (!busy || !layer) return
    let frame = 0
    const clippingParents: HTMLElement[] = []
    for (let parent = layer.parentElement; parent; parent = parent.parentElement) {
      if (/(auto|scroll|hidden|clip)/.test(window.getComputedStyle(parent).overflowY)) clippingParents.push(parent)
    }
    function position() {
      frame = 0
      if (!layer) return
      const rect = layer.getBoundingClientRect()
      let top = Math.max(0, rect.top), bottom = Math.min(window.innerHeight, rect.bottom)
      for (const parent of clippingParents) {
        const bounds = parent.getBoundingClientRect()
        top = Math.max(top, bounds.top)
        bottom = Math.min(bottom, bounds.bottom)
      }
      const middle = bottom > top ? (top + bottom) / 2 - rect.top : rect.height / 2
      const margin = Math.min(34, rect.height / 2)
      layer.style.setProperty('--vigo-loader-center', `${Math.max(margin, Math.min(rect.height - margin, middle))}px`)
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(position) }
    position()
    window.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule)
    observer?.observe(layer)
    return () => {
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      observer?.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [busy, table])

  const destination = pendingPage === null ? '' : new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(pendingPage + 1)
  const label = t('sharedUi.pagination.loading', { page: destination })
  return <div className={`vigo-paginated-content ${className}`.trim()}>
    {header}
    <div className="vigo-page-viewport" ref={viewport} data-table={table || undefined} data-loading={busy || undefined}>
      <div className="vigo-page-body" key={contentKey} ref={content} data-committed={hasData || undefined} aria-busy={pendingPage !== null} inert={busy || undefined}>
        {children}
      </div>
      {busy && <div ref={overlay} className="vigo-page-overlay" role="status" aria-live="polite">
        <div className="vigo-page-loader"><span className="vigo-page-loader-mark"><Spinner size="md" inheritColor decorative/></span><span>{label}</span></div>
      </div>}
    </div>
  </div>
}
