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

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
      <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
      <path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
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
      setPage(await coachService.search({ page: pageNumber, size: pageSize }))
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.loadCoaches'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isActive = true
    coachService.search({ page: 0, size: pageSize })
      .then((result) => { if (isActive) setPage(result) })
      .catch((requestError: unknown) => {
        if (isActive) setError(getUserErrorMessage(requestError, t, 'errors.loadCoaches'))
      })
      .finally(() => { if (isActive) setIsLoading(false) })
    return () => { isActive = false }
  }, [t])

  const filteredCoaches = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(i18n.language)
    if (!normalizedQuery) return page?.content ?? []
    return (page?.content ?? []).filter((coach) => [
      coach.displayName, coach.headline ?? '', coach.bio, ...coach.specialties,
    ].join(' ').toLocaleLowerCase(i18n.language).includes(normalizedQuery))
  }, [page, query, i18n.language])

  return (
    <CoachPublicLayout title={t('coachDirectory.title')}>
      <div className="mx-auto w-full max-w-6xl space-y-8">
        <section className="relative isolate overflow-hidden rounded-[2rem] bg-fg px-6 py-9 text-fg-inverse shadow-xl sm:px-10 sm:py-12 lg:px-14">
          <div aria-hidden="true" className="absolute -end-16 -top-28 -z-10 size-80 rounded-full border-[42px] border-brand/15" />
          <div aria-hidden="true" className="absolute -bottom-28 start-[38%] -z-10 size-64 rounded-full bg-brand/10 blur-2xl" />
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.18em] text-brand">
                <span className="size-1.5 rounded-full bg-brand" />
                {t('ui.Find a coach')}
              </p>
              <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                {t('coachDirectory.title')}
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-7 text-fg-inverse/70 sm:text-base">
                {t('ui.Explore coach profiles, compare their specialties, and start a coaching relationship that fits your goals.')}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <p className="text-2xl font-bold text-brand">{formatNumber(page?.totalElements ?? 0, i18n.language)}</p>
                <p className="mt-1 text-xs text-fg-inverse/65">{t('coachDirectory.coachesFound')}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <p className="text-2xl font-bold text-brand">✓</p>
                <p className="mt-1 text-xs text-fg-inverse/65">{t('coachDirectory.approvedOnly')}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-border-default bg-surface p-3 shadow-sm sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-surface-subtle px-4">
              <span className="text-fg-muted"><SearchIcon /></span>
              <label htmlFor="coach-search" className="sr-only">{t('coachDirectory.nameOrKeyword')}</label>
              <input
                id="coach-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('coachDirectory.searchPlaceholder')}
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-muted"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} className="rounded-full px-3 py-1.5 text-xs font-bold text-fg-secondary hover:bg-surface-muted">
                  {t('common.clear')}
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 px-2 sm:justify-end">
              <span className="text-xs text-fg-muted">{t('coachDirectory.approvedOnly')}</span>
              <span className="rounded-xl bg-brand/10 px-3 py-2 text-sm font-bold text-fg">{formatNumber(filteredCoaches.length, i18n.language)}</span>
            </div>
          </div>
        </section>

        {error && (
          <section role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-5">
            <p className="text-sm font-semibold text-danger-fg">{t('coachDirectory.couldNotLoad')}</p>
            <button type="button" onClick={() => void loadPage(requestedPage)} className="mt-3 text-sm font-semibold text-danger-fg underline">
              {t('common.tryAgain')}
            </button>
          </section>
        )}

        {isLoading ? (
          <CoachDirectorySkeleton count={6} />
        ) : !error && filteredCoaches.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border-strong bg-surface px-6 py-20 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand/10 text-2xl text-brand">⌕</div>
            <h2 className="mt-4 text-lg font-bold">{t('coachDirectory.noneFound')}</h2>
            <p className="mt-2 text-sm text-fg-secondary">{t('coachDirectory.changeFilters')}</p>
          </div>
        ) : !error && page ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-success-fg">{t('ui.Marketplace')}</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight">{t('ui.Available coaches')}</h2>
              </div>
              <p className="text-xs text-fg-muted">{formatNumber(filteredCoaches.length, i18n.language)} {t('coachDirectory.coachesFound')}</p>
            </div>

            <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredCoaches.map((coach) => {
                const avatarUrl = getAvatarUrl(coach.avatarUrl)
                const startingPrice = coach.minPlanPrice ?? coach.price
                return (
                  <article key={coach.coachId} className="group relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] border border-border-default bg-surface shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand/50 hover:shadow-xl">
                    <div className="h-1.5 bg-gradient-to-r from-brand via-brand/50 to-transparent" />
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex items-start gap-4">
                        <div className="relative shrink-0">
                          {avatarUrl ? (
                            <img src={avatarUrl} alt={coach.displayName} className="size-[4.75rem] rounded-2xl object-cover ring-4 ring-surface-muted" />
                          ) : (
                            <div className="flex size-[4.75rem] items-center justify-center rounded-2xl bg-brand text-2xl font-extrabold text-on-brand ring-4 ring-surface-muted">
                              {coach.displayName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="absolute -bottom-2 -end-2 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-success-surface text-xs font-black text-success-fg">✓</span>
                        </div>
                        <div className="min-w-0 flex-1 pt-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-success-fg">{t('ui.Approved')}</span>
                            {coach.has_active_plan && <span className="rounded-full bg-brand/10 px-2 py-1 text-[10px] font-bold text-fg-secondary">{t('coachDirectory.plansAvailable')}</span>}
                          </div>
                          <h3 className="mt-1.5 truncate text-lg font-bold tracking-tight text-fg">{coach.displayName}</h3>
                          <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-fg-muted">{coach.headline || coach.specialties.join(' · ') || '—'}</p>
                        </div>
                      </div>

                      <p className="mt-5 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-fg-secondary">{coach.bio || '—'}</p>

                      {coach.specialties.length > 0 && (
                        <div className="mt-4 flex min-h-8 flex-wrap gap-2">
                          {coach.specialties.slice(0, 3).map((item) => (
                            <span key={item} className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-[11px] font-semibold text-fg-secondary">{item}</span>
                          ))}
                          {coach.specialties.length > 3 && <span className="rounded-lg border border-border-default px-2.5 py-1.5 text-[11px] text-fg-muted">+{coach.specialties.length - 3}</span>}
                        </div>
                      )}

                      <div className="mt-auto grid grid-cols-2 gap-3 border-t border-border-default pt-5">
                        <div className="rounded-xl bg-surface-subtle p-3">
                          <p className="text-[10px] font-medium text-fg-muted">{t('common.experience')}</p>
                          <p className="mt-1 text-sm font-bold text-fg">{formatNumber(coach.experienceYears, i18n.language)} {t('common.years')}</p>
                        </div>
                        <div className="rounded-xl bg-surface-subtle p-3">
                          <p className="text-[10px] font-medium text-fg-muted">{t('common.startingFrom')}</p>
                          <p className="mt-1 truncate text-sm font-bold text-fg">{startingPrice == null ? t('common.notListed') : formatPrice(startingPrice, coach.currency, i18n.language)}</p>
                        </div>
                      </div>

                      <Link to={coachesPath + '/' + coach.coachId} className="mt-4 inline-flex h-12 items-center justify-between rounded-xl bg-fg px-4 text-sm font-bold text-fg-inverse transition group-hover:bg-brand group-hover:text-on-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                        <span>{t('common.viewProfile')}</span>
                        <span aria-hidden="true" className="text-lg transition-transform group-hover:-translate-x-1 rtl:group-hover:translate-x-1">↗</span>
                      </Link>
                    </div>
                  </article>
                )
              })}
            </section>

            {page.totalPages > 1 && !query.trim() && (
              <nav aria-label={t('coachDirectory.title')} className="flex items-center justify-center gap-4 pt-2">
                <button type="button" disabled={page.page <= 0 || isLoading} onClick={() => void loadPage(page.page - 1)} className="rounded-xl border border-border-default bg-surface px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40">{t('common.previous')}</button>
                <span className="text-sm text-fg-muted">{t('coachDirectory.page')} {page.page + 1} {t('coachDirectory.of')} {page.totalPages}</span>
                <button type="button" disabled={page.page + 1 >= page.totalPages || isLoading} onClick={() => void loadPage(page.page + 1)} className="rounded-xl border border-border-default bg-surface px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40">{t('common.next')}</button>
              </nav>
            )}
          </>
        ) : null}
      </div>
    </CoachPublicLayout>
  )
}

export default CoachDirectoryPage
