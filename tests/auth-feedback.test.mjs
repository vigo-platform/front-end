import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { authValidationErrorKey, errorTranslationKey, parseRetryAfter, retryAfterSeconds } from '../src/shared/api/error-codes.ts'
import { passwordErrorKey, passwordRequirements } from '../src/features/auth/utils/password-policy.ts'

const fallback = 'errors.login'
const keys = {
  LOGIN_TEMPORARILY_LOCKED: 'loginLocked', OTP_COOLDOWN: 'otpCooldown', RATE_LIMITED: 'rateLimit',
  INVALID_OTP: 'invalidOtp', INVALID_CREDENTIALS: 'invalidCredentials', INVALID_IDENTIFIER: 'invalidIdentifier',
  INVALID_PASSWORD_LENGTH: 'passwordLength', INVALID_PASSWORD_TOKEN: 'passwordTokenExpired',
  INVALID_REGISTRATION_TOKEN: 'registrationExpired', ACCOUNT_ALREADY_EXISTS: 'accountExists',
  REGISTRATION_IN_PROGRESS: 'registrationInProgress', PASSWORD_REUSED: 'passwordReused',
  PASSWORD_UPDATE_CONFLICT: 'passwordConflict', PASSWORD_UPDATE_OUTCOME_UNKNOWN: 'passwordOutcomeUnknown',
  LOGIN_DISABLED: 'loginDisabled', REGISTRATION_DISABLED: 'registrationDisabled',
  OTP_CHANNEL_DISABLED: 'otpChannelDisabled', OTP_DELIVERY_UNAVAILABLE: 'otpDeliveryUnavailable',
  AUTH_SERVICE_UNAVAILABLE: 'authUnavailable', INVALID_INVITATION: 'invalidInvitation',
}

test('Auth service codes take precedence over generic status errors and have Persian and English copy', () => {
  const translations = readFileSync(new URL('../src/i18n.ts', import.meta.url), 'utf8')
  for (const [code, key] of Object.entries(keys)) {
    assert.equal(errorTranslationKey(code, 503, fallback), `errors.${key}`, code)
    assert.equal([...translations.matchAll(new RegExp(`"${key}":`, 'g'))].length, 2, key)
  }
  assert.equal(errorTranslationKey('UNKNOWN', 429, fallback), 'errors.rateLimit')
  assert.equal(errorTranslationKey('UNKNOWN', 401, fallback), 'errors.invalidCredentials')
  assert.equal(errorTranslationKey('constructor', 500, fallback), 'errors.server')
})

test('retry delays use the server response, including Retry-After header fallback', () => {
  assert.equal(retryAfterSeconds({ data: { retryAfterSeconds: 73 }, retryAfterSeconds: 60 }), 73)
  assert.equal(retryAfterSeconds({ data: null, retryAfterSeconds: 60 }), 60)
  assert.equal(retryAfterSeconds({ data: { retryAfterSeconds: 0 } }), 0)
  assert.equal(retryAfterSeconds({ data: { retryAfterSeconds: Infinity } }), 0)
  assert.equal(retryAfterSeconds({ data: { retryAfterSeconds: -50 } }), 0)
  assert.equal(parseRetryAfter('45'), 45)
  assert.equal(parseRetryAfter('invalid'), 0)
  assert.equal(parseRetryAfter('Sun, 20 Dec 2026 10:00:30 GMT', Date.parse('2026-12-20T10:00:00Z')), 30)
})

test('password checks follow Auth policy rather than an unrelated English-character pattern', () => {
  assert.equal(passwordErrorKey('password'), null)
  assert.equal(passwordErrorKey('رمزعبورویگو'), null)
  assert.equal(passwordErrorKey('        '), 'errors.passwordTooShort')
  assert.equal(passwordErrorKey('1234567'), 'errors.passwordTooShort')
  assert.equal(passwordErrorKey('a'.repeat(72)), null)
  assert.equal(passwordErrorKey('a'.repeat(73)), 'errors.passwordLength')
  assert.equal(passwordErrorKey('آ'.repeat(37)), 'errors.passwordLength')
  assert.deepEqual(passwordRequirements('abc'), { min: false, max: true })
})

test('first paint defaults to Persian RTL and light even on a dark operating system; saved preferences win', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html lang="fa" dir="rtl">/)
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  function boot(preferences) {
    const root = { lang: 'fa', dir: 'rtl', dataset: {}, style: {} }
    runInNewContext(script, {
      document: { documentElement: root },
      localStorage: { getItem: key => preferences[key] ?? null },
      window: { matchMedia: () => ({ matches: true }) },
    })
    return root
  }
  assert.equal(boot({}).dataset.theme, 'light')
  assert.equal(boot({}).dataset.themePreference, 'light')
  assert.equal(boot({}).dir, 'rtl')
  assert.equal(boot({ 'vigo-theme': 'system' }).dataset.theme, 'dark')
  assert.equal(boot({ 'vigo-theme': 'dark', 'vigo-language': 'en' }).dir, 'ltr')
  assert.equal(boot({ 'vigo-theme': 'dark' }).dataset.theme, 'dark')
})


test('recognized validation fields produce safe messages without displaying arbitrary server text', () => {
  assert.equal(authValidationErrorKey({ errors: { email: 'raw backend string' } }), 'errors.invalidIdentifier')
  assert.equal(authValidationErrorKey({ errors: { newPassword: 'raw backend string' } }), 'errors.invalidPasswordInput')
  assert.equal(authValidationErrorKey({ errors: { registrationToken: 'raw token details' } }), 'errors.registrationExpired')
  assert.equal(authValidationErrorKey({ errors: { unknownField: 'raw backend string' } }), null)
  assert.equal(authValidationErrorKey(null), null)
})
