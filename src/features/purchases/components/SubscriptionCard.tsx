import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { formatDateValue } from '../../../shared/utils/date'
import { isPersianLanguage } from '../../../shared/utils/language'
import { programLabel } from '../../coaches/utils/program'
import PlanIcon from '../../coaches/components/plans/PlanIcon'
import type { Subscription } from '../types/purchase.types'
import { isCurrentSubscription, isPastSubscription, phaseDescription, phaseLabel, phaseTone, subscriptionPath, subscriptionPhase, subscriptionSource } from '../utils/subscription-workflow'
import SubscriptionValidity from './SubscriptionValidity'

export function SubscriptionStatus({ subscription }: { subscription: Subscription }) {
  const { t } = useTranslation()
  const phase = subscriptionPhase(subscription)
  return <div className="flex flex-wrap items-center gap-2">
    {isCurrentSubscription(phase) && <span className="inline-flex items-center gap-1.5 rounded-full bg-success-surface px-2.5 py-1 text-xs font-bold text-success-fg"><span className="size-1.5 rounded-full bg-current"/>{t('athleteSubscriptions.active')}</span>}
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${phaseTone(phase)}`}>{phaseLabel(phase, t, subscription.endReason)}</span>
  </div>
}

export default function SubscriptionCard({ subscription: sub }: { subscription: Subscription }) {
  const { t, i18n } = useTranslation()
  const { isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const phase = subscriptionPhase(sub)
  const closed = isPastSubscription(phase)
  const date = (value?: string | null) => formatDateValue(value, fa, { dateStyle: 'medium' })
  const dateTime = (value?: string | null) => formatDateValue(value, fa, { dateStyle: 'medium', timeStyle: 'short' })
  const services = sub.requiredServices ?? sub.publishedServices ?? []
  return <Link to={subscriptionPath(sub.subscriptionId, isPreview)} className="athlete-sub-card group" data-phase={phase}>
    <div className="athlete-sub-card-head">
      <span className="athlete-sub-icon"><PlanIcon name={closed ? 'archive' : 'stack'} size={22}/></span>
      <div className="min-w-0 flex-1"><h3 dir="auto" className="break-words text-lg font-extrabold text-fg">{sub.planTitle}</h3><p className="mt-1 text-xs text-fg-muted">{t('athleteSubscriptions.subscription')} <bdi>#{sub.subscriptionId}</bdi> · {subscriptionSource(sub, t)}</p></div>
      <SubscriptionStatus subscription={sub}/>
    </div>
    {phase !== 'delivered' && <p className="text-sm leading-6 text-fg-secondary">{phaseDescription(phase, t, sub.endReason)}</p>}
    {!!services.length && <div className="flex flex-wrap gap-x-4 gap-y-1">{[...new Set(services)].map(service => <span key={service} className="text-xs text-fg-secondary">{sub.publishedServices?.includes(service) && <span className="text-success-fg" aria-hidden="true">✓ </span>}{programLabel(service,t)}</span>)}</div>}
    <SubscriptionValidity subscription={sub}/>
    <div className="athlete-sub-dates">
      <div><span>{t('athleteSubscriptions.starts')}</span><b>{date(sub.startsAt)}</b></div>
      <div><span>{t(phase === 'expired' ? 'athleteSubscriptions.actualEnd' : 'athleteSubscriptions.detailValidUntil')}</span><b>{phase === 'expired' ? dateTime(sub.endedAt ?? sub.endsAt) : date(sub.endsAt)}</b></div>
      {phase === 'expired' && sub.scheduledEndsAt && <div className="col-span-2"><span>{t('athleteSubscriptions.scheduledEnd')}</span><b>{dateTime(sub.scheduledEndsAt)}</b></div>}
    </div>
    <div className="athlete-sub-card-footer"><span>{t(phase==='basicInfo'?'basicInfo.open':phase==='delivered'||phase==='preparing'&&sub.publishedServices?.length?'dynamicProgram.programView':'athleteDashboard.subscriptionDetails')}</span><span className={fa ? 'rotate-180' : ''}><PlanIcon name="arrow" size={18}/></span></div>
  </Link>
}
