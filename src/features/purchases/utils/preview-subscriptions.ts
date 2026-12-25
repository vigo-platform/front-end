import type { TFunction } from 'i18next'
import type { Subscription } from '../types/purchase.types'

export function previewSubscriptions(t: TFunction): Subscription[] {
  const date = (days: number) => new Date(Date.now() + days * 86400000).toISOString()
  const base: Subscription = { subscriptionId: 8401, orderId: 7301, planId: 401, coachId: 202, planTitle: t('athleteDashboard.previewStrength'), amount: 1800000, currency: 'IRR', durationDays: 90, status: 'ACTIVE', planArchived: false, startsAt: date(-12), endsAt: date(78), createdAt: date(-12), assessmentStatus: 'SUBMITTED', deliveryStatus: 'DELIVERED', workflowStatus: 'DELIVERED', requiredServices: ['WORKOUT', 'NUTRITION', 'SUPPLEMENT'], publishedServices: ['WORKOUT', 'NUTRITION', 'SUPPLEMENT'], sharedFileAvailable: true, programRevision: 3, programAssignedAt: date(-8) }
  return [base,
    { ...base, subscriptionId: 8404, orderId: null, planId: 408, planTitle: t('athleteDashboard.previewNutrition'), amount: null, currency: null, durationDays: 30, startsAt: date(-1), endsAt: date(29), createdAt: date(-1), assessmentStatus: 'REQUIRED', deliveryStatus: 'WAITING_FOR_PROGRAM', workflowStatus: 'WAITING_FOR_ASSESSMENT', requiredServices: ['NUTRITION'], publishedServices: [], programRevision: 0, programAssignedAt: null, sharedFileAvailable: false },
    { ...base, subscriptionId: 8405, orderId: null, planId: 409, planTitle: t('athleteDashboard.previewWorkout'), amount: null, currency: null, startsAt: date(-2), endsAt: date(88), createdAt: date(-2), assessmentStatus: 'NOT_REQUIRED', deliveryStatus: 'WAITING_FOR_PROGRAM', workflowStatus: 'WAITING_FOR_PROGRAM', requiredServices: ['WORKOUT'], publishedServices: [], programRevision: 0, programAssignedAt: null, sharedFileAvailable: false },
    { ...base, subscriptionId: 8402, orderId: 7290, planId: 405, planTitle: t('athleteDashboard.previewMobility'), status: 'EXPIRED', workflowStatus: 'EXPIRED', startsAt: date(-60), endsAt: date(-30), durationDays: 30, sharedFileAvailable: false },
    { ...base, subscriptionId: 8403, orderId: 7284, planId: 406, planTitle: t('athleteDashboard.previewCore'), status: 'CANCELLED', workflowStatus: 'CANCELLED', startsAt: date(-90), endsAt: date(-60), durationDays: 30, sharedFileAvailable: false },
  ]
}
