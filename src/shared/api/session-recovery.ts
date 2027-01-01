import { waitForSignal } from './deadline.ts'

// A session owns its tokens for its lifetime, including requests already in flight.
type Tokens = { accessToken: string; refreshToken: string }
type Session = {
  tokens: Tokens
  owned: Set<string>
  refresh: (refreshToken: string) => Promise<Tokens | null>
  onChange: (tokens: Tokens | null) => void
  pending: Promise<string | null> | null
}

export function createSessionRecovery() {
  let current: Session | null = null

  function start(tokens: Tokens, refresh: Session['refresh'], onChange: Session['onChange']) {
    current = { tokens, owned: new Set([tokens.accessToken]), refresh, onChange, pending: null }
  }

  function clear() {
    const session = current
    current = null
    session?.onChange(null)
  }

  // A temporarily unreachable profile must not invalidate persisted credentials.
  // Drop only the in-memory session so stale in-flight work cannot authenticate.
  function detach() {
    current = null
  }

  function owns(token: string | null | undefined) {
    return !!token && !!current?.owned.has(token)
  }

  function latest(token: string) {
    return owns(token) ? current!.tokens.accessToken : token
  }

  function recover(token: string): Promise<string | null> {
    const session = current
    if (!session?.owned.has(token)) return Promise.resolve(null)
    if (session.pending) return session.pending
    // A concurrent request already rotated this access token.
    if (session.tokens.accessToken !== token) return Promise.resolve(session.tokens.accessToken)

    session.pending = Promise.resolve().then(async () => {
      try {
        const next = await session.refresh(session.tokens.refreshToken)
        if (current !== session) return null
        if (typeof next?.accessToken !== 'string' || !next.accessToken.trim() || typeof next.refreshToken !== 'string' || !next.refreshToken.trim()) {
          clear()
          return null
        }
        session.tokens = next
        session.owned.add(next.accessToken)
        session.onChange(next)
        return next.accessToken
      } catch {
        if (current === session) clear()
        return null
      } finally {
        session.pending = null
      }
    })
    return session.pending
  }

  function reject(token: string) {
    if (current?.tokens.accessToken === token) clear()
  }

  return { start, clear, detach, owns, latest, recover, reject, currentToken: () => current?.tokens.accessToken ?? null }
}

export const sessionRecovery = createSessionRecovery()

// Only the app's own bearer token is eligible; OTP and temporary registration
// credentials must never trigger a session refresh or be replaced.
export async function withSessionRecovery<T extends { status: number }>(
  headers: Headers,
  send: (headers: Headers) => Promise<T>,
  signal?: AbortSignal | null,
) {
  const credential = /^Bearer\s+(.+)$/i.exec(headers.get('Authorization') ?? '')?.[1]
  const owned = credential && sessionRecovery.owns(credential)
  if (!owned) return send(headers)

  const token = sessionRecovery.latest(credential)
  headers.set('Authorization', 'Bearer ' + token)
  const response = await send(headers)
  if (response.status !== 401 || signal?.aborted) return response

  const refreshed = await waitForSignal(sessionRecovery.recover(token), signal)
  if (!refreshed || !sessionRecovery.owns(refreshed)) return response
  signal?.throwIfAborted()
  const retryHeaders = new Headers(headers)
  retryHeaders.set('Authorization', 'Bearer ' + refreshed)
  const retry = await send(retryHeaders)
  if (retry.status === 401) sessionRecovery.reject(refreshed)
  return retry
}

// Compare only the session identifier, never use decoded JWT claims as proof of
// authorization. The API still validates every token.
export function sameSession(left: string | null, right: string | null): boolean {
  if (!left || !right) return false
  if (left === right) return true
  const sid = (token: string) => {
    try {
      const body = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      const claims = JSON.parse(atob(body))
      return typeof claims.sid === 'string' && claims.token_use === 'access' ? claims.sid : null
    } catch { return null }
  }
  const id = sid(left)
  return id !== null && id === sid(right)
}
