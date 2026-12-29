import { ApiError } from '../../shared/api/client'
import { getUserErrorKey } from '../../shared/api/user-error'

const errors: Record<string, string> = {
  PROGRAM_DRAFT_CONFLICT: 'conflict', PROGRAM_DRAFT_CHANGED: 'conflict', PROGRAM_REVISION_CONFLICT: 'conflict',
  ASSESSMENT_REVISION_MISMATCH: 'assessmentConflict', PROGRAM_KIND_NOT_IN_PLAN: 'kindConflict',
  SUBSCRIPTION_NOT_ACTIVE: 'inactive', PROGRAM_EMPTY: 'empty', PROGRAM_TOO_LARGE: 'tooLarge',
  PROGRAM_DRAFT_NOT_FOUND: 'noDraftError', VALIDATION_FAILED: 'validation',
}
export function dynamicError(error: unknown, fallback: string) {
  if (error instanceof DeliveryReadError) {
    const issue=error.issues[0]
    return issue?.code === 'PROGRAM_OVERVIEW_MISMATCH' || issue?.code === 'PROGRAM_DRAFT_MISMATCH' ? 'dynamicProgram.conflict' : issue?.key ?? 'dynamicProgram.deliveryUnverified'
  }
  return error instanceof ApiError && errors[error.code] ? 'dynamicProgram.' + errors[error.code] : getUserErrorKey(error, 'dynamicProgram.' + fallback)
}
export function needsReload(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404 ||
    ['PROGRAM_DRAFT_CONFLICT', 'PROGRAM_DRAFT_CHANGED', 'PROGRAM_REVISION_CONFLICT', 'ASSESSMENT_REVISION_MISMATCH', 'PROGRAM_KIND_NOT_IN_PLAN', 'SUBSCRIPTION_NOT_ACTIVE', 'PROGRAM_DRAFT_NOT_FOUND', 'BASIC_INFO_REQUIRED'].includes(error.code))
}

/** A failed/invalid response does not prove that the server rejected the write.
 * Never repeat a possibly committed save or publish without reading the server. */
export function writeOutcomeUncertain(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500 || error.code === 'INVALID_PROGRAM_RESPONSE'
}

export type DeliveryIssue = {
  source: 'detail' | 'files' | 'overview' | 'draft' | 'fileAction' | 'programAction' | 'catalog' | 'history' | 'athlete'
  key: string
  code?: string
  status?: number
  message?: string
}

export class DeliveryReadError extends Error {
  readonly issues: DeliveryIssue[]
  constructor(issues: DeliveryIssue[]) {
    super('Structured delivery could not be verified')
    this.issues = issues
  }
}

// Only expose documented, fixed public messages; raw unknown diagnostics or
// response.data may contain private information or infrastructure details.
const publicMessages = new Set([
  'Resource not found', 'منبع یافت نشد', 'Access denied', 'دسترسی مجاز نیست',
  'No draft exists for this subscription', 'برای این اشتراک پیش‌نویسی وجود ندارد',
  'No program has been assigned', 'هنوز برنامه‌ای اختصاص داده نشده است',
  'A newer program revision exists', 'نسخهٔ جدیدتری از برنامه منتشر شده است',
  'The draft changed after it was loaded', 'پیش‌نویس بعد از بارگذاری تغییر کرده است',
  'Validation failed', 'اعتبارسنجی برنامه ناموفق بود',
  'Operation conflicts with current state', 'عملیات با وضعیت فعلی سازگار نیست',
  'A program kind is not included in this plan', 'این بخش در پلن خریداری‌شده وجود ندارد',
])
export function deliveryIssue(source: DeliveryIssue['source'], error: unknown): DeliveryIssue {
  if (error instanceof DeliveryReadError) return error.issues[0] ?? { source, key: 'dynamicProgram.deliveryUnverified', code: 'STRUCTURED_DELIVERY_UNVERIFIED' }
  if (!(error instanceof ApiError)) return { source, key: getUserErrorKey(error, 'dynamicProgram.loadError'), code: error instanceof TypeError ? 'NETWORK_ERROR' : 'REQUEST_FAILED' }
  const code = typeof error.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code) ? error.code : 'UNKNOWN_ERROR'
  if (['INVALID_PROGRAM_RESPONSE', 'INVALID_SUBSCRIPTION_RESPONSE', 'INVALID_FILE_RESPONSE'].includes(code))
    return { source, code, key: 'dynamicProgram.invalidResponse' }
  return {
    source, code, status: error.status, key: dynamicError(error, 'loadError'),
    message: error.serverMessage && publicMessages.has(error.serverMessage) ? error.serverMessage : undefined,
  }
}
