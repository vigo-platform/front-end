export type CalendarSystem = 'jalali' | 'gregorian'

export type CalendarDate = {
  year: number
  month: number
  day: number
}

export const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const

export const PERSIAN_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const

const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
] as const

function div(a: number, b: number) {
  return Math.trunc(a / b)
}

function mod(a: number, b: number) {
  return a - Math.trunc(a / b) * b
}

function jalCal(jy: number) {
  const gy = jy + 621
  let leapJ = -14
  let jp: number = JALALI_BREAKS[0]
  let jump = 0
  let jm: number

  for (let i = 1; i < JALALI_BREAKS.length; i += 1) {
    jm = JALALI_BREAKS[i]
    jump = jm - jp
    if (jy < jm) break
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4)
    jp = jm
  }

  let n = jy - jp
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
  const march = 20 + leapJ - leapG

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33
  let leap = mod(mod(n + 1, 33) - 1, 4)
  if (leap === -1) leap = 4

  return { leap, gy, march }
}

function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
    + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
  return d
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
  const i = div(mod(j, 1461), 4) * 5 + 308
  const gd = div(mod(i, 153), 5) + 1
  const gm = mod(div(i, 153), 12) + 1
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6)
  return { gy, gm, gd }
}

function d2j(jdn: number): CalendarDate {
  const gy = d2g(jdn).gy
  let jy = gy - 621
  const r = jalCal(jy)
  const jdn1f = g2d(gy, 3, r.march)
  let k = jdn - jdn1f
  let jm: number
  let jd: number

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31)
      jd = mod(k, 31) + 1
      return { year: jy, month: jm, day: jd }
    }
    k -= 186
  } else {
    jy -= 1
    k += 179
    if (r.leap === 1) k += 1
  }

  jm = 7 + div(k, 30)
  jd = mod(k, 30) + 1
  return { year: jy, month: jm, day: jd }
}

export function isJalaliLeapYear(year: number) {
  return jalCal(year).leap === 0
}

export function jalaliMonthLength(year: number, month: number) {
  if (month <= 6) return 31
  if (month <= 11) return 30
  return isJalaliLeapYear(year) ? 30 : 29
}

export function gregorianToJalali(date: Date): CalendarDate {
  return d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()))
}

export function jalaliToGregorian(year: number, month: number, day: number): Date {
  const r = jalCal(year)
  const jdn = g2d(r.gy, 3, r.march) + (month - 1) * 31 - div(month, 7) * (month - 7) + day - 1
  const g = d2g(jdn)
  return new Date(g.gy, g.gm - 1, g.gd, 12, 0, 0, 0)
}

export function calendarParts(date: Date, system: CalendarSystem): CalendarDate {
  if (system === 'jalali') return gregorianToJalali(date)
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
}

export function calendarToGregorian(year: number, month: number, day: number, system: CalendarSystem): Date {
  if (system === 'jalali') return jalaliToGregorian(year, month, day)
  return new Date(year, month - 1, day, 12, 0, 0, 0)
}

export function calendarMonthLength(year: number, month: number, system: CalendarSystem) {
  if (system === 'jalali') return jalaliMonthLength(year, month)
  return new Date(year, month, 0).getDate()
}

export function calendarMonthStart(date: Date, system: CalendarSystem) {
  const parts = calendarParts(date, system)
  return calendarToGregorian(parts.year, parts.month, 1, system)
}

export function addCalendarMonths(date: Date, amount: number, system: CalendarSystem) {
  const parts = calendarParts(date, system)
  const total = parts.year * 12 + (parts.month - 1) + amount
  const year = Math.floor(total / 12)
  const month = mod(total, 12) + 1
  return calendarToGregorian(year, month, 1, system)
}

export function isSameCalendarDate(a: Date | null | undefined, b: Date | null | undefined) {
  if (!a || !b) return false
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
}
