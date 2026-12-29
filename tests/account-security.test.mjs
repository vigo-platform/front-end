import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { errorTranslationKey } from '../src/shared/api/error-codes.ts'

const calls = []
let response
let failure
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../../../shared/api/client' && context.parentURL?.endsWith('/user.service.ts')) {
      return { url: 'test:account-security-http', shortCircuit: true }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url === 'test:account-security-http') return {
      format: 'module', shortCircuit: true,
      source: `export class ApiError extends Error { constructor(message, code, status, data) { super(message ?? code); Object.assign(this, { code, status, data }) } }
      export const apiRequest = (...args) => globalThis.__accountSecurityRequest(...args)`,
    }
    return next(url, context)
  },
})
globalThis.__accountSecurityRequest = async (path, options) => {
  calls.push({ path, options })
  if (failure) throw failure
  return response
}
const { userService, normalizeUserProfile } = await import('../src/features/athlete-workouts/services/user.service.ts')
hooks.deregister()
beforeEach(() => { calls.length = 0; failure = null; response = null })

const auth = { Authorization: 'Bearer access-token' }

test('current two-factor status is loaded from a fresh authenticated user profile', async () => {
  for (const enabled of [true, false]) {
    response = { success: true, data: { userId: 5, role: 'COACH', twoFactorEnabled: enabled } }
    assert.equal((await userService.getMe('access-token')).twoFactorEnabled, enabled)
  }
  assert.deepEqual(calls[0], { path: '/api/v1/users/me', options: { method: 'GET', cache: 'no-store', headers: auth } })
})

test('missing or malformed status is unknown, not disabled', () => {
  for (const data of [{}, { twoFactorEnabled: 'false' }, { twoFactorEnabled: 0 }, { twoFactorEnabled: null }]) {
    assert.equal(normalizeUserProfile(data).twoFactorEnabled, undefined)
  }
  assert.equal(normalizeUserProfile({ two_factor_enabled: false }).twoFactorEnabled, false)
})

test('enable and disable send authenticated PUT requests with no request body', async () => {
  for (const enabled of [true, false]) {
    response = { success: true, data: { twoFactorEnabled: enabled } }
    assert.equal(await userService.setTwoFactorEnabled('access-token', enabled), enabled)
  }
  assert.deepEqual(calls, ['enable', 'disable'].map(action => ({
    path: `/api/v1/users/me/2fa/${action}`, options: { method: 'PUT', headers: auth },
  })))
})

test('mutation validates success and returns the authoritative server status', async () => {
  response = { success: true, data: { twoFactorEnabled: false } }
  assert.equal(await userService.setTwoFactorEnabled('access-token', true), false)
  for (const invalid of [null, { success: false, data: { twoFactorEnabled: true } }, { success: true }, { success: true, data: { twoFactorEnabled: 'true' } }]) {
    response = invalid
    await assert.rejects(userService.setTwoFactorEnabled('access-token', true), { code: 'INVALID_2FA_RESPONSE' })
  }
})

test('verified email rejection propagates and has localized copy', async () => {
  failure = Object.assign(new Error('Verification required'), { code: 'VERIFIED_EMAIL_REQUIRED', status: 409 })
  await assert.rejects(userService.setTwoFactorEnabled('access-token', true), { code: 'VERIFIED_EMAIL_REQUIRED', status: 409 })
  assert.equal(errorTranslationKey('VERIFIED_EMAIL_REQUIRED', 409, 'errors.action'), 'errors.verifiedEmailRequired')
  const translations = readFileSync(new URL('../src/i18n.ts', import.meta.url), 'utf8')
  assert.equal([...translations.matchAll(/"verifiedEmailRequired":/g)].length, 2)
})

test('both role-specific settings pages render the same security control', () => {
  for (const path of ['../src/features/coaches/pages/CoachWorkspacePage.tsx', '../src/features/athlete-workouts/pages/AthleteDashboardPage.tsx']) {
    assert.match(readFileSync(new URL(path, import.meta.url), 'utf8'), /<AccountSecuritySettings preview=/)
  }
  const card = readFileSync(new URL('../src/features/auth/components/AccountSecuritySettings.tsx', import.meta.url), 'utf8')
  assert.match(card, /user\.role !== 'COACH' && user\.role !== 'ATHLETE'/)
  assert.match(card, /role="switch" aria-checked=\{enabled\}/)
  assert.match(card, /inFlight\.current/)
})
