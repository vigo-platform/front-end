import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { isPersianLanguage } from '../../utils/language'
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  addCalendarMonths,
  calendarMonthLength,
  calendarMonthStart,
  calendarParts,
  calendarToGregorian,
  isSameCalendarDate,
  type CalendarSystem,
} from '../../utils/calendar'
import {
  dateLocale,
  formatDateValue,
  formatDateTimeInput,
  formatLocalTime,
  pad2,
  parseDateInput,
  toPersianDigits,
} from '../../utils/date'
import './jalali-date-picker.css'

const GREGORIAN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

const GREGORIAN_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
const GREGORIAN_WEEKDAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const

const COPY = {
  fa: {
    datePlaceholder: 'انتخاب تاریخ',
    datetimePlaceholder: 'انتخاب تاریخ و ساعت',
    previousMonth: 'ماه قبل',
    nextMonth: 'ماه بعد',
    month: 'ماه',
    year: 'سال',
    clear: 'پاک کردن',
    today: 'امروز',
    now: 'اکنون',
    done: 'تأیید',
    hour: 'ساعت',
    minute: 'دقیقه',
    chooseDate: 'انتخاب تاریخ',
    chooseTime: 'انتخاب ساعت',
  },
  en: {
    datePlaceholder: 'Select date',
    datetimePlaceholder: 'Select date & time',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    month: 'Month',
    year: 'Year',
    clear: 'Clear',
    today: 'Today',
    now: 'Now',
    done: 'Done',
    hour: 'Hour',
    minute: 'Minute',
    chooseDate: 'Choose date',
    chooseTime: 'Choose time',
  },
} as const

type Props = {
  value: string
  onChange: (value: string) => void
  mode?: 'date' | 'datetime'
  ariaLabel: string
  placeholder?: string
  persian?: boolean
  clearable?: boolean
  disabled?: boolean
  invalid?: boolean
  size?: 'md' | 'lg'
  id?: string
  className?: string
}

type PopoverPosition = {
  top: number
  left: number
  width: number
}

function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={direction === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2.4" />
    </svg>
  )
}

