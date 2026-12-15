import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CoachPublicLayout from '../components/CoachPublicLayout'
import PublicPlanCard from '../components/plans/PublicPlanCard'
import { useAuth } from '../../auth/context/auth-context'
import { getAvatarUrl } from '../utils/avatar'
import { formatNumber } from '../utils/public-plan-format'
import { coachService } from '../services/coach.service'
import type { CoachProfile } from '../types/coach.types'
import { useTranslation } from 'react-i18next'
import { CoachProfileSkeleton } from '../../../shared/components/feedback/LoadingStates'
import { getUserErrorMessage } from '../../../shared/api/user-error'

function formatPrice(value: number, currency: string | null, locale: string) {
  return `${formatNumber(value, locale)} ${currency ?? ''}`.trim()
}

function CoachProfilePage() {
  const { t, i18n } = useTranslation()
  const { coachId = '' } = useParams()
  const { isPreview } = useAuth()
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/coaches'
  const [coach, setCoach] = useState<CoachProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true
    coachService.getProfile(coachId)
      .then((profile) => { if (isActive) setCoach(profile) })
      .catch((requestError: unknown) => {
        if (isActive) setError(getUserErrorMessage(requestError, t, 'errors.loadCoachProfile'))
      })
      .finally(() => { if (isActive) setIsLoading(false) })
    return () => { isActive = false }
  }, [coachId, t])

  const avatarUrl = getAvatarUrl(coach?.avatar_url)
  const startingPrice = coach?.min_plan_price ?? coach?.price
  const sortedPlans = [...(coach?.plans ?? [])].sort((a, b) => a.display_order - b.display_order || a.id - b.id)

  return (
    <CoachPublicLayout title={t('ui.Coach profile')}>
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <Link to={coachesPath} className="inline-flex items-center gap-2 rounded-full border border-border-default bg-surface px-4 py-2 text-xs font-bold text-fg-secondary transition hover:border-brand hover:text-fg">
          <span aria-hidden="true">←</span>{t('ui.Back to coaches')}
        </Link>

        {isLoading ? (
          <CoachProfileSkeleton />
        ) : error || !coach ? (
          <section role="alert" className="rounded-[2rem] border border-border-default bg-surface px-6 py-16 text-center">
            <h1 className="text-xl font-bold">{t('ui.Coach profile unavailable')}</h1>
            <p className="mt-2 text-sm text-fg-secondary">{error || t('ui.This coach profile could not be found.')}</p>
            <Link to={coachesPath} className="mt-5 inline-flex rounded-xl bg-fg px-5 py-3 text-sm font-bold text-fg-inverse">{t('ui.Browse coaches')}</Link>
          </section>
        ) : (
          <>
            <section className="relative isolate overflow-hidden rounded-[2rem] bg-fg text-fg-inverse shadow-xl">
              <div aria-hidden="true" className="absolute -end-20 -top-32 -z-10 size-96 rounded-full border-[3.5rem] border-brand/10" />
              <div aria-hidden="true" className="absolute bottom-0 start-0 -z-10 h-40 w-full bg-gradient-to-t from-brand/10 to-transparent" />
              <div className="p-6 sm:p-9 lg:p-11">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                  <div className="relative mx-auto shrink-0 sm:mx-0">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={coach.display_name} className="size-32 rounded-[2rem] object-cover ring-4 ring-white/10 sm:size-36" />
                    ) : (
                      <div className="flex size-32 items-center justify-center rounded-[2rem] bg-brand text-5xl font-extrabold text-on-brand ring-4 ring-white/10 sm:size-36">{coach.display_name.charAt(0).toUpperCase()}</div>
                    )}
                    <span className="absolute -bottom-2 -end-2 flex size-8 items-center justify-center rounded-full border-4 border-fg bg-success-surface text-sm font-black text-success-fg">✓</span>
                  </div>
                  <div className="min-w-0 flex-1 text-center sm:text-start">
                    <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brand">{t('ui.Vigo coach')}</p>
                    <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{coach.display_name}</h1>
                    {coach.headline && <p className="mt-3 text-sm leading-6 text-fg-inverse/70 sm:text-base">{coach.headline}</p>}
                    {coach.instagram_handle && (
                      <a href={`https://www.instagram.com/${coach.instagram_handle.replace(/^@/, '')}/`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-fg-inverse transition hover:border-brand hover:text-brand">
                        <span aria-hidden="true">◎</span>@{coach.instagram_handle.replace(/^@/, '')}
                      </a>
                    )}
                    {coach.specialties.length > 0 && (
                      <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
                        {coach.specialties.map((item) => <span key={item} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-fg-inverse/80">{item}</span>)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-9 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-xs text-fg-inverse/55">{t('ui.Experience')}</p>
                    <p className="mt-2 text-2xl font-extrabold">{formatNumber(coach.experience_years, i18n.language)} <span className="text-xs font-medium text-fg-inverse/60">{t('ui.years')}</span></p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-xs text-fg-inverse/55">{t('coachProfile.activeAthletes')}</p>
                    <p className="mt-2 text-2xl font-extrabold">{coach.active_athletes_count == null ? '—' : formatNumber(coach.active_athletes_count, i18n.language)}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-xs text-fg-inverse/55">{t('coachProfile.startingPlanPrice')}</p>
                    <p className="mt-2 text-2xl font-extrabold">{startingPrice == null ? t('coachProfile.notAvailable') : formatPrice(startingPrice, coach.currency ?? null, i18n.language)}</p>
                  </div>
                </div>
              </div>
            </section>

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,.82fr)]">
              <div className="min-w-0 space-y-6">
                <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-lg text-brand">✳</span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[.18em] text-success-fg">{t('ui.Vigo coach')}</p>
                      <h2 className="mt-0.5 text-lg font-bold">{t('ui.About')}</h2>
                    </div>
                  </div>
                  <p className="mt-5 whitespace-pre-line text-sm leading-8 text-fg-secondary">{coach.bio}</p>
                </section>

                {coach.certifications && coach.certifications.length > 0 && (
                  <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-lg font-bold">{t('coachProfile.certifications')}</h2>
                      <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-bold text-fg-muted">{formatNumber(coach.certifications.length, i18n.language)}</span>
                    </div>
                    <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                      {coach.certifications.map((certification, index) => (
                        <li key={certification.title + index} className="flex min-w-0 gap-3 rounded-2xl bg-surface-subtle p-4">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-success-surface text-sm font-black text-success-fg">✓</span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold leading-6">{certification.title}</p>
                            {certification.issuer && <p className="mt-1 text-xs text-fg-secondary">{certification.issuer}</p>}
                            {certification.year && <p className="mt-1 text-xs text-fg-muted">{formatNumber(certification.year, i18n.language)}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {coach.result_image_urls && coach.result_image_urls.length > 0 && (
                  <section className="rounded-[1.75rem] border border-border-default bg-surface p-6 sm:p-7">
                    <h2 className="text-lg font-bold">{t('coachProfile.resultsTitle')}</h2>
                    <p className="mt-1 text-sm text-fg-secondary">{t('coachProfile.resultsDescription')}</p>
                    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {coach.result_image_urls.map((imageUrl, index) => (
                        <a key={imageUrl + index} href={imageUrl} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-2xl border border-border-default bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                          <img src={imageUrl} alt={t('coachProfile.resultNumber', { number: index + 1 })} loading="lazy" className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105" />
                        </a>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <aside className="min-w-0 lg:sticky lg:top-6">
                <section className="overflow-hidden rounded-[1.75rem] border border-border-default bg-surface shadow-sm">
                  <div className="flex items-end justify-between gap-3 bg-surface-muted px-5 py-5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[.18em] text-success-fg">{t('ui.Marketplace')}</p>
                      <h2 className="mt-1 text-xl font-extrabold">{t('ui.Coaching plans')}</h2>
                    </div>
                    <span className="rounded-xl bg-surface px-3 py-2 text-sm font-bold">{formatNumber(sortedPlans.length, i18n.language)}</span>
                  </div>
                  <div className="space-y-3 p-4 sm:p-5">
                    {sortedPlans.length > 0 ? (
                      sortedPlans.map((plan, index) => (
                        <div key={plan.id} className="relative">
                          {index === 0 && plan.is_recommended && <span className="absolute -top-2 end-3 z-10 rounded-full bg-brand px-3 py-1 text-[9px] font-extrabold text-on-brand">{t('ui.Recommended')}</span>}
                          <PublicPlanCard plan={plan} to={`${coachesPath}/${encodeURIComponent(coachId)}/plans/${plan.id}`} />
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-border-default px-4 py-8 text-center">
                        <p className="text-sm font-semibold">{t('ui.No active coaching plans are available right now.')}</p>
                      </div>
                    )}
                  </div>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </CoachPublicLayout>
  )
}

export default CoachProfilePage
