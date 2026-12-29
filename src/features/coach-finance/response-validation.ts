// Validation of the proposed Sprint 05 response shapes. These are not a
// substitute for the final backend Bruno/OpenAPI contract.
import { ApiError } from '../../shared/api/client'
import { TEHRAN, exactRial } from './format'
import { manualKeys, onlineKeys, paymentMethods, settlementKinds } from './types'
import type { Amount, Granularity, ManualGroup, ManualMeasures, ManualSummary, MoneyKey, OnlineGroup, OnlineMeasures, OnlinePayment, OnlineSummary, Receipt, Series } from './types'

export function invalidFinanceResponse(): never {
  // Synthetic client error: a malformed success is not a confirmed write.
  throw new ApiError(null, 'INVALID_FINANCE_RESPONSE', 502, null)
}
type Row = Record<string, unknown>
export const object = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value)
export const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const id = (value: unknown) => count(value) && value > 0
const optionalText = (value: unknown) => value == null || typeof value === 'string'
const oneOf = (value: unknown, choices: readonly string[]) => typeof value === 'string' && choices.includes(value)
export function instant(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))
}
export function amount(value: unknown): value is Amount {
  return typeof value === 'string' ? /^\d+$/.test(value) : count(value)
}
function measures(value: unknown, keys: readonly MoneyKey[], requireCount: boolean): value is Row {
  if (!object(value) || !keys.every(key => typeof value[key] === 'string' && amount(value[key])) ||
      (requireCount ? !count(value.count) : value.count !== undefined && !count(value.count))) return false
  // The documented manual accounting identity must hold, even for amounts
  // larger than JavaScript's safe integer range.
  if (keys === manualKeys && exactRial(value.grossAmount as string) !== exactRial(value.reversedAmount as string) + exactRial(value.netAmount as string)) return false
  return true
}

export function receipt(value: unknown): value is Receipt {
  return object(value) && id(value.id) && id(value.coachAthleteId) && optionalText(value.athleteName) &&
    amount(value.amount) && exactRial(value.amount) > 0n && value.currency === 'IRR' && oneOf(value.method, paymentMethods) &&
    instant(value.paidAt) && instant(value.createdAt) && optionalText(value.note) && optionalText(value.reversalReason) &&
    (value.status === 'RECORDED' ? value.reversedAt === null : value.status === 'REVERSED' && instant(value.reversedAt))
}
export function onlinePayment(value: unknown): value is OnlinePayment {
  return object(value) && id(value.orderId) && id(value.athleteId) && optionalText(value.athleteName) &&
    object(value.plan) && id(value.plan.planId) && typeof value.plan.title === 'string' && amount(value.plan.amount) && value.plan.currency === 'IRR' &&
    instant(value.settledAt) && oneOf(value.settlementKind, settlementKinds) &&
    (value.subscriptionActivationStatus === null || oneOf(value.subscriptionActivationStatus, ['PENDING', 'ACTIVATED']))
}
export function manualSummary(value: unknown): value is ManualSummary {
  return measures(value, manualKeys, false) && value.currency === 'IRR'
}
export function onlineSummary(value: unknown): value is OnlineSummary {
  return measures(value, onlineKeys, false) && value.currency === 'IRR'
}
export function manualGroup(value: unknown): value is ManualGroup {
  return measures(value, manualKeys, true) && id(value.coachAthleteId) && optionalText(value.athleteName)
}
export function onlineGroup(value: unknown): value is OnlineGroup {
  return measures(value, onlineKeys, true) && id(value.athleteId) && optionalText(value.athleteName)
}
export function series<M extends ManualMeasures | OnlineMeasures>(
  value: unknown, granularity: Granularity, keys: readonly MoneyKey[], period: { from: string; to: string },
): value is Series<M> {
  if (!object(value) || value.currency !== 'IRR' || value.timezone !== TEHRAN || value.granularity !== granularity || !Array.isArray(value.buckets)) return false
  let previousEnd = Date.parse(period.from)
  const end = Date.parse(period.to)
  // Buckets can be empty in an empty dataset. When present they must not
  // overlap, leave gaps or extend outside the requested half-open period.
  for (const raw of value.buckets) {
    if (!measures(raw, keys, true) || !instant(raw.start) || !instant(raw.end)) return false
    const start = Date.parse(raw.start), stop = Date.parse(raw.end)
    if (start !== previousEnd || stop <= start || stop > end) return false
    previousEnd = stop
  }
  return value.buckets.length === 0 || previousEnd === end
}

export function validated<T>(value: unknown, check: (data: unknown) => data is T): T {
  if (!check(value)) invalidFinanceResponse()
  return value
}
