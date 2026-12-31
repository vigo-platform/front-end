import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../../../shared/api/client'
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
  localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
  localStorage.setItem(ACCESS_KEY, tokens.accessToken)
}
function clearTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Keep the session credential stable for mounted forms and drafts. The shared
  // HTTP client resolves it to the latest rotated JWT before every request.
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [user, setUser] = useState<UserProfile | null>(null)
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const restoration = useRef<Promise<void> | null>(null)

  const reset = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    setCoachProfile(null)
  }, [])

  const startSession = useCallback((tokens: Credentials) => {
    saveTokens(tokens)
    // Keep the exact rotated value too. Some issuers omit sid on access tokens.
    let latestAccess = tokens.accessToken
    sessionRecovery.start(tokens, async refreshToken => {
      const rotate = async (): Promise<Credentials | null> => {
        if (!sessionRecovery.owns(tokens.accessToken)) return null
        const storedAccess = localStorage.getItem(ACCESS_KEY)
        const storedRefresh = localStorage.getItem(REFRESH_KEY)
        if (!storedAccess || !storedRefresh || !sameSession(latestAccess, storedAccess)) return null
        // Another tab may already have consumed the old refresh token.
        if (storedRefresh !== refreshToken) return { accessToken: storedAccess, refreshToken: storedRefresh }
        const response = await authService.refreshToken({ refreshToken })
        const next = response?.success === true ? response.data : null
        if (typeof next?.accessToken !== 'string' || !next.accessToken.trim() || typeof next.refreshToken !== 'string' || !next.refreshToken.trim()) return null
        if (!sessionRecovery.owns(tokens.accessToken) || !sameSession(latestAccess, localStorage.getItem(ACCESS_KEY))) return null
        // Persist while holding the browser lock so other tabs never reuse the old refresh token.
        saveTokens(next)
        return next
      }
      return navigator.locks ? navigator.locks.request('vigo-session-refresh', rotate) : rotate()
    }, next => {
      if (next) latestAccess = next.accessToken
      else {
        if (sameSession(latestAccess, localStorage.getItem(ACCESS_KEY))) clearTokens()
        reset()
      }
    })
  }, [reset])

  const loadProfile = useCallback(async (token: string) => {
    let account: UserProfile | undefined
    for (let attempt = 0; attempt < 4; attempt++) {
      if (!sessionRecovery.owns(token)) throw new Error('Session ended')
      try { account = await userService.getMe(token); break }
      catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'PROFILE_NOT_READY' || attempt === 3) throw error
        await new Promise(resolve => setTimeout(resolve, 1500))
      }
    }
    if (!account) throw new Error('Profile unavailable')
    if (!sessionRecovery.owns(token)) throw new Error('Session ended')
    let coach: CoachProfile | null = null
    if (account.role === 'COACH') {
      // The public header uses the same professional name and image as the coach workspace.
      try { coach = await coachService.getMyProfile(token) } catch { /* Account profile remains available. */ }
    }
    if (!sessionRecovery.owns(token)) throw new Error('Session ended')
    setUser(account)
    setCoachProfile(coach)
    setAccessToken(token)
  }, [])

  const refreshSession = useCallback(async () => {
    const token = sessionRecovery.currentToken()
    return token ? Boolean(await sessionRecovery.recover(token)) : false
  }, [])

  const signIn = useCallback(async (tokens: TokenPair) => {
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
    const stored = localStorage.getItem(ACCESS_KEY)
    const token = sameSession(current, stored) ? stored : current
    // Clear immediately: a late refresh must not resurrect a logged-out session.
    sessionRecovery.clear()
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
      const storedAccess = localStorage.getItem(ACCESS_KEY)
      const storedRefresh = localStorage.getItem(REFRESH_KEY)
      if (!storedAccess || !storedRefresh) {
        clearTokens()
        return
      }
      startSession({ accessToken: storedAccess, refreshToken: storedRefresh })
      try { await loadProfile(storedAccess) }
      catch { if (sessionRecovery.owns(storedAccess)) sessionRecovery.clear() }
    })()
    let active = true
    void restoration.current.finally(() => { if (active) setIsInitializing(false) })
    return () => { active = false }
  }, [loadProfile, startSession])


  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== ACCESS_KEY && event.key !== null) return
      const current = sessionRecovery.currentToken()
      if (current && !sameSession(current, localStorage.getItem(ACCESS_KEY))) sessionRecovery.clear()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => ({
    accessToken, user, coachProfile, updateCoachProfile,
    isAuthenticated: Boolean(accessToken && user),
    isInitializing, signIn, signOut, refreshSession, updateUser,
    isPreview: false,
  }), [accessToken, user, coachProfile, updateCoachProfile, isInitializing, signIn, signOut, refreshSession, updateUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
