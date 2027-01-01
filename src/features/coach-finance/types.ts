export const paymentMethods = ['CASH', 'CARD_TRANSFER', 'BANK_TRANSFER', 'OTHER'] as const
export const settlementKinds = ['REAL', 'TEST', 'UNKNOWN'] as const
export const granularities = ['DAY', 'WEEK', 'MONTH', 'QUARTER'] as const
export const sources = ['ALL', 'VIGO', 'MANUAL'] as const
export const manualTypes = ['PLAN_ASSIGNMENT', 'MANUAL_ENTRY'] as const
export const weekDays = ['SATURDAY','SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'] as const
export const paymentSorts = ['NEWEST','OLDEST','AMOUNT_DESC','AMOUNT_ASC'] as const
export const athleteSorts = ['RECEIVED_DESC','RECEIVED_ASC','MANUAL_ACCOUNTING_DESC','COUNT_DESC'] as const
export type PaymentMethod = typeof paymentMethods[number]
export type RecordMethod = PaymentMethod | 'CHECKOUT' | 'ASSIGNMENT'
export type SettlementKind = typeof settlementKinds[number]
export type Granularity = typeof granularities[number]
export type WeekDay = typeof weekDays[number]
export type ManualType = typeof manualTypes[number]
export type PaymentSort = typeof paymentSorts[number]
export type AthleteSort = typeof athleteSorts[number]
export type ReceiptStatus = 'RECORDED' | 'REVERSED'
export type PaymentStatus = ReceiptStatus | 'SETTLED' | 'ASSIGNED'
export type Source = typeof sources[number]
export type Amount = string | number
export interface Period { from: string; to: string }
export interface FinanceFilters extends Period {
  source: Source
  manualType?: ManualType
  coachAthleteId?: number
  planId?: number
  method?: RecordMethod
  status?: PaymentStatus
  settlementKind?: SettlementKind
}
export interface ChartSettings {
  granularity: Granularity
  timezone: string
  weekStartsOn: WeekDay
  includeEmpty: boolean
}
export const defaultChartSettings: ChartSettings = { granularity: 'WEEK', timezone: 'Asia/Tehran', weekStartsOn: 'SATURDAY', includeEmpty: true }
export type SeriesQuery = FinanceFilters & Partial<ChartSettings>
export interface FinanceQuery extends SeriesQuery {
  page: number
  size: number
  athletePage: number
  athleteSize: number
  paymentSort?: PaymentSort
  athleteSort?: AthleteSort
}
interface PaymentBase {
  id: number
  recordKey: string
  coachAthleteId: number | null
  athleteId: number | null
  athleteName?: string | null
  amount: string
  currency: 'IRR'
  occurredAt: string
}
export interface Receipt extends PaymentBase {
  source: 'MANUAL'
  manualType: 'MANUAL_ENTRY'
  coachAthleteId: number
  method: PaymentMethod
  paidAt: string
  createdAt: string
  status: ReceiptStatus
  note?: string | null
  reversedAt: string | null
  reversalReason?: string | null
}
export interface PlanAssignment extends PaymentBase {
  source: 'MANUAL'
  manualType: 'PLAN_ASSIGNMENT'
  coachAthleteId: number
  method: 'ASSIGNMENT'
  status: 'ASSIGNED'
  assignedAt: string
  paidAt: null
  subscriptionId: number
  plan: { planId: number; title: string }
  note?: string | null
}
export interface VigoPayment extends PaymentBase {
  source: 'VIGO'
  manualType: null
  paidAt: string
  method: 'CHECKOUT'
  status: 'SETTLED'
  settlementKind: SettlementKind
  plan: { planId: number; title: string }
  subscriptionActivationStatus: 'PENDING' | 'ACTIVATED'
}
export type Payment = Receipt | PlanAssignment | VigoPayment
export const isReceipt = (row: Payment): row is Receipt => row.source === 'MANUAL' && row.manualType === 'MANUAL_ENTRY'
export interface CreateReceipt { coachAthleteId: number; amount: number; currency: 'IRR'; method: PaymentMethod; paidAt: string; note?: string; idempotencyKey: string }
export interface ReverseReceipt { reason: string; idempotencyKey: string }
export const manualKeys = ['manualGrossAmount','manualReversedAmount','manualNetAmount','planAssignmentAmount','manualAccountingAmount'] as const
export const vigoKeys = ['vigoRealAmount','vigoTestAmount','vigoUnknownAmount'] as const
export const moneyKeys = ['totalReceivedAmount',...manualKeys,...vigoKeys] as const
export const countKeys = ['count','planAssignmentCount','manualEntryCount'] as const
export type MoneyKey = typeof moneyKeys[number]
export type FinanceMeasures = Record<MoneyKey, string> & Record<typeof countKeys[number], number>
export type Bucket = FinanceMeasures & { start: string; end: string }
export type AthleteGroup = FinanceMeasures & { coachAthleteId: number | null; athleteId: number | null; athleteName?: string | null }
export interface Page<T> { items: T[]; page: number; size: number; totalElements: number; totalPages: number }
export interface FinanceSeries extends ChartSettings { buckets: Bucket[] }
export interface FinanceChart { currency: 'IRR'; series: FinanceSeries }
export interface FinanceReport extends FinanceChart {
  summary: FinanceMeasures
  payments: Page<Payment>
  byAthlete: Page<AthleteGroup>
}
