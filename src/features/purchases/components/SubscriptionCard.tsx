import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { formatDateValue } from '../../../shared/utils/date'
import { isPersianLanguage } from '../../../shared/utils/language'
import { programLabel } from '../../coaches/utils/program'
import type { Subscription } from '../types/purchase.types'
import { isCurrentSubscription, phaseDescription, phaseLabel, phaseTone, subscriptionPath, subscriptionPhase, subscriptionSource } from '../utils/subscription-workflow'

export function SubscriptionStatus({ subscription, fa }: { subscription: Subscription; fa: boolean }) {
  const phase = subscriptionPhase(subscription)
  return <div className="flex flex-wrap items-center gap-2">
    {isCurrentSubscription(phase) && <span className="inline-flex items-center gap-1.5 rounded-full bg-success-surface px-2.5 py-1 text-xs font-bold text-success-fg"><span className="size-1.5 rounded-full bg-current"/>{fa ? 'اشتراک فعال' : 'Active subscription'}</span>}
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${phaseTone(phase)}`}>{phaseLabel(phase, fa)}</span>
  </div>
}

export default function SubscriptionCard({ subscription: sub }: { subscription: Subscription }) {
  const { i18n } = useTranslation()
  const { isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => fa ? f : e
  const phase = subscriptionPhase(sub)
  const date = (value: string | null) => formatDateValue(value, fa, { dateStyle: 'medium' })
  const services = sub.requiredServices ?? sub.publishedServices ?? []
  return <Link to={subscriptionPath(sub.subscriptionId, isPreview)} className="group flex min-w-0 flex-col gap-4 rounded-2xl border border-border-default bg-surface-subtle p-5 transition hover:-translate-y-0.5 hover:border-brand/50 hover:bg-surface hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:p-6">
    <SubscriptionStatus subscription={sub} fa={fa}/>
    <div><h3 dir="auto" className="break-words text-lg font-extrabold text-fg">{sub.planTitle}</h3><p className="mt-1 text-xs text-fg-muted">{tr('اشتراک', 'Subscription')} <bdi>#{sub.subscriptionId}</bdi> · {subscriptionSource(sub, fa)}</p></div>
    <p className="text-sm leading-6 text-fg-secondary">{phaseDescription(phase, fa)}</p>
    {!!services.length && <div className="flex flex-wrap gap-1.5">{[...new Set(services)].map(service => <span key={service} className="rounded-lg border border-border-default bg-surface px-2.5 py-1 text-xs text-fg-secondary">{programLabel(service, fa)}</span>)}</div>}
    <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-border-default pt-4"><div><p className="text-xs text-fg-muted">{tr('بازه اعتبار', 'Validity period')}</p><p className="mt-1 text-xs font-semibold text-fg">{date(sub.startsAt)} – {date(sub.endsAt)}</p></div><span className="flex items-center gap-2 text-sm font-bold text-brand group-hover:underline">{tr('جزئیات اشتراک', 'Subscription details')} <span aria-hidden="true">{fa ? '←' : '→'}</span></span></div>
  </Link>
}
