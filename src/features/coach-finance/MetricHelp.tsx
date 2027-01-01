import { useEffect, useId, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { useFinanceCopy } from './copy'
import type { FinanceMeasures } from './types'

export type MetricHelpState = { key: keyof FinanceMeasures; pinned: boolean } | null

export default function MetricHelp({ metric, label, active, setActive }: {
  metric: keyof FinanceMeasures
  label: string
  active: MetricHelpState
  setActive: Dispatch<SetStateAction<MetricHelpState>>
}) {
  const { tr, language } = useFinanceCopy()
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const open = active?.key === metric
  const explanation = tr(`help_${metric}`)

  const cancelHide = () => {
    if (hideTimer.current !== null) clearTimeout(hideTimer.current)
    hideTimer.current = null
  }
  const preview = () => {
    cancelHide()
    setActive(current => current?.pinned ? current : { key: metric, pinned: false })
  }
  const hidePreview = () => {
    cancelHide()
    hideTimer.current = setTimeout(() => {
      setActive(current => current?.key === metric && !current.pinned ? null : current)
    }, 140)
  }

  useEffect(() => () => {
    if (hideTimer.current !== null) clearTimeout(hideTimer.current)
  }, [])

  // The financial workspace is scrollable; a portal avoids clipping by tables,
  // cards and the workspace shell. Clamp the bubble on both LTR and RTL layouts.
  useLayoutEffect(() => {
    if (!open || !button.current || !popup.current) return
    const anchor = button.current.getBoundingClientRect()
    const tip = popup.current
    const rect = tip.getBoundingClientRect()
    const width = document.documentElement.clientWidth
    const height = document.documentElement.clientHeight
    const margin = 10
    const gap = 6
    const left = Math.max(margin, Math.min(anchor.left + anchor.width / 2 - rect.width / 2, width - rect.width - margin))
    const below = anchor.bottom + gap
    const preferredTop = below + rect.height <= height - margin || anchor.top < rect.height + gap + margin
      ? below : anchor.top - rect.height - gap
    const top = Math.max(margin, Math.min(preferredTop, height - rect.height - margin))
    tip.style.left = `${left}px`
    tip.style.top = `${top}px`
    tip.style.visibility = 'visible'
  }, [open, explanation])

  useEffect(() => {
    if (!open) return
    const dismiss = () => setActive(current => current?.key === metric ? null : current)
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !button.current?.contains(event.target) && !popup.current?.contains(event.target)) dismiss()
    }
    const keydown = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', keydown)
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', keydown)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [open, metric, setActive])

  return <>
    <button ref={button} type="button" className="cf-metric-help" aria-label={tr('metricHelp', { metric: label })} aria-describedby={id} aria-expanded={open}
      onPointerEnter={event => { if (event.pointerType === 'mouse') preview() }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') hidePreview() }}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) preview() }}
      onBlur={event => {
        if (event.relatedTarget) {
          cancelHide()
          setActive(current => current?.key === metric ? null : current)
        } else hidePreview()
      }}
      onClick={() => {
        cancelHide()
        setActive(current => current?.key === metric && current.pinned ? null : { key: metric, pinned: true })
      }}>
      <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="10" r="8"/><path d="M7.8 7.8a2.25 2.25 0 0 1 4.5 0c0 1.65-2.3 1.95-2.3 3.45m0 2.7h.01"/></svg>
    </button>
    <span id={id} hidden>{explanation}</span>
    {open && createPortal(<div ref={popup} className="cf-metric-tooltip" role="tooltip" dir={language.startsWith('fa') ? 'rtl' : 'ltr'} onPointerEnter={cancelHide} onPointerLeave={hidePreview}>
      <strong>{label}</strong><p>{explanation}</p>
    </div>, document.body)}
  </>
}
