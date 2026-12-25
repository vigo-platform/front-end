import type { TFunction } from 'i18next'
import { ApiError } from '../../../shared/api/client'
import { coachUiResources } from '../../../locales/coach-ui'
import { normalizeCoachWorkflowStatus } from './subscription-access'

type ProgramKey = keyof typeof coachUiResources.en.program
const hasProgramKey = (code: string): code is ProgramKey => Object.hasOwn(coachUiResources.en.program, code)

export function programLabelKey(code: string): string {
  const normalized = normalizeCoachWorkflowStatus(code)
  return `coachUi.program.${hasProgramKey(normalized) ? normalized : 'unknown'}`
}
export const programLabel = (code: string, t: TFunction) => t(programLabelKey(code))

/** Keep the error code in component state, so switching languages updates feedback. */
export function programErrorKey(error: unknown): string {
  if (error instanceof ApiError) {
    if (hasProgramKey(normalizeCoachWorkflowStatus(error.code))) return programLabelKey(error.code)
    if (error.status === 429) return 'coachUi.program.busy'
    if ([400, 413, 415].includes(error.status)) return 'coachUi.program.invalid'
    if (error.status === 409) return 'coachUi.program.conflict'
    if (error.status === 404) return 'coachUi.program.notFound'
  }
  return 'coachUi.program.failed'
}
