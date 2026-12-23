type I18nLike = {
  resolvedLanguage?: string
  language?: string
  dir?: (lng?: string) => string
}

export type AppLanguage = 'fa' | 'en'

/**
 * Resolve the active UI language without relying solely on i18next's
 * `resolvedLanguage`, which stays undefined when a language has no loaded
 * translation bundle (for example in tests or during early boot).
 */
export function getAppLanguage(i18n?: I18nLike | null): AppLanguage {
  const code = (i18n?.resolvedLanguage || i18n?.language || '').toLowerCase()
  if (code.startsWith('fa')) return 'fa'
  if (code) return 'en'
  return i18n?.dir?.() === 'rtl' ? 'fa' : 'en'
}

export function isPersianLanguage(i18n?: I18nLike | null): boolean {
  return getAppLanguage(i18n) === 'fa'
}
