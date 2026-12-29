import { apiRequest, ApiError } from '../../shared/api/client'
import { exactRial } from './format'
import { count, invalidFinanceResponse, manualGroup, manualSummary, object, onlineGroup, onlinePayment, onlineSummary, receipt, series, validated } from './response-validation'
import { manualKeys, onlineKeys } from './types'
import type { CreateReceipt, Granularity, ManualFilters, ManualMeasures, OnlineFilters, OnlineMeasures, Page, ReceiptStatus, ReverseReceipt } from './types'

const MANUAL = '/api/v1/users/me/coach/manual-payments'
const ONLINE = '/api/v1/orders/coach/payments'
type QueryValue = string | number | undefined
export function financeQuery(params: Record<string, QueryValue>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') query.set(key, String(value))
  return query.size ? '?' + query.toString() : ''
}
type RawPage<T> = Omit<Page<T>, 'items' | 'totalPages'> & { items?: T[]; content?: T[]; totalPages?: number }
export function normalizeFinancePage<T>(data: RawPage<T>): Page<T> {
  if (!object(data)) invalidFinanceResponse()
  const items = data.items ?? data.content
  if (!Array.isArray(items) || !count(data.totalElements) || !count(data.size) || data.size < 1 || data.size > 100 ||
      !count(data.page) || items.length > data.size || items.length > data.totalElements) invalidFinanceResponse()
  const totalPages = data.totalPages ?? Math.ceil(data.totalElements / data.size)
  if (!count(totalPages) || totalPages !== Math.ceil(data.totalElements / data.size)) invalidFinanceResponse()
  return { items, page: data.page, size: data.size, totalElements: data.totalElements, totalPages }
}
export function createFinanceApi(accessToken: string) {
  async function call(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<unknown> {
    if (!accessToken) throw new ApiError(null, 'UNAUTHORIZED', 401, null)
    const result = await apiRequest<unknown>(path, { method, body, signal, cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } })
    if (result?.success !== true || result.data == null) invalidFinanceResponse()
    return result.data
  }
  const read = (path: string, query: Record<string, QueryValue>, signal?: AbortSignal) => call(path + financeQuery(query), 'GET', undefined, signal)
  async function page<T>(path: string, query: Record<string, QueryValue>, check: (value: unknown) => value is T, identity: (row: T) => number, signal?: AbortSignal): Promise<Page<T>> {
    const data = await read(path, query, signal)
    if (!object(data) || (data.currency !== undefined && data.currency !== 'IRR')) invalidFinanceResponse()
    const result = normalizeFinancePage(data as unknown as RawPage<unknown>)
    const items = result.items.map(item => validated(item, check))
    if (new Set(items.map(identity)).size !== items.length) invalidFinanceResponse()
    return { ...result, items }
  }
  return {
    manualList: (filters: ManualFilters, status: ReceiptStatus | undefined, index: number, signal?: AbortSignal) => page(MANUAL, { ...filters, status, page: index, size: 20 }, receipt, r => r.id, signal),
    create: async (body: CreateReceipt) => {
      const row = validated(await call(MANUAL, 'POST', body), receipt)
      if (row.coachAthleteId !== body.coachAthleteId || exactRial(row.amount) !== BigInt(body.amount) || row.method !== body.method || Date.parse(row.paidAt) !== Date.parse(body.paidAt)) invalidFinanceResponse()
      return row
    },
    reverse: async (id: number, body: ReverseReceipt) => {
      const row = validated(await call(`${MANUAL}/${id}/reverse`, 'POST', body), receipt)
      if (row.id !== id || row.status !== 'REVERSED') invalidFinanceResponse()
      return row
    },
    manualSummary: async (filters: ManualFilters, signal?: AbortSignal) => validated(await read(MANUAL + '/summary', { ...filters }, signal), manualSummary),
    manualSeries: async (filters: ManualFilters, granularity: Granularity, signal?: AbortSignal) => {
      const data = await read(MANUAL + '/series', { ...filters, granularity }, signal)
      if (!series<ManualMeasures>(data, granularity, manualKeys, filters)) invalidFinanceResponse()
      return data
    },
    manualGroups: (filters: ManualFilters, index: number, signal?: AbortSignal) => page(MANUAL + '/by-athlete', { ...filters, page: index, size: 20 }, manualGroup, r => r.coachAthleteId, signal),
    onlineList: (filters: OnlineFilters, index: number, signal?: AbortSignal) => page(ONLINE, { ...filters, page: index, size: 20 }, onlinePayment, r => r.orderId, signal),
    onlineSummary: async (filters: OnlineFilters, signal?: AbortSignal) => validated(await read(ONLINE + '/summary', { ...filters }, signal), onlineSummary),
    onlineSeries: async (filters: OnlineFilters, granularity: Granularity, signal?: AbortSignal) => {
      const data = await read(ONLINE + '/series', { ...filters, granularity }, signal)
      if (!series<OnlineMeasures>(data, granularity, onlineKeys, filters)) invalidFinanceResponse()
      return data
    },
    onlineGroups: (filters: OnlineFilters, index: number, signal?: AbortSignal) => page(ONLINE + '/by-athlete', { ...filters, page: index, size: 20 }, onlineGroup, r => r.athleteId, signal),
  }
}
export type FinanceApi = ReturnType<typeof createFinanceApi>
