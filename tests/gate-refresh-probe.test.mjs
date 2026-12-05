import test from 'node:test'
import assert from 'node:assert/strict'
import { createSessionController } from '../src/features/auth/context/session-controller.ts'
import { createEmptyWorkoutDraft, loadWorkoutDraft, saveWorkoutDraft, workoutDraftOwner } from '../src/features/workouts/services/workout-draft.service.ts'

const profile = { user_id: '42', role: 'COACH', status: 'ACTIVE', email: 'fixture@example.invalid', created_at: '' }
const pair = n => ({ tokenType: 'Bearer', accessToken: 'synthetic-' + n + '-access', refreshToken: 'synthetic-' + n + '-refresh', accessExpiresIn: 60, refreshExpiresIn: 600 })
const unauthorized = { status: 401 }

function deferred() {
  let resolve
  const promise = new Promise(r => { resolve = r })
  return { resolve, promise }
}

function controller(storage, refresh, getProfile = async () => profile, withSessionLock = storage.lock) {
  return createSessionController({
    read: () => storage.pair,
    save: pair => { storage.pair = pair },
    clear: () => { storage.pair = null },
    createSessionId: () => 'test-login-' + ++storage.loginCount,
    withSessionLock,
    getProfile, refresh, logout: async () => {},
    isApiError: (error, status, code) => error?.status === status && (code === undefined || error?.code === code),
    delay: async () => {},
  })
}

function sharedStorage(pair) {
  let tail = Promise.resolve()
  return {
    pair, loginCount: 0,
    lock(work) {
      const next = tail.then(work)
      tail = next.catch(() => {})
      return next
    },
  }
}

// Check the AuthProvider's key and the route guard's initializing flag.
const key = s => s.user ? 'account:' + s.user.user_id + ':' + s.generation : 'guest'

test('AUTH-GATE-01 preserves the account subtree during and after refresh', async () => {
  const pending = deferred()
  const c = controller(sharedStorage(pair('old')), () => pending.promise)
  await c.restore()
  const before = c.getSnapshot()
  const refresh = c.refreshSession()
  const during = c.getSnapshot()
  pending.resolve({ success: true, data: pair('new') })
  assert.equal(await refresh, true)
  const after = c.getSnapshot()
  assert.equal(key(during), key(before))
  assert.equal(during.isInitializing, false)
  assert.equal(key(after), key(before))
  assert.equal(after.accessToken, pair('new').accessToken)
  const logout = c.signOut()
  assert.equal(key(c.getSnapshot()), 'guest')
  await logout
})

test('AUTH-GATE-02 two tabs racing refresh only send the original token once', async () => {
  const storage = sharedStorage(pair('old'))
  const started = deferred()
  const pending = deferred()
  const requests = []
  const send = token => { requests.push(token); started.resolve(); return pending.promise }
  const a = controller(storage, send)
  const b = controller(storage, send)
  await Promise.all([a.restore(), b.restore()])
  const x = a.refreshSession()
  const y = b.refreshSession()
  await started.promise
  assert.deepEqual(requests, [pair('old').refreshToken])
  pending.resolve({ success: true, data: pair('new') })
  assert.deepEqual(await Promise.all([x, y]), [true, true])
  assert.deepEqual(requests, [pair('old').refreshToken])
  assert.equal(a.getSnapshot().accessToken, pair('new').accessToken)
  assert.equal(b.getSnapshot().accessToken, pair('new').accessToken)
})

test('AUTH-GATE-02 two tabs restoring an expired session also rotate once', async () => {
  const storage = sharedStorage(pair('old'))
  const getProfile = async token => {
    if (token === pair('old').accessToken) throw unauthorized
    return profile
  }
  let requests = 0
  const send = async () => { requests += 1; return { success: true, data: pair('new') } }
  const a = controller(storage, send, getProfile)
  const b = controller(storage, send, getProfile)
  await Promise.all([a.restore(), b.restore()])
  assert.equal(requests, 1)
  assert.equal(a.getSnapshot().accessToken, pair('new').accessToken)
  assert.equal(b.getSnapshot().accessToken, pair('new').accessToken)
})

