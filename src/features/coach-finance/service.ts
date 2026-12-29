import { apiRequest, ApiError } from '../../shared/api/client'
import { exactRial } from './format'
import { moneyKeys, manualKeys, vigoKeys, paymentMethods, settlementKinds } from './types'
import type { AthleteGroup, CreateReceipt, FinanceMeasures, FinanceQuery, FinanceReport, Page, Payment, Receipt, ReverseReceipt } from './types'

const BASE = '/api/v1/coaches/me/finance/payments'
const MANUAL = BASE + '/manual'
type QueryValue = string | number | undefined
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
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const optionalString = (value: unknown) => value == null || typeof value === 'string'
const nullableId = (value: unknown) => value === null || id(value)
function measures(value: unknown, source: FinanceQuery['source']): value is FinanceMeasures {
  if (!object(value) || !count(value.count) || !moneyKeys.every(key=>typeof value[key]==='string' && /^\d+$/.test(value[key]))) return false
  const money = (key: typeof moneyKeys[number]) => BigInt(value[key] as string)
  return money('manualGrossAmount') === money('manualReversedAmount') + money('manualNetAmount') &&
    money('totalReceivedAmount') === money('manualNetAmount') + money('vigoRealAmount') &&
    (source !== 'MANUAL' || vigoKeys.every(key=>money(key)===0n)) && (source !== 'VIGO' || manualKeys.every(key=>money(key)===0n))
}
function identity(value: Record<string, unknown>) {
  return nullableId(value.coachAthleteId) && nullableId(value.athleteId) && (id(value.coachAthleteId) || id(value.athleteId)) && optionalString(value.athleteName)
}
function payment(value: unknown): value is Payment {
  if (!object(value) || !id(value.id) || !identity(value) || value.currency !== 'IRR' || !instant(value.paidAt)) return false
  try {
    if ((typeof value.amount !== 'string' && typeof value.amount !== 'number') || (exactRial(value.amount) === 0n && value.source === 'MANUAL')) return false
  } catch { return false }
  if (value.source === 'MANUAL') return id(value.coachAthleteId) && paymentMethods.some(method=>method===value.method) && instant(value.createdAt) &&
    optionalString(value.note) && optionalString(value.reversalReason) &&
    ((value.status === 'RECORDED' && value.reversedAt === null) || (value.status === 'REVERSED' && instant(value.reversedAt)))
  return value.source === 'VIGO' && id(value.athleteId) && value.method === 'CHECKOUT' && value.status === 'SETTLED' && settlementKinds.some(kind=>kind===value.settlementKind) &&
    object(value.plan) && id(value.plan.planId) && typeof value.plan.title === 'string' && [null, 'PENDING', 'ACTIVATED'].some(status=>status===value.subscriptionActivationStatus)
}
function reportPage<T>(value: unknown, requestedPage: number, requestedSize: number, accepts: (item: unknown) => item is T): Page<T> {
  if (!object(value)) return invalid()
  let page: Page<T>
  try { page = normalizeFinancePage(value as unknown as RawPage<T>) } catch { return invalid() }
  const expected = Math.min(requestedPage, Math.max(0,page.totalPages - 1))
  if (page.page !== expected || page.size !== requestedSize || page.items.length !== Math.min(page.size,Math.max(0,page.totalElements - page.page*page.size)) || !page.items.every(accepts)) return invalid()
  return page
}
export function normalizeFinanceReport(value: unknown, query: FinanceQuery): FinanceReport {
  if (!object(value) || value.currency !== 'IRR' || !measures(value.summary,query.source) || !object(value.series) || value.series.timezone !== 'Asia/Tehran' || value.series.granularity !== query.granularity || !Array.isArray(value.series.buckets)) return invalid()
  const summary = value.summary
  const buckets = value.series.buckets
  if (!buckets.every(bucket=>object(bucket) && instant(bucket.start) && instant(bucket.end) && Date.parse(bucket.start as string)<Date.parse(bucket.end as string) && measures(bucket,query.source))) return invalid()
  // The documented buckets partition the requested period, even when it contains no payments.
  if (!buckets.length || Date.parse(buckets[0].start)!==Date.parse(query.from) ||
      Date.parse(buckets[buckets.length-1].end)!==Date.parse(query.to) ||
      buckets.some((bucket,index)=>index>0&&Date.parse(bucket.start)!==Date.parse(buckets[index-1].end))) return invalid()
  if (moneyKeys.some(key=>buckets.reduce((sum,bucket)=>sum+BigInt(bucket[key]),0n)!==BigInt(summary[key])) || buckets.reduce((sum,bucket)=>sum+bucket.count,0)!==summary.count) return invalid()
  const payments = reportPage<Payment>(value.payments,query.page,query.size,(row): row is Payment=>payment(row) && (query.source==='ALL'||row.source===query.source) &&
    (query.coachAthleteId===undefined||row.coachAthleteId===query.coachAthleteId) && (query.method===undefined||row.method===query.method) && (query.status===undefined||row.status===query.status) &&
    (query.settlementKind===undefined||(row.source==='VIGO'&&row.settlementKind===query.settlementKind)) && Date.parse(row.paidAt)>=Date.parse(query.from) && Date.parse(row.paidAt)<Date.parse(query.to))
  const byAthlete = reportPage<AthleteGroup>(value.byAthlete,query.athletePage,query.athleteSize,(row): row is AthleteGroup=>object(row) && identity(row) &&
    (query.coachAthleteId===undefined||row.coachAthleteId===query.coachAthleteId) && measures(row,query.source) && row.count>0)
  if (payments.totalElements !== summary.count || new Set(payments.items.map(row=>`${row.source}:${row.id}`)).size!==payments.items.length || new Set(byAthlete.items.map(row=>row.coachAthleteId===null?`account:${row.athleteId}`:`roster:${row.coachAthleteId}`)).size!==byAthlete.items.length) return invalid()
  if (byAthlete.totalElements>summary.count || (summary.count>0&&byAthlete.totalElements===0)) return invalid()
  if (byAthlete.totalPages<=1 && (byAthlete.items.reduce((sum,row)=>sum+row.count,0)!==summary.count ||
      moneyKeys.some(key=>byAthlete.items.reduce((sum,row)=>sum+BigInt(row[key]),0n)!==BigInt(summary[key])))) return invalid()
  return { currency:'IRR', summary, series: { timezone:'Asia/Tehran', granularity:query.granularity, buckets }, payments, byAthlete }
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
    async create(body: CreateReceipt) {
      const row = await call<unknown>(MANUAL, 'POST', body)
      if (!payment(row) || row.source !== 'MANUAL' || row.status !== 'RECORDED' || row.coachAthleteId !== body.coachAthleteId || exactRial(row.amount)!==BigInt(body.amount) || row.method!==body.method || Date.parse(row.paidAt)!==Date.parse(body.paidAt)) return invalid()
      return row
    },
    async reverse(receiptId: number, body: ReverseReceipt) {
      const row = await call<unknown>(`${MANUAL}/${receiptId}/reverse`, 'POST', body)
      if (!payment(row) || row.source !== 'MANUAL' || row.id !== receiptId || row.status !== 'REVERSED') return invalid()
      return row as Receipt
    },
  }
}
export type FinanceApi = ReturnType<typeof createFinanceApi>
