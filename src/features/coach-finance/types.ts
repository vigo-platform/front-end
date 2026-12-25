// Working contract: coach-accounting-proposal-v0.3, sections 05 and 05A.
export const paymentMethods = ['CASH', 'CARD_TRANSFER', 'BANK_TRANSFER', 'OTHER'] as const
export const settlementKinds = ['TEST', 'UNKNOWN', 'REAL'] as const
export const granularities = ['DAY', 'WEEK', 'MONTH'] as const
export type PaymentMethod = typeof paymentMethods[number]
export type SettlementKind = typeof settlementKinds[number]
export type Granularity = typeof granularities[number]
export type ReceiptStatus = 'RECORDED' | 'REVERSED'
export type Source = 'ALL' | 'MANUAL' | 'ONLINE'
export type Amount = string | number
export interface Period { from: string; to: string }
export interface ManualFilters extends Period { coachAthleteId?: number; method?: PaymentMethod }
export interface OnlineFilters extends Period { athleteId?: number; method?: 'CHECKOUT'; settlementKind?: SettlementKind }
export interface Receipt {
  id: number
  coachAthleteId: number
  athleteName?: string
  amount: Amount
  currency: 'IRR'
  method: PaymentMethod
  paidAt: string
  createdAt: string
  status: ReceiptStatus
  note?: string | null
  reversedAt: string | null
  reversalReason?: string | null
}
export interface CreateReceipt { coachAthleteId: number; amount: number; currency: 'IRR'; method: PaymentMethod; paidAt: string; note?: string; idempotencyKey: string }
export interface ReverseReceipt { reason: string; idempotencyKey: string }
// Online row extends the existing purchase quote shape; confirm with published DTO.
export interface OnlinePayment {
  orderId: number
  athleteId: number
  athleteName?: string
  plan: { planId: number; title: string; amount: Amount; currency: 'IRR' }
  settledAt: string
  settlementKind: SettlementKind
  subscriptionActivationStatus: 'PENDING' | 'ACTIVATED' | null
}
export interface ManualMeasures { grossAmount: string; reversedAmount: string; netAmount: string; count?: number }
export interface OnlineMeasures { testAmount: string; unknownAmount: string; realAmount: string; count?: number }
export type ManualSummary = ManualMeasures & { currency: 'IRR' }
export type OnlineSummary = OnlineMeasures & { currency: 'IRR' }
export type Bucket<M> = M & { start: string; end: string; count: number }
export interface Series<M> { currency: 'IRR'; timezone: string; granularity: Granularity; buckets: Bucket<M>[] }
export type ManualGroup = ManualMeasures & { coachAthleteId: number; athleteName?: string; count: number }
export type OnlineGroup = OnlineMeasures & { athleteId: number; athleteName?: string; count: number }
export interface Page<T> { items: T[]; page: number; size: number; totalElements: number; totalPages: number }

export const manualKeys = ['grossAmount', 'reversedAmount', 'netAmount'] as const
export const onlineKeys = ['testAmount', 'unknownAmount', 'realAmount'] as const
export type MoneyKey = typeof manualKeys[number] | typeof onlineKeys[number]
