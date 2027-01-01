import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../../../shared/api/client'
import { withDeadline } from '../../../shared/api/deadline'
import { sameSession, sessionRecovery } from '../../../shared/api/session-recovery'
import { authService } from '../services/auth.service'
import type { TokenPair } from '../types/auth.types'
import { userService } from '../../athlete-workouts/services/user.service'
import type { UserProfile } from '../../athlete-workouts/types/user.types'
import { coachService } from '../../coaches/services/coach.service'
import type { CoachProfile } from '../../coaches/types/coach.types'
import { AuthContext } from './auth-context'

const ACCESS_KEY = 'vigo.accessToken'
const REFRESH_KEY = 'vigo.refreshToken'
type Credentials = Pick<TokenPair, 'accessToken' | 'refreshToken'>

function saveTokens(tokens: Credentials) {
  try {
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
    localStorage.setItem(ACCESS_KEY, tokens.accessToken)
    return true
  } catch {
    clearTokens()
    return false
  }
}
function clearTokens() {
  try {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  } catch { /* Private/restricted browser storage is optional. */ }
}
function readTokens(): Credentials | null | undefined {
  try {
    const accessToken = localStorage.getItem(ACCESS_KEY)
    const refreshToken = localStorage.getItem(REFRESH_KEY)
    return accessToken && refreshToken ? { accessToken, refreshToken } : null
  } catch { return undefined }
}

