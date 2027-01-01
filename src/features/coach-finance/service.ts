import { apiRequest, ApiError } from '../../shared/api/client'
import { exactRial } from './format'
import { moneyKeys, countKeys, manualKeys, vigoKeys, paymentMethods, settlementKinds, isReceipt } from './types'
import type { AthleteGroup, CreateReceipt, FinanceMeasures, FinanceQuery, FinanceReport, FinanceChart, FinanceSeries, SeriesQuery, Page, Payment, Receipt, ReverseReceipt } from './types'

const BASE = '/api/v1/coaches/me/finance/payments'
const MANUAL = BASE + '/manual'
type QueryValue = string | number | boolean | undefined
export function financeQuery(params: Record<string, QueryValue>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') query.set(key, String(value))
  return query.size ? '?' + query.toString() : ''
}
type RawPage<T> = Omit<Page<T>, 'items' | 'totalPages'> & { items?: T[]; content?: T[]; totalPages?: number }
export function normalizeFinancePage<T>(data: RawPage<T>): Page<T> {
  const items = data?.items ?? data?.content
  if (!Array.isArray(items) || !Number.isSafeInteger(data.totalElements) || data.totalElements < 0 || !Number.isSafeInteger(data.size) || data.size < 1 || !Number.isSafeInteger(data.page) || data.page < 0 || items.length > data.size) throw new Error('Invalid finance page')
  const totalPages = data.totalPages ?? Math.ceil(data.totalElements / data.size)
  if (!Number.isSafeInteger(totalPages) || totalPages !== Math.ceil(data.totalElements / data.size)) throw new Error('Invalid finance page count')
  return { items, page: data.page, size: data.size, totalElements: data.totalElements, totalPages }
}
const invalid = (): never => { throw new ApiError(null, 'INVALID_FINANCE_RESPONSE', 502, null) }
const id = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0
const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const instant = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value))
const time = (value: unknown) => Date.parse(value as string)
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const optionalString = (value: unknown) => value == null || typeof value === 'string'
const nullableId = (value: unknown) => value === null || id(value)
const amountString = (value: unknown): value is string => typeof value === 'string' && /^\d+$/.test(value)
function measures(value: unknown, source: SeriesQuery['source']): value is FinanceMeasures {
  if (!object(value) || !countKeys.every(key=>count(value[key])) || !moneyKeys.every(key=>amountString(value[key]))) return false
  const money = (key: typeof moneyKeys[number]) => BigInt(value[key] as string)
  const n = value as unknown as FinanceMeasures
  return money('manualGrossAmount') === money('manualReversedAmount') + money('manualNetAmount') &&
    money('totalReceivedAmount') === money('manualNetAmount') + money('vigoRealAmount') &&
    money('manualAccountingAmount') === money('manualNetAmount') + money('planAssignmentAmount') &&
    n.planAssignmentCount + n.manualEntryCount <= n.count &&
    (source !== 'MANUAL' || (vigoKeys.every(key=>money(key)===0n) && n.planAssignmentCount+n.manualEntryCount===n.count)) &&
    (source !== 'VIGO' || (manualKeys.every(key=>money(key)===0n) && n.planAssignmentCount===0 && n.manualEntryCount===0))
}
function identity(value: Record<string, unknown>) {
  return nullableId(value.coachAthleteId) && nullableId(value.athleteId) && optionalString(value.athleteName)
}
function plan(value: unknown) { return object(value) && id(value.planId) && typeof value.title === 'string' }
function payment(value: unknown): value is Payment {
  if (!object(value) || !id(value.id) || !identity(value) || value.currency !== 'IRR' || !instant(value.occurredAt) || !amountString(value.amount)) return false
  if (value.source === 'MANUAL' && value.manualType === 'PLAN_ASSIGNMENT') return value.recordKey === 'PLAN_ASSIGNMENT:'+value.id && id(value.coachAthleteId) &&
    value.status === 'ASSIGNED' && value.method === 'ASSIGNMENT' && value.paidAt === null && instant(value.assignedAt) && id(value.subscriptionId) && value.subscriptionId === value.id && plan(value.plan) && optionalString(value.note)
  if (!instant(value.paidAt)) return false
  if (value.source === 'MANUAL' && value.manualType === 'MANUAL_ENTRY') return value.recordKey === 'MANUAL_ENTRY:'+value.id && id(value.coachAthleteId) &&
    BigInt(value.amount)>0n && paymentMethods.some(method=>method===value.method) && instant(value.createdAt) && optionalString(value.note) && optionalString(value.reversalReason) &&
    ((value.status === 'RECORDED' && value.reversedAt === null) || (value.status === 'REVERSED' && instant(value.reversedAt)))
  return value.source === 'VIGO' && value.manualType === null && value.recordKey === 'VIGO:'+value.id && value.method === 'CHECKOUT' && value.status === 'SETTLED' && settlementKinds.some(kind=>kind===value.settlementKind) &&
    plan(value.plan) && ['PENDING', 'ACTIVATED'].some(status=>status===value.subscriptionActivationStatus)
}
function reportPage<T>(value: unknown, requestedPage: number, requestedSize: number, accepts: (item: unknown) => item is T): Page<T> {
  if (!object(value)) return invalid()
  let page: Page<T>
  try { page = normalizeFinancePage(value as unknown as RawPage<T>) } catch { return invalid() }
  const expected = Math.min(requestedPage, Math.max(0,page.totalPages - 1))
  if (page.page !== expected || page.size !== requestedSize || page.items.length !== Math.min(page.size,Math.max(0,page.totalElements-page.page*page.size)) || !page.items.every(accepts)) return invalid()
  return page
}
export function normalizeFinanceSeries(value: unknown, query: SeriesQuery): FinanceChart {
  if (!object(value) || value.currency !== 'IRR' || !object(value.series)) return invalid()
  const series = value.series
  const includeEmpty = query.includeEmpty ?? true
  const timezone = query.timezone ?? 'Asia/Tehran'
  const granularity = query.granularity ?? 'DAY'
  const weekStartsOn = query.weekStartsOn ?? 'SATURDAY'
  if (series.timezone!==timezone || series.granularity!==granularity || series.weekStartsOn!==weekStartsOn || series.includeEmpty!==includeEmpty || !Array.isArray(series.buckets)) return invalid()
  const buckets = series.buckets
  if (!buckets.every(bucket=>object(bucket) && instant(bucket.start) && instant(bucket.end) && time(bucket.start)<time(bucket.end) && time(bucket.start)>=time(query.from) && time(bucket.end)<=time(query.to) && measures(bucket,query.source) && (includeEmpty || bucket.count>0))) return invalid()
  if (buckets.some((bucket,index)=>index>0 && (includeEmpty ? time(bucket.start)!==time(buckets[index-1].end) : time(bucket.start)<time(buckets[index-1].end)))) return invalid()
  if (includeEmpty && (!buckets.length || time(buckets[0].start)!==time(query.from) || time(buckets[buckets.length-1].end)!==time(query.to))) return invalid()
  return {currency:'IRR', series: {timezone,granularity,weekStartsOn,includeEmpty,buckets} as FinanceSeries}
}
function totalsMatch(rows: FinanceMeasures[], total: FinanceMeasures) {
  return moneyKeys.every(key=>rows.reduce((sum,row)=>sum+BigInt(row[key]),0n)===BigInt(total[key])) &&
    countKeys.every(key=>rows.reduce((sum,row)=>sum+row[key],0)===total[key])
}
export function normalizeFinanceReport(value: unknown, query: FinanceQuery): FinanceReport {
  if (!object(value) || !measures(value.summary,query.source)) return invalid()
  const {series} = normalizeFinanceSeries(value,query)
  const summary = value.summary
  if (!totalsMatch(series.buckets,summary)) return invalid()
  const payments = reportPage<Payment>(value.payments,query.page,query.size,(row): row is Payment=>payment(row) && (query.source==='ALL'||row.source===query.source) &&
    (query.manualType===undefined||row.manualType===query.manualType) && (query.coachAthleteId===undefined||row.coachAthleteId===query.coachAthleteId) &&
    (query.planId===undefined||(!isReceipt(row)&&row.plan.planId===query.planId)) && (query.method===undefined||row.method===query.method) &&
    (query.status===undefined||row.status===query.status) && (query.settlementKind===undefined||(row.source==='VIGO'&&row.settlementKind===query.settlementKind)) &&
    time(row.occurredAt)>=time(query.from) && time(row.occurredAt)<time(query.to))
  const byAthlete = reportPage<AthleteGroup>(value.byAthlete,query.athletePage,query.athleteSize,(row): row is AthleteGroup=>object(row) && identity(row) &&
    (query.coachAthleteId===undefined||row.coachAthleteId===query.coachAthleteId) && measures(row,query.source) && row.count>0)
  if (payments.totalElements!==summary.count || new Set(payments.items.map(row=>row.recordKey)).size!==payments.items.length ||
      byAthlete.totalElements>summary.count || (summary.count>0&&byAthlete.totalElements===0) ||
      (byAthlete.totalPages<=1 && !totalsMatch(byAthlete.items,summary))) return invalid()
  return {currency:'IRR',summary,series,payments,byAthlete}
}
export function createFinanceApi(accessToken: string) {
  async function call<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
    if (!accessToken) throw new ApiError(null, 'UNAUTHORIZED', 401, null)
    const result = await apiRequest<T>(path, { method, body, signal, cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } })
    if (!result?.success || result.data == null) throw new ApiError(null, result?.code ?? 'UNKNOWN_ERROR', 500, null)
    return result.data
  }
  return {
    async report(query: FinanceQuery, signal?: AbortSignal) {
      return normalizeFinanceReport(await call<unknown>(BASE + financeQuery({...query}), 'GET', undefined, signal),query)
    },
    async series(query: SeriesQuery, signal?: AbortSignal) {
      return normalizeFinanceSeries(await call<unknown>(BASE+'/series'+financeQuery({...query}), 'GET', undefined, signal),query)
    },
    async create(body: CreateReceipt) {
      const row = await call<unknown>(MANUAL, 'POST', body)
      if (!payment(row) || !isReceipt(row) || row.status !== 'RECORDED' || row.coachAthleteId !== body.coachAthleteId || exactRial(row.amount)!==BigInt(body.amount) || row.method!==body.method || time(row.paidAt)!==time(body.paidAt)) return invalid()
      return row
    },
    async reverse(receiptId: number, body: ReverseReceipt) {
      const row = await call<unknown>(`${MANUAL}/${receiptId}/reverse`, 'POST', body)
      if (!payment(row) || !isReceipt(row) || row.id !== receiptId || row.status !== 'REVERSED') return invalid()
      return row as Receipt
    },
  }
}
export type FinanceApi = ReturnType<typeof createFinanceApi>
