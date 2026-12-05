import { apiRequest } from '../../../shared/api/client'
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
