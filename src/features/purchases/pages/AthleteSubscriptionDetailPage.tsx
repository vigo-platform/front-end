import BasicInfoPanel from '../../basic-info/BasicInfoPanel'
import { requiresBasicInfo, type BasicInfoResponse } from '../../basic-info/model'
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
import SubscriptionValidity from '../components/SubscriptionValidity'
import { SubscriptionStatus } from '../components/SubscriptionCard'
import SubscriptionFileActions from '../components/SubscriptionFileActions'
import type { Subscription } from '../types/purchase.types'

export function SubscriptionDetails({ subscription: sub, onBasicInfoSaved, onBasicInfoBusy }: { subscription: Subscription; onBasicInfoSaved?:(value:BasicInfoResponse)=>void; onBasicInfoBusy?:(busy:boolean)=>void }) {
  const { t, i18n } = useTranslation()
  const { isPreview, accessToken } = useAuth()
  const fa = isPersianLanguage(i18n)
  const phase = subscriptionPhase(sub)
  const current = isCurrentSubscription(phase)
  const closed = isPastSubscription(phase)
  const date = (value?: string | null) => formatDateValue(value ?? null, fa, { dateStyle: 'medium' })
  const dateTime = (value?: string | null) => formatDateValue(value, fa, { dateStyle: 'medium', timeStyle: 'short' })
  const hasBasicInfo = sub.basicInfoStatus === 'COMPLETED' || requiresBasicInfo(sub.basicInfoStatus,sub.workflowStatus)
  const assessmentRequired = sub.assessmentStatus !== 'NOT_REQUIRED'
  const steps = [
    { label: t('athleteSubscriptions.subscriptionStarts'), done: phase !== 'scheduled' && !closed, active: phase === 'scheduled', note: date(sub.startsAt) },
    ...(hasBasicInfo ? [{label:t('basicInfo.title'),done:sub.basicInfoStatus==='COMPLETED',active:phase==='basicInfo',note:sub.basicInfoStatus==='COMPLETED'?t('basicInfo.completed'):''}] : []),
    ...(assessmentRequired ? [{ label: t('athleteSubscriptions.assessment'), done: sub.assessmentStatus === 'SUBMITTED' || phase === 'delivered', active: phase === 'assessment' || phase === 'assessmentUnavailable', note: sub.assessmentStatus === 'SUBMITTED' ? t('athleteSubscriptions.submitted') : phase === 'assessment' ? t('athleteSubscriptions.actionRequired') : phase === 'assessmentUnavailable' ? t('athleteSubscriptions.unavailable') : '' }] : []),
    { label: t('athleteSubscriptions.coachPreparation'), done: phase === 'delivered', active: phase === 'preparing', note: phase === 'preparing' ? t('athleteSubscriptions.awaitingPublication') : '' },
    { label: t('athleteSubscriptions.accessProgram'), done: phase === 'delivered', active: phase === 'delivered', note: phase === 'delivered' && sub.programRevision ? `${t('athleteSubscriptions.revision')} ${sub.programRevision.toLocaleString(fa ? 'fa-IR' : 'en-US')}` : '' },
  ]
  return <div className="space-y-5">
    <section className="overflow-hidden rounded-[26px] border border-border-default bg-surface">
      <div className="athlete-detail-hero space-y-4 border-b border-border-default p-5 sm:p-7"><SubscriptionStatus subscription={sub}/><h1 dir="auto" className="break-words text-2xl font-extrabold text-fg sm:text-4xl">{sub.planTitle}</h1><p className="text-sm text-fg-muted">{t('athleteSubscriptions.subscription')} <bdi>#{sub.subscriptionId}</bdi> · {subscriptionSource(sub, t)}</p><SubscriptionValidity subscription={sub}/></div>
      <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 sm:p-7">{[[t('athleteSubscriptions.starts'), date(sub.startsAt)], [t(phase === 'expired' ? 'athleteSubscriptions.actualEnd' : 'athleteSubscriptions.detailValidUntil'), (phase === 'expired' ? dateTime(sub.endedAt ?? sub.endsAt) : date(sub.endsAt))], ...(phase === 'expired' && sub.scheduledEndsAt ? [[t('athleteSubscriptions.scheduledEnd'), dateTime(sub.scheduledEndsAt)]] : []), [t(sub.endReason === 'COACH_ENDED' ? 'athleteSubscriptions.originalDuration' : 'athleteSubscriptions.duration'), sub.durationDays != null ? `${sub.durationDays.toLocaleString(fa ? 'fa-IR' : 'en-US')} ${t('athleteSubscriptions.days')}` : '—'], [t('athleteSubscriptions.lastDelivery'), date(sub.programAssignedAt)]].map(([label, value]) => <div key={label} className="min-w-0"><p className="text-xs text-fg-muted">{label}</p><p className="mt-2 break-words text-sm font-bold text-fg">{value}</p></div>)}</div>
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        {hasBasicInfo && <BasicInfoPanel key={sub.subscriptionId} id={sub.subscriptionId} role="ATHLETE" token={accessToken} preview={isPreview} status={sub.basicInfoStatus??'REQUIRED'} responder={sub.basicInfoResponder} previewInfo={sub.previewBasicInfo} closed={closed} onSaved={value=>onBasicInfoSaved?.(value)} onBusyChange={onBasicInfoBusy}/>}
        <section className="rounded-[26px] border border-border-default bg-surface p-5 sm:p-7">
          <h2 className="text-lg font-extrabold text-fg">{t('athleteSubscriptions.journey')}</h2>
          <div className={`mt-4 rounded-2xl border p-4 ${phase === 'basicInfo' || phase === 'assessment' || phase === 'assessmentUnavailable' ? 'border-warning-border bg-warning-surface' : phase === 'delivered' ? 'border-success-border bg-success-surface' : 'border-border-default bg-surface-subtle'}`}><h3 className="font-bold text-fg">{phaseLabel(phase, t, sub.endReason)}</h3><p className="mt-2 text-sm leading-6 text-fg-secondary">{phaseDescription(phase, t, sub.endReason)}</p>{phase === 'assessment' && !isPreview && <Link className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-on-brand" to={subscriptionPath(sub.subscriptionId) + '/assessment'}>{t('athleteSubscriptions.submitAssessment')}</Link>}</div>
          {!closed && <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t('athleteSubscriptions.preparationSteps')}>{steps.map((step, index) => <li key={step.label} aria-current={step.active ? 'step' : undefined} className="flex min-w-0 flex-col items-start gap-2"><span className={`grid size-9 place-items-center rounded-full text-sm font-bold ${step.done ? 'bg-brand text-on-brand' : step.active ? 'border-2 border-brand text-brand' : 'bg-surface-muted text-fg-muted'}`}>{step.done ? '✓' : (index + 1).toLocaleString(fa ? 'fa-IR' : 'en-US')}</span><span className="text-sm font-bold text-fg">{step.label}</span>{step.note && <span className="text-xs text-fg-muted">{step.note}</span>}</li>)}</ol>}
          {current && sub.assessmentStatus === 'NOT_REQUIRED' && <p className="mt-4 text-xs text-fg-muted">{t('athleteSubscriptions.noAssessment')}</p>}
          {current && sub.assessmentStatus === 'SUBMITTED' && !isPreview && <Link to={subscriptionPath(sub.subscriptionId) + '/assessment'} className="mt-4 inline-flex text-sm font-bold text-brand hover:underline">{t('athleteSubscriptions.viewAssessment')}</Link>}
        </section>
        <section id="program-files" className="scroll-mt-24 rounded-[26px] border border-border-default bg-surface p-5 sm:p-7"><div className="mb-5"><h2 className="text-lg font-extrabold text-fg">{t(!isPreview ? 'dynamicProgram.titleAthlete' : 'athleteSubscriptions.subscriptionFiles')}</h2>{isPreview && <p className="mt-1 text-sm leading-6 text-fg-muted">{t('athleteSubscriptions.subscriptionFilesHint')}</p>}</div><SubscriptionFileActions key={`${sub.subscriptionId}:${sub.programRevision}`} subscription={sub} detailed showAssessment={false} inlineProgram/></section>
      </div>
      <aside className="space-y-4 rounded-[26px] border border-border-default bg-surface p-5 sm:p-6"><h2 className="font-extrabold text-fg">{t('athleteSubscriptions.registration')}</h2><dl className="space-y-4 text-sm"><div><dt className="text-fg-muted">{t('athleteSubscriptions.registeredOn')}</dt><dd className="mt-1 font-bold text-fg">{date(sub.createdAt)}</dd></div><div><dt className="text-fg-muted">{t('athleteSubscriptions.registrationType')}</dt><dd className="mt-1 font-bold text-fg">{subscriptionSource(sub, t)}</dd></div>{sub.amount != null && <div><dt className="text-fg-muted">{t('athleteSubscriptions.recordedAmount')}</dt><dd className="mt-1 font-bold text-fg">{formatOrderAmount(sub.amount, sub.currency, i18n.language)}</dd></div>}</dl>{sub.orderId != null ? <div className="border-t border-border-default pt-4"><p className="text-xs leading-5 text-fg-muted">{t('athleteSubscriptions.orderHint')}</p>{!isPreview && <Link to={`/athlete/orders/${sub.orderId}`} className="mt-3 inline-flex text-sm font-bold text-brand hover:underline">{t('athleteSubscriptions.viewOrder')} <bdi>#{sub.orderId}</bdi></Link>}</div> : <p className="border-t border-border-default pt-4 text-xs leading-5 text-fg-muted">{t('athleteSubscriptions.noOrder')}</p>}{sub.planArchived && <p className="rounded-xl bg-surface-muted p-3 text-xs leading-5 text-fg-secondary">{t('athleteSubscriptions.archivedHint')}</p>}</aside>
    </div>
  </div>
}

function DetailContent({ id, byOrder }: { id: string; byOrder: boolean }) {
  const { accessToken, isPreview } = useAuth()
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [basicBusy,setBasicBusy]=useState(false)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const numericId = Number(id)
        const key = byOrder ? 'orderId' : 'subscriptionId'
        const found = !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(numericId) ? null : isPreview ? previewSubscriptions(t).find(item => item[key] === numericId) ?? null : accessToken ? await purchaseService.findSubscription(accessToken, key, numericId, controller.signal) : null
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
  function basicSaved(value:BasicInfoResponse) {
    if(isPreview) setSub(old=>old?{...old,basicInfoStatus:value.status,basicInfoResponder:value.responder,previewBasicInfo:value.basicInfo??undefined,workflowStatus:old.workflowStatus==='WAITING_FOR_BASIC_INFO'?(old.assessmentStatus==='REQUIRED'?'WAITING_FOR_ASSESSMENT':'WAITING_FOR_PROGRAM'):old.workflowStatus}:old)
    else refresh()
  }
  return <div className="mx-auto max-w-[1300px] space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><Link className="inline-flex items-center gap-2 text-sm font-bold text-fg-secondary hover:text-fg" to={`${root}/subscriptions${sub && isPastSubscription(subscriptionPhase(sub)) ? '?tab=past' : ''}`}><span aria-hidden="true">{fa ? '→' : '←'}</span>{t('athleteSubscriptions.back')}</Link><Button variant="outline" disabled={loading||basicBusy} onClick={refresh}>{t('athleteSubscriptions.refreshStatus')}</Button></header>{loading ? <div role="status" aria-label={t('athleteSubscriptions.loading')} className="space-y-4"><Skeleton className="h-48 rounded-3xl"/><Skeleton className="h-64 rounded-3xl"/></div> : sub ? <SubscriptionDetails subscription={sub} onBasicInfoSaved={basicSaved} onBasicInfoBusy={setBasicBusy}/> : <div role={error ? 'alert' : 'status'} className="rounded-3xl border border-border-default bg-surface p-8 text-center"><h1 className="font-bold text-fg">{error || t('athleteSubscriptions.notFound')}</h1><p className="mt-2 text-sm text-fg-muted">{t('athleteSubscriptions.notFoundHint')}</p><Button variant="outline" className="mt-4" onClick={refresh}>{t('athleteSubscriptions.retry')}</Button></div>}</div>
}

export default function AthleteSubscriptionDetailPage() {
  const { subscriptionId, orderId } = useParams()
  const { user, accessToken } = useAuth()
  return <AthleteWorkspaceShell active="subscriptions"><DetailContent key={`${user?.user_id ?? accessToken}:${subscriptionId ?? orderId}`} id={subscriptionId ?? orderId ?? ''} byOrder={!subscriptionId}/></AthleteWorkspaceShell>
}
