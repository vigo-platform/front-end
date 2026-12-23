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

test('incremental publication sends only changed services and accepts the cumulative published list', async () => {
  const changed = [{ service: 'NUTRITION', file_id: fileId }]
  const assigned = { subscription_id: 301, files: changed, file_id: null, program_revision: 3, delivery_status: 'WAITING_FOR_PROGRAM', program_assigned_at: null }
  response = success(assigned)
  assert.deepEqual(await subscriptionFilesService.assignProgram('coach-token', 301, changed, 2), assigned)
  assert.deepEqual(calls[0], { url: '/api/v1/coaches/me/subscriptions/301/program', options: { ...auth, method: 'PUT', body: { files: changed, expected_revision: 2 } } })
  const cumulative = { ...assigned, files: [{ service: 'WORKOUT', file_id: crypto.randomUUID() }, ...changed], delivery_status: 'DELIVERED', program_assigned_at: new Date().toISOString() }
  response = success(cumulative)
  assert.deepEqual(await subscriptionFilesService.assignProgram('coach-token', 301, changed, 3), cumulative)
  response = success({ ...assigned, subscription_id: 302 })
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token', 301, changed, 2), { code: 'INVALID_FILE_RESPONSE' })
  response = success({ ...assigned, files: [{ service: 'WORKOUT', file_id: fileId }] })
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token', 301, changed, 2), { code: 'INVALID_FILE_RESPONSE' })
  response = success({ ...assigned, delivery_status: 'UPDATED' })
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token', 301, changed, 2), { code: 'INVALID_FILE_RESPONSE' })
  response = success({ ...assigned, delivery_status: 'DELIVERED', program_assigned_at: null })
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token', 301, changed, 2), { code: 'INVALID_FILE_RESPONSE' })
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
  assert.deepEqual(calls[0], { url: '/api/v1/coaches/plans/42/file', options: { ...auth, method: 'PUT', body: { file_id: fileId } } })
  response = success({ plan_id: 42, url: 'https://storage.example.test/doc', expires_at: new Date(Date.now() + 600000).toISOString() })
  await subscriptionFilesService.getPlanDownload('athlete-token', 42)
  assert.equal(calls[1].url, '/api/v1/coaches/plans/42/file/download-url')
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

test('shared upload posts only the file, replacement checks plan identity, detach is conditional', async () => {
  const file = new File(['guide'], 'guide.txt')
  response = success({ plan_id: 42, file_id: fileId })
  await subscriptionFilesService.uploadPlan('coach-token', 42, file)
  assert.equal(calls[0].url, '/api/v1/coaches/plans/42/file')
  assert.equal(calls[0].options.method, 'POST')
  assert.deepEqual([...calls[0].options.body.keys()], ['file'])
  assert.deepEqual(calls[0].options.headers, auth.headers)
  await assert.rejects(subscriptionFilesService.uploadPlan('coach-token', 41, file), { code: 'INVALID_FILE_RESPONSE' })
  await subscriptionFilesService.detachPlan('coach-token', 42, fileId)
  assert.equal(calls[2].url, '/api/v1/coaches/plans/42/file?file_id=' + fileId)
  assert.equal(calls[2].options.method,'DELETE')
})

test('service uploads bind to a service and publication sends the selected services', async () => {
  const files = [{service:'WORKOUT', file_id:fileId}, {service:'NUTRITION', file_id:crypto.randomUUID()}]
  response = success(files[0])
  const file = new File(['test'], 'workout.txt')
  await subscriptionFilesService.uploadProgram('coach-token',301,file,'WORKOUT')
  assert.equal(calls[0].options.headers['X-Program-Service'],'WORKOUT')
  await assert.rejects(subscriptionFilesService.uploadProgram('coach-token',301,file,'NUTRITION'),{code:'INVALID_FILE_RESPONSE'})
  response = success({files,subscription_id:301,file_id:null,delivery_status:'DELIVERED',program_revision:3,program_assigned_at:new Date().toISOString()})
  await subscriptionFilesService.assignProgram('coach-token',301,files,2)
  assert.deepEqual(calls[2].options.body,{files,expected_revision:2})
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token',301,[files[0],files[0]],2))
  assert.equal(calls.length,3)
  response = success({ ...response.data,files:[files[0]] })
  await assert.rejects(subscriptionFilesService.assignProgram('coach-token',301,files,2))
})

test('catalog covers later pages, draft removal and preview stay within the same subscription', async () => {
  response = url=>success({content:[{file_id:url.includes('page=0')?'first':fileId}],totalPages:2})
  const list=await subscriptionFilesService.catalog('coach-token',301)
  assert.equal(list[1].file_id,fileId)
  response=success({file_id:fileId,url:'https://example.test/a',expires_at:new Date(Date.now()+60000).toISOString()})
  await subscriptionFilesService.preview('coach-token',301,fileId)
  await subscriptionFilesService.discard('coach-token',301,fileId)
  assert.equal(calls[2].url,'/api/v1/coaches/me/subscriptions/301/program-files/'+fileId+'/download-url')
  assert.equal(calls[3].options.method,'DELETE')
  assert.equal(calls[3].url,'/api/v1/coaches/me/subscriptions/301/program-files/'+fileId)
})

test('athlete downloads only the requested service', async () => {
  response=success({subscription_id:301,program_revision:2,service:'NUTRITION',url:'https://example.test/a',expires_at:new Date(Date.now()+60000).toISOString()})
  await subscriptionFilesService.getProgramDownload('athlete',301,'NUTRITION')
  assert.equal(calls[0].url,'/api/v1/users/me/subscriptions/301/program/download-url?service=NUTRITION')
  await assert.rejects(subscriptionFilesService.getProgramDownload('athlete',301,'WORKOUT'),{code:'INVALID_FILE_RESPONSE'})
})

test('manual enrollment uses the roster ID, edit and cancellation use the subscription ID',async()=>{
  const body={planId:12,assessmentRequired:true,idempotencyKey:crypto.randomUUID(),amount:0}
  response=success({subscription_id:301,athlete_id:null,roster_athlete_id:56})
  await coachSubscriptionService.enroll('coach-token',56,body)
  assert.equal(calls[0].url,'/api/v1/coaches/me/athletes/56/subscriptions')
  assert.deepEqual(calls[0].options.body,body)
  await coachSubscriptionService.detail('coach-token',301)
  await coachSubscriptionService.update('coach-token',301,{description:''})
  await coachSubscriptionService.update('coach-token',301,null)
  assert.deepEqual(calls.slice(1).map(c=>c.options.method??'GET'),['GET','PATCH','PATCH'])
  assert.equal(calls[3].url,'/api/v1/coaches/me/subscriptions/301/cancel')
  response=success(null)
  assert.equal(await coachSubscriptionService.latest('coach-token',56),null)
  assert.equal(calls[4].url,'/api/v1/coaches/me/athletes/56/programs/latest')
  assert.equal(calls[4].options.cache,'no-store')
})
