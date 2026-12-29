import { ApiError } from '../../shared/api/client'

export function basicErrorKey(error: unknown, fallback: string) {
  if (error instanceof ApiError && ['BASIC_INFO_REQUIRED','BASIC_INFO_ATHLETE_ONLY','VALIDATION_FAILED','SUBSCRIPTION_CLOSED','FORBIDDEN','NOT_FOUND'].includes(error.code)) return 'basicInfo.errors.'+error.code
  return fallback
}

