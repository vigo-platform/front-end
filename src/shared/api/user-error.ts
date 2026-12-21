import type { TFunction } from 'i18next'
import { ApiError } from './client'
import { authValidationErrorKey, errorTranslationKey, retryAfterSeconds } from './error-codes'

/** Localized messages only; never render raw server diagnostics or infer hidden account state. */
export function getUserErrorMessage(error: unknown, t: TFunction, fallbackKey: string, includeRetry = true): string {
  if (error instanceof ApiError) {
    const key = (error.code === 'INVALID_REQUEST' ? authValidationErrorKey(error.data) : null) ?? errorTranslationKey(error.code, error.status, fallbackKey)
    const seconds = retryAfterSeconds(error)
    return includeRetry && seconds > 0 ? `${t(key)} ${t('errors.retryAfter', { seconds })}` : t(key)
  }
  if (error instanceof TypeError) return t('errors.connection')
  return t(fallbackKey)
}
