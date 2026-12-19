import './athlete-coach-directory.css'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { coachService } from '../services/coach.service'
import { getAvatarUrl } from '../utils/avatar'
import type { CoachDirectoryItem, CoachDirectoryPage } from '../types/coach.types'
import { useAuth } from '../../auth/context/auth-context'

const PAGE_SIZE = 12

function CoachAvatar({ coach }: { coach: CoachDirectoryItem }) {
  const [failed, setFailed] = useState(false)
  const name = coach.displayName?.trim() || 'Vigo'
  const avatar = getAvatarUrl(coach.avatarUrl)
  const initials = name.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('')

  return (
    <div className="athlete-coach-avatar">
      {avatar && !failed ? (
        <img src={avatar} alt="" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{initials || 'V'}</span>
      )}
    </div>
  )
}

function CoachDirectoryIcon({ type }: { type: 'search' | 'users' | 'award' | 'arrow' | 'filter' }) {
  const paths = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    users: <><path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" /><circle cx="9.5" cy="7" r="3.5" /><path d="M17 3.8a3.5 3.5 0 0 1 0 6.7M20.5 20v-1.5a4 4 0 0 0-2.8-3.8" /></>,
    award: <><circle cx="12" cy="8" r="5" /><path d="m8.5 12-1 9 4.5-2.5 4.5 2.5-1-9" /></>,
    arrow: <><path d="M4 12h15" /><path d="m13 6 6 6-6 6" /></>,
    filter: <><path d="M4 6h16M7 12h10m-7 6h4" /></>,
  }

  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>
}

