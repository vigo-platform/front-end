import { requiresBasicInfo } from '../../basic-info/model.ts'
import type { TFunction } from 'i18next'
import type { CoachSubscription } from '../types/coach.types'

export function isLiveSubscription(item: CoachSubscription) {
  const now = Date.now()
  return coachSubscriptionState(item, now) === 'ACTIVE' && Date.parse(item.starts_at) <= now && Date.parse(item.ends_at) > now
}

/** Preview only. Authenticated assignment is validated atomically by User service. */
export function hasAssignmentOverlap(items: CoachSubscription[], rosterId: number, accountId: number | null, planId: number, startsAt: number, endsAt: number, now = Date.now()) {
  return items.some(item => {
    if (item.plan_id !== planId || item.subscription_status !== 'ACTIVE' || item.end_reason ||
        (item.roster_athlete_id !== rosterId && (accountId === null || item.athlete_id !== accountId))) return false
    const start = Date.parse(item.starts_at)
    const end = Date.parse(item.ends_at)
    return (start <= now && end > now) || (start < endsAt && end > startsAt)
  })
}

/** Delivery completes only after every required service has a published file. */
export function isProgramDelivered(item: Pick<CoachSubscription, 'delivery_status' | 'workflow_status' | 'program_revision'>) {
  if (item.delivery_status) return item.delivery_status === 'DELIVERED'
  return item.workflow_status === 'DELIVERED' || item.program_revision > 0
}

/** Includes scheduled/assessment terms that have not yet been delivered; closed terms never enter the queue. */
export function isPendingProgram(item: CoachSubscription) {
  return item.subscription_status === 'ACTIVE' && !item.end_reason && Date.parse(item.ends_at) > Date.now() &&
    !['EXPIRED', 'CANCELLED', 'PENDING_PAYMENT'].includes(item.workflow_status) && !isProgramDelivered(item)
}

/** Keep subscription lifecycle separate from the delivery workflow. */
export function coachSubscriptionState(item:CoachSubscription,now=Date.now()) {
  if (item.subscription_status==='CANCELLED' || item.workflow_status==='CANCELLED') return 'CANCELLED'
  if (item.end_reason || item.subscription_status==='EXPIRED' || item.workflow_status==='EXPIRED') return 'EXPIRED'
  if (item.subscription_status==='PENDING_PAYMENT' || item.workflow_status==='PENDING_PAYMENT') return 'PENDING_PAYMENT'
  if (item.subscription_status==='ACTIVE') {
    if (Date.parse(item.ends_at)<=now) return 'EXPIRED'
    if (Date.parse(item.starts_at)>now) return 'SCHEDULED'
    return 'ACTIVE'
  }
  return item.subscription_status
}

export function coachProgramAction(item: CoachSubscription, t: TFunction) {
  if (['EXPIRED', 'CANCELLED'].includes(coachSubscriptionState(item))) return t('coachUi.delivery.status')
  if (requiresBasicInfo(item.basic_info_status,item.workflow_status)) return t('basicInfo.open')
  if (isProgramDelivered(item)) return t('coachUi.delivery.view')
  if (item.program_revision > 0) return t('coachUi.delivery.complete')
  return t(item.can_send_program ? 'coachUi.delivery.prepare' : 'coachUi.delivery.status')
}

/** Use the same semantic color for each state in every coach view. */
export function coachStatusTone(status:string) {
  switch (normalizeCoachWorkflowStatus(status)) {
    case 'WAITING_FOR_PROGRAM': return 'pending'
    case 'WAITING_FOR_BASIC_INFO': return 'assessment'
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
  if(state==='ACTIVE'&&requiresBasicInfo(item.basic_info_status,item.workflow_status)) return 'WAITING_FOR_BASIC_INFO'
  if(item.workflow_status==='WAITING_FOR_PLAN_FILE'&&item.can_publish) return 'READY_TO_PUBLISH'
  const status=normalizeCoachWorkflowStatus(item.workflow_status)
  if(status==='DELIVERED'&&item.delivery_status==='WAITING_FOR_PROGRAM') return 'WAITING_FOR_PROGRAM'
  return status
}

/** Only the server grants this mutation; never infer permission from source or status. */
export function canEndSubscription(item: CoachSubscription) {
  return item.can_end === true && coachSubscriptionState(item) === 'ACTIVE'
}

/** Mirror the contract in preview only; production uses the complete PATCH response. */
export function previewEndSubscription(item: CoachSubscription, now = Date.now()): CoachSubscription {
  if (item.can_end !== true || coachSubscriptionState(item, now) !== 'ACTIVE') return item
  const endedAt = new Date(now).toISOString()
  return {...item, subscription_status:'EXPIRED', workflow_status:'EXPIRED',
    scheduled_ends_at:item.scheduled_ends_at ?? item.ends_at, ends_at:endedAt, ended_at:endedAt,
    end_reason:'COACH_ENDED', can_end:false, can_send_program:false, can_publish:false}
}
