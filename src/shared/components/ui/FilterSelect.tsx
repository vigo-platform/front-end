import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'

export type FilterOption = { value: string; label: string }
type Position = { top?: number; bottom?: number; left: number; width: number; maxHeight: number }
type Props = {
  label: string
  value: string
  options: readonly FilterOption[]
  onChange: (value: string) => void
  id?: string
  disabled?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  className?: string
  compact?: boolean
}

/** Shared Vigo filter menu, based on the coach athlete-directory select.
 * A portal avoids clipped menus in scrollable cards and animated disclosures.
 * Native dialogs retain their own portal so the menu stays in the modal's top layer.
 */
export default function FilterSelect({ label, value, options, onChange, id, disabled = false, className = '', compact = false, ...aria }: Props) {
  const generated = useId()
  const triggerId = id ?? generated
  const menuId = generated + '-menu'
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [popup, setPopup] = useState<{ target: HTMLElement; direction: 'rtl' | 'ltr'; position: Position } | null>(null)
  const initialIndex = useRef(0)
  const typeahead = useRef({ text: '', at: 0 })
  const open = !!popup && !disabled
  const selectedIndex = options.findIndex(option => option.value === value)
  const selected = options[selectedIndex]?.label ?? label

  if (disabled && popup) setPopup(null)

  const positionMenu = useCallback((element: HTMLButtonElement, direction: 'rtl' | 'ltr'): Position => {
    const rect = element.getBoundingClientRect()
    const margin = 8, gap = 6
    const below = window.innerHeight - rect.bottom - margin - gap
    const above = rect.top - margin - gap
    const openAbove = below < 190 && above > below
    const maxHeight = Math.max(40, Math.min(280, openAbove ? above : below))
    const width = Math.min(window.innerWidth - margin * 2, Math.max(rect.width, compact ? 112 : 176))
    const preferred = direction === 'rtl' ? rect.right - width : rect.left
    const left = Math.max(margin, Math.min(preferred, window.innerWidth - width - margin))
    return { left, width, maxHeight, ...(openAbove ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }) }
  }, [compact])

  function show(index = selectedIndex < 0 ? 0 : selectedIndex) {
    const element = trigger.current
    if (!element || element.matches(':disabled') || element.closest('[inert]') || !options.length) return
    const direction = getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr'
    initialIndex.current = index
    typeahead.current = { text: '', at: 0 }
    setPopup({ target: element.closest('dialog') ?? document.body, direction, position: positionMenu(element, direction) })
  }
  const close = useCallback((restoreFocus = false) => {
    setPopup(null)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }, [])

  const focusOption = useCallback((index: number) => {
    const list = menu.current
    const option = list?.querySelectorAll<HTMLButtonElement>('[role="option"]')[index]
    if (!list || !option) return
    option.focus({ preventScroll: true })
    const bounds = list.getBoundingClientRect()
    const row = option.getBoundingClientRect()
    if (row.top < bounds.top) list.scrollTop -= bounds.top - row.top + 6
    if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom + 6
  }, [])

  useEffect(() => {
    if (!open) return
    focusOption(initialIndex.current)
    const updatePosition = () => {
      const element = trigger.current
      if (!element || element.matches(':disabled') || element.closest('[inert]')) return close()
      const rect = element.getBoundingClientRect()
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return close()
      const direction = getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr'
      const position = positionMenu(element, direction)
      setPopup(current => current && { ...current, direction, position })
    }
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!trigger.current?.contains(target) && !menu.current?.contains(target)) close()
    }
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('pointerdown', outside, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('pointerdown', outside, true)
    }
  }, [open, close, focusOption, positionMenu])

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const rows = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])
    const current = rows.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close(true)
      return
    }
    if (event.key === 'Tab') {
      // Restore the opener before native Tab navigation so the portal DOM
      // does not change the order of the surrounding form.
      close(true)
      return
    }
    let next = -1
    if (event.key === 'ArrowDown') next = (current + 1) % rows.length
    else if (event.key === 'ArrowUp') next = (current + rows.length - 1) % rows.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = rows.length - 1
    else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now()
      const text = event.key.toLocaleLowerCase()
      const previous = now - typeahead.current.at < 650 ? typeahead.current.text : ''
      const prefix = previous === text ? text : previous + text
      typeahead.current = { text: prefix, at: now }
      for (let offset = 1; offset <= options.length; offset++) {
        const index = (current + offset) % options.length
        if (options[index].label.toLocaleLowerCase().startsWith(prefix)) { next = index; break }
      }
    } else return
    event.preventDefault()
    event.stopPropagation()
    if (next >= 0) focusOption(next)
  }

  return <div className={`relative min-w-0 ${className}`}>
    <button ref={trigger} id={triggerId} type="button" disabled={disabled} title={selected} aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? menuId : undefined} {...aria}
      onClick={() => open ? close() : show()} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          event.stopPropagation()
          if (!open) show(event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : undefined)
          else focusOption(selectedIndex < 0 ? 0 : selectedIndex)
        } else if (event.key === 'Escape' && open) {
          event.preventDefault(); event.stopPropagation(); close(true)
        }
      }}
      className={`flex w-full min-w-0 items-center justify-between rounded-xl border bg-surface text-start font-semibold text-fg shadow-sm transition hover:border-brand/60 hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:cursor-not-allowed disabled:opacity-60 ${aria['aria-invalid'] ? 'border-danger-border' : 'border-border-default'} ${compact ? 'min-h-9 gap-1 px-2 text-xs' : 'min-h-11 gap-2 px-3 text-sm'}`}>
      <span className="min-w-0 truncate">{selected}</span>
      <svg aria-hidden="true" className={`size-4 shrink-0 text-fg-muted transition-transform ${open ? 'rotate-180 text-brand' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    {open && popup && createPortal(<div ref={menu} id={menuId} data-vigo-filter-owner={triggerId} role="listbox" aria-label={label} dir={popup.direction}
      style={{ position: 'fixed', ...popup.position }}
      onKeyDown={onMenuKeyDown}
      onBlur={event => { if (!menu.current?.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) close() }}
      className="z-[1500] overflow-y-auto overscroll-contain rounded-xl border border-border-default bg-surface p-1.5 shadow-2xl">
      {options.map(option => <button key={option.value} type="button" role="option" tabIndex={-1} aria-selected={option.value === value} onClick={() => {
        if (trigger.current?.matches(':disabled') || trigger.current?.closest('[inert]')) return close()
        onChange(option.value)
        close(true)
      }} className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-start text-sm transition hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/50 ${option.value === value ? 'bg-brand/10 font-bold text-fg' : 'text-fg-secondary'}`}>
        <span className="min-w-0 break-words">{option.label}</span>
        {option.value === value && <svg aria-hidden="true" className="size-4 shrink-0 text-brand" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>}
      </button>)}
    </div>, popup.target)}
  </div>
}
