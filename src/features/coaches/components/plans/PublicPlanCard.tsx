import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { CoachPublicPlanSummary } from '../../types/coach.types'
import { formatPlanDays } from '../../utils/public-plan-format'
import PlanIcon from './PlanIcon'
import { PublicPlanPrice, RecommendedPlanBadge } from './PublicPlanHighlights'

export default function PublicPlanCard({ plan, to }: { plan: CoachPublicPlanSummary; to: string }) {
  const { t, i18n } = useTranslation()
  const titleId = useId()
  const badgeId = plan.is_recommended ? `${titleId}-recommended` : undefined

  return (
    <Link
      to={to}
      aria-labelledby={titleId}
      aria-describedby={badgeId}
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.5rem] border p-5 transition duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-success-fg ${plan.is_recommended ? 'border-success-border bg-success-surface' : 'border-border-default bg-surface'}`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 ${plan.is_recommended ? 'bg-brand' : 'bg-border-strong'}`} />
      <div className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[.16em] text-success-fg">{t('publicPlan.title')}</p>
          <h3 id={titleId} className="mt-1.5 text-lg font-extrabold leading-snug">{plan.title}</h3>
        </div>
        {plan.is_recommended && <span id={badgeId}><RecommendedPlanBadge /></span>}
      </div>
      {plan.summary && <p className="mt-3 line-clamp-3 text-xs leading-6 text-fg-secondary">{plan.summary}</p>}
      {plan.features.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {plan.features.slice(0, 3).map((feature) => (
            <li key={feature.id} className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-[10px] font-semibold text-fg-secondary">{feature.label}</li>
          ))}
          {plan.features.length > 3 && <li className="rounded-lg border border-border-default px-2.5 py-1.5 text-[10px] text-fg-muted">+{plan.features.length - 3}</li>}
        </ul>
      )}
      <div className="mt-auto pt-5">
        <div className="flex items-end justify-between gap-3 border-t border-border-default pt-4">
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-fg-muted">{t('publicPlan.price')}</p>
            <div className="mt-1 text-2xl font-extrabold tracking-tight"><PublicPlanPrice plan={plan} /></div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-fg-secondary">
              <PlanIcon name="clock" size={14} />{formatPlanDays(plan.duration_days, i18n.language, t)}
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand transition group-hover:bg-brand-hover group-hover:text-on-brand">
            <PlanIcon name="arrow" size={18} />
          </span>
        </div>
      </div>
    </Link>
  )
}
