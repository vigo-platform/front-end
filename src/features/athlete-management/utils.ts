export const control = 'min-h-11 w-full min-w-0 rounded-xl border border-border-default bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-muted'
export const dateText = (value: string, lang: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat(lang.startsWith('fa') ? 'fa-IR-u-ca-persian' : 'en-US', { dateStyle: 'medium' }).format(new Date(value)) : '—'
export const asciiDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15))
