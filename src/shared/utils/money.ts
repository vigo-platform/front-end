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
