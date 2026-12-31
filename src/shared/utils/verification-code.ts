export const OTP_LENGTH = 6

export function toAsciiDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15))
}

const latinKeys = Object.fromEntries(
  Array.from('ضصثقفغعهخحجچشسیبلاتنمکگظطزرذدپو').map((letter, i) => [letter, "qwertyuiop[]asdfghjkl;'zxcvbnm,"[i]])
)

/** Only for fields that require Latin characters, never passwords or free text. */
export function toLatinKeyboard(value: string) {
  return toAsciiDigits(value).replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[؀-ۿ]/g, char => latinKeys[char] ?? char)
}

export function isCompleteOtp(value: string) {
  return /^[0-9]{6}$/.test(value)
}

export function normalizeCode(raw: string, length = OTP_LENGTH, alphanumeric = false) {
  const ascii = alphanumeric ? toLatinKeyboard(raw) : toAsciiDigits(raw)
  return (alphanumeric ? ascii.replace(/[^a-z0-9]/gi, '').toUpperCase() : ascii.replace(/[^0-9]/g, '')).slice(0, length)
}

export function codeEdit(raw: string, selection: number, inputType: string | undefined, length = OTP_LENGTH, alphanumeric = false) {
  const value = normalizeCode(raw, length, alphanumeric)
  let caret = normalizeCode(raw.slice(0, selection), length, alphanumeric).length
  if (inputType === 'deleteContentForward') caret = Math.max(0, caret - 1)
  return { value, caret: Math.min(caret, value.length) }
}

export function pasteCode(value: string, pastedText: string, start: number, end: number, length = OTP_LENGTH, alphanumeric = false) {
  const pasted = normalizeCode(pastedText, length, alphanumeric)
  if (!pasted) return { value, caret: start }
  if (pasted.length === length) return { value: pasted, caret: length }
  const next = normalizeCode(value.slice(0, start) + pasted + value.slice(end), length, alphanumeric)
  return { value: next, caret: Math.min(start + pasted.length, next.length) }
}

export function shouldCompleteCode(previous: string, next: string, length = OTP_LENGTH) {
  return previous !== next && next.length === length
}
