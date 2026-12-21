import { useEffect, useRef, useState } from 'react'
import { retryAfterSeconds } from '../../../shared/api/error-codes'

// A synchronous lock prevents full-code auto-submit and a fast click from
// issuing duplicate requests. A server-directed cooldown also prevents retries.
export function useAuthAction<Action extends string>(onError: (error: unknown) => void) {
  const lock = useRef(false)
  const [pending, setPending] = useState<Action | null>(null)
  const [limit, setLimit] = useState<{ until: number; action: Action | null } | null>(null)
  const [now, setNow] = useState(Date.now)
  const retrySeconds = Math.max(0, Math.ceil(((limit?.until ?? 0) - now) / 1000))
  const waiting = retrySeconds > 0

  useEffect(() => {
    if (!waiting) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [waiting])

  function applies(action: Action) {
    return limit?.action === null || limit?.action === action ||
      (['request', 'resend'].includes(action) && ['request', 'resend'].includes(limit?.action ?? ''))
  }
  function isBlocked(action: Action) {
    return waiting && applies(action)
  }

  async function run(action: Action, request: () => Promise<void>) {
    if (lock.current || (limit && limit.until > Date.now() && applies(action))) return
    lock.current = true
    setPending(action)
    try {
      await request()
    } catch (error) {
      const seconds = retryAfterSeconds(error)
      if (seconds > 0) {
        const code = (error as { code?: string }).code
        const time = Date.now()
        setNow(time)
        setLimit({ until: time + seconds * 1000, action: code === 'OTP_COOLDOWN' ? action : null })
      }
      onError(error)
    } finally {
      lock.current = false
      setPending(null)
    }
  }

  return { pending, run, retrySeconds, isBlocked }
}
