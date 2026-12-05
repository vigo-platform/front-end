import { useEffect, useMemo, useState } from 'react'
import { getCoachSubscriptions } from '../services/subscription.service'
import type { SubscriptionPage } from '../types/subscription-page'

type RequestKey = { accessToken: string; page: number; retry: number }
type FetchResult =
  | { kind: 'success'; data: SubscriptionPage }
  | { kind: 'error'; error: unknown }

export function useCoachSubscriptions(accessToken: string) {
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const request = useMemo<RequestKey>(() => ({ accessToken, page, retry }), [accessToken, page, retry])
  const [settled, setSettled] = useState<{ request: RequestKey; result: FetchResult } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    void getCoachSubscriptions(request.accessToken, request.page, controller.signal)
      .then(data => {
        if (active && !controller.signal.aborted) setSettled({ request, result: { kind: 'success', data } })
      })
      .catch((error: unknown) => {
        if (active && !controller.signal.aborted) setSettled({ request, result: { kind: 'error', error } })
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [request])

  // Never show an older page or session's response while its replacement is pending.
  const state = settled?.request === request ? settled.result : { kind: 'loading' as const }
  return {
    state, page,
    previous: () => setPage(current => Math.max(0, current - 1)),
    next: () => {
      if (state.kind === 'success' && page + 1 < state.data.totalPages) setPage(page + 1)
    },
    retry: () => setRetry(current => current + 1),
  }
}
