export type Transfer = {
  id: number
  name: string
  size: number
  percent: number | null
  state: 'sending' | 'processing' | 'done' | 'failed'
}

let sequence = 0
const event = 'vigo:upload'
export function listenToUploads(receive: (value: Transfer) => void) {
  function handler(e: Event) { receive((e as CustomEvent<Transfer>).detail) }
  window.addEventListener(event, handler)
  return () => window.removeEventListener(event, handler)
}

export function createMultipartTransfer(body: FormData, onProgress?: (transfer: Transfer) => void) {
  const part = body.get('file')
  const file = part instanceof File ? part : null
  const transfer: Transfer = { id: ++sequence, name: file?.name ?? '', size: file?.size ?? 0, percent: 0, state: 'sending' }
  function report(state: Transfer['state'], percent = transfer.percent) {
    Object.assign(transfer, { state, percent })
    window.dispatchEvent(new CustomEvent(event, { detail: { ...transfer } }))
    onProgress?.({ ...transfer })
  }
  return { report, transfer }
}

// Fetch does not expose multipart upload progress. Preserve the browser's boundary and report actual bytes.
export function sendMultipart(url: string, body: FormData, headers: Headers, options: RequestInit, onProgress?: (transfer: Transfer) => void, lifecycle?: ReturnType<typeof createMultipartTransfer>) {
  const { report, transfer } = lifecycle ?? createMultipartTransfer(body, onProgress)
  return new Promise<{payload: unknown; status: number; retry: string | null}>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    if (options.signal?.aborted) return reject(options.signal.reason)
    xhr.open(options.method ?? 'POST', url)
    xhr.withCredentials = options.credentials === 'include'
    xhr.responseType = 'json'
    xhr.timeout = 90000
    headers.forEach((value, key) => xhr.setRequestHeader(key, value))
    xhr.upload.onprogress = e => {
      const percent = e.lengthComputable && e.total ? Math.floor(e.loaded * 100 / e.total) : null
      report(percent === 100 ? 'processing' : 'sending', percent)
    }
    xhr.upload.onload = () => report('processing', 100)
    xhr.onload = () => {
      const ok = xhr.status >= 200 && xhr.status < 300 && (xhr.status === 204 || xhr.response?.success === true)
      if (!lifecycle) report(ok ? 'done' : 'failed', ok ? 100 : transfer.percent)
      resolve({ payload: xhr.response, status: xhr.status, retry: xhr.getResponseHeader('Retry-After') })
    }
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => {
      if (!lifecycle) report('failed')
      reject(options.signal?.reason ?? new TypeError('Upload interrupted'))
    }
    xhr.onloadend = () => options.signal?.removeEventListener('abort', abort)
    options.signal?.addEventListener('abort', abort, { once: true })
    report('sending', 0)
    xhr.send(body)
  })
}
