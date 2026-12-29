export interface BasicInfo {
  ageYears: number
  heightCm: number
  weightKg: number
}
export type BasicInfoStatus = 'REQUIRED' | 'COMPLETED' | 'NOT_REQUIRED'
export type BasicInfoResponder = 'ATHLETE' | 'COACH'
export interface BasicInfoResponse {
  subscriptionId: number
  status: BasicInfoStatus
  responder: BasicInfoResponder | null
  basicInfo: BasicInfo | null
}
export interface BasicInfoPoint extends BasicInfo {
  subscriptionId: number
  planId: number
  planTitle: string
  startsAt: string
}
export interface BasicInfoHistory {
  rosterAthleteId: number
  points: BasicInfoPoint[]
}
export const basicFields = [
  { key: 'ageYears', min: 1, max: 120, integer: true, unit: 'year' },
  { key: 'heightCm', min: 30, max: 300, integer: false, unit: 'cm' },
  { key: 'weightKg', min: 1, max: 700, integer: false, unit: 'kg' },
] as const
export type BasicInfoInput = Record<keyof BasicInfo, string>
export function basicInput(value?: BasicInfo | null): BasicInfoInput {
  return { ageYears: value ? String(value.ageYears) : '', heightCm: value ? String(value.heightCm) : '', weightKg: value ? String(value.weightKg) : '' }
}
export function normalizeBasicNumber(value: string) {
  return value.replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/٫/g, '.')
}
export function validBasicInfo(value: unknown): value is BasicInfo {
  if (!value || typeof value !== 'object') return false
  const data = value as BasicInfo
  return basicFields.every(({key,min,max,integer}) => typeof data[key] === 'number' && Number.isFinite(data[key]) && data[key] >= min && data[key] <= max && (!integer || Number.isInteger(data[key])))
}
export function parseBasicInfo(input: BasicInfoInput): BasicInfo | null {
  const values = basicFields.map(({key}) => {
    const raw = normalizeBasicNumber(input[key]).trim()
    return /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN
  })
  const value = {ageYears:values[0],heightCm:values[1],weightKg:values[2]}
  return validBasicInfo(value) ? value : null
}
export function historicalPoints(points: BasicInfoPoint[], now = Date.now()) {
  return points.filter(point => Date.parse(point.startsAt) <= now).sort((a,b) => Date.parse(a.startsAt)-Date.parse(b.startsAt) || a.subscriptionId-b.subscriptionId)
}
export function requiresBasicInfo(status?: string, workflow?: string) {
  return status === 'REQUIRED' || (status !== 'COMPLETED' && workflow === 'WAITING_FOR_BASIC_INFO')
}
