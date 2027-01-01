import type { TFunction } from 'i18next'
import { ApiError } from './client'
import { authValidationErrorKey, errorTranslationKey, retryAfterSeconds } from './error-codes'

/** Localized keys only; never return raw server diagnostics or infer hidden account state. */
export function getUserErrorKey(error: unknown, fallbackKey: string): string {
  if (error instanceof ApiError) {
    return (error.code === 'INVALID_REQUEST' ? authValidationErrorKey(error.data) : null) ?? errorTranslationKey(error.code, error.status, fallbackKey)
  }
  if (error instanceof Error && error.name === 'TimeoutError') return 'errors.requestTimeout'
  if (error instanceof TypeError) return 'errors.connection'
  return fallbackKey
}

export function getUserErrorMessage(error: unknown, t: TFunction, fallbackKey: string, includeRetry = true): string {
  const key = getUserErrorKey(error, fallbackKey)
  const seconds = error instanceof ApiError ? retryAfterSeconds(error) : 0
  return includeRetry && seconds > 0 ? `${t(key)} ${t('errors.retryAfter', { seconds })}` : t(key)
}
