import { ApiError } from '../../shared/api/client'
import { getUserErrorKey } from '../../shared/api/user-error'

const errors: Record<string, string> = {
  PROGRAM_DRAFT_CONFLICT: 'conflict', PROGRAM_DRAFT_CHANGED: 'conflict', PROGRAM_REVISION_CONFLICT: 'conflict',
  ASSESSMENT_REVISION_MISMATCH: 'assessmentConflict', PROGRAM_KIND_NOT_IN_PLAN: 'kindConflict',
  SUBSCRIPTION_NOT_ACTIVE: 'inactive', PROGRAM_EMPTY: 'empty', PROGRAM_TOO_LARGE: 'tooLarge',
  PROGRAM_DRAFT_NOT_FOUND: 'noDraftError', VALIDATION_FAILED: 'validation',
}
export function dynamicError(error: unknown, fallback: string) {
  return error instanceof ApiError && errors[error.code] ? 'dynamicProgram.' + errors[error.code] : getUserErrorKey(error, 'dynamicProgram.' + fallback)
}
export function needsReload(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404 ||
    ['PROGRAM_DRAFT_CONFLICT', 'PROGRAM_DRAFT_CHANGED', 'PROGRAM_REVISION_CONFLICT', 'ASSESSMENT_REVISION_MISMATCH', 'PROGRAM_KIND_NOT_IN_PLAN', 'SUBSCRIPTION_NOT_ACTIVE', 'PROGRAM_DRAFT_NOT_FOUND'].includes(error.code))
}

/** A failed/invalid response does not prove that the server rejected the write.
 * Never repeat a possibly committed save or publish without reading the server. */
export function writeOutcomeUncertain(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500 || error.code === 'INVALID_PROGRAM_RESPONSE'
}
