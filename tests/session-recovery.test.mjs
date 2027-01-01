import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { sessionRecovery, withSessionRecovery, sameSession } from '../src/shared/api/session-recovery.ts'

const original = { accessToken: 'expired', refreshToken: 'refresh-1' }
const rotated = { accessToken: 'new-access', refreshToken: 'refresh-2' }
const bearer = token => new Headers({ Authorization: 'Bearer ' + token })
const status = status => ({ status })
afterEach(() => sessionRecovery.clear())

test('concurrent 401s share exactly one refresh and each original request is retried once', async () => {
  let refreshes = 0
  let stored
  sessionRecovery.start(original, async token => {
    assert.equal(token, original.refreshToken)
    refreshes++
    await new Promise(resolve => setTimeout(resolve, 5))
    return rotated
  }, next => { stored = next })
  const seen = []
  const send = async headers => {
    const auth = headers.get('Authorization')
    seen.push(auth)
    return status(auth === 'Bearer expired' ? 401 : 200)
  }
  assert.deepEqual((await Promise.all([1, 2, 3].map(() => withSessionRecovery(bearer('expired'), send)))).map(result => result.status), [200, 200, 200])
  assert.equal(refreshes, 1)
  assert.deepEqual(stored, rotated)
  assert.equal(seen.filter(x => x === 'Bearer expired').length, 3)
  assert.equal(seen.filter(x => x === 'Bearer new-access').length, 3)
  await withSessionRecovery(bearer('expired'), send)
  assert.equal(seen.at(-1), 'Bearer new-access')
  assert.equal(refreshes, 1)
})

test('failed or malformed refresh clears the session and prevents retry loops', async () => {
  for (const refresh of [async () => { throw new Error('Rejected') }, async () => null, async () => ({ accessToken: 'only-access' })]) {
    let calls = 0
    let logout = false
    sessionRecovery.start(original, refresh, next => { logout = next === null })
    const response = await withSessionRecovery(bearer('expired'), async () => { calls++; return status(401) })
    assert.equal(response.status, 401)
    assert.equal(calls, 1)
    assert.equal(logout, true)
    assert.equal(sessionRecovery.currentToken(), null)
  }
})

test('a retried request that is still unauthorized clears credentials without another refresh', async () => {
  let requests = 0, refreshes = 0, loggedOut = false
  sessionRecovery.start(original, async () => { refreshes++; return rotated }, next => { loggedOut = !next })
  await withSessionRecovery(bearer('expired'), async () => { requests++; return status(401) })
  assert.equal(requests, 2)
  assert.equal(refreshes, 1)
  assert.equal(loggedOut, true)
})

test('temporary registration credentials, anonymous requests and forbidden responses never refresh', async () => {
  let refreshes = 0
  sessionRecovery.start(original, async () => { refreshes++; return rotated }, () => {})
  await withSessionRecovery(bearer('registration-token'), async headers => {
    assert.equal(headers.get('Authorization'), 'Bearer registration-token')
    return status(401)
  })
  await withSessionRecovery(new Headers(), async () => status(401))
  await withSessionRecovery(bearer('expired'), async () => status(403))
  assert.equal(refreshes, 0)
  assert.equal(sessionRecovery.currentToken(), 'expired')
})

test('logout while a refresh is pending cannot restore the old session or retry its requests', async () => {
  let complete
  const updates = []
  sessionRecovery.start(original, () => new Promise(resolve => { complete = resolve }), next => updates.push(next))
  let calls = 0
  const request = withSessionRecovery(bearer('expired'), async () => { calls++; return status(401) })
  await new Promise(resolve => setImmediate(resolve))
  sessionRecovery.clear()
  sessionRecovery.start({ accessToken: 'different-account', refreshToken: 'different-refresh' }, async () => null, () => {})
  complete(rotated)
  assert.equal((await request).status, 401)
  assert.deepEqual(updates, [null])
  assert.equal(calls, 1)
  assert.equal(sessionRecovery.currentToken(), 'different-account')
})

test('detaching a temporarily unreachable session keeps persisted credentials and rejects late refresh results', async () => {
  let resolveRefresh
  const changes = []
  sessionRecovery.start(original, () => new Promise(resolve => { resolveRefresh = resolve }), next => changes.push(next))
  const pending = sessionRecovery.recover(original.accessToken)
  await new Promise(resolve => setImmediate(resolve))
  sessionRecovery.detach()
  resolveRefresh(rotated)
  assert.equal(await pending, null)
  assert.equal(sessionRecovery.currentToken(), null)
  assert.deepEqual(changes, [])
})

test('cross-tab adoption compares the access JWT session id rather than the account id', () => {
  const jwt = claims => 'header.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.signature'
  const first = jwt({ sid: 'a', sub: '1', token_use: 'access', jti: '1' })
  const rotated = jwt({ sid: 'a', sub: '1', token_use: 'access', jti: '2' })
  assert.equal(sameSession(first, rotated), true)
  assert.equal(sameSession(first, jwt({ sid: 'b', sub: '1', token_use: 'access' })), false)
  assert.equal(sameSession(first, jwt({ sid: 'a', token_use: 'registration' })), false)
  assert.equal(sameSession(first, null), false)
})
