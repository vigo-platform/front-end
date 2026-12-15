import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CoachPublicLayout from '../components/CoachPublicLayout'
import { useAuth } from '../../auth/context/auth-context'
import { getAvatarUrl } from '../utils/avatar'
import { coachService } from '../services/coach.service'
import type { CoachDirectoryPage as CoachDirectoryResult } from '../types/coach.types'
import { CoachDirectorySkeleton } from '../../../shared/components/feedback/LoadingStates'
import { getUserErrorMessage } from '../../../shared/api/user-error'

const pageSize = 12

function formatNumber(value: number, locale = 'en') {
  return new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(value)
}

function formatPrice(value: number, currency: string | null, locale = 'en') {
  const formattedValue = formatNumber(value, locale)
  return currency ? `${formattedValue} ${currency === 'IRR' ? (locale === 'fa' ? 'ریال' : 'IRR') : currency}` : formattedValue
}

function CoachDirectoryPage() {
  const { t, i18n } = useTranslation()
  const { isPreview } = useAuth()
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/coaches'
  const [page, setPage] = useState<CoachDirectoryResult | null>(null)
  const [requestedPage, setRequestedPage] = useState(0)
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadPage(pageNumber: number) {
    setRequestedPage(pageNumber)
    setIsLoading(true)
    setError('')

    try {
      const result = await coachService.search({ page: pageNumber, size: pageSize })
      setPage(result)
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.loadCoaches'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isActive = true

    coachService.search({ page: 0, size: pageSize })
      .then((result) => {
        if (isActive) setPage(result)
      })
      .catch((requestError: unknown) => {
        if (isActive) setError(getUserErrorMessage(requestError, t, 'errors.loadCoaches'))
      })
      .finally(() => {
        if (isActive) setIsLoading(false)
      })

    return () => {
      isActive = false
    }
  }, [t])

  const filteredCoaches = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(i18n.language)
    if (!normalizedQuery) return page?.content ?? []

    return (page?.content ?? []).filter((coach) => {
      const searchableText = [
        coach.displayName,
        coach.headline ?? '',
        coach.bio,
        ...coach.specialties,
      ].join(' ').toLocaleLowerCase(i18n.language)

      return searchableText.includes(normalizedQuery)
    })
  }, [page, query, i18n.language])

  return (
    <CoachPublicLayout title={t('coachDirectory.title')}>
      <div className="mx-auto w-full max-w-6xl space-y-7">
        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[1.7px] text-success-fg">{t('ui.Find a coach')}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{t('coachDirectory.title')}</h1>
          <p className="max-w-2xl text-sm leading-7 text-fg-muted">
            {t('ui.Explore coach profiles, compare their specialties, and start a coaching relationship that fits your goals.')}
          </p>
        </section>

        <section className="rounded-2xl border border-border-default bg-surface p-3 sm:p-4">
          <label htmlFor="coach-search" className="sr-only">{t('coachDirectory.nameOrKeyword')}</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="coach-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('coachDirectory.searchPlaceholder')}
              className="h-12 min-w-0 flex-1 rounded-xl border border-border-default bg-surface-subtle px-4 text-sm text-fg outline-none transition placeholder:text-fg-muted focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="h-12 rounded-xl border border-border-default px-5 text-sm font-semibold text-fg-secondary hover:bg-surface-muted"
              >
                {t('common.clear')}
              </button>
            )}
          </div>
        </section>

        {error && (
          <section role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-5">
            <p className="text-sm font-semibold text-danger-fg">{t('coachDirectory.couldNotLoad')}</p>
            <button
              type="button"
              onClick={() => void loadPage(requestedPage)}
              className="mt-3 text-sm font-semibold text-danger-fg underline"
            >
              {t('common.tryAgain')}
            </button>
          </section>
        )}

        {isLoading ? (
          <CoachDirectorySkeleton count={6} />
        ) : !error && filteredCoaches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-default bg-surface px-6 py-16 text-center">
            <h2 className="font-semibold">{t('coachDirectory.noneFound')}</h2>
            <p className="mt-2 text-sm text-fg-secondary">{t('coachDirectory.changeFilters')}</p>
          </div>
        ) : !error && page ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-fg-muted">
                {formatNumber(filteredCoaches.length, i18n.language)} {t('coachDirectory.coachesFound')}
              </p>
              <p className="text-xs text-fg-muted">{t('coachDirectory.approvedOnly')}</p>
            </div>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredCoaches.map((coach) => {
                const avatarUrl = getAvatarUrl(coach.avatarUrl)
                const startingPrice = coach.minPlanPrice ?? coach.price
                const hasPlans = coach.has_active_plan

                return (
                  <article
                    key={coach.coachId}
                    className="group flex min-h-[330px] min-w-0 flex-col overflow-hidden rounded-3xl border border-border-default bg-surface shadow-sm transition duration-200 hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl"
                  >
                    <div aria-hidden="true" className="h-1.5 bg-gradient-to-r from-brand via-success-fg to-brand/30" />
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex items-start gap-4">
                        <div className="shrink-0 rounded-2xl bg-brand/10 p-1 ring-1 ring-brand/15">
                          {avatarUrl ? (
                            <img src={avatarUrl} alt={coach.displayName} className="h-[4.5rem] w-[4.5rem] rounded-xl object-cover" />
                          ) : (
                            <div aria-hidden="true" className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-xl bg-surface-muted text-2xl font-bold text-success-fg">
                              {coach.displayName.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 pt-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-success-surface px-2.5 py-1 text-[10px] font-semibold text-success-fg">
                              {t('ui.Approved')}
                            </span>
                            {hasPlans && (
                              <span className="rounded-full bg-brand/10 px-2.5 py-1 text-[10px] font-semibold text-fg-secondary">
                                {t('coachDirectory.plansAvailable')}
                              </span>
                            )}
                          </div>
                          <h2 className="truncate text-lg font-bold tracking-tight text-fg">{coach.displayName}</h2>
                          <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-fg-muted">
                            {coach.headline || coach.specialties.join(' · ') || '—'}
                          </p>
                        </div>
                      </div>

                      <p className="mt-5 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-fg-secondary">
                        {coach.bio || '—'}
                      </p>

                      {coach.specialties.length > 0 && (
                        <div className="mt-4 flex min-h-8 flex-wrap gap-2">
                          {coach.specialties.slice(0, 3).map((item) => (
                            <span key={item} className="rounded-full border border-brand/15 bg-brand/5 px-3 py-1 text-[11px] font-medium text-fg-secondary">
                              {item}
                            </span>
                          ))}
                          {coach.specialties.length > 3 && (
                            <span className="rounded-full border border-border-default px-3 py-1 text-[11px] text-fg-muted">
                              +{coach.specialties.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-auto grid grid-cols-2 gap-3 border-t border-border-default pt-4">
                        <div>
                          <p className="text-[11px] text-fg-muted">{t('common.experience')}</p>
                          <p className="mt-1 text-sm font-semibold text-fg">
                            {formatNumber(coach.experienceYears, i18n.language)} {t('common.years')}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-fg-muted">{t('common.startingFrom')}</p>
                          <p className="mt-1 text-sm font-semibold text-fg">
                            {startingPrice == null
                              ? t('common.notListed')
                              : formatPrice(startingPrice, coach.currency, i18n.language)}
                          </p>
                        </div>
                      </div>

                      <Link
                        to={coachesPath + '/' + coach.coachId}
                        className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-fg px-5 text-xs font-semibold text-fg-inverse transition hover:bg-brand hover:text-on-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        {t('common.viewProfile')}
                        <span aria-hidden="true" className="ms-2 transition-transform group-hover:translate-x-0.5">→</span>
                      </Link>
                    </div>
                  </article>
                )
              })}
            </section>

            {page.totalPages > 1 && !query.trim() && (
              <nav aria-label={t('coachDirectory.title')} className="flex items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  disabled={page.page <= 0 || isLoading}
                  onClick={() => void loadPage(page.page - 1)}
                  className="rounded-full border border-border-default bg-surface px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('common.previous')}
                </button>
                <span className="text-sm text-fg-muted">
                  {t('coachDirectory.page')} {page.page + 1} {t('coachDirectory.of')} {page.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page.page + 1 >= page.totalPages || isLoading}
                  onClick={() => void loadPage(page.page + 1)}
                  className="rounded-full border border-border-default bg-surface px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('common.next')}
                </button>
              </nav>
            )}
          </>
        ) : null}
      </div>
    </CoachPublicLayout>
  )
}

export default CoachDirectoryPage
