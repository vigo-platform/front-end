import type { TFunction } from 'i18next'
import type { CoachSubscription } from '../types/coach.types'

export function isLiveSubscription(item: CoachSubscription) {
  const now = Date.now()
  return item.subscription_status === 'ACTIVE' && Date.parse(item.starts_at) <= now && Date.parse(item.ends_at) > now
}

/** Delivery completes only after every required service has a published file. */
export function isProgramDelivered(item: Pick<CoachSubscription, 'delivery_status' | 'workflow_status' | 'program_revision'>) {
  if (item.delivery_status) return item.delivery_status === 'DELIVERED'
  return item.workflow_status === 'DELIVERED' || item.program_revision > 0
}

/** Includes scheduled/assessment terms that have not yet been delivered; closed terms never enter the queue. */
export function isPendingProgram(item: CoachSubscription) {
  return item.subscription_status === 'ACTIVE' && Date.parse(item.ends_at) > Date.now() &&
    !['EXPIRED', 'CANCELLED', 'PENDING_PAYMENT'].includes(item.workflow_status) && !isProgramDelivered(item)
}

/** Keep subscription lifecycle separate from the delivery workflow. */
export function coachSubscriptionState(item:CoachSubscription,now=Date.now()) {
  if (item.subscription_status==='CANCELLED' || item.workflow_status==='CANCELLED') return 'CANCELLED'
  if (item.subscription_status==='EXPIRED' || item.workflow_status==='EXPIRED') return 'EXPIRED'
  if (item.subscription_status==='PENDING_PAYMENT' || item.workflow_status==='PENDING_PAYMENT') return 'PENDING_PAYMENT'
  if (item.subscription_status==='ACTIVE') {
    if (Date.parse(item.ends_at)<=now) return 'EXPIRED'
    if (Date.parse(item.starts_at)>now) return 'SCHEDULED'
    return 'ACTIVE'
  }
  return item.subscription_status
}

export function coachProgramAction(item: CoachSubscription, t: TFunction) {
  if (isProgramDelivered(item)) return t('coachUi.delivery.view')
  if (item.program_revision > 0) return t('coachUi.delivery.complete')
  return t(item.can_send_program ? 'coachUi.delivery.prepare' : 'coachUi.delivery.status')
}

/** Use the same semantic color for each state in every coach view. */
export function coachStatusTone(status:string) {
  switch (normalizeCoachWorkflowStatus(status)) {
    case 'WAITING_FOR_PROGRAM': return 'pending'
    case 'WAITING_FOR_ASSESSMENT': return 'assessment'
    case 'PROGRAM_DRAFT': return 'draft'
    case 'READY_TO_PUBLISH': return 'ready'
    case 'DELIVERED': return 'delivered'
    case 'ACTIVE': return 'active'
    case 'SCHEDULED': return 'scheduled'
    case 'PENDING_PAYMENT': return 'payment'
    case 'CANCELLED': case 'ASSESSMENT_SCOPE_UNAVAILABLE': return 'danger'
    default: return 'neutral'
  }
}

/** Compatibility with older server responses, not a distinct program state. */
export function normalizeCoachWorkflowStatus(status:string) {
  return status==='WAITING_FOR_PLAN_FILE' ? 'PROGRAM_DRAFT' : status
}

export function coachDisplayStatus(item:CoachSubscription) {
  const state=coachSubscriptionState(item)
  if(state!=='ACTIVE'&&state!=='SCHEDULED') return state
  if(item.workflow_status==='WAITING_FOR_PLAN_FILE'&&item.can_publish) return 'READY_TO_PUBLISH'
  const status=normalizeCoachWorkflowStatus(item.workflow_status)
  if(status==='DELIVERED'&&item.delivery_status==='WAITING_FOR_PROGRAM') return 'WAITING_FOR_PROGRAM'
  return status
}