test('AUTH-GATE-02 unsupported browser capability never sends an uncoordinated rotation', async () => {
  let requests = 0
  const storage = { pair: pair('old') }
  const c = controller(storage, async () => { requests += 1 })
  await c.restore()
  assert.equal(key(c.getSnapshot()).startsWith('account:'), true)
  assert.equal(await c.refreshSession(), false)
  assert.equal(requests, 0)
  assert.equal(key(c.getSnapshot()), 'guest')
})

test('AUTH-GATE-01 and 02 passive tabs retain authority through same-session rotation and clear on revocation', async () => {
  const storage = sharedStorage(null)
  const a = controller(storage, async () => ({ success: true, data: pair('new') }))
  const b = controller(storage, async () => assert.fail('A passive tab should not rotate'))
  await a.signIn(pair('old'))
  await b.restore()
  const before = key(b.getSnapshot())
  await a.refreshSession()
  b.syncExternalSession()
  assert.equal(key(b.getSnapshot()), before)
  await b.refreshSession()
  assert.equal(b.getSnapshot().accessToken, pair('new').accessToken)
  assert.equal(key(b.getSnapshot()), before)
  await a.signOut()
  b.syncExternalSession()
  assert.equal(key(b.getSnapshot()), 'guest')
})

test('AUTH-GATE-03 persists drafts by validated coach identity and ignores unknown legacy ownership', async () => {
  const map = new Map()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
  } })

  try {
    const legacyKey = 'vigo.coach.workoutDraft'
    map.set(legacyKey, JSON.stringify({ ...createEmptyWorkoutDraft(), title: 'Unknown legacy owner' }))
    const c = controller(sharedStorage(null), async () => assert.fail('No refresh expected'), async token =>
      ({ ...profile, user_id: token === pair('A').accessToken ? '42' : '43' }),
    )
    const currentOwner = () => workoutDraftOwner(c.getSnapshot().user)

    await c.signIn(pair('A'))
    assert.equal(loadWorkoutDraft(currentOwner()).title, '')
    saveWorkoutDraft(currentOwner(), { ...createEmptyWorkoutDraft(), title: 'Account A workout' })
    await c.signOut()
    assert.equal(loadWorkoutDraft(currentOwner()).title, '')

    await c.signIn(pair('B'))
    assert.equal(c.getSnapshot().user.user_id, '43')
    assert.equal(loadWorkoutDraft(currentOwner()).title, '')
    saveWorkoutDraft(currentOwner(), { ...createEmptyWorkoutDraft(), title: 'Account B workout' })
    assert.equal(loadWorkoutDraft(workoutDraftOwner(c.getSnapshot().user, true)).title, '')

    await c.signIn(pair('A'))
    assert.equal(loadWorkoutDraft(currentOwner()).title, 'Account A workout')
    assert.equal(JSON.parse(map.get(legacyKey)).title, 'Unknown legacy owner')
    assert.equal(loadWorkoutDraft(workoutDraftOwner({ ...profile, status: 'SUSPENDED' })).title, '')
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  }
})

test('AUTH-GATE-02 logout during rotation prevents waiting tabs from reusing the consumed token', async () => {
  const storage = sharedStorage(pair('old'))
  const started = deferred()
  const pending = deferred()
  const requests = []
  const send = token => { requests.push(token); started.resolve(); return pending.promise }
  const a = controller(storage, send)
  const b = controller(storage, send)
  await Promise.all([a.restore(), b.restore()])
  const first = a.refreshSession()
  await started.promise
  const waiting = b.refreshSession()
  const logout = a.signOut()
  assert.equal(key(a.getSnapshot()), 'guest')
  pending.resolve({ success: true, data: pair('new') })
  assert.deepEqual(await Promise.all([first, waiting]), [false, false])
  await logout
  assert.deepEqual(requests, [pair('old').refreshToken])
  assert.equal(storage.pair, null)
  assert.equal(key(b.getSnapshot()), 'guest')
})
