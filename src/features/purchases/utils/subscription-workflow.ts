import type { Subscription } from '../types/purchase.types'

export type SubscriptionAccess = Pick<Subscription, 'status' | 'endsAt'> & Partial<Subscription>
export type SubscriptionPhase = 'scheduled' | 'assessment' | 'assessmentUnavailable' | 'preparing' | 'delivered' | 'expired' | 'cancelled'

export function subscriptionPhase(sub: SubscriptionAccess, now = Date.now()): SubscriptionPhase {
  if (sub.status === 'CANCELLED' || sub.workflowStatus === 'CANCELLED') return 'cancelled'
  if (sub.status === 'EXPIRED' || sub.workflowStatus === 'EXPIRED' || !sub.endsAt || !Number.isFinite(Date.parse(sub.endsAt)) || Date.parse(sub.endsAt) <= now) return 'expired'
  if (sub.workflowStatus === 'SCHEDULED' || sub.startsAt === null || (sub.startsAt && Date.parse(sub.startsAt) > now)) return 'scheduled'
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

const labels: Record<SubscriptionPhase, [string, string, string, string]> = {
  scheduled: ['در انتظار شروع', 'Scheduled', 'با رسیدن تاریخ شروع، مراحل برنامه فعال می‌شوند.', 'Your program steps become available on the start date.'],
  assessment: ['نیاز به تکمیل ارزیابی', 'Assessment required', 'ارزیابی را تکمیل و برای مربی ارسال کنید تا برنامه شما آماده شود.', 'Submit your assessment so your coach can prepare your program.'],
  assessmentUnavailable: ['ارزیابی در دسترس نیست', 'Assessment unavailable', 'برای بررسی امکان دریافت برنامه با مربی یا پشتیبانی تماس بگیرید.', 'Contact your coach or support to review access to the program.'],
  preparing: ['در حال آماده‌سازی', 'Being prepared', 'بعد از انتشار برنامه توسط مربی، فایل‌های اختصاصی اینجا قرار می‌گیرند.', 'Your individual files will appear after your coach publishes the program.'],
  delivered: ['برنامه تحویل شده', 'Program delivered', 'آخرین نسخه برنامه منتشرشده توسط مربی آماده دریافت است.', 'The latest published program revision is ready to access.'],
  expired: ['اشتراک پایان یافته', 'Subscription ended', 'بازه اعتبار اشتراک تمام شده و دسترسی به فایل‌ها بسته است.', 'The subscription period has ended and file access is closed.'],
  cancelled: ['اشتراک لغو شده', 'Subscription cancelled', 'این اشتراک لغو شده و دسترسی به فایل‌ها بسته است.', 'This subscription was cancelled and file access is closed.'],
}

export function phaseLabel(phase: SubscriptionPhase, fa: boolean) { return labels[phase][fa ? 0 : 1] }
export function phaseDescription(phase: SubscriptionPhase, fa: boolean) { return labels[phase][fa ? 2 : 3] }
export function phaseTone(phase: SubscriptionPhase) {
  return phase === 'delivered' ? 'bg-success-surface text-success-fg' : phase === 'assessment' || phase === 'assessmentUnavailable' ? 'bg-warning-surface text-warning-fg' : phase === 'cancelled' ? 'bg-danger-surface text-danger-fg' : 'bg-surface-muted text-fg-secondary'
}

export function subscriptionRoot(preview?: boolean) { return preview ? '/_preview/athlete' : '/athlete' }
export function subscriptionPath(id: number, preview?: boolean) { return `${subscriptionRoot(preview)}/subscriptions/${id}` }

export function subscriptionSource(sub: Pick<Subscription, 'source' | 'orderId'>, fa: boolean) {
  if (sub.source === 'LEGACY') return fa ? 'اشتراک قدیمی' : 'Legacy subscription'
  if (sub.source === 'COACH_ASSIGNED' || (sub.source !== 'SITE_PURCHASE' && sub.orderId == null)) return fa ? 'تخصیص مربی' : 'Coach assigned'
  return fa ? 'خرید آنلاین' : 'Online purchase'
}
