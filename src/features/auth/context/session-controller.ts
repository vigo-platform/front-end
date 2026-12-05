import type { UserProfile } from '../../athlete-workouts/types/user.types'
import type { TokenPair } from '../types/auth.types'

export interface StoredSession {
  accessToken: string
  refreshToken: string
  // Older persisted pairs have no session ID. Only new sign-ins create one.
  sessionId?: string
}

interface SessionDependencies {
  read: () => StoredSession | null
  save: (pair: StoredSession) => void
  clear: () => void
  createSessionId: () => string
  withSessionLock?: <T>(work: () => Promise<T>) => Promise<T>
  getProfile: (accessToken: string) => Promise<UserProfile>
  refresh: (refreshToken: string) => Promise<unknown>
  logout: (accessToken: string) => Promise<unknown>
  isApiError: (error: unknown, status: number, code?: string) => boolean
  delay: (ms: number) => Promise<void>
}

export interface SessionSnapshot {
  accessToken: string | null
  user: UserProfile | null
  isInitializing: boolean
  generation: number
}

function isNonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function positiveSeconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function requirePair(value: unknown): TokenPair {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid session response')
  const pair = value as Record<string, unknown>
  if (pair.tokenType !== 'Bearer' || !isNonempty(pair.accessToken) || !isNonempty(pair.refreshToken)
      || !positiveSeconds(pair.accessExpiresIn) || !positiveSeconds(pair.refreshExpiresIn)) {
    throw new Error('Invalid session response')
  }
  return {
    tokenType: 'Bearer', accessToken: pair.accessToken, refreshToken: pair.refreshToken,
    accessExpiresIn: pair.accessExpiresIn, refreshExpiresIn: pair.refreshExpiresIn,
  }
}

function refreshedPair(value: unknown): TokenPair {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid session response')
  const envelope = value as Record<string, unknown>
  if (envelope.success !== true) throw new Error('Invalid session response')
  return requirePair(envelope.data)
}

function samePair(a: StoredSession, b: StoredSession) {
  return a.sessionId === b.sessionId && a.accessToken === b.accessToken && a.refreshToken === b.refreshToken
}

