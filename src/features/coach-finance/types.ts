// Unified coach finance contract; see docs/coach-accounting-integration.md.
export const paymentMethods = ['CASH', 'CARD_TRANSFER', 'BANK_TRANSFER', 'OTHER'] as const
export const settlementKinds = ['TEST', 'UNKNOWN', 'REAL'] as const
export const granularities = ['DAY', 'WEEK', 'MONTH'] as const
export const sources = ['ALL', 'VIGO', 'MANUAL'] as const
export type PaymentMethod = typeof paymentMethods[number]
export type SettlementKind = typeof settlementKinds[number]
export type Granularity = typeof granularities[number]
export type ReceiptStatus = 'RECORDED' | 'REVERSED'
export type PaymentStatus = ReceiptStatus | 'SETTLED'
export type Source = typeof sources[number]
export type Amount = string | number
export interface Period { from: string; to: string }
export interface FinanceFilters extends Period {
  source: Source
  coachAthleteId?: number
  method?: PaymentMethod | 'CHECKOUT'
  status?: PaymentStatus
  settlementKind?: SettlementKind
  granularity: Granularity
}
export interface FinanceQuery extends FinanceFilters {
  page: number
  size: number
  athletePage: number
  athleteSize: number
}
interface PaymentBase {
  // Source-local identifier: a manual receipt ID or an Order ID.
  id: number
  coachAthleteId: number | null
  athleteId: number | null
  athleteName?: string | null
  amount: Amount
  currency: 'IRR'
  paidAt: string
}
export interface Receipt extends PaymentBase {
  source: 'MANUAL'
  coachAthleteId: number
  method: PaymentMethod
  createdAt: string
  status: ReceiptStatus
  note?: string | null
  reversedAt: string | null
  reversalReason?: string | null
}
export interface VigoPayment extends PaymentBase {
  source: 'VIGO'
  athleteId: number
  method: 'CHECKOUT'
  status: 'SETTLED'
  settlementKind: SettlementKind
  plan: { planId: number; title: string }
  subscriptionActivationStatus: 'PENDING' | 'ACTIVATED' | null
}
export type Payment = Receipt | VigoPayment
export interface CreateReceipt { coachAthleteId: number; amount: number; currency: 'IRR'; method: PaymentMethod; paidAt: string; note?: string; idempotencyKey: string }
export interface ReverseReceipt { reason: string; idempotencyKey: string }

export const manualKeys = ['manualGrossAmount', 'manualReversedAmount', 'manualNetAmount'] as const
export const vigoKeys = ['vigoRealAmount', 'vigoTestAmount', 'vigoUnknownAmount'] as const
export const moneyKeys = ['totalReceivedAmount', ...manualKeys, ...vigoKeys] as const
export type MoneyKey = typeof moneyKeys[number]
export type FinanceMeasures = Record<MoneyKey, string> & { count: number }
export type Bucket = FinanceMeasures & { start: string; end: string }
export type AthleteGroup = FinanceMeasures & { coachAthleteId: number | null; athleteId: number | null; athleteName?: string | null }
export interface Page<T> { items: T[]; page: number; size: number; totalElements: number; totalPages: number }
export interface FinanceReport {
  currency: 'IRR'
  summary: FinanceMeasures
  series: { timezone: 'Asia/Tehran'; granularity: Granularity; buckets: Bucket[] }
  payments: Page<Payment>
  byAthlete: Page<AthleteGroup>
}

export function summaryKeys(source: Source): readonly MoneyKey[] {
  if (source === 'MANUAL') return manualKeys
  if (source === 'VIGO') return vigoKeys
  return ['totalReceivedAmount', 'manualNetAmount', 'manualReversedAmount', ...vigoKeys]
}
export function trendKeys(source: Source): readonly MoneyKey[] {
  if (source === 'ALL') return ['manualNetAmount', ...vigoKeys]
  return summaryKeys(source)
}
