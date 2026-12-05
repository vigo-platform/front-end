import { apiRequest } from '../../../shared/api/client'
import type { OrderDetails, OrderPage, SubscriptionPage } from '../types/purchase.types'

const auth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
})

export const purchaseService = {
  async createPurchase(accessToken: string, planId: number, idempotencyKey: string) {
    return (await apiRequest<{ orderId: number }>(
      `/api/v1/users/me/plans/${encodeURIComponent(String(planId))}/purchase`,
      { ...auth(accessToken), method: 'POST', body: { idempotencyKey } },
    )).data
  },

  async getOrder(accessToken: string, orderId: string | number, signal?: AbortSignal) {
    return (await apiRequest<OrderDetails>(
      `/api/v1/orders/${encodeURIComponent(String(orderId))}`,
      { ...auth(accessToken), signal },
    )).data
  },

  async payOrderForTesting(accessToken: string, orderId: string | number) {
    return (await apiRequest<OrderDetails>(
      `/api/v1/orders/${encodeURIComponent(String(orderId))}/fake-payment`,
      { ...auth(accessToken), method: 'POST' },
    )).data
  },

  async listOrders(accessToken: string, page = 0, size = 20, filters: Record<string, string> = {}) {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    Object.entries(filters).forEach(([key, value]) => { if (value.trim()) query.set(key, value.trim()) })
    return (await apiRequest<OrderPage>(
      `/api/v1/orders?${query.toString()}`,
      auth(accessToken),
    )).data
  },

  async listSubscriptions(accessToken: string, active: boolean, page = 0, size = 20) {
    const query = new URLSearchParams({ active: String(active), page: String(page), size: String(size) })
    return (await apiRequest<SubscriptionPage>(
      `/api/v1/users/me/subscriptions?${query.toString()}`,
      auth(accessToken),
    )).data
  },
}
