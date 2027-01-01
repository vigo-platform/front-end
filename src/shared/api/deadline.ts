export const SESSION_REQUEST_TIMEOUT_MS = 15_000
export const JSON_REQUEST_TIMEOUT_MS = 30_000

/** Abort the actual work and bound callers even if a browser API never settles. */
export function waitForSignal<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}

export async function withDeadline<T>(work: (signal: AbortSignal) => Promise<T>, timeoutMs = SESSION_REQUEST_TIMEOUT_MS, parent?: AbortSignal | null): Promise<T> {
  const controller = new AbortController()
  const cancel = () => controller.abort(parent?.reason)
  parent?.addEventListener('abort', cancel, { once: true })
  if (parent?.aborted) cancel()
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs)
  try {
    controller.signal.throwIfAborted()
    return await waitForSignal(work(controller.signal), controller.signal)
  } finally {
    clearTimeout(timer)
    parent?.removeEventListener('abort', cancel)
  }
}
