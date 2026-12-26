import { apiRequest, ApiError } from '../../shared/api/client'
import type { CreateReceipt, Granularity, ManualFilters, ManualGroup, ManualMeasures, ManualSummary, OnlineFilters, OnlineGroup, OnlineMeasures, OnlinePayment, OnlineSummary, Page, Receipt, ReceiptStatus, ReverseReceipt, Series } from './types'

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
  const items = data.items ?? data.content
  if (!Array.isArray(items) || !Number.isSafeInteger(data.totalElements) || data.totalElements < 0 || !Number.isSafeInteger(data.size) || data.size < 1 || !Number.isSafeInteger(data.page) || data.page < 0 || items.length > data.size) throw new Error('Invalid finance page')
  const totalPages = data.totalPages ?? Math.ceil(data.totalElements / data.size)
  if (!Number.isSafeInteger(totalPages) || totalPages < 0 || totalPages < Math.ceil(data.totalElements / data.size)) throw new Error('Invalid finance page count')
  return { items, page: data.page, size: data.size, totalElements: data.totalElements, totalPages }
}
export function createFinanceApi(accessToken: string) {
  async function call<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
    if (!accessToken) throw new ApiError(null, 'UNAUTHORIZED', 401, null)
    const result = await apiRequest<T>(path, { method, body, signal, cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` } })
    if (!result?.success || result.data == null) throw new ApiError(null, result?.code ?? 'UNKNOWN_ERROR', 500, null)
    return result.data
  }
  const read = <T>(path: string, query: Record<string, QueryValue>, signal?: AbortSignal) => call<T>(path + financeQuery(query), 'GET', undefined, signal)
  const page = async <T>(path: string, query: Record<string, QueryValue>, signal?: AbortSignal) => normalizeFinancePage(await read<RawPage<T>>(path, query, signal))
  return {
    manualList: (filters: ManualFilters, status: ReceiptStatus | undefined, index: number, signal?: AbortSignal) => page<Receipt>(MANUAL, { ...filters, status, page: index, size: 20 }, signal),
    create: (body: CreateReceipt) => call<Receipt>(MANUAL, 'POST', body),
    reverse: (id: number, body: ReverseReceipt) => call<Receipt>(`${MANUAL}/${id}/reverse`, 'POST', body),
    manualSummary: (filters: ManualFilters, signal?: AbortSignal) => read<ManualSummary>(MANUAL + '/summary', { ...filters }, signal),
    manualSeries: (filters: ManualFilters, granularity: Granularity, signal?: AbortSignal) => read<Series<ManualMeasures>>(MANUAL + '/series', { ...filters, granularity }, signal),
    manualGroups: (filters: ManualFilters, index: number, signal?: AbortSignal) => page<ManualGroup>(MANUAL + '/by-athlete', { ...filters, page: index, size: 20 }, signal),
    onlineList: (filters: OnlineFilters, index: number, signal?: AbortSignal) => page<OnlinePayment>(ONLINE, { ...filters, page: index, size: 20 }, signal),
    onlineSummary: (filters: OnlineFilters, signal?: AbortSignal) => read<OnlineSummary>(ONLINE + '/summary', { ...filters }, signal),
    onlineSeries: (filters: OnlineFilters, granularity: Granularity, signal?: AbortSignal) => read<Series<OnlineMeasures>>(ONLINE + '/series', { ...filters, granularity }, signal),
    onlineGroups: (filters: OnlineFilters, index: number, signal?: AbortSignal) => page<OnlineGroup>(ONLINE + '/by-athlete', { ...filters, page: index, size: 20 }, signal),
  }
}
export type FinanceApi = ReturnType<typeof createFinanceApi>
