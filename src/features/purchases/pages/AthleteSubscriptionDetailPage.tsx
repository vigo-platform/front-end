import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import { Button } from '../../../shared/components/ui'
import { formatDateValue } from '../../../shared/utils/date'
import { isPersianLanguage } from '../../../shared/utils/language'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../services/purchase.service'
import { previewSubscriptions } from '../utils/preview-subscriptions'
import { formatOrderAmount } from '../utils/order-state'
import { isCurrentSubscription, isPastSubscription, phaseDescription, phaseLabel, subscriptionPath, subscriptionPhase, subscriptionRoot, subscriptionSource } from '../utils/subscription-workflow'
import { SubscriptionStatus } from '../components/SubscriptionCard'
import SubscriptionFileActions from '../components/SubscriptionFileActions'
import AthleteProgramPanel from '../../programs/components/AthleteProgramPanel'
import type { Subscription } from '../types/purchase.types'

export function SubscriptionDetails({ subscription: sub }: { subscription: Subscription }) {
  const { i18n } = useTranslation()
  const { isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => fa ? f : e
  const phase = subscriptionPhase(sub)
  const current = isCurrentSubscription(phase)
  const closed = isPastSubscription(phase)
  const date = (value?: string | null) => formatDateValue(value ?? null, fa, { dateStyle: 'medium' })
  const assessmentRequired = sub.assessmentStatus !== 'NOT_REQUIRED'
  const steps = [
    { label: tr('شروع اشتراک', 'Subscription starts'), done: phase !== 'scheduled' && !closed, active: phase === 'scheduled', note: date(sub.startsAt) },
    ...(assessmentRequired ? [{ label: tr('ارزیابی', 'Assessment'), done: sub.assessmentStatus === 'SUBMITTED' || phase === 'delivered', active: phase === 'assessment' || phase === 'assessmentUnavailable', note: sub.assessmentStatus === 'SUBMITTED' ? tr('ارسال شده', 'Submitted') : phase === 'assessment' ? tr('در انتظار اقدام شما', 'Your action required') : phase === 'assessmentUnavailable' ? tr('در دسترس نیست', 'Unavailable') : '' }] : []),
    { label: tr('آماده‌سازی مربی', 'Coach preparation'), done: phase === 'delivered', active: phase === 'preparing', note: phase === 'preparing' ? tr('در انتظار انتشار', 'Awaiting publication') : '' },
    { label: tr('دریافت برنامه', 'Access program'), done: phase === 'delivered', active: phase === 'delivered', note: phase === 'delivered' && sub.programRevision ? `${tr('نسخه', 'Revision')} ${sub.programRevision.toLocaleString(fa ? 'fa-IR' : 'en-US')}` : '' },
  ]
  return <div className="space-y-5">
    <section className="overflow-hidden rounded-[26px] border border-border-default bg-surface">
      <div className="space-y-4 border-b border-border-default bg-surface-subtle p-5 sm:p-7"><SubscriptionStatus subscription={sub} fa={fa}/><h1 dir="auto" className="break-words text-2xl font-extrabold text-fg sm:text-4xl">{sub.planTitle}</h1><p className="text-sm text-fg-muted">{tr('اشتراک', 'Subscription')} <bdi>#{sub.subscriptionId}</bdi> · {subscriptionSource(sub, fa)}</p></div>
      <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 sm:p-7">{[[tr('شروع', 'Starts'), date(sub.startsAt)], [tr('پایان اعتبار', 'Valid until'), date(sub.endsAt)], [tr('مدت اشتراک', 'Duration'), sub.durationDays != null ? `${sub.durationDays.toLocaleString(fa ? 'fa-IR' : 'en-US')} ${tr('روز', 'days')}` : '—'], [tr('آخرین تحویل', 'Last delivery'), date(sub.programAssignedAt)]].map(([label, value]) => <div key={label} className="min-w-0"><p className="text-xs text-fg-muted">{label}</p><p className="mt-2 break-words text-sm font-bold text-fg">{value}</p></div>)}</div>
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <section className="rounded-[26px] border border-border-default bg-surface p-5 sm:p-7">
          <h2 className="text-lg font-extrabold text-fg">{tr('مسیر دریافت برنامه', 'Your program journey')}</h2>
          <div className={`mt-4 rounded-2xl border p-4 ${phase === 'assessment' || phase === 'assessmentUnavailable' ? 'border-warning-border bg-warning-surface' : phase === 'delivered' ? 'border-success-border bg-success-surface' : 'border-border-default bg-surface-subtle'}`}><h3 className="font-bold text-fg">{phaseLabel(phase, fa)}</h3><p className="mt-2 text-sm leading-6 text-fg-secondary">{phaseDescription(phase, fa)}</p>{phase === 'assessment' && !isPreview && <Link className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-on-brand" to={subscriptionPath(sub.subscriptionId) + '/assessment'}>{tr('تکمیل و ارسال ارزیابی', 'Complete & submit assessment')}</Link>}</div>
          {!closed && <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={tr('مراحل آماده‌سازی', 'Preparation steps')}>{steps.map((step, index) => <li key={step.label} aria-current={step.active ? 'step' : undefined} className="flex min-w-0 flex-col items-start gap-2"><span className={`grid size-9 place-items-center rounded-full text-sm font-bold ${step.done ? 'bg-brand text-on-brand' : step.active ? 'border-2 border-brand text-brand' : 'bg-surface-muted text-fg-muted'}`}>{step.done ? '✓' : (index + 1).toLocaleString(fa ? 'fa-IR' : 'en-US')}</span><span className="text-sm font-bold text-fg">{step.label}</span>{step.note && <span className="text-xs text-fg-muted">{step.note}</span>}</li>)}</ol>}
          {current && sub.assessmentStatus === 'NOT_REQUIRED' && <p className="mt-4 text-xs text-fg-muted">{tr('این اشتراک نیازی به ارزیابی ندارد.', 'This subscription does not require assessment.')}</p>}
          {current && sub.assessmentStatus === 'SUBMITTED' && !isPreview && <Link to={subscriptionPath(sub.subscriptionId) + '/assessment'} className="mt-4 inline-flex text-sm font-bold text-brand hover:underline">{tr('مشاهده ارزیابی ارسال‌شده', 'View submitted assessment')}</Link>}
        </section>
        <section id="program-files" className="scroll-mt-24 rounded-[26px] border border-border-default bg-surface p-5 sm:p-7"><div className="mb-5"><h2 className="text-lg font-extrabold text-fg">{tr('برنامه‌ها و فایل‌های این اشتراک', 'Programs & files for this subscription')}</h2><p className="mt-1 text-sm leading-6 text-fg-muted">{tr('هر خدمت به‌صورت جداگانه، مطابق با پلن شما نمایش داده می‌شود.', 'Each service is shown separately according to your plan.')}</p></div><AthleteProgramPanel subscriptionId={sub.subscriptionId} active={current}/><SubscriptionFileActions key={`${sub.subscriptionId}:${sub.programRevision}`} subscription={sub} detailed showAssessment={false}/></section>
      </div>
      <aside className="space-y-4 rounded-[26px] border border-border-default bg-surface p-5 sm:p-6"><h2 className="font-extrabold text-fg">{tr('اطلاعات ثبت اشتراک', 'Subscription registration')}</h2><dl className="space-y-4 text-sm"><div><dt className="text-fg-muted">{tr('تاریخ ثبت', 'Registered on')}</dt><dd className="mt-1 font-bold text-fg">{date(sub.createdAt)}</dd></div><div><dt className="text-fg-muted">{tr('نوع ثبت', 'Registration type')}</dt><dd className="mt-1 font-bold text-fg">{subscriptionSource(sub, fa)}</dd></div>{sub.amount != null && <div><dt className="text-fg-muted">{tr('مبلغ ثبت‌شده', 'Recorded amount')}</dt><dd className="mt-1 font-bold text-fg">{formatOrderAmount(sub.amount, sub.currency, i18n.language)}</dd></div>}</dl>{sub.orderId != null ? <div className="border-t border-border-default pt-4"><p className="text-xs leading-5 text-fg-muted">{tr('وضعیت پرداخت و رسید مالی در سفارش مرتبط قرار دارد.', 'Payment status and financial details are in the related order.')}</p>{!isPreview && <Link to={`/athlete/orders/${sub.orderId}`} className="mt-3 inline-flex text-sm font-bold text-brand hover:underline">{tr('مشاهده سفارش', 'View order')} <bdi>#{sub.orderId}</bdi></Link>}</div> : <p className="border-t border-border-default pt-4 text-xs leading-5 text-fg-muted">{tr('برای این اشتراک سفارش آنلاین مرتبط ثبت نشده است.', 'No online order is associated with this subscription.')}</p>}{sub.planArchived && <p className="rounded-xl bg-surface-muted p-3 text-xs leading-5 text-fg-secondary">{tr('پلن از فروش خارج شده است؛ اعتبار این اشتراک مستقل از وضعیت فروش پلن است.', 'The plan is archived; this subscription has its own validity period.')}</p>}</aside>
    </div>
  </div>
}

function DetailContent({ id, byOrder }: { id: string; byOrder: boolean }) {
  const { accessToken, isPreview } = useAuth()
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => fa ? f : e
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const numericId = Number(id)
        const key = byOrder ? 'orderId' : 'subscriptionId'
        const found = !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(numericId) ? null : isPreview ? previewSubscriptions(fa).find(item => item[key] === numericId) ?? null : accessToken ? await purchaseService.findSubscription(accessToken, key, numericId, controller.signal) : null
        if (!controller.signal.aborted) { setSub(found); setError('') }
      } catch (e) {
        if (!controller.signal.aborted) { setSub(null); setError(getUserErrorMessage(e, t, 'purchaseHistory.loadError')) }
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }
    void load()
    return () => controller.abort()
  }, [accessToken, attempt, byOrder, fa, id, isPreview, t])
  const root = subscriptionRoot(isPreview)
  const refresh = () => { setLoading(true); setError(''); setAttempt(n => n + 1) }
  return <div className="mx-auto max-w-[1300px] space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><Link className="inline-flex items-center gap-2 text-sm font-bold text-fg-secondary hover:text-fg" to={`${root}/subscriptions${sub && isPastSubscription(subscriptionPhase(sub)) ? '?tab=past' : ''}`}><span aria-hidden="true">{fa ? '→' : '←'}</span>{tr('بازگشت به اشتراک‌ها', 'Back to subscriptions')}</Link><Button variant="outline" disabled={loading} onClick={refresh}>{tr('تازه‌سازی وضعیت', 'Refresh status')}</Button></header>{loading ? <div role="status" aria-label={tr('در حال بارگذاری', 'Loading')} className="space-y-4"><Skeleton className="h-48 rounded-3xl"/><Skeleton className="h-64 rounded-3xl"/></div> : sub ? <SubscriptionDetails subscription={sub}/> : <div role={error ? 'alert' : 'status'} className="rounded-3xl border border-border-default bg-surface p-8 text-center"><h1 className="font-bold text-fg">{error || tr('اشتراک پیدا نشد', 'Subscription not found')}</h1><p className="mt-2 text-sm text-fg-muted">{tr('وضعیت را دوباره بررسی کنید یا به فهرست اشتراک‌ها برگردید.', 'Check again or return to your subscriptions.')}</p><Button variant="outline" className="mt-4" onClick={refresh}>{tr('تلاش مجدد', 'Retry')}</Button></div>}</div>
}

export default function AthleteSubscriptionDetailPage() {
  const { subscriptionId, orderId } = useParams()
  const { user, accessToken } = useAuth()
  return <AthleteWorkspaceShell active="subscriptions"><DetailContent key={`${user?.user_id ?? accessToken}:${subscriptionId ?? orderId}`} id={subscriptionId ?? orderId ?? ''} byOrder={!subscriptionId}/></AthleteWorkspaceShell>
}
