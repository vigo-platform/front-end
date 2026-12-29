import { validBasicInfo, type BasicInfo } from '../../basic-info/model.ts'
import { ApiError, apiRequest } from '../../../shared/api/client'
import type { ApiResponse } from '../../../shared/api/types'
import type { OrderDetails, OrderPage, Subscription, SubscriptionPage } from '../types/purchase.types'

const auth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
  cache: 'no-store' as const,
})
const positiveId = (value: number) => Number.isSafeInteger(value) && value > 0

function invalidResponse(): never {
  throw new ApiError(null, 'INVALID_PURCHASE_RESPONSE', 502, null)
}

function data<T>(response: ApiResponse<T>): T {
  if (!response || !response.success || response.data == null) {
    throw new ApiError(null, response?.code ?? 'INVALID_PURCHASE_RESPONSE', 502, response?.data)
  }
  return response.data
}

function validateOrder(order: OrderDetails, orderId?: string | number) {
  if (!order || !positiveId(order.orderId) || (orderId !== undefined && String(order.orderId) !== String(orderId)) ||
      !order.plan || !positiveId(order.plan.planId) || !positiveId(order.plan.coachId) ||
      typeof order.plan.title !== 'string' || typeof order.plan.currency !== 'string' ||
      !Number.isSafeInteger(order.plan.amount) || order.plan.amount < 0 ||
      !positiveId(order.plan.durationDays) || !['CREATED', 'PROCESSING', 'SETTLED', 'CANCELLED'].includes(order.status) ||
      ![null, 'PENDING', 'ACTIVATED'].includes(order.subscriptionActivationStatus)) invalidResponse()
  return order
}

export const purchaseService = {
  async createPurchase(accessToken: string, planId: number, idempotencyKey: string, basicInfo: BasicInfo) {
    if (!validBasicInfo(basicInfo)) throw new ApiError(null,'BASIC_INFO_REQUIRED',400,null)
    const result = data(await apiRequest<{ orderId: number }>(
      `/api/v1/users/me/plans/${encodeURIComponent(String(planId))}/purchase`,
      { ...auth(accessToken), method: 'POST', body: { idempotencyKey, basicInfo } },
    ))
    if (!positiveId(result.orderId)) invalidResponse()
    return result
  },

  async getOrder(accessToken: string, orderId: string | number, signal?: AbortSignal) {
    return validateOrder(data(await apiRequest<OrderDetails>(
      `/api/v1/orders/${encodeURIComponent(String(orderId))}`,
      { ...auth(accessToken), signal },
    )), orderId)
  },

  async payOrderForTesting(accessToken: string, orderId: string | number) {
    return validateOrder(data(await apiRequest<OrderDetails>(
      `/api/v1/orders/${encodeURIComponent(String(orderId))}/fake-payment`,
      { ...auth(accessToken), method: 'POST' },
    )), orderId)
  },

  async listOrders(accessToken: string, page = 0, size = 20, filters: Record<string, string> = {}, signal?: AbortSignal) {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    Object.entries(filters).forEach(([key, value]) => { if (value.trim()) query.set(key, value.trim()) })
    const result = data(await apiRequest<OrderPage>(
      `/api/v1/orders?${query.toString()}`,
      { ...auth(accessToken), signal },
    ))
    if (!Array.isArray(result.items)) invalidResponse()
    result.items.forEach(order => validateOrder(order))
    return result
  },

  async listSubscriptions(accessToken: string, active: boolean, page = 0, size = 20, signal?: AbortSignal) {
    const query = new URLSearchParams({ active: String(active), page: String(page), size: String(size) })
    const result = data(await apiRequest<SubscriptionPage>(
      `/api/v1/users/me/subscriptions?${query.toString()}`,
      { ...auth(accessToken), signal },
    ))
    if (!Array.isArray(result.content)) invalidResponse()
    return result
  },

  // User currently exposes only the paginated, athlete-scoped subscription endpoint.
  async findSubscription(accessToken: string, key: 'subscriptionId' | 'orderId', id: number, signal?: AbortSignal): Promise<Subscription | null> {
    if (!positiveId(id)) return null
    for (const active of [true, false]) {
      for (let page = 0; ; page++) {
        signal?.throwIfAborted()
        const result = await purchaseService.listSubscriptions(accessToken, active, page, 100, signal)
        if (!Number.isSafeInteger(result.totalPages) || result.totalPages < 0 || result.page !== page) invalidResponse()
        const found = result.content.find(item => item[key] === id)
        if (found) return found
        if (page + 1 >= result.totalPages) break
      }
    }
    return null
  },
}
