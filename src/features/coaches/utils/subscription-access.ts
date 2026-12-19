import type { CoachSubscription } from '../types/coach.types'

export function isLiveSubscription(item: CoachSubscription) {
  const now = Date.now()
  return item.subscription_status === 'ACTIVE' && Date.parse(item.starts_at) <= now && Date.parse(item.ends_at) > now
}