export default function JalaliDatePicker({
  value,
  onChange,
  mode = 'date',
  ariaLabel,
  placeholder,
  persian: persianProp,
  clearable = true,
  disabled = false,
  invalid = false,
  size = 'md',
  id,
  className = '',
}: Props) {
  const { i18n } = useTranslation()
  const persian = Boolean(persianProp ?? isPersianLanguage(i18n))
  const system: CalendarSystem = persian ? 'jalali' : 'gregorian'
  const withTime = mode === 'datetime'
  const copy = persian ? COPY.fa : COPY.en

  const selected = useMemo(() => parseDateInput(value, withTime), [value, withTime])
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Date | null>(null)
  const [view, setView] = useState<Date>(() => calendarMonthStart(selected ?? new Date(), system))
  const [position, setPosition] = useState<PopoverPosition>({ top: 0, left: 0, width: 360 })

  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setPortalTarget(rootRef.current?.closest('dialog[open]') ?? document.body)
  }, [])

  const viewParts = calendarParts(view, system)
  const monthStart = calendarMonthStart(view, system)
  const monthTitle = persian
    ? `${PERSIAN_MONTHS[viewParts.month - 1]} ${toPersianDigits(viewParts.year)}`
    : `${GREGORIAN_MONTHS[viewParts.month - 1]} ${viewParts.year}`

  const monthNames = persian ? PERSIAN_MONTHS : GREGORIAN_MONTHS
  const weekdays = persian
    ? PERSIAN_WEEKDAYS_SHORT.map((short, index) => ({ short, full: PERSIAN_WEEKDAYS[index] }))
    : GREGORIAN_WEEKDAYS_SHORT.map((short, index) => ({ short, full: GREGORIAN_WEEKDAYS[index] }))

  const currentParts = calendarParts(new Date(), system)
  const active = open && withTime ? draft : selected
  const selectedParts = active ? calendarParts(active, system) : null
  const baseMinYear = system === 'jalali' ? 1300 : 1900
  const minYear = Math.min(baseMinYear, viewParts.year, selectedParts?.year ?? viewParts.year)
  const maxYear = Math.max(currentParts.year + 5, viewParts.year, selectedParts?.year ?? viewParts.year)
  const years = useMemo(
    () => Array.from({ length: maxYear - minYear + 1 }, (_, index) => minYear + index),
    [minYear, maxYear],
  )

  const monthLength = calendarMonthLength(viewParts.year, viewParts.month, system)
  const startWeekday = monthStart.getDay()
  const weekStartOffset = system === 'jalali' ? (startWeekday + 1) % 7 : startWeekday
  const gridStart = new Date(monthStart)
  gridStart.setDate(monthStart.getDate() - weekStartOffset)
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    const parts = calendarParts(date, system)
    return {
      date,
      parts,
      inMonth: parts.year === viewParts.year && parts.month === viewParts.month && parts.day <= monthLength,
    }
  })

  const formatNumber = (input: number | string) => persian ? toPersianDigits(input) : String(input)
  const displayDate = selected
    ? formatDateValue(selected, persian, { dateStyle: 'long' })
    : ''
  const displayValue = selected
    ? withTime
      ? `${displayDate}${persian ? '، ' : ' · '}${formatLocalTime(selected.getHours(), selected.getMinutes(), persian)}`
      : displayDate
    : (placeholder ?? (withTime ? copy.datetimePlaceholder : copy.datePlaceholder))

  const hours = active?.getHours() ?? new Date().getHours()
  const minutes = active?.getMinutes() ?? new Date().getMinutes()

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger || typeof window === 'undefined') return
    const rect = trigger.getBoundingClientRect()
    const margin = 12
    const gap = 8
    const width = Math.min(344, window.innerWidth - margin * 2)
    const estimatedHeight = withTime ? 520 : 430
    const measuredHeight = popoverRef.current?.offsetHeight ?? estimatedHeight
    const spaceBelow = window.innerHeight - rect.bottom - margin
    const spaceAbove = rect.top - margin
    const placeBelow = spaceBelow >= Math.min(measuredHeight, 280) || spaceBelow >= spaceAbove

    let top = placeBelow ? rect.bottom + gap : rect.top - measuredHeight - gap
    top = Math.max(margin, Math.min(top, Math.max(margin, window.innerHeight - measuredHeight - margin)))

    let left = persian ? rect.right - width : rect.left
    left = Math.max(margin, Math.min(left, Math.max(margin, window.innerWidth - width - margin)))

    setPosition(prev => (
      prev.top === top && prev.left === left && prev.width === width ? prev : { top, left, width }
    ))
  }, [persian, withTime])

  const closePicker = useCallback((restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  const openPicker = () => {
    if (disabled) return
    setDraft(selected)
    setView(calendarMonthStart(selected ?? new Date(), system))
    updatePosition()
    setOpen(true)
  }

  const togglePicker = () => {
    if (open) closePicker()
    else openPicker()
  }

  useEffect(() => {
    if (!open) return
    updatePosition()
    const frame = window.requestAnimationFrame(updatePosition)
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      closePicker()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closePicker(true)
      }
    }
    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition, closePicker])

  useEffect(() => {
    if (open) popoverRef.current?.focus({ preventScroll: true })
  }, [open])

  const moveMonth = (amount: number) => {
    setView(addCalendarMonths(monthStart, amount, system))
  }

  const setVisibleMonth = (month: number, year: number) => {
    setView(calendarToGregorian(year, month, 1, system))
  }

  const selectDate = (date: Date) => {
    const baseTime = active ?? new Date()
    const next = withTime
      ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), baseTime.getHours(), baseTime.getMinutes(), 0, 0)
      : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0)
    if (withTime) setDraft(next)
    else onChange(formatDateTimeInput(next, false))
    setView(calendarMonthStart(next, system))
    if (!withTime) closePicker(true)
  }

  const selectToday = () => {
    const now = new Date()
    const next = withTime ? now : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0)
    onChange(formatDateTimeInput(next, withTime))
    setView(calendarMonthStart(next, system))
    closePicker(true)
  }

  const clearValue = () => {
    onChange('')
    setDraft(null)
    closePicker(true)
  }

  const updateTime = (nextHours: number, nextMinutes: number) => {
    const base = active ?? new Date()
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate(), nextHours, nextMinutes, 0, 0)
    setDraft(next)
    if (!active) setView(calendarMonthStart(next, system))
  }

  const today = new Date()
  const prevDirection = persian ? 'right' : 'left'
  const nextDirection = persian ? 'left' : 'right'

  const popover = open && portalTarget ? createPortal(
    <div
      ref={popoverRef}
      className={`jdp-popover${persian ? ' is-rtl' : ''}`}
      dir={persian ? 'rtl' : 'ltr'}
      style={{ top: position.top, left: position.left, width: position.width }}
      role="dialog"
      aria-label={ariaLabel}
      tabIndex={-1}
    >
      <div className="jdp-hero">
        <button type="button" className="jdp-nav-btn" onClick={() => moveMonth(-1)} aria-label={copy.previousMonth}>
          <ChevronIcon direction={prevDirection} />
        </button>
        <div className="jdp-selectors">
          <select
            className="jdp-select jdp-select--month"
            aria-label={copy.month}
            value={viewParts.month}
            onChange={event => setVisibleMonth(Number(event.target.value), viewParts.year)}
          >
            {monthNames.map((name, index) => (
              <option key={name} value={index + 1}>{name}</option>
            ))}
          </select>
          <select
            className="jdp-select jdp-select--year"
            aria-label={copy.year}
            value={viewParts.year}
            onChange={event => setVisibleMonth(viewParts.month, Number(event.target.value))}
          >
            {years.map(year => (
              <option key={year} value={year}>{formatNumber(year)}</option>
            ))}
          </select>
        </div>
        <button type="button" className="jdp-nav-btn" onClick={() => moveMonth(1)} aria-label={copy.nextMonth}>
          <ChevronIcon direction={nextDirection} />
        </button>
      </div>

      <div className="jdp-weekdays" aria-hidden="true">
        {weekdays.map(day => (
          <span key={day.full} title={day.full}>{day.short}</span>
        ))}
      </div>

      <div className="jdp-days" role="group" aria-label={monthTitle}>
        {cells.map(({ date, parts, inMonth }) => {
          const isSelected = isSameCalendarDate(date, active)
          const isToday = isSameCalendarDate(date, today)
          const fullLabel = new Intl.DateTimeFormat(dateLocale(persian), { dateStyle: 'full' }).format(date)
          return (
            <button
              key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`}
              type="button"
              className={[
                'jdp-day',
                !inMonth ? 'is-outside' : '',
                isSelected ? 'is-selected' : '',
                isToday ? 'is-today' : '',
                persian && date.getDay() === 5 ? 'is-holiday' : '',
              ].filter(Boolean).join(' ')}
              aria-label={fullLabel}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => selectDate(date)}
            >
              <span>{formatNumber(parts.day)}</span>
              {isToday && <i aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      {withTime && (
        <div className="jdp-time">
          <span className="jdp-time-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <span className="jdp-time-title">{copy.chooseTime}</span>
          <div className="jdp-time-controls">
            <label className="jdp-time-field">
              <span>{copy.hour}</span>
              <select
                value={hours}
                onChange={event => updateTime(Number(event.target.value), minutes)}
                aria-label={copy.hour}
              >
                {Array.from({ length: 24 }, (_, index) => (
                  <option key={index} value={index}>{formatNumber(pad2(index))}</option>
                ))}
              </select>
            </label>
            <span className="jdp-time-sep" aria-hidden="true">:</span>
            <label className="jdp-time-field">
              <span>{copy.minute}</span>
              <select
                value={minutes}
                onChange={event => updateTime(hours, Number(event.target.value))}
                aria-label={copy.minute}
              >
                {Array.from({ length: 60 }, (_, index) => (
                  <option key={index} value={index}>{formatNumber(pad2(index))}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      <div className="jdp-footer">
        <div className="jdp-footer-start">
          {clearable && value && (
            <button type="button" className="jdp-link-btn" onClick={clearValue}>{copy.clear}</button>
          )}
        </div>
        <div className="jdp-footer-end">
          <button type="button" className="jdp-soft-btn" onClick={selectToday}>
            {withTime ? copy.now : copy.today}
          </button>
          {withTime && (
            <button type="button" className="jdp-primary-btn" disabled={!draft} onClick={() => { if (draft) onChange(formatDateTimeInput(draft, true)); closePicker(true) }}>
              {copy.done}
            </button>
          )}
        </div>
      </div>
    </div>,
    portalTarget,
  ) : null

  return (
    <div ref={rootRef} className={`jdp-root ${className}`.trim()}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={togglePicker}
        className={[
          'jdp-trigger',
          size === 'lg' ? 'jdp-trigger--lg' : '',
          open ? 'is-open' : '',
          invalid ? 'is-invalid' : '',
        ].filter(Boolean).join(' ')}
      >
        <span className="jdp-cal-icon" aria-hidden="true"><CalendarIcon /></span>
        <span className={`jdp-value${selected ? '' : ' is-placeholder'}`}>{displayValue}</span>
        <svg className="jdp-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {popover}
    </div>
  )
}
