import { Fragment, useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ApiError, subscribeToAuthorizationFailures } from '../../../shared/api/client'
import { authService } from '../services/auth.service'
import { userService } from '../../athlete-workouts/services/user.service'
import type { UserProfile } from '../../athlete-workouts/types/user.types'
import { AuthContext } from './auth-context'
import { createSessionController } from './session-controller'
import { getSessionLock, sessionStorage } from './session-storage'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(() => createSessionController({
    ...sessionStorage,
    createSessionId: () => crypto.getRandomValues(new Uint32Array(4)).join('-'),
    withSessionLock: getSessionLock(),
    getProfile: token => userService.getMe(token, AbortSignal.timeout(15_000)),
    refresh: token => authService.refreshToken({ refreshToken: token }, AbortSignal.timeout(15_000)),
    logout: token => authService.logout(token, AbortSignal.timeout(15_000)),
    isApiError: (error, status, code) => error instanceof ApiError && error.status === status && (code === undefined || error.code === code),
    delay: ms => new Promise(resolve => window.setTimeout(resolve, ms)),
  }))
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (sessionStorage.isSessionEvent(event)) controller.syncExternalSession()
    }
    const unsubscribe = subscribeToAuthorizationFailures((authorization, status) => {
      const { accessToken } = controller.getSnapshot()
      if (accessToken && authorization === 'Bearer ' + accessToken) {
        void controller.refreshSession(true, status === 401)
      }
    })
    window.addEventListener('storage', onStorage)
    void controller.restore()
    return () => {
      unsubscribe()
      window.removeEventListener('storage', onStorage)
    }
  }, [controller])

  const { generation } = snapshot
  const updateUser = useCallback((user: UserProfile) => {
    controller.updateUser(user, generation)
  }, [controller, generation])

  const value = useMemo(() => ({
    accessToken: snapshot.accessToken,
    user: snapshot.user,
    isAuthenticated: Boolean(snapshot.accessToken && snapshot.user),
    isInitializing: snapshot.isInitializing,
    signIn: controller.signIn,
    signOut: controller.signOut,
    refreshSession: () => controller.refreshSession(),
    updateUser,
    isPreview: false,
  }), [controller, snapshot, updateUser])

  // Keep account routes mounted through rotation. Changing account or authority
  // creates a new generation and discards the previous account's React state.
  const accountKey = snapshot.user ? `account:${snapshot.user.user_id}:${snapshot.generation}` : 'guest'
  return <AuthContext.Provider value={value}><Fragment key={accountKey}>{children}</Fragment></AuthContext.Provider>
}
