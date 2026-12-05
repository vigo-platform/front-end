import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { previewCoachPlans } from '../../auth/data/dashboard-preview'
import { loadWorkoutDraft, workoutDraftOwner } from '../services/workout-draft.service'
import { planService } from '../../coaches/services/plan.service'
import type { ManagedCoachPlan } from '../../coaches/types/coach.types'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import CoachAthletesPanel from '../../relationships/components/CoachAthletesPanel'
import CoachDeliveryQueue from '../../subscriptions/components/CoachDeliveryQueue'

interface DisplayPlan {
  id: string | number
  title: string
  price: number
  currency: string
  durationDays: number
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
}

function formatPrice(plan: DisplayPlan, locale: string) {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: plan.currency, maximumFractionDigits: 0 }).format(plan.price)
  } catch {
    return new Intl.NumberFormat(locale).format(plan.price) + ' ' + plan.currency
  }
}

function CoachDashboardPage({ isPreview = false }: { isPreview?: boolean }) {
  const { t, i18n } = useTranslation()
  const { user, accessToken, isPreview: previewContext } = useAuth()
  const preview = import.meta.env.DEV && Boolean(isPreview || previewContext)
  const coachPath = preview ? '/_preview/coach' : '/coach'
  const locale = i18n.resolvedLanguage === 'fa' ? 'fa-IR' : 'en-US'
  const draft = loadWorkoutDraft(workoutDraftOwner(user, preview))
  const hasDraft = Boolean(draft.title || draft.exercises.length || draft.updated_at)
  const showDelivery = !preview && user?.role === 'COACH' && user.status === 'ACTIVE' && accessToken && import.meta.env.VITE_ENABLE_COACH_DELIVERY_QUEUE === 'true'
  const [plans, setPlans] = useState<ManagedCoachPlan[]>([])
  const [loading, setLoading] = useState(!preview)
  const [planError, setPlanError] = useState<{ reason: unknown } | null>(null)

  useEffect(() => {
    if (preview || !accessToken) return

    let active = true
    void Promise.resolve()
      .then(async () => {
        if (!active) return
        setLoading(true)
        setPlanError(null)
        try {
          const result = await planService.getMyPlans(accessToken)
          if (active) setPlans(result)
        } catch (error) {
          if (active) setPlanError({ reason: error })
        } finally {
          if (active) setLoading(false)
        }
      })

    return () => { active = false }
  }, [accessToken, preview])

  const displayPlans: DisplayPlan[] = import.meta.env.DEV && preview
    ? previewCoachPlans.map((plan) => ({
        id: plan.plan_id, title: plan.title, price: plan.price, currency: 'IRR',
        durationDays: plan.duration_days, status: plan.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
      }))
    : plans.map((plan) => ({
        id: plan.planId, title: plan.title, price: plan.price, currency: plan.currency,
        durationDays: plan.durationDays, status: plan.isArchived ? 'ARCHIVED' : plan.isActive ? 'ACTIVE' : 'INACTIVE',
      }))

  return (
    <AppShell title={t('ui.Overview')}>
      <div className="mx-auto grid w-full max-w-[1180px] gap-5 sm:gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-default pb-5">
          <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl rtl:tracking-normal">
            {t('coachDashboard.title')}
          </h1>
          <div className="flex flex-wrap items-center gap-2.5">
            {showDelivery && (
              <a href="#coach-delivery-title" className="inline-flex min-h-11 items-center rounded-lg border border-border-default bg-surface px-3 text-sm font-semibold hover:bg-surface-muted">
                {t('subscriptions.title')}
              </a>
            )}
            <Link
              to={coachPath + '/workouts/new'}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover"
            >
              {!hasDraft && (
                <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M10 4v12M4 10h12" />
                </svg>
              )}
              {t(hasDraft ? 'coachDashboard.resumeWorkout' : 'coachDashboard.newWorkout')}
            </Link>
          </div>
        </header>

        <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
          <CoachAthletesPanel accessToken={accessToken} preview={preview} />
          <div className="grid min-w-0 gap-5 sm:gap-6">
            <section aria-labelledby="coach-plans-title" className="min-w-0 rounded-xl border border-border-default bg-surface">
              <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border-default px-4 py-2 sm:px-5">
                <h2 id="coach-plans-title" className="text-lg font-semibold">{t('ui.Your plans')}</h2>
                {!preview && (
                  <Link to="/coach/plans" className="inline-flex min-h-10 items-center rounded text-sm font-semibold text-brand hover:underline">
                    {t('plans.manage')}
                  </Link>
                )}
              </header>
              {planError ? (
                <p role="alert" className="px-4 py-5 text-sm text-danger-fg sm:px-5">{getUserErrorMessage(planError.reason, t, 'errors.loadData')}</p>
              ) : !preview && loading ? (
                <p role="status" className="px-4 py-5 text-sm text-fg-muted sm:px-5">{t('ui.Loading...')}</p>
              ) : displayPlans.length ? (
                <ul className="divide-y divide-border-default px-4 sm:px-5">
                  {displayPlans.map((plan) => (
                    <li key={plan.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-4">
                      <div className="min-w-0">
                        <h3 className="font-medium"><bdi>{plan.title}</bdi></h3>
                        <p className="mt-0.5 text-sm text-fg-muted">
                          <bdi>{formatPrice(plan, locale)}</bdi>
                          <span aria-hidden="true" className="mx-2">·</span>
                          {t('ui.{{count}} days', { count: new Intl.NumberFormat(locale).format(plan.durationDays) })}
                        </p>
                      </div>
                      <span className={plan.status === 'ACTIVE' ? 'text-sm text-success-fg' : 'text-sm text-fg-muted'}>
                        {t('ui.' + plan.status)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-5 text-sm text-fg-muted sm:px-5">{t('ui.No coaching plans yet')}</p>
              )}
            </section>

            <section aria-labelledby="coach-draft-title" className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border-default px-1 pb-4">
              <div className="min-w-0">
                <h2 id="coach-draft-title" className="text-base font-semibold">{t('ui.Workout draft')}</h2>
                <p className="mt-1 break-words text-sm text-fg-muted">
                  {hasDraft
                    ? <bdi>{draft.title || t('coachDashboard.untitledWorkout')}</bdi>
                    : t('coachDashboard.noWorkoutDraft')}
                </p>
              </div>
              <Link to={coachPath + '/workouts'} className="inline-flex min-h-10 items-center rounded text-sm font-semibold text-brand hover:underline">
                {t('navigation.myWorkouts')}
              </Link>
            </section>
          </div>
        </div>

        {showDelivery && <CoachDeliveryQueue key={user.user_id} accessToken={accessToken} />}
      </div>
    </AppShell>
  )
}

export default CoachDashboardPage