export function createSessionController(deps: SessionDependencies) {
  let generation = 0
  let snapshot: SessionSnapshot = { accessToken: null, user: null, isInitializing: true, generation }
  let session: StoredSession | null = null
  let pending: StoredSession | null = null
  let restoreFlight: Promise<void> | null = null
  let refreshFlight: { generation: number; promise: Promise<boolean> } | null = null
  const listeners = new Set<() => void>()

  function publish(next: SessionSnapshot) {
    snapshot = next
    for (const listener of listeners) listener()
  }

  function clearStorage() {
    try { deps.clear() } catch { /* fail closed in memory even when storage is unavailable */ }
  }

  function begin(initializing: boolean) {
    generation += 1
    session = null
    pending = null
    publish({ accessToken: null, user: null, isInitializing: initializing, generation })
    return generation
  }

  function ensureCurrent(id: number) {
    if (id !== generation) throw new Error('Session operation superseded')
  }

  function endIfCurrent(id: number) {
    if (id === generation) begin(false)
  }

  function establish(id: number, pair: StoredSession, user: UserProfile) {
    ensureCurrent(id)
    const previous = snapshot.user
    if (previous && (previous.role !== user.role || previous.status !== user.status)) generation += 1
    session = pair
    pending = null
    publish({ accessToken: pair.accessToken, user, isInitializing: false, generation })
  }

  async function loadProfile(id: number, accessToken: string) {
    // Bounded retry only for the documented profile readiness response.
    for (let attempt = 0; ; attempt += 1) {
      ensureCurrent(id)
      try {
        const user = await deps.getProfile(accessToken)
        ensureCurrent(id)
        return user
      } catch (error) {
        ensureCurrent(id)
        if (attempt >= 3 || !deps.isApiError(error, 404, 'PROFILE_NOT_READY')) throw error
        await deps.delay(2000)
      }
    }
  }

  async function advanceSession(
    id: number,
    previous: StoredSession,
    { validate, rotate }: { validate: boolean; rotate: boolean },
  ) {
    try {
      // A browser without a cross-tab lock may use a valid session, but cannot
      // safely rotate a refresh token stored in shared browser storage.
      const withLock = deps.withSessionLock ?? runWithoutLock
      return await withLock(async () => {
        ensureCurrent(id)
        const stored = deps.read()
        if (!stored || stored.sessionId !== previous.sessionId) {
          endIfCurrent(id)
          return false
        }

        const owner = snapshot.user?.user_id
        const alreadyRotated = !samePair(stored, previous)
        let attemptedRotation = false
        let rotatedAccessToken: string | undefined
        try {
          let pair = stored
          let profile: UserProfile | undefined
          if (validate || alreadyRotated) {
            try {
              profile = await loadProfile(id, pair.accessToken)
            } catch (error) {
              if (alreadyRotated || !rotate || !deps.isApiError(error, 401)) throw error
            }
          }
          if (!profile) {
            if (!deps.withSessionLock) {
              endIfCurrent(id)
              return false
            }
            ensureCurrent(id)
            attemptedRotation = true
            const rotated = refreshedPair(await deps.refresh(stored.refreshToken))
            rotatedAccessToken = rotated.accessToken
            ensureCurrent(id)
            pair = {
              accessToken: rotated.accessToken,
              refreshToken: rotated.refreshToken,
              sessionId: stored.sessionId,
            }
            profile = await loadProfile(id, pair.accessToken)
          }
          if (owner && profile.user_id !== owner) throw new Error('Session identity changed')
          ensureCurrent(id)
          if (pair !== stored) deps.save(pair)
          establish(id, pair, profile)
          return true
        } catch {
          // Once rotation was attempted, another tab must never submit the
          // old token, even when logout or sign-in superseded this request.
          if (id === generation || attemptedRotation) clearStorage()
          if (id !== generation && rotatedAccessToken) {
            void deps.logout(rotatedAccessToken).catch(() => {})
          }
          endIfCurrent(id)
          return false
        }
      })
    } catch {
      endIfCurrent(id)
      return false
    }
  }

  function restore(): Promise<void> {
    if (restoreFlight) return restoreFlight
    if (!snapshot.isInitializing || generation !== 0) return Promise.resolve()
    const id = begin(true)
    restoreFlight = (async () => {
      try {
        const stored = deps.read()
        if (!stored || !isNonempty(stored.accessToken) || !isNonempty(stored.refreshToken)) {
          await (deps.withSessionLock ?? runWithoutLock)(async () => {
            const current = deps.read()
            if (id === generation && (!current || !isNonempty(current.accessToken) || !isNonempty(current.refreshToken))) {
              clearStorage()
            }
          })
          endIfCurrent(id)
          return
        }
        pending = stored
        let profile: UserProfile
        try {
          profile = await loadProfile(id, stored.accessToken)
        } catch (error) {
          ensureCurrent(id)
          if (deps.isApiError(error, 401)) {
            await advanceSession(id, stored, { validate: false, rotate: true })
            return
          }
          await (deps.withSessionLock ?? runWithoutLock)(async () => {
            const current = deps.read()
            if (id === generation && current && samePair(current, stored)) clearStorage()
          })
          throw error
        }
        const current = deps.read()
        if (current && samePair(current, stored)) establish(id, stored, profile)
        else await advanceSession(id, stored, { validate: true, rotate: false })
      } catch { endIfCurrent(id) }
    })()
    return restoreFlight
  }

  async function signIn(tokens: TokenPair) {
    const id = begin(false)
    const withLock = deps.withSessionLock ?? runWithoutLock
    try {
      await withLock(async () => {
        ensureCurrent(id)
        clearStorage()
      })
      const pair = requirePair(tokens)
      const stored = { accessToken: pair.accessToken, refreshToken: pair.refreshToken, sessionId: deps.createSessionId() }
      ensureCurrent(id)
      pending = stored
      const profile = await loadProfile(id, pair.accessToken)
      await withLock(async () => {
        ensureCurrent(id)
        if (deps.read()) throw new Error('Another tab signed in')
        deps.save(stored)
        establish(id, stored, profile)
      })
    } catch (error) {
      endIfCurrent(id)
      throw error
    }
  }

  function refreshSession(validate = false, rotate = true): Promise<boolean> {
    if (refreshFlight?.generation === generation) return refreshFlight.promise
    if (!session || !snapshot.user) return Promise.resolve(false)
    const id = generation
    const promise = advanceSession(id, session, { validate, rotate }).finally(() => {
      if (refreshFlight?.generation === id) refreshFlight = null
    })
    refreshFlight = { generation: id, promise }
    return promise
  }

  async function signOut() {
    const previous = session ?? pending
    // Drop protected local state synchronously. Revoke the latest pair for the
    // same login if another tab rotated it before logout acquired the lock.
    begin(false)
    if (!previous) return
    let token = previous.accessToken
    try {
      await (deps.withSessionLock ?? runWithoutLock)(async () => {
        const stored = deps.read()
        if (stored && stored.sessionId === previous.sessionId) {
          token = stored.accessToken
          clearStorage()
        }
      })
    } catch { /* Storage failures cannot keep the local account mounted. */ }
    try { await deps.logout(token) } catch { /* local logout is not proof of remote revocation */ }
  }

  function syncExternalSession() {
    if (!session) return
    try {
      const stored = deps.read()
      if (!stored || stored.sessionId !== session.sessionId) begin(false)
      else if (!samePair(stored, session)) void refreshSession(true, false)
    } catch { begin(false) }
  }

  function updateUser(next: UserProfile, expectedGeneration: number) {
    const previous = snapshot.user
    if (expectedGeneration !== generation || !previous || !session
        || next.user_id !== previous.user_id || next.role !== previous.role
        || (next.status !== 'ACTIVE' && next.status !== 'SUSPENDED')) return
    establish(generation, session, next)
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    restore, signIn, refreshSession, signOut, syncExternalSession, updateUser,
  }
}

function runWithoutLock<T>(work: () => Promise<T>) {
  return work()
}
