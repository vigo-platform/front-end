/** Public, localized error codes. Never infer account state from a generic 401. */
const errorKeys: Readonly<Record<string, string>> = {
  INVALID_OTP: 'errors.invalidOtp',
  INVALID_CREDENTIALS: 'errors.invalidCredentials',
  SESSION_EXPIRED: 'errors.sessionExpired',
  INVALID_REFRESH_TOKEN: 'errors.sessionExpired',
  LOGIN_TEMPORARILY_LOCKED: 'errors.loginLocked',
  ACCOUNT_LOCKED: 'errors.loginLocked',
  RATE_LIMITED: 'errors.rateLimit',
  OTP_COOLDOWN: 'errors.otpCooldown',
  INVALID_IDENTIFIER: 'errors.invalidIdentifier',
  INVALID_PASSWORD_LENGTH: 'errors.passwordLength',
  INVALID_PASSWORD_TOKEN: 'errors.passwordTokenExpired',
  INVALID_REGISTRATION_TOKEN: 'errors.registrationExpired',
  ACCOUNT_ALREADY_EXISTS: 'errors.accountExists',
  REGISTRATION_IN_PROGRESS: 'errors.registrationInProgress',
  PASSWORD_REUSED: 'errors.passwordReused',
  PASSWORD_UPDATE_CONFLICT: 'errors.passwordConflict',
  PASSWORD_UPDATE_OUTCOME_UNKNOWN: 'errors.passwordOutcomeUnknown',
  LOGIN_DISABLED: 'errors.loginDisabled',
  REGISTRATION_DISABLED: 'errors.registrationDisabled',
  OTP_CHANNEL_DISABLED: 'errors.otpChannelDisabled',
  OTP_DELIVERY_UNAVAILABLE: 'errors.otpDeliveryUnavailable',
  AUTH_SERVICE_UNAVAILABLE: 'errors.authUnavailable',
  ACCESS_DENIED: 'errors.forbidden',
  INVALID_INVITATION: 'errors.invalidInvitation',
  PROGRAM_KIND_NOT_IN_PLAN: 'errors.programKindNotInPlan',
  PROGRAM_DRAFT_CONFLICT: 'errors.programDraftConflict',
  PROGRAM_DRAFT_CHANGED: 'errors.programDraftChanged',
  PROGRAM_DRAFT_NOT_FOUND: 'errors.programDraftNotFound',
  PROGRAM_EMPTY: 'errors.programEmpty',
  PROGRAM_REVISION_CONFLICT: 'errors.programRevisionConflict',
  PROGRAM_NOT_ASSIGNED: 'errors.programNotAssigned',
  PROGRAM_SOURCE_NOT_FILE: 'errors.programSourceNotFile',
  PROGRAM_TOO_LARGE: 'errors.programTooLarge',
  ASSESSMENT_REVISION_MISMATCH: 'errors.assessmentRevisionMismatch',
  SUBSCRIPTION_NOT_ACTIVE: 'errors.subscriptionNotActive',
}

export function errorTranslationKey(code: string, status: number, fallback: string) {
  if (Object.hasOwn(errorKeys, code)) return errorKeys[code]
  if (status === 429) return 'errors.rateLimit'
  if (status === 423) return 'errors.loginLocked'
  if (status === 401) return fallback === 'errors.login' ? 'errors.invalidCredentials' : 'errors.unauthorized'
  if (status === 403) return 'errors.forbidden'
  if (status === 404) return 'errors.notFound'
  if (status === 400 || status === 422) return 'errors.invalidRequest'
  if (status >= 500) return 'errors.server'
  return fallback
}

export function retryAfterSeconds(error: unknown): number {
  if (!error || typeof error !== 'object') return 0
  const { data, retryAfterSeconds: header } = error as { data?: { retryAfterSeconds?: unknown }; retryAfterSeconds?: unknown }
  for (const value of [data?.retryAfterSeconds, header]) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.ceil(value)
  }
  return 0
}

export function parseRetryAfter(header: string | null, now = Date.now()): number {
  if (!header) return 0
  if (/^\d+$/.test(header.trim())) {
    const seconds = Number(header)
    return Number.isFinite(seconds) ? seconds : 0
  }
  const date = Date.parse(header)
  return Number.isFinite(date) ? Math.max(0, Math.ceil((date - now) / 1000)) : 0
}

/** The backend exposes field names; only recognized names are used, never its raw messages. */
export function authValidationErrorKey(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const errors = (data as { errors?: unknown }).errors
  if (!errors || typeof errors !== 'object' || Array.isArray(errors)) return null
  const fields = Object.keys(errors)
  if (fields.includes('registrationToken')) return 'errors.registrationExpired'
  if (fields.some(field => ['passwordChangeToken', 'passwordResetToken'].includes(field))) return 'errors.passwordTokenExpired'
  if (fields.some(field => ['mfaToken', 'otp'].includes(field))) return 'errors.invalidOtp'
  if (fields.some(field => ['identifier', 'email', 'phone'].includes(field))) return 'errors.invalidIdentifier'
  if (fields.some(field => ['password', 'newPassword', 'currentPassword'].includes(field))) return 'errors.invalidPasswordInput'
  if (fields.some(field => ['firstName', 'lastName'].includes(field))) return 'errors.invalidName'
  return null
}
