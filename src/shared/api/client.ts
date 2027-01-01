import { getAppLanguage } from '../utils/language'
import { isPersianLanguage } from '../utils/language'
import { createMultipartTransfer, sendMultipart, type Transfer } from './upload'
import type { ApiErrorPayload, ApiResponse } from './types'
import i18n from '../../i18n'
import { parseRetryAfter } from './error-codes'
import { withSessionRecovery } from './session-recovery'
import { JSON_REQUEST_TIMEOUT_MS, SESSION_REQUEST_TIMEOUT_MS, withDeadline } from './deadline'

const configuredBase = (import.meta.env.VITE_API_BASE_URL || 'https://api.vigoapp.ir').replace(/\/$/, '')
// In local development route API calls through Vite's same-origin proxy so the
// browser never sends a localhost Origin header directly to the API host.
const API_BASE_URL = import.meta.env.DEV && /^https?:\/\//i.test(configuredBase) ? '' : configuredBase

export class ApiError extends Error {
  code: string
  status: number
  data: unknown
  serverMessage: string | null
  retryAfterSeconds: number

  constructor(serverMessage: string | null, code: string, status: number, data: unknown, retryAfterSeconds = 0) {
    super(`API request failed (${status})`)
    this.name = 'ApiError'
    this.serverMessage = serverMessage
    this.code = code
    this.status = status
    this.data = data
    this.retryAfterSeconds = retryAfterSeconds
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  onUploadProgress?: (transfer: Transfer) => void
}

function localizedError(payload: unknown, status: number, retryHeader: string | null): ApiError {
  const error = payload as ApiErrorPayload | null
  const isPersian = isPersianLanguage(i18n)
  const localizedMessage = isPersian
    ? error?.messageFa ?? error?.message_fa ?? error?.message
    : error?.message ?? error?.messageFa ?? error?.message_fa

  return new ApiError(localizedMessage ?? null, error?.code ?? 'UNKNOWN_ERROR', status, error?.data ?? null, parseRetryAfter(retryHeader))
}

function requestHeaders(options: RequestOptions, hasJsonBody: boolean) {
  const headers = new Headers(options.headers)
  headers.set('Accept-Language', getAppLanguage(i18n))
  if (hasJsonBody) headers.set('Content-Type', 'application/json')
  return headers
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { body, onUploadProgress, ...init } = options
  if (body instanceof FormData) {
    const transfer = createMultipartTransfer(body, onUploadProgress)
    try {
      const { payload, status, retry } = await withSessionRecovery(requestHeaders(options, false), headers => sendMultipart(API_BASE_URL + path, body, headers, init, onUploadProgress, transfer), init.signal)
      if (status < 200 || status >= 300 || (status !== 204 && !(payload as ApiResponse<T>)?.success))
        throw localizedError(payload, status, retry)
      transfer.report('done', 100)
      return payload as ApiResponse<T>
    } catch (error) {
      transfer.report('failed')
      throw error
    }
  }
  const jsonBody = JSON.stringify(body)
  return withDeadline(async signal => {
    const response = await withSessionRecovery(requestHeaders(options, body !== undefined), headers => fetch(API_BASE_URL + path, {
      ...init, headers, body: jsonBody, signal,
    }), signal)
    const payload = await response.json().catch(() => null)
    signal.throwIfAborted()
    if (!response.ok) throw localizedError(payload, response.status, response.headers.get('Retry-After'))
    return payload as ApiResponse<T>
  }, path.startsWith('/api/v1/auth/') ? SESSION_REQUEST_TIMEOUT_MS : JSON_REQUEST_TIMEOUT_MS, init.signal)
}

export async function apiDownload(path: string, options: Omit<RequestOptions, 'body'> = {}): Promise<Blob> {
  const response = await withSessionRecovery(requestHeaders(options, false), headers => fetch(`${API_BASE_URL}${path}`, {
    ...options, headers,
  }), options.signal)

  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw localizedError(payload, response.status, response.headers.get('Retry-After'))
  }

  return response.blob()
}
