/**
 * Prices arrive in their original currency units. IRR is displayed in thousands
 * of toman (10,000 rial), with no rounding — even for large finance totals.
 * Non-IRR currencies retain their own denomination.
 */
export function formatPrice(amount: number | string | bigint | null | undefined, currency: string | null | undefined, language: string): string {
  if (amount == null) return '—'
  const fa = language.toLowerCase().startsWith('fa')
  const locale = fa ? 'fa-IR' : 'en-US'
  const code = currency?.trim().toUpperCase()
  const nf = new Intl.NumberFormat(locale)
  if (code === 'IRR') {
    if (typeof amount === 'number' && !Number.isSafeInteger(amount)) return '—'
    if (!/^\d+$/.test(String(amount))) return '—'
    const rial = BigInt(amount)
    const whole = nf.format(rial / 10_000n)
    const remainder = (rial % 10_000n).toString().padStart(4, '0').replace(/0+$/, '')
    const decimal = nf.formatToParts(1.1).find(part => part.type === 'decimal')?.value ?? '.'
    const fraction = remainder ? decimal + new Intl.NumberFormat(locale, {
      useGrouping: false, minimumIntegerDigits: remainder.length,
    }).format(Number(remainder)) : ''
    return whole + fraction + (fa ? ' هزار' : ' thousand')
  }
  // Foreign prices must never be treated as rials or stripped of the currency code.
  if (typeof amount === 'number' && (!Number.isFinite(amount) || amount < 0)) return '—'
  const raw = String(amount)
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return '—'
  const [whole, fraction] = raw.split('.')
  const decimal = nf.formatToParts(1.1).find(part => part.type === 'decimal')?.value ?? '.'
  const localFraction = fraction?.replace(/0+$/, '').replace(/\d/g, digit => nf.format(Number(digit)))
  const formatted = nf.format(BigInt(whole)) + (localFraction ? decimal + localFraction : '')
  return formatted + (code ? ' ' + code : '')
}

export function moneyDigits(value: string) {
  return value.replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/\D/g, '')
}

export function formatMoneyInput(value: string) {
  return moneyDigits(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function parseMoneyInput(value: string, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) >= minimum && Number(value) <= maximum
    ? Number(value) : null
}

export function editMoneyInput(previous: string, text: string, selection: number, inputType: string) {
  let raw = moneyDigits(text)
  let count = moneyDigits(text.slice(0, selection)).length
  // Deleting a grouping separator must delete an adjacent digit instead of restoring the comma indefinitely.
  if (raw === previous && text !== formatMoneyInput(previous)) {
    if (inputType === 'deleteContentBackward' && count > 0) {
      raw = raw.slice(0, count - 1) + raw.slice(count)
      count--
    } else if (inputType === 'deleteContentForward' && count < raw.length) {
      raw = raw.slice(0, count) + raw.slice(count + 1)
    }
  }
  const formatted = formatMoneyInput(raw)
  let caret = 0
  for (let seen = 0; caret < formatted.length && seen < count; caret++) {
    if (/\d/.test(formatted[caret])) seen++
  }
  return { raw, formatted, caret }
}

export function planDiscount(base: number, final: number) {
  return base > 0 && final >= 0 && final < base ? { amount: base - final, percent: Math.round((base - final) / base * 100) } : { amount: 0, percent: 0 }
}

/** Price changes must carry the reference price, because the API otherwise resets it. */
export function planPricePatch(initial: { price: number; compareAtPrice: number | null }, price: number, compareAtPrice: number): { price?: number; compareAtPrice?: number } {
  const previousBase = Math.max(initial.price, initial.compareAtPrice ?? initial.price)
  return {
    ...(price !== initial.price ? { price } : {}),
    ...(price !== initial.price || compareAtPrice !== previousBase ? { compareAtPrice } : {}),
  }
}
