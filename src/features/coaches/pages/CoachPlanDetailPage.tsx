import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import { useAuth } from '../../auth/context/auth-context'
import CoachPublicLayout from '../components/CoachPublicLayout'
import PlanIcon from '../components/plans/PlanIcon'
import { PublicPlanPrice, RecommendedPlanBadge } from '../components/plans/PublicPlanHighlights'
import { planService } from '../services/plan.service'
import PurchasePlanAction from '../../purchases/components/PurchasePlanAction'
import type { CoachPlanField, CoachPublicPlanDetail } from '../types/coach.types'
import { formatNumber, formatPlanDays } from '../utils/public-plan-format'

type PlanResult = { key: string } & (
  | { status: 'ready'; plan: CoachPublicPlanDetail }
  | { status: 'error'; error: unknown }
)

function PlanFieldValues({ fields }: { fields: CoachPlanField[] }) {
  const { t, i18n } = useTranslation()
  const list = new Intl.ListFormat(i18n.language)
  const entries = fields.map((field) => {
    const selectedOptions = field.selected_options?.map((option) => option.label).filter(Boolean) ?? []
    const rawValues = selectedOptions.length > 0 ? selectedOptions : Array.isArray(field.value) ? field.value : [field.value]
    const formatted = rawValues.flatMap((value) => {
      if (value === true) return [t('publicPlan.included')]
      if (value === false || value == null || value === '') return []
      if (typeof value === 'number') return [formatNumber(value, i18n.language)]
      if (typeof value === 'string') return [value]
      if (typeof value === 'object') return [JSON.stringify(value)]
      return []
    })
    return { id: field.id, label: field.label, value: formatted.length ? list.format(formatted) : '—', helpText: field.help_text }
  })
  if (!entries.length) return null

  return (
    <dl className="mt-4 grid gap-2 sm:grid-cols-2">
      {entries.map(({ id, label, value, helpText }) => (
        <div key={id} className="rounded-2xl bg-surface-subtle p-4">
          <dt className="text-xs font-medium text-fg-muted">{label}</dt>
          <dd className="mt-2 text-sm font-bold leading-6 text-fg">{value}</dd>
          {helpText && <p className="mt-1.5 text-xs leading-5 text-fg-muted">{helpText}</p>}
        </div>
      ))}
    </dl>
  )
}

