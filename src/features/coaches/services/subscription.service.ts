import { ApiError, apiRequest } from '../../../shared/api/client'
import type {
  CoachSubscription,
  CoachSubscriptionQuery,
} from '../types/coach.types'

import type { ServiceFile } from '../../storage/services/subscription-files.service'

export interface Enrollment {
  planId: number
  assessmentRequired: boolean
  idempotencyKey: string
  durationDays?: number
  amount?: number
  startsAt?: string
  description?: string
}
const base = '/api/v1/coaches/me'
const auth = (accessToken: string) => ({
  cache: 'no-store' as const,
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

  async getAllMySubscriptions(accessToken: string, rosterId?:number) {
    const route = rosterId ? `${base}/athletes/${rosterId}/subscriptions` : `${base}/subscriptions`
    const items: CoachSubscription[] = []
    const size = 100
    let page = 0
    while (true) {
      const response = await apiRequest<{ content: CoachSubscription[]; totalPages: number }>(
        `${route}?page=${page}&size=${size}`,
        auth(accessToken),
      )
      if (!response?.success || !Array.isArray(response.data?.content) || !Number.isSafeInteger(response.data.totalPages))
        throw new ApiError(null, 'INVALID_SUBSCRIPTION_RESPONSE', 502, null)
      items.push(...response.data.content)
      if (++page >= response.data.totalPages) return items
    }
  },

  async detail(token: string, id: number) {
    const response = await apiRequest<CoachSubscription>(`${base}/subscriptions/${id}`, auth(token))
    if (!response?.success || response.data?.subscription_id !== id) throw new ApiError(null, 'INVALID_SUBSCRIPTION_RESPONSE', 502, null)
    return response.data
  },
  async latest(token: string, rosterId: number) {
    return (await apiRequest<{program: CoachSubscription; files: ServiceFile[]} | null>(
      `${base}/athletes/${rosterId}/programs/latest`, auth(token))).data
  },
  async enroll(token: string, rosterId: number, body: Enrollment) {
    const response = await apiRequest<CoachSubscription>(`${base}/athletes/${rosterId}/subscriptions`, {
      ...auth(token), method: 'POST', body,
    })
    if (!response?.success || response.data?.roster_athlete_id !== rosterId || !Number.isSafeInteger(response.data.subscription_id) || response.data.subscription_id <= 0)
      throw new ApiError(null, 'INVALID_SUBSCRIPTION_RESPONSE', 502, null)
    return response.data
  },
  async update(token: string, id: number, body: {amount?: number; description: string} | null) {
    return (await apiRequest<CoachSubscription>(`${base}/subscriptions/${id}${body ? '' : '/cancel'}`, {
      ...auth(token), method: 'PATCH', body: body ?? undefined,
    })).data
  },
}