export default function AthleteCoachDirectoryPage() {
  const { t, i18n } = useTranslation()
  const { isPreview } = useAuth()
  const isPersian = i18n.resolvedLanguage?.startsWith('fa') ?? i18n.language.startsWith('fa')
  const locale = isPersian ? 'fa-IR' : 'en-US'
  const tr = (en: string, fa: string) => isPersian ? fa : en
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/athlete/coaches'

  const [page, setPage] = useState<CoachDirectoryPage | null>(null)
  const [pageNumber, setPageNumber] = useState(0)
  const [query, setQuery] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (!active) return
      setLoading(true)
      setError('')
      return coachService.search({ page: pageNumber, size: PAGE_SIZE })
      .then(result => {
        if (active) setPage(result)
      })
      .catch(requestError => {
        if (active) setError(getUserErrorMessage(requestError, t, 'errors.loadCoaches'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    })

    return () => { active = false }
  }, [pageNumber, retry, t])

  const coaches = useMemo(() => page?.content ?? [], [page])
  const specialties = useMemo(
    () => [...new Set(coaches.flatMap(coach => coach.specialties ?? []).filter(Boolean))],
    [coaches],
  )
  const visibleCoaches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase(locale)
    return coaches.filter(coach => {
      const matchesSpecialty = !specialty || coach.specialties.includes(specialty)
      const searchable = [coach.displayName, coach.headline ?? '', coach.bio ?? '', ...(coach.specialties ?? [])]
        .join(' ')
        .toLocaleLowerCase(locale)
      return matchesSpecialty && (!term || searchable.includes(term))
    })
  }, [coaches, locale, query, specialty])

  const formatNumber = (value: number) => new Intl.NumberFormat(locale).format(value)
  const formatPrice = (price: number | null, currency: string | null) => {
    if (price == null) return tr('Price not listed', 'قیمت اعلام نشده')
    const formatted = formatNumber(price)
    if (!currency) return formatted
    return currency.toUpperCase() === 'IRR'
      ? `${formatted} ${tr('IRR', 'ریال')}`
      : `${formatted} ${currency.toUpperCase()}`
  }

  return (
    <AthleteWorkspaceShell active="coaches">
      <section className="athlete-coach-directory" aria-labelledby="athlete-coach-title">
        <header className="athlete-coach-heading">
          <div className="athlete-coach-heading-copy">
            <span className="athlete-coach-eyebrow">{tr('YOUR TRAINING, YOUR TEAM', 'مسیر تمرین، انتخاب تو')}</span>
            <h1 id="athlete-coach-title">{tr('Find your coach', 'مربی مناسب خودت را پیدا کن')}</h1>
            <p>{tr(
              'Explore verified coaching profiles, compare specialties and find the right support for your goals.',
              'پروفایل مربیان را ببین، تخصص‌ها را مقایسه کن و همراه مناسب هدف‌هایت را پیدا کن.',
            )}</p>
          </div>
          <div className="athlete-coach-heading-mark" aria-hidden="true">
            <span>V</span>
            <i />
          </div>
        </header>

        <section className="athlete-coach-tools" aria-label={tr('Search and filters', 'جستجو و فیلترها')}>
          <label className="athlete-coach-search">
            <CoachDirectoryIcon type="search" />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={tr('Search by name, specialty or focus...', 'جستجو بر اساس نام، تخصص یا زمینه فعالیت...')}
              aria-label={tr('Search coaches', 'جستجوی مربیان')}
            />
            {query && <button type="button" onClick={() => setQuery('')} aria-label={tr('Clear search', 'پاک کردن جستجو')}>×</button>}
          </label>
          <div className="athlete-coach-filter-row">
            <span className="athlete-coach-filter-label"><CoachDirectoryIcon type="filter" />{tr('SPECIALTIES', 'تخصص‌ها')}</span>
            <div className="athlete-coach-chips">
              <button type="button" className={!specialty ? 'is-active' : ''} aria-pressed={!specialty} onClick={() => setSpecialty('')}>{tr('All coaches', 'همه مربیان')}</button>
              {specialties.map(item => (
                <button key={item} type="button" className={specialty === item ? 'is-active' : ''} aria-pressed={specialty === item} onClick={() => setSpecialty(item)}>{item}</button>
              ))}
            </div>
          </div>
        </section>

        <div className="athlete-coach-results-heading">
          <div>
            <h2>{tr('Coaches for your next step', 'مربیان برای قدم بعدی تو')}</h2>
            <p>{tr('Browse profiles and open any coach to see their plans.', 'پروفایل‌ها را بررسی کن و برای دیدن برنامه‌ها وارد صفحه مربی شو.')}</p>
          </div>
          <span className="athlete-coach-result-count" aria-live="polite">
            {loading ? '—' : formatNumber(page?.totalElements ?? 0)} <small>{tr('COACHES', 'مربی')}</small>
          </span>
        </div>

        {error ? (
          <div className="athlete-coach-state" role="alert">
            <span className="athlete-coach-state-icon">!</span>
            <h3>{tr('We could not load the coaches', 'دریافت فهرست مربیان ممکن نشد')}</h3>
            <p>{error}</p>
            <button type="button" onClick={() => setRetry(value => value + 1)}>{tr('Try again', 'تلاش دوباره')}</button>
          </div>
        ) : loading ? (
          <div className="athlete-coach-grid" aria-label={tr('Loading coaches', 'در حال دریافت مربیان')} aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => <div className="athlete-coach-card athlete-coach-skeleton" key={index}><span /><div><i /><i /><i /></div></div>)}
          </div>
        ) : visibleCoaches.length ? (
          <div className="athlete-coach-grid">
            {visibleCoaches.map(coach => (
              <Link key={coach.coachId} to={`${coachesPath}/${coach.coachId}`} className="athlete-coach-card">
                <div className="athlete-coach-card-top">
                  <CoachAvatar coach={coach} />
                  <div className="athlete-coach-card-identity">
                    <h3 dir="auto">{coach.displayName}</h3>
                    <p dir="auto">{coach.headline || tr('Professional coach', 'مربی حرفه‌ای')}</p>
                  </div>
                  <span className="athlete-coach-card-arrow"><CoachDirectoryIcon type="arrow" /></span>
                </div>

                <div className="athlete-coach-specialties">
                  {(coach.specialties ?? []).slice(0, 3).map(item => <span key={item}>{item}</span>)}
                  {!coach.specialties?.length && <span>{tr('Coaching', 'مربیگری')}</span>}
                </div>

                <div className="athlete-coach-card-stats">
                  <span><CoachDirectoryIcon type="award" /><b>{formatNumber(coach.experienceYears)}</b><small>{tr('years experience', 'سال تجربه')}</small></span>
                  <span><CoachDirectoryIcon type="users" /><b>{formatNumber(coach.activeAthletesCount)}</b><small>{tr('active athletes', 'ورزشکار فعال')}</small></span>
                </div>

                <div className="athlete-coach-card-footer">
                  <div><small>{tr('STARTING FROM', 'شروع قیمت از')}</small><strong>{formatPrice(coach.price ?? coach.minPlanPrice, coach.currency)}</strong></div>
                  <span>{tr('View profile', 'مشاهده پروفایل')} <CoachDirectoryIcon type="arrow" /></span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="athlete-coach-state">
            <span className="athlete-coach-state-icon"><CoachDirectoryIcon type="search" /></span>
            <h3>{tr('No coaches match your search', 'مربی‌ای با این مشخصات پیدا نشد')}</h3>
            <p>{tr('Try another name or clear the selected filters.', 'نام دیگری را جستجو کن یا فیلترها را پاک کن.')}</p>
            <button type="button" onClick={() => { setQuery(''); setSpecialty('') }}>{tr('Clear filters', 'پاک کردن فیلترها')}</button>
          </div>
        )}

        {!loading && !error && page && page.totalPages > 1 && (
          <nav className="athlete-coach-pagination" aria-label={tr('Coach directory pages', 'صفحه‌های فهرست مربیان')}>
            <button type="button" disabled={pageNumber === 0} onClick={() => setPageNumber(value => value - 1)}>{tr('Previous', 'قبلی')}</button>
            <span>{tr('Page', 'صفحه')} <b>{formatNumber(pageNumber + 1)}</b> {tr('of', 'از')} <b>{formatNumber(page.totalPages)}</b></span>
            <button type="button" disabled={pageNumber + 1 >= page.totalPages} onClick={() => setPageNumber(value => value + 1)}>{tr('Next', 'بعدی')}</button>
          </nav>
        )}
      </section>
    </AthleteWorkspaceShell>
  )
}
