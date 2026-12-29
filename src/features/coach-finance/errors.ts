import { ApiError } from '../../shared/api/client'
import { getUserErrorKey } from '../../shared/api/user-error'

export function financeError(error: unknown, operation: 'load' | 'write' = 'load') {
  const fallback = operation === 'load' ? 'coachFinance.loadError' : 'coachFinance.actionError'
  if (!(error instanceof ApiError)) return {
    key: getUserErrorKey(error, fallback),
    code: error instanceof TypeError ? 'NETWORK_ERROR' : 'REQUEST_FAILED',
    status: undefined,
  }
  const code = typeof error.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code) ? error.code : 'UNKNOWN_ERROR'
  if (code === 'INVALID_FINANCE_RESPONSE') return { key: 'coachFinance.invalidResponse', code, status: undefined }
  return { key: error.status === 409 && operation === 'write' ? 'coachFinance.conflict' : getUserErrorKey(error, fallback), code, status: error.status }
}
