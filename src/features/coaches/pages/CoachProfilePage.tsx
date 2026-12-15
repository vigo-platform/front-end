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
  const formattedValue = formatNumber(value, locale)
  return currency ? `${formattedValue} ${currency}` : formattedValue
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
      .then((profile) => {
        if (isActive) setCoach(profile)
      })
      .catch((requestError: unknown) => {
        if (isActive) {
          setError(getUserErrorMessage(requestError, t, 'errors.loadCoachProfile'))
        }
      })
      .finally(() => {
        if (isActive) setIsLoading(false)
      })

    return () => {
      isActive = false
    }
  }, [coachId, t])

  const avatarUrl = getAvatarUrl(coach?.avatar_url)
  const startingPrice = coach?.min_plan_price ?? coach?.price
  const sortedPlans = [...(coach?.plans ?? [])].sort((a, b) => a.display_order - b.display_order || a.id - b.id)

  return (
    <CoachPublicLayout title={t("ui.Coach profile")}>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link to={coachesPath} className="inline-flex text-sm font-medium text-fg-secondary hover:text-fg">
          ← {t('ui.Back to coaches')}
        </Link>

        {isLoading ? (
          <CoachProfileSkeleton />
        ) : error || !coach ? (
          <section role="alert" className="rounded-2xl border border-border-default bg-surface px-6 py-14 text-center">
            <h1 className="text-xl font-semibold">{t("ui.Coach profile unavailable")}</h1>
            <p className="mt-2 text-sm text-fg-secondary">{error || t('ui.This coach profile could not be found.')}</p>
            <Link to={coachesPath} className="mt-5 inline-flex rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-fg-inverse">
              {t("ui.Browse coaches")}
            </Link>
          </section>
        ) : (
          <>
            <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-24 w-24 shrink-0 rounded-3xl object-cover" />
                ) : (
                  <div aria-hidden="true" className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-surface-muted text-3xl font-bold text-fg-secondary">
                    {coach.display_name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-[1.6px] text-fg-secondary">{t("ui.Vigo coach")}</p>
                  <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{coach.display_name}</h1>
                  {coach.headline && <p className="mt-2 text-sm text-fg-secondary">{coach.headline}</p>}
                  {coach.instagram_handle && (
                    <a
                      href={`https://www.instagram.com/${coach.instagram_handle.replace(/^@/, '')}/`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex text-sm font-semibold text-success-fg hover:underline"
                    >
                      @{coach.instagram_handle.replace(/^@/, '')}
                    </a>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {coach.specialties.map((item) => (
                      <span key={item} className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-semibold text-fg-secondary">{item}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-8 grid gap-4 border-t border-border-default pt-6 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-fg-secondary">{t("ui.Experience")}</p>
                  <p className="mt-1 text-lg font-semibold">{formatNumber(coach.experience_years, i18n.language)} {t('ui.years')}</p>
                </div>
                <div>
                  <p className="text-xs text-fg-secondary">{t("ui.Active athletes")}</p>
                  <p className="mt-1 text-lg font-semibold">{coach.active_athletes_count == null ? '—' : formatNumber(coach.active_athletes_count, i18n.language)}</p>
                </div>
                <div>
                  <p className="text-xs text-fg-secondary">{t("ui.Starting plan price")}</p>
                  <p className="mt-1 text-lg font-semibold">
                    {startingPrice == null
                      ? t("ui.Not available yet")
                      : formatPrice(startingPrice, coach.currency ?? null, i18n.language)}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
              <h2 className="text-lg font-semibold">{t("ui.About")}</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-fg-secondary">{coach.bio}</p>
            </section>

            {coach.certifications && coach.certifications.length > 0 && (
              <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
                <h2 className="text-lg font-semibold">{t("ui.Certifications")}</h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {coach.certifications.map((certification, index) => (
                    <li key={certification.title + index} className="flex min-w-0 items-start gap-3 rounded-2xl bg-surface-subtle p-4">
                      <span aria-hidden="true" className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-success-surface text-sm font-bold text-success-fg">✓</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold wrap-break-word">{certification.title}</p>
                        {certification.issuer && <p className="mt-1 text-xs text-fg-secondary">{certification.issuer}</p>}
                        {certification.year && <p className="mt-1 text-xs text-fg-muted">{formatNumber(certification.year, i18n.language)}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {coach.result_image_urls && coach.result_image_urls.length > 0 && (
              <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
                <h2 className="text-lg font-semibold">{t('coachProfile.resultsTitle')}</h2>
                <p className="mt-2 text-sm text-fg-secondary">{t('coachProfile.resultsDescription')}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {coach.result_image_urls.map((imageUrl, index) => (
                    <a
                      key={imageUrl + index}
                      href={imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded-2xl border border-border-default bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <img
                        src={imageUrl}
                        alt={t('coachProfile.resultNumber', { number: index + 1 })}
                        loading="lazy"
                        className="aspect-square w-full object-cover transition duration-200 group-hover:scale-105"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
              <h2 className="text-xl font-bold">{t('ui.Coaching plans')}</h2>
              {sortedPlans.length > 0 ? (
                <ul className="mt-5 grid gap-4 md:grid-cols-2">
                  {sortedPlans.map((plan) => (
                    <li key={plan.id} className="min-w-0">
                      <PublicPlanCard plan={plan} to={`${coachesPath}/${encodeURIComponent(coachId)}/plans/${plan.id}`} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm leading-6 text-fg-secondary">
                  {t('ui.No active coaching plans are available right now.')}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </CoachPublicLayout>
  )
}

export default CoachProfilePage
