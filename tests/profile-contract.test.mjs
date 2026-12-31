import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { userService } = await server.ssrLoadModule('/src/features/athlete-workouts/services/user.service.ts')
const { coachService } = await server.ssrLoadModule('/src/features/coaches/services/coach.service.ts')
const { sessionRecovery } = await server.ssrLoadModule('/src/shared/api/session-recovery.ts')
const { apiRequest, apiDownload } = await server.ssrLoadModule('/src/shared/api/client.ts')

test('user profile PUT matches the backend request DTO and normalizes its response', async () => {
  const previous = globalThis.fetch
  try {
    globalThis.fetch = async (url, init) => {
      assert.match(url, /\/api\/v1\/users\/me$/)
      assert.equal(init.method, 'PUT')
      assert.deepEqual(JSON.parse(init.body), { displayName: 'Synthetic User', avatarUrl: null, birthDate: '1995-01-01', gender: 'MALE' })
      return Response.json({ success: true, data: { userId: 2, displayName: 'Synthetic User', birthDate: '1995-01-01', avatarUrl: null, gender: 'MALE', role: 'COACH', twoFactorEnabled: false } })
    }
    const result = await userService.updateMe('test-token', { display_name: 'Synthetic User', avatar_url: null, birth_date: '1995-01-01', gender: 'MALE' })
    assert.equal(result.display_name, 'Synthetic User')
    assert.equal(result.birth_date, '1995-01-01')
    assert.equal(result.user_id, '2')
  } finally { globalThis.fetch = previous }
})

test('coach profile PUT uses camelCase and preserves unedited professional fields', async () => {
  const previous = globalThis.fetch
  const data = { display_name: 'Coach', bio: 'A professional coaching biography.', specialties: ['Strength'], experience_years: 3, instagram_handle: null, certifications: [{ title: 'Certificate', year: 2020 }], result_image_urls: ['https://example.com/image.jpg'] }
  try {
    globalThis.fetch = async (url, init) => {
      assert.match(url, /\/api\/v1\/coaches\/me$/)
      assert.equal(init.method, 'PUT')
      assert.deepEqual(JSON.parse(init.body), { displayName: data.display_name, bio: data.bio, specialties: data.specialties, experienceYears: 3, certifications: data.certifications, instagramHandle: null, resultImageUrls: data.result_image_urls })
      return Response.json({ success: true, data: { coachId: 2, displayName: data.display_name, bio: data.bio, specialties: data.specialties, experienceYears: 3 } })
    }
    assert.equal((await coachService.updateMyProfile('test-token', data)).display_name, 'Coach')
  } finally { globalThis.fetch = previous }
})

test('JSON requests and protected downloads retry against the rotated bearer token', async () => {
  const previous = globalThis.fetch
  let refreshes = 0
  sessionRecovery.start({ accessToken: 'old', refreshToken: 'refresh' }, async () => { refreshes++; return { accessToken: 'new', refreshToken: 'new-refresh' } }, () => {})
  try {
    globalThis.fetch = async (url, init) => {
      if (init.headers.get('Authorization') === 'Bearer old') return Response.json({ success: false }, { status: 401 })
      assert.equal(init.headers.get('Authorization'), 'Bearer new')
      if (url.endsWith('/download')) return new Response('file')
      assert.equal(init.method, 'PUT')
      assert.deepEqual(JSON.parse(init.body), { test: true })
      return Response.json({ success: true, data: 'saved' })
    }
    const [json, file] = await Promise.all([
      apiRequest('/test', { method: 'PUT', headers: { Authorization: 'Bearer old' }, body: { test: true } }),
      apiDownload('/download', { headers: { Authorization: 'Bearer old' } }),
    ])
    assert.equal(json.data, 'saved')
    assert.equal(await file.text(), 'file')
    assert.equal(refreshes, 1)
  } finally { sessionRecovery.clear(); globalThis.fetch = previous }
})

test('multipart recovery reuses its progress identity and reports only the confirmed upload result', async () => {
  const previousWindow = globalThis.window
  const previousXHR = globalThis.XMLHttpRequest
  const progress = [], attempts = []
  globalThis.window = new EventTarget()
  globalThis.XMLHttpRequest = class {
    upload = {}
    headers = {}
    open() {}
    setRequestHeader(key, value) { this.headers[key] = value }
    getResponseHeader() { return null }
    send() {
      attempts.push(this.headers.authorization)
      queueMicrotask(() => {
        this.upload.onload?.()
        this.status = this.headers.authorization === 'Bearer old' ? 401 : 201
        this.response = { success: this.status === 201, data: 'file' }
        this.onload()
        this.onloadend()
      })
    }
  }
  sessionRecovery.start({ accessToken: 'old', refreshToken: 'refresh' }, async () => ({ accessToken: 'new', refreshToken: 'new-refresh' }), () => {})
  try {
    const body = new FormData()
    body.append('file', new File(['sample'], 'photo.png'))
    const result = await apiRequest('/upload', { method: 'POST', body, headers: { Authorization: 'Bearer old' }, onUploadProgress: item => progress.push(item) })
    assert.deepEqual(attempts, ['Bearer old', 'Bearer new'])
    assert.equal(result.data, 'file')
    assert.equal(new Set(progress.map(item => item.id)).size, 1)
    assert.equal(progress.some(item => item.state === 'failed'), false)
    assert.equal(progress.at(-1).state, 'done')
  } finally { sessionRecovery.clear(); globalThis.window = previousWindow; globalThis.XMLHttpRequest = previousXHR }
})

test('basic profile matches the three-field request when no avatar is supplied', async () => {
  const previous = globalThis.fetch
  const body = { displayName: 'Synthetic User', birthDate: '1995-01-01', gender: 'MALE' }
  try {
    globalThis.fetch = async (url, init) => {
      assert.match(url, /\/api\/v1\/users\/me$/)
      assert.deepEqual(JSON.parse(init.body), body)
      return Response.json({ success: true, data: { ...body, userId: 2, role: 'COACH', avatarUrl: null } })
    }
    const result = await userService.updateMe('mock', { display_name: body.displayName, birth_date: body.birthDate, gender: body.gender })
    assert.equal(result.display_name, body.displayName)
    assert.equal(result.avatar_url, null)
  } finally { globalThis.fetch = previous }
})
