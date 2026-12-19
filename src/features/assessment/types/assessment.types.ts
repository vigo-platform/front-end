export type AssessmentStatus = 'NOT_STARTED' | 'DRAFT' | 'SUBMITTED'
export type AssessmentQuestionType = 'INTEGER' | 'SINGLE_SELECT'
export type AssessmentAction = 'SAVE_DRAFT' | 'SUBMIT'
export type AssessmentAnswerValue = string | number

export interface AssessmentOption {
  code: string
  labelFa: string
  labelEn: string
}

export interface AssessmentQuestion {
  code: string
  labelFa: string
  labelEn: string
  type: AssessmentQuestionType
  required: boolean
  options: AssessmentOption[]
  min: number | null
  max: number | null
}

export interface AssessmentForm {
  subscriptionId: number
  formVersion: number
  status: AssessmentStatus
  revision: number
  submittedAt: string | null
  requiredCount: number
  answeredRequiredCount: number
  questions: AssessmentQuestion[]
  answers: Record<string, AssessmentAnswerValue>
}

export interface SaveAssessmentRequest {
  action: AssessmentAction
  formVersion: number
  answers: Record<string, AssessmentAnswerValue>
  shareWithCoach: boolean
  expectedRevision: number
}

export interface AssessmentValidationIssue {
  field: string
  code: string
}