function PlanDetails({ plan }: { plan: CoachPublicPlanDetail }) {
  const { t, i18n } = useTranslation()
  const dayCount = (days: number) => formatPlanDays(days, i18n.language, t)
  const summary = plan.summary?.trim()
  const description = plan.description?.trim()
  const hasDescription = Boolean(description && description !== summary)

  return (
    <article className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-[2rem] bg-sidebar text-sidebar-fg shadow-xl">
        <div aria-hidden="true" className="absolute -end-20 -top-28 -z-10 size-80 rounded-full border-[3rem] border-brand/10" />
        <div aria-hidden="true" className="absolute bottom-0 start-0 -z-10 h-32 w-full bg-gradient-to-t from-brand/10 to-transparent" />
        <div className="grid gap-7 p-6 sm:p-9 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-center lg:p-11">
          <div className="min-w-0">
            {plan.is_recommended && <div className="mb-4"><RecommendedPlanBadge /></div>}
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-brand">{t('publicPlan.title')}</p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{plan.title}</h1>
            {summary && <p className="mt-4 max-w-2xl whitespace-pre-line text-sm leading-8 text-sidebar-fg/75 sm:text-base">{summary}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              {plan.includes.map((service) => (
                <span key={service.id} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-sidebar-fg/85">
                  <span className="size-1.5 rounded-full bg-brand" />{service.label}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-white/10 bg-surface p-5 text-fg shadow-lg sm:p-6">
            <p className="text-xs font-bold text-fg-muted">{t('publicPlan.price')}</p>
            <div className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl"><PublicPlanPrice plan={plan} /></div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-surface-muted p-3">
                <p className="text-[10px] text-fg-muted">{t('publicPlan.duration')}</p>
                <p className="mt-1 text-sm font-bold">{dayCount(plan.duration_days)}</p>
              </div>
              {plan.first_delivery_days != null && (
                <div className="rounded-xl bg-surface-muted p-3">
                  <p className="text-[10px] text-fg-muted">{t('publicPlan.firstDelivery')}</p>
                  <p className="mt-1 text-sm font-bold">{dayCount(plan.first_delivery_days)}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {(hasDescription || plan.includes.length > 0) && (
        <div className={`grid gap-5 ${hasDescription && plan.includes.length > 0 ? 'lg:grid-cols-[minmax(0,1fr)_minmax(17rem,.72fr)]' : ''}`}>
          {hasDescription && (
            <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-lg text-brand">✳</span>
                <h2 className="text-lg font-extrabold">{t('publicPlan.about')}</h2>
              </div>
              <p className="mt-5 whitespace-pre-line text-sm leading-8 text-fg-secondary">{description}</p>
            </section>
          )}
          {plan.includes.length > 0 && (
            <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
              <h2 className="text-lg font-extrabold">{t('publicPlan.includes')}</h2>
              <ul className="mt-4 space-y-2">
                {plan.includes.map((service) => (
                  <li key={service.id} className="flex items-center gap-3 rounded-xl bg-surface-subtle p-3 text-sm font-semibold">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand"><PlanIcon name="check" size={15} /></span>
                    <span className="min-w-0">{service.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {plan.general_fields.length > 0 && (
        <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><PlanIcon name="details" size={19} /></span>
            <div>
              <h2 className="text-lg font-extrabold">{t('publicPlan.general')}</h2>
              <p className="mt-0.5 text-xs text-fg-muted">{t('publicPlan.title')}</p>
            </div>
          </div>
          <PlanFieldValues fields={plan.general_fields} />
        </section>
      )}

      {plan.features.length > 0 && (
        <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-success-fg">{t('publicPlan.title')}</p>
              <h2 className="mt-1 text-xl font-extrabold">{t('publicPlan.features')}</h2>
            </div>
            <span className="rounded-xl bg-surface-muted px-3 py-2 text-xs font-bold">{formatNumber(plan.features.length, i18n.language)}</span>
          </div>
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {plan.features.map((feature) => (
              <li key={feature.id} className="min-w-0 rounded-2xl border border-border-default bg-surface-subtle p-5">
                {feature.category && <p className="mb-2 text-[10px] font-bold uppercase tracking-[.15em] text-success-fg">{feature.category}</p>}
                <h3 className="text-base font-extrabold">{feature.label}</h3>
                {feature.description && <p className="mt-2 whitespace-pre-line text-sm leading-7 text-fg-secondary">{feature.description}</p>}
                <PlanFieldValues fields={feature.fields} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  )
}

export default function CoachPlanDetailPage() {
  const { t, i18n } = useTranslation()
  const { coachId = '', planId = '' } = useParams()
  const { isPreview } = useAuth()
  const coachProfilePath = `${isPreview ? '/_preview/athlete/coaches' : '/coaches'}/${encodeURIComponent(coachId)}`
  const [result, setResult] = useState<PlanResult | null>(null)
  const [attempt, setAttempt] = useState(0)
  const requestKey = JSON.stringify([coachId, planId, i18n.language, attempt])
  const current = result?.key === requestKey ? result : null

  useEffect(() => { window.scrollTo(0, 0) }, [coachId, planId])

  useEffect(() => {
    const controller = new AbortController()
    planService.getPublicPlan(coachId, planId, controller.signal).then(
      (plan) => { if (!controller.signal.aborted) setResult({ key: requestKey, status: 'ready', plan }) },
      (error: unknown) => { if (!controller.signal.aborted) setResult({ key: requestKey, status: 'error', error }) },
    )
    return () => controller.abort()
  }, [coachId, planId, requestKey])

  return (
    <CoachPublicLayout title={t('publicPlan.title')}>
      <div className="mx-auto w-full max-w-6xl space-y-5">
        <Link to={coachProfilePath} className="inline-flex min-h-10 w-fit items-center gap-2 rounded-full border border-border-default bg-surface px-4 py-2 text-xs font-bold text-fg-secondary transition hover:border-brand hover:text-fg">
          <span className="rotate-180 rtl:rotate-0"><PlanIcon name="arrow" size={17} /></span>
          {t('publicPlan.backToCoach')}
        </Link>

        {!current ? (
          <div role="status" className="grid gap-5 rounded-[2rem] border border-border-default bg-surface p-6 sm:p-8 lg:grid-cols-[1fr_19rem]">
            <span className="sr-only">{t('common.loading')}</span>
            <div className="space-y-4 self-center"><Skeleton className="h-9 w-3/4" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : current.status === 'ready' ? (
          <>
            <PlanDetails plan={current.plan} />
            <div className="sticky bottom-3 z-20 rounded-2xl border border-border-default bg-surface/95 p-3 shadow-xl backdrop-blur sm:p-4">
              <PurchasePlanAction planId={current.plan.id} />
            </div>
          </>
        ) : (
          <section role="alert" className="rounded-[2rem] border border-border-default bg-surface px-6 py-16 text-center">
            <h1 className="text-xl font-extrabold">{t('publicPlan.unavailable')}</h1>
            {current.error instanceof ApiError && current.error.status === 404 ? (
              <p className="mt-2 text-sm text-fg-secondary">{t('publicPlan.notFound')}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-fg-secondary">{getUserErrorMessage(current.error, t, 'publicPlan.loadError')}</p>
                <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-5 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-on-brand hover:bg-brand-hover">{t('common.tryAgain')}</button>
              </>
            )}
          </section>
        )}
      </div>
    </CoachPublicLayout>
  )
}
