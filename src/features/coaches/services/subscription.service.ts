import { ApiError, apiRequest } from '../../../shared/api/client'
import type {
  AssignCoachProgramRequest,
  CoachSubscription,
  CoachSubscriptionQuery,
} from '../types/coach.types'

const auth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
})

function normalizeSubscriptions(data: unknown): CoachSubscription[] {
  if (Array.isArray(data)) return data as CoachSubscription[]
  if (!data || typeof data !== 'object') return []

  const value = data as Record<string, unknown>
  if (Array.isArray(value.content)) return value.content as CoachSubscription[]
  if (Array.isArray(value.items)) return value.items as CoachSubscription[]
  return []
}

export const coachSubscriptionService = {
  async getMySubscriptions(accessToken: string, params: CoachSubscriptionQuery = {}) {
    const query = new URLSearchParams()
    if (params.page !== undefined) query.set('page', String(params.page))
    if (params.size !== undefined) query.set('size', String(params.size))
    const suffix = query.size ? `?${query.toString()}` : ''

    const response = await apiRequest<unknown>(
      `/api/v1/coaches/me/subscriptions${suffix}`,
      auth(accessToken),
    )
    return normalizeSubscriptions(response.data)
  },

  async getAllMySubscriptions(accessToken: string) {
    const items: CoachSubscription[] = []
    const size = 100
    let page = 0
    while (true) {
      const response = await apiRequest<{ content: CoachSubscription[]; totalPages: number }>(
        `/api/v1/coaches/me/subscriptions?page=${page}&size=${size}`,
        { ...auth(accessToken), cache: 'no-store' },
      )
      if (!response?.success || !Array.isArray(response.data?.content) || !Number.isSafeInteger(response.data.totalPages))
        throw new ApiError(null, 'INVALID_SUBSCRIPTION_RESPONSE', 502, null)
      items.push(...response.data.content)
      if (++page >= response.data.totalPages) return items
    }
  },

  async assignProgram(
    accessToken: string,
    subscriptionId: string | number,
    data: AssignCoachProgramRequest,
  ) {
    return (await apiRequest<null>(
      `/api/v1/coaches/me/subscriptions/${encodeURIComponent(String(subscriptionId))}/program`,
      { ...auth(accessToken), method: 'PUT', body: data },
    )).data
  },
}
