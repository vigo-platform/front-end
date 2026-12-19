import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { isLiveSubscription } from '../src/features/coaches/utils/subscription-access.ts'

const calls = []
let response
globalThis.__fileTestRequest = (url, options) => {
  calls.push({ url, options })
  return Promise.resolve(typeof response === 'function' ? response(url) : response)
}
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../../../shared/api/client' && /(?:subscription-files|coach|subscription)\.service\.ts$/.test(context.parentURL ?? ''))
      return { url: 'test:file-http', shortCircuit: true }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url === 'test:file-http') return { format: 'module', shortCircuit: true, source: `
      export class ApiError extends Error {
        constructor(message, code, status, data) { super(message ?? code); Object.assign(this, { code, status, data }) }
      }
      export const apiRequest = (url, options) => globalThis.__fileTestRequest(url, options)
    ` }
    return next(url, context)
  },
})
const { subscriptionFilesService, MAX_PROGRAM_BYTES } = await import('../src/features/storage/services/subscription-files.service.ts')
const { coachService } = await import('../src/features/coaches/services/coach.service.ts')
const { coachSubscriptionService } = await import('../src/features/coaches/services/subscription.service.ts')
hooks.deregister()

const success = data => ({ success: true, data })
const fileId = '7d1c0b1e-0000-4000-8000-000000000001'
const auth = { headers: { Authorization: 'Bearer coach-token' }, cache: 'no-store' }
beforeEach(() => { calls.length = 0 })

test('upload uses multipart and the selected subscription, not a plan or athlete ID', async () => {
  response = success({ file_id: fileId })
  const file = new File(['test content'], 'program.txt', { type: 'text/plain' })
  assert.deepEqual(await subscriptionFilesService.uploadProgram('coach-token', 301, file), { file_id: fileId })
  assert.equal(calls[0].url, '/api/v1/coaches/me/subscriptions/301/program-files')
  assert.deepEqual(calls[0].options.headers, auth.headers)
  assert.equal(calls[0].options.method, 'POST')
  assert.ok(calls[0].options.body instanceof FormData)
  assert.equal(calls[0].options.body.get('file').name, file.name)
  assert.equal(await calls[0].options.body.get('file').text(), 'test content')
})

test('empty / oversized upload does not call backend', async () => {
  for (const file of [new File([], 'empty.pdf'), new File([new Uint8Array(MAX_PROGRAM_BYTES + 1)], 'big.pdf')])
    await assert.rejects(subscriptionFilesService.uploadProgram('coach-token', 301, file), { code: 'INVALID_PROGRAM_SIZE' })
  assert.equal(calls.length, 0)
})

test('assignment sends expected revision and checks identity and delivered result', async () => {
  const assigned = { subscription_id: 301, file_id: fileId, program_revision: 3, delivery_status: 'DELIVERED', program_assigned_at: new Date().toISOString() }
  response = success(assigned)
  assert.deepEqual(await subscriptionFilesService.assignProgram('coach-token', 301, fileId, 2), assigned)
  assert.deepEqual(calls[0], { url: '/api/v1/coaches/me/subscriptions/301/program', options: { ...auth, method: 'PUT', body: { file_id: fileId, expected_revision: 2 } } })
  response = success({ ...assigned, subscription_id: 302 })
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token', 301, fileId, 2), { code: 'INVALID_FILE_RESPONSE' })
})

test('download requests a fresh private link for the exact subscription', async () => {
  const link = { subscription_id: 301, program_revision: 3, url: 'https://storage.example.test/file?signature=test', expires_at: new Date(Date.now() + 600000).toISOString() }
  response = success(link)
  assert.deepEqual(await subscriptionFilesService.getProgramDownload('athlete-token', 301), link)
  assert.equal(calls[0].url, '/api/v1/users/me/subscriptions/301/program/download-url')
  assert.deepEqual(calls[0].options, { headers: { Authorization: 'Bearer athlete-token' }, cache: 'no-store' })
  for (const invalid of [{ ...link, url: 'javascript:alert(1)' }, { ...link, subscription_id: 302 }, { ...link, expires_at: '2000-01-01' }]) {
    response = success(invalid)
    await assert.rejects(subscriptionFilesService.getProgramDownload('athlete-token', 301), { code: 'INVALID_FILE_RESPONSE' })
  }
})

test('shared plan document uses separate plan endpoint and snake case attachment body', async () => {
  response = success({ plan_id: 42, file_id: fileId })
  await subscriptionFilesService.attachPlanFile('coach-token', 42, fileId)
  assert.deepEqual(calls[0], { url: '/api/v1/plans/42/file', options: { ...auth, method: 'PUT', body: { file_id: fileId } } })
  response = success({ plan_id: 42, url: 'https://storage.example.test/doc', expires_at: new Date(Date.now() + 600000).toISOString() })
  await subscriptionFilesService.getPlanDownload('athlete-token', 42)
  assert.equal(calls[1].url, '/api/v1/plans/42/file/download-url')
})

test('public card prefers profile_image_url over legacy avatarUrl, using coach ID dynamically', async () => {
  const image = 'https://cdn.example.test/public/coach.png'
  response = success({ coachId: 2, displayName: 'Coach', avatarUrl: null, profile_image_url: image, plans: [] })
  assert.equal((await coachService.getProfile('2')).avatar_url, image)
  assert.equal(calls[0].url, '/api/v1/coaches/2/card')
  response = success({ coachId: 7, profile_image_url: null, avatarUrl: '/legacy.png' })
  assert.equal((await coachService.getProfile('7')).avatar_url, '/legacy.png')
})

test('coach subscriptions are not truncated at page one; expired and future subscriptions cannot receive a program', async () => {
  response = url => success({ content: [{ subscription_id: url.includes('page=0') ? 301 : 302 }], totalPages: 2 })
  assert.deepEqual((await coachSubscriptionService.getAllMySubscriptions('coach-token')).map(item => item.subscription_id), [301, 302])
  const active = { subscription_status: 'ACTIVE', starts_at: new Date(Date.now() - 600000).toISOString(), ends_at: new Date(Date.now() + 600000).toISOString() }
  assert.equal(isLiveSubscription(active), true)
  assert.equal(isLiveSubscription({ ...active, subscription_status: 'CANCELLED' }), false)
  assert.equal(isLiveSubscription({ ...active, ends_at: '2000-01-01' }), false)
  assert.equal(isLiveSubscription({ ...active, starts_at: '2099-01-01' }), false)
})

test('existing public profile images are linked by UUID and certificates use the authorized route', async () => {
  response = success({ coach_id: 2, profile_image_file_id: fileId })
  await coachService.linkMyProfileImage('coach-token', fileId)
  assert.equal(calls[0].url, '/api/v1/coaches/me/profile-image')
  assert.deepEqual(calls[0].options.body, { file_id: fileId })
  response = success({ file_id: fileId, url: 'https://storage.example.test/cert', expires_at: new Date(Date.now() + 600000).toISOString() })
  await subscriptionFilesService.getCertificateDownload('coach-token', fileId)
  assert.equal(calls[1].url, `/api/v1/coaches/me/certificates/${fileId}/download-url`)
})
