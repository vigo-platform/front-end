import { useEffect, useState } from 'react'

export function useFinanceRead<T>(load: (signal: AbortSignal) => Promise<T>, revision = 0) {
  const [attempt, retry] = useState(0)
  const [state, setState] = useState<{ load: typeof load; revision: number; attempt: number; data?: T; error?: unknown }>()
  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => controller.signal.aborted ? undefined : load(controller.signal)).then(data => {
      if (!controller.signal.aborted) setState({ load, revision, attempt, data })
    }).catch(error => {
      if (!controller.signal.aborted) setState({ load, revision, attempt, error })
    })
    return () => controller.abort()
  }, [load, revision, attempt])
  const result = state?.load === load && state.revision === revision && state.attempt === attempt ? state : undefined
  return { data: result?.data, previousData: state?.data, error: result?.error, loading: !result, retry: () => retry(v => v + 1) }
}
