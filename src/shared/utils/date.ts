export const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function toPersianDigits(value: string | number) {
  return String(value).replace(/\d/g, digit => PERSIAN_DIGITS[Number(digit)])
}

export function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, digit => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
}

export function pad2(value: number) {
  return String(value).padStart(2, '0')
}

export function dateLocale(persian: boolean) {
  return persian ? 'fa-IR-u-ca-persian' : 'en-US'
}

export function numberLocale(persian: boolean) {
  return persian ? 'fa-IR' : 'en-US'
}

/**
 * Parses API date values without shifting date-only strings through UTC.
 * Full ISO timestamps (with Z or an explicit offset) keep their timezone.
 */
export function parseDisplayDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }

  const text = value.trim()
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (dateOnly) {
    const year = Number(dateOnly[1])
    const month = Number(dateOnly[2])
    const day = Number(dateOnly[3])
    const date = new Date(year, month - 1, day, 12)
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
  }

  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?$/.test(text)) {
    const date = new Date(text.replace(' ', 'T'))
    return Number.isNaN(date.getTime()) ? null : date
  }

  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

export type DateFormatOptions = {
  dateStyle?: 'short' | 'medium' | 'long' | 'full'
  timeStyle?: 'short' | 'medium' | 'long' | 'full'
  fallback?: string
}

export function formatDateValue(
  value: string | number | Date | null | undefined,
  persian: boolean,
  options: DateFormatOptions = {},
) {
  const fallback = options.fallback ?? '—'
  const date = parseDisplayDate(value)
  if (!date) return fallback
  const formatOptions: Intl.DateTimeFormatOptions = {}
  if (options.dateStyle) formatOptions.dateStyle = options.dateStyle
  if (options.timeStyle) formatOptions.timeStyle = options.timeStyle
  if (!options.dateStyle && !options.timeStyle) formatOptions.dateStyle = 'medium'
  try {
    return new Intl.DateTimeFormat(dateLocale(persian), formatOptions).format(date)
  } catch {
    return fallback
  }
}

export function formatLocalTime(hours: number, minutes: number, persian: boolean) {
  const time = `${pad2(hours)}:${pad2(minutes)}`
  return persian ? toPersianDigits(time) : time
}

export function formatDateTimeInput(date: Date, withTime: boolean) {
  const base = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
  return withTime ? `${base}T${pad2(date.getHours())}:${pad2(date.getMinutes())}` : base
}

export function parseDateInput(value: string, withTime: boolean): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hours = withTime ? Number(match[4] ?? 0) : 12
  const minutes = withTime ? Number(match[5] ?? 0) : 0
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  const date = new Date(year, month - 1, day, hours, minutes, 0, 0)
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
    || date.getHours() !== hours
    || date.getMinutes() !== minutes
  ) return null
  return date
}
