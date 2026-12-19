import { useRef, useState } from 'react'

// A synchronous lock also prevents a full-code auto-submit and a fast click
// from issuing two requests before React has rendered the loading state.
export function useAuthAction<Action extends string>(onError: (error: unknown) => void) {
  const lock = useRef(false)
  const [pending, setPending] = useState<Action | null>(null)

  async function run(action: Action, request: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setPending(action)
    try {
      await request()
    } catch (error) {
      onError(error)
    } finally {
      lock.current = false
      setPending(null)
    }
  }

  return { pending, run }
}