function isTemporaryProfileError(error: unknown) {
  return error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError') ||
    (error instanceof ApiError && (error.status >= 500 || error.status === 429 || error.code === 'PROFILE_NOT_READY'))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Keep the session credential stable for mounted forms and drafts. The shared
  // HTTP client resolves it to the latest rotated JWT before every request.
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [user, setUser] = useState<UserProfile | null>(null)
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const restoration = useRef<Promise<void> | null>(null)
  const sessionPersisted = useRef(false)

  const reset = useCallback(() => {
    sessionPersisted.current = false
    setAccessToken(null)
    setUser(null)
    setCoachProfile(null)
  }, [])

  const startSession = useCallback((tokens: Credentials, restoring = false) => {
    let persisted = restoring || saveTokens(tokens)
    sessionPersisted.current = persisted
    // Keep the exact rotated value too. Some issuers omit sid on access tokens.
    let latestAccess = tokens.accessToken
    sessionRecovery.start(tokens, refreshToken => withDeadline(async signal => {
      const rotate = async (): Promise<Credentials | null> => {
        signal.throwIfAborted()
        if (!sessionRecovery.owns(tokens.accessToken)) return null
        const stored = persisted ? readTokens() : undefined
        if (persisted && stored !== undefined && !sameSession(latestAccess, stored?.accessToken ?? null)) return null
        // Another tab may already have consumed the old refresh token.
        if (stored && stored.refreshToken !== refreshToken) return stored
        const response = await authService.refreshToken({ refreshToken }, signal)
        signal.throwIfAborted()
        const next = response?.success === true ? response.data : null
        if (typeof next?.accessToken !== 'string' || !next.accessToken.trim() || typeof next.refreshToken !== 'string' || !next.refreshToken.trim()) return null
        const currentStored = persisted ? readTokens() : undefined
        if (!sessionRecovery.owns(tokens.accessToken) || (currentStored !== undefined && !sameSession(latestAccess, currentStored?.accessToken ?? null))) return null
        // Persist while holding the browser lock so other tabs never reuse the old refresh token.
        if (persisted) persisted = sessionPersisted.current = saveTokens(next)
        return next
      }
      return navigator.locks ? navigator.locks.request('vigo-session-refresh', { signal }, rotate) : rotate()
    }), next => {
      if (next) latestAccess = next.accessToken
      else {
        if (persisted && sameSession(latestAccess, readTokens()?.accessToken ?? null)) clearTokens()
        reset()
      }
    })
  }, [reset])

  const loadProfile = useCallback(async (token: string) => {
    if (!sessionRecovery.owns(token)) throw new Error('Session ended')
    // getMe already retries PROFILE_NOT_READY. Bound the complete operation, not each retry.
    let account: UserProfile
    try { account = await withDeadline(signal => userService.getMe(token, signal)) }
    catch (error) {
      // The password/OTP was accepted; a following profile 401 is a session error.
      if (error instanceof ApiError && error.status === 401) throw new ApiError(null, 'SESSION_EXPIRED', 401, null)
      throw error
    }
    if (!sessionRecovery.owns(token)) throw new Error('Session ended')
    setUser(account)
    setAccessToken(token)
    // Professional name/avatar are optional enrichment, never a login dependency.
    if (account.role === 'COACH' && account.status !== 'SUSPENDED') {
      void coachService.getMyProfile(token).then(coach => {
        if (sessionRecovery.owns(token)) setCoachProfile(current => current ?? coach)
      }).catch(() => { /* Keep the verified account name and avatar. */ })
    }
  }, [])

  const restoreStored = useCallback(async (tokens: Credentials) => {
    startSession(tokens, true)
    try { await loadProfile(tokens.accessToken) }
    catch (error) {
      if (!sessionRecovery.owns(tokens.accessToken)) return
      if (isTemporaryProfileError(error)) {
        // Do not log out a user solely because a profile request timed out or
        // the backend is temporarily unreachable. Never grant access until
        // the server verifies the account; retry when connectivity returns.
        sessionRecovery.detach()
        reset()
      } else sessionRecovery.clear()
    }
  }, [startSession, loadProfile, reset])

  const refreshSession = useCallback(async () => {
    const token = sessionRecovery.currentToken()
    return token ? Boolean(await sessionRecovery.recover(token)) : false
  }, [])

  const signIn = useCallback(async (tokens: TokenPair) => {
    if (!tokens?.accessToken?.trim() || !tokens?.refreshToken?.trim()) throw new Error('Invalid credentials response')
    setUser(null)
    setCoachProfile(null)
    setAccessToken(null)
    startSession(tokens)
    try {
      await loadProfile(tokens.accessToken)
    } catch (error) {
      if (sessionRecovery.owns(tokens.accessToken)) sessionRecovery.clear()
      throw error
    }
  }, [startSession, loadProfile])

  const signOut = useCallback(async () => {
    const current = sessionRecovery.currentToken()
    const stored = readTokens()?.accessToken ?? null
    const token = sameSession(current, stored) ? stored : current
    // Clear immediately: a late refresh must not resurrect a logged-out session.
    sessionRecovery.clear()
    // Also cover a local-only or partially restored session.
    if (!current) clearTokens()
    reset()
    try { if (token) await authService.logout(token) } catch { /* Local logout is already complete. */ }
  }, [reset])

  const updateUser = useCallback((nextUser: UserProfile) => {
    setUser(current => current?.user_id === nextUser.user_id ? nextUser : current)
  }, [])
  const updateCoachProfile = useCallback((profile: CoachProfile) => {
    if (accessToken && sessionRecovery.owns(accessToken)) setCoachProfile(profile)
  }, [accessToken])

  useEffect(() => {
    // StrictMode can run this effect twice; never rotate the same refresh token twice.
    restoration.current ??= (async () => {
      const tokens = readTokens()
      if (!tokens) { if (tokens === null) clearTokens(); return }
      await restoreStored(tokens)
    })()
    let active = true
    void restoration.current.then(
      () => { if (active) setIsInitializing(false) },
      () => { if (active) setIsInitializing(false) },
    )
    return () => { active = false }
  }, [restoreStored])


  useEffect(() => {
    const syncStoredSession = () => {
      const current = sessionRecovery.currentToken()
      const stored = readTokens()
      if (stored === undefined || (current && sameSession(current, stored?.accessToken ?? null))) return
      // Storage may be read-only or unavailable: keep a valid in-memory session.
      if (current && !stored && !sessionPersisted.current) return
      if (current) sessionRecovery.clear()
      // A login in another tab or a return from the browser's page cache must
      // update the header without a document reload. Also retry a stored
      // session whose initial profile verification temporarily failed.
      if (stored) void restoreStored(stored)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === ACCESS_KEY || event.key === null) syncStoredSession()
    }
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) syncStoredSession() }
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('online', syncStoredSession)
    window.addEventListener('focus', syncStoredSession)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('online', syncStoredSession)
      window.removeEventListener('focus', syncStoredSession)
    }
  }, [restoreStored])

  const value = useMemo(() => ({
    accessToken, user, coachProfile, updateCoachProfile,
    isAuthenticated: Boolean(accessToken && user),
    isInitializing, signIn, signOut, refreshSession, updateUser,
    isPreview: false,
  }), [accessToken, user, coachProfile, updateCoachProfile, isInitializing, signIn, signOut, refreshSession, updateUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
