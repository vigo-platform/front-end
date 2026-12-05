import type { StoredSession } from './session-controller'

const SESSION_KEY = 'vigo.session'
const ACCESS_KEY = 'vigo.accessToken'
const REFRESH_KEY = 'vigo.refreshToken'
const SESSION_LOCK = 'vigo.auth.session'

function removeLegacyPair() {
  try { localStorage.removeItem(ACCESS_KEY) }
  finally { localStorage.removeItem(REFRESH_KEY) }
}

export const sessionStorage = {
  read(): StoredSession | null {
    const record = localStorage.getItem(SESSION_KEY)
    if (record !== null) {
      const pair = JSON.parse(record) as Partial<StoredSession> | null
      if (!pair || typeof pair.accessToken !== 'string' || !pair.accessToken.trim()
          || typeof pair.refreshToken !== 'string' || !pair.refreshToken.trim()
          || (pair.sessionId !== undefined && (typeof pair.sessionId !== 'string' || !pair.sessionId))) {
        return null
      }
      return { accessToken: pair.accessToken, refreshToken: pair.refreshToken, sessionId: pair.sessionId }
    }
    const accessToken = localStorage.getItem(ACCESS_KEY)
    const refreshToken = localStorage.getItem(REFRESH_KEY)
    return accessToken?.trim() && refreshToken?.trim() ? { accessToken, refreshToken } : null
  },
  save(pair: StoredSession) {
    // Publish both credentials in one storage operation. Keep the legacy pair
    // readable on first boot, then discard it after an atomic replacement.
    localStorage.setItem(SESSION_KEY, JSON.stringify(pair))
    removeLegacyPair()
  },
  clear() {
    // Clear the fallback first so removing the record cannot revive legacy tokens.
    removeLegacyPair()
    localStorage.removeItem(SESSION_KEY)
  },
  isSessionEvent(event: StorageEvent) {
    return event.storageArea === localStorage
      && (event.key === null || event.key === SESSION_KEY || event.key === ACCESS_KEY || event.key === REFRESH_KEY)
  },
}

export function getSessionLock() {
  const locks = navigator.locks
  return locks ? <T>(work: () => Promise<T>) => locks.request(SESSION_LOCK, work) : undefined
}
