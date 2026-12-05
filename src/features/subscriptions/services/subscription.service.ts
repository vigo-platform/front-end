import { apiRequest } from '../../../shared/api/client'
import { parseSubscriptionPage } from '../types/subscription-page'

export const COACH_SUBSCRIPTION_PAGE_SIZE = 20

export async function getCoachSubscriptions(accessToken: string, page: number, signal: AbortSignal) {
  const query = new URLSearchParams({ page: String(page), size: String(COACH_SUBSCRIPTION_PAGE_SIZE) })
  const response = await apiRequest<unknown>('/api/v1/coaches/me/subscriptions?' + query.toString(), {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + accessToken },
    cache: 'no-store',
    signal,
  })
  if (response?.success !== true) throw new Error('Invalid subscription envelope')
  return parseSubscriptionPage(response.data, page, COACH_SUBSCRIPTION_PAGE_SIZE)
}
