import { toEnglishDigits } from '../../shared/utils/date'
import { editMoneyInput, formatMoneyInput } from '../../shared/utils/money'
import type { Amount, Period } from './types'

export const TEHRAN = 'Asia/Tehran'
export const MAX_RIAL = BigInt(Number.MAX_SAFE_INTEGER)
const wallClock = new Intl.DateTimeFormat('en-CA', { timeZone: TEHRAN, calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const DAY = 86_400_000

export function exactRial(amount: Amount): bigint {
  if (typeof amount === 'number' && (!Number.isSafeInteger(amount) || amount < 0)) throw new Error('Invalid rial amount')
  if (!/^\d+$/.test(String(amount))) throw new Error('Invalid rial amount')
  return BigInt(amount)
}
export function tomanToRial(input: string): number | null {
  const clean = toEnglishDigits(input.trim()).replace(/[٬,]/g, '').replace('٫', '.')
  if (!/^\d+(?:\.\d)?$/.test(clean)) return null
  const [whole, fraction = '0'] = clean.split('.')
  const rial = BigInt(whole) * 10n + BigInt(fraction)
  return rial > 0n && rial <= MAX_RIAL ? Number(rial) : null
}
function normalizedTomanInput(value: string) {
  return toEnglishDigits(value).replace(/[,\u066c\s]/g, '').replace(/\u066b/g, '.')
}
export function formatTomanInput(value: string) {
  const [whole, fraction] = value.split('.')
  return formatMoneyInput(whole) + (fraction === undefined ? '' : '.' + fraction)
}
/** Keep the same grouping and caret behavior as other price inputs, allowing one fractional toman. */
export function editTomanInput(previous: string, text: string, selection: number, inputType: string) {
  let raw = normalizedTomanInput(text)
  if (!/^\d*(?:\.\d*)?$/.test(raw)) {
    const formatted = formatTomanInput(previous)
    return { raw: previous, formatted, caret: Math.min(selection, formatted.length) }
  }
  if (!raw.includes('.') && !previous.includes('.')) return editMoneyInput(previous, text, selection, inputType)
  let count = normalizedTomanInput(text.slice(0, selection)).length
  if (raw === previous && text !== formatTomanInput(previous)) {
    if (inputType === 'deleteContentBackward' && count > 0) {
      raw = raw.slice(0, count - 1) + raw.slice(count)
      count--
    } else if (inputType === 'deleteContentForward' && count < raw.length) {
      raw = raw.slice(0, count) + raw.slice(count + 1)
    }
  }
  if (raw.startsWith('.')) { raw = '0' + raw; count++ }
  const formatted = formatTomanInput(raw)
  let caret = 0
  for (let seen = 0; caret < formatted.length && seen < count; caret++) {
    if (formatted[caret] !== ',') seen++
  }
  return { raw, formatted, caret }
}
export function formatToman(amount: Amount, language: string) {
  const rial = exactRial(amount)
  const locale = language.startsWith('fa') ? 'fa-IR' : 'en-US'
  const nf = new Intl.NumberFormat(locale)
  const fractional = rial % 10n
  const separator = nf.formatToParts(1.1).find(p => p.type === 'decimal')?.value ?? '.'
  return nf.format(rial / 10n) + (fractional ? separator + nf.format(fractional) : '')
}
export function chartPercent(amount: Amount, max: bigint) {
  return max === 0n ? 0 : Number(exactRial(amount) * 10000n / max) / 100
}
function parts(date: Date) {
  return Object.fromEntries(wallClock.formatToParts(date).map(p => [p.type, p.value]))
}
export function tehranWallTime(date = new Date()) {
  const p = parts(date)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
export function tehranInstant(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const requested = Date.parse(value + ':00Z')
  if (!Number.isFinite(requested) || new Date(requested).toISOString().slice(0, 16) !== value) return null
  // Resolve the named-zone offset at the requested instant, not the browser timezone.
  let instant = requested
  for (let i = 0; i < 4; i++) {
    const p = parts(new Date(instant))
    const observed = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)
    const delta = requested - observed
    if (!delta) return new Date(instant).toISOString()
    instant += delta
  }
  return null // e.g. a nonexistent wall time during a historical DST transition
}
function addDays(date: string, days: number) {
  const timestamp = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) return null
  return new Date(timestamp + days * DAY).toISOString().slice(0, 10)
}
export function dateRange(fromDate: string, throughDate: string): Period | null {
  const next = addDays(throughDate, 1)
  if (!next || !addDays(fromDate, 0) || next <= fromDate || Date.parse(next) - Date.parse(fromDate) > 366 * DAY) return null
  const from = tehranInstant(fromDate + 'T00:00')
  const to = tehranInstant(next + 'T00:00')
  return from && to ? { from, to } : null
}
export function currentMonth(now = new Date()) {
  const p = parts(now)
  const last = new Date(Date.UTC(Number(p.year), Number(p.month), 0)).toISOString().slice(0, 10)
  return { fromDate: `${p.year}-${p.month}-01`, throughDate: last }
}
export function financeDate(value: string, language: string, withTime = false) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language.startsWith('fa') ? 'fa-IR' : 'en-US', { timeZone: TEHRAN, dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}) }).format(date)
}
