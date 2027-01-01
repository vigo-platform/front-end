import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { withDeadline } from '../src/shared/api/deadline.ts'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { apiRequest } = await server.ssrLoadModule('/src/shared/api/client.ts')
const { sessionRecovery } = await server.ssrLoadModule('/src/shared/api/session-recovery.ts')
const { getUserErrorKey } = await server.ssrLoadModule('/src/shared/api/user-error.ts')
const { coachService } = await server.ssrLoadModule('/src/features/coaches/services/coach.service.ts')

test('deadline aborts hanging work and exposes a translated timeout error', async () => {
  let signal
  await assert.rejects(withDeadline(next => { signal = next; return new Promise(() => {}) }, 10), error => {
    assert.equal(error.name, 'TimeoutError')
    assert.equal(getUserErrorKey(error, 'errors.login'), 'errors.requestTimeout')
    return true
  })
  assert.equal(signal.aborted, true)
  assert.equal(await withDeadline(async () => 'ok', 10), 'ok')
})

test('a JSON request is cancelled while waiting for headers or the response body', async () => {
  const originalFetch = globalThis.fetch
  try {
    for (const phase of ['headers', 'body']) {
      let actualSignal
      globalThis.fetch = (_, options) => {
        actualSignal = options.signal
        return phase === 'headers' ? new Promise(() => {}) : Promise.resolve({ status: 200, ok: true, json: () => new Promise(() => {}) })
      }
      await assert.rejects(withDeadline(signal => apiRequest('/test', { signal }), 10), { name: 'TimeoutError' })
      assert.equal(actualSignal.aborted, true, phase)
    }
  } finally { globalThis.fetch = originalFetch }
})

test('cancelled requests do not wait indefinitely for shared refresh or retry later', async () => {
  const originalFetch = globalThis.fetch
  let resolveRefresh, requests = 0
  try {
    sessionRecovery.start({ accessToken: 'expired', refreshToken: 'refresh' }, () => new Promise(resolve => { resolveRefresh = resolve }), () => {})
    globalThis.fetch = async () => { requests++; return Response.json({ success: false }, { status: 401 }) }
    await assert.rejects(withDeadline(signal => apiRequest('/test', { headers: { Authorization: 'Bearer expired' }, signal }), 10), { name: 'TimeoutError' })
    resolveRefresh({ accessToken: 'rotated', refreshToken: 'new-refresh' })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(requests, 1)
    assert.equal(sessionRecovery.currentToken(), 'rotated')
  } finally { sessionRecovery.clear(); globalThis.fetch = originalFetch }
})

test('coach header and workspace share only the in-flight professional profile read', async () => {
  const originalFetch = globalThis.fetch
  let requests = 0
  try {
    globalThis.fetch = async () => {
      requests++
      return Response.json({ success: true, data: { coachId: 1, displayName: 'Coach', status: 'PENDING' } })
    }
    const first = coachService.getMyProfile('test')
    const second = coachService.getMyProfile('test')
    assert.equal(first, second)
    assert.equal((await first).display_name, 'Coach')
    assert.equal(requests, 1)
    await coachService.getMyProfile('test')
    assert.equal(requests, 2)
  } finally { globalThis.fetch = originalFetch }
})
