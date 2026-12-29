import { requiresBasicInfo } from '../../basic-info/model.ts'
import type { SubscriptionEndReason } from '../../../shared/utils/subscription-end'
import type { TFunction } from 'i18next'
import type { Subscription } from '../types/purchase.types'

export type SubscriptionAccess = Pick<Subscription, 'status' | 'endsAt'> & Partial<Subscription>
export type SubscriptionPhase = 'scheduled' | 'basicInfo' | 'assessment' | 'assessmentUnavailable' | 'preparing' | 'delivered' | 'expired' | 'cancelled'

export function subscriptionPhase(sub: SubscriptionAccess, now = Date.now()): SubscriptionPhase {
  if (sub.status === 'CANCELLED' || sub.workflowStatus === 'CANCELLED') return 'cancelled'
  if (sub.endReason || sub.endedAt || sub.status === 'EXPIRED' || sub.workflowStatus === 'EXPIRED' || !sub.endsAt || !Number.isFinite(Date.parse(sub.endsAt)) || Date.parse(sub.endsAt) <= now) return 'expired'
  if (sub.workflowStatus === 'SCHEDULED' || sub.startsAt === null || (sub.startsAt && Date.parse(sub.startsAt) > now)) return 'scheduled'
  if (requiresBasicInfo(sub.basicInfoStatus, sub.workflowStatus)) return 'basicInfo'
  if (sub.deliveryStatus ? sub.deliveryStatus === 'DELIVERED' : sub.workflowStatus === 'DELIVERED' || !!sub.programRevision) return 'delivered'
  if (sub.workflowStatus === 'ASSESSMENT_SCOPE_UNAVAILABLE' || sub.assessmentStatus === 'SCOPE_UNAVAILABLE') return 'assessmentUnavailable'
  if (sub.workflowStatus === 'WAITING_FOR_ASSESSMENT' || sub.assessmentStatus === 'REQUIRED') return 'assessment'
  return 'preparing'
}

export const isCurrentSubscription = (phase: SubscriptionPhase) => !['cancelled', 'expired', 'scheduled'].includes(phase)
export const isPastSubscription = (phase: SubscriptionPhase) => phase === 'expired' || phase === 'cancelled'

export function publishedProgramServices(sub: SubscriptionAccess, now = Date.now()): (string | undefined)[] {
  const phase = subscriptionPhase(sub, now)
  if (!['preparing', 'delivered'].includes(phase)) return []
  // An explicit empty list means no published files. Only older responses lack this field.
  return Array.isArray(sub.publishedServices) ? [...new Set(sub.publishedServices.filter(Boolean))] : phase === 'delivered' && sub.programRevision ? [undefined] : []
}

export function phaseLabel(phase: SubscriptionPhase, t: TFunction, reason?: SubscriptionEndReason | null) {
  return t(phase === 'basicInfo' ? 'basicInfo.required' : phase === 'expired' && reason === 'COACH_ENDED' ? 'athleteSubscriptions.coachEnded' : `athleteSubscriptions.phase.${phase}.label`)
}
export function phaseDescription(phase: SubscriptionPhase, t: TFunction, reason?: SubscriptionEndReason | null) {
  return t(phase === 'basicInfo' ? 'basicInfo.phaseDescription' : phase === 'expired' && reason === 'COACH_ENDED' ? 'athleteSubscriptions.coachEndedDescription' : `athleteSubscriptions.phase.${phase}.description`)
}
export function phaseTone(phase: SubscriptionPhase) {
  return phase === 'delivered' ? 'bg-success-surface text-success-fg' : phase === 'basicInfo' || phase === 'assessment' || phase === 'assessmentUnavailable' || phase === 'preparing' ? 'bg-warning-surface text-warning-fg' : phase === 'cancelled' ? 'bg-danger-surface text-danger-fg' : 'bg-surface-muted text-fg-secondary'
}

export function subscriptionRoot(preview?: boolean) { return preview ? '/_preview/athlete' : '/athlete' }
export function subscriptionPath(id: number, preview?: boolean) { return `${subscriptionRoot(preview)}/subscriptions/${id}` }

export function subscriptionSource(sub: Pick<Subscription, 'source' | 'orderId'>, t: TFunction) {
  if (sub.source === 'LEGACY') return t('athleteSubscriptions.legacySource')
  if (sub.source === 'COACH_ASSIGNED' || (sub.source !== 'SITE_PURCHASE' && sub.orderId == null)) return t('athleteSubscriptions.coachSource')
  return t('athleteSubscriptions.onlineSource')
}

/** Calendar validity, not workout completion. Closed subscriptions never show remaining time. */
export function subscriptionValidity(sub: SubscriptionAccess, now = Date.now()) {
  if (!isCurrentSubscription(subscriptionPhase(sub, now))) return null
  const start = Date.parse(sub.startsAt ?? '')
  const end = Date.parse(sub.endsAt ?? '')
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
  return {
    elapsed: Math.max(0, Math.min(100, Math.round((now - start) / (end - start) * 100))),
    remainingDays: Math.max(0, Math.ceil((end - now) / 86400000)),
  }
}
