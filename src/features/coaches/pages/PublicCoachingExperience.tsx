import PaginatedContent from '../../../shared/pagination/PaginatedContent'
import Pagination from '../../../shared/pagination/Pagination'
import { usePaginatedQuery } from '../../../shared/pagination/usePaginatedQuery'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { VigoTrack } from '../../../shared/components/ui/VigoTrace'
import CoachPublicLayout from '../components/CoachPublicLayout'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { coachService } from '../services/coach.service'
import { planService } from '../services/plan.service'
import { getAvatarUrl } from '../utils/avatar'
import { formatNumber } from '../utils/public-plan-format'
import type { CoachDirectoryPage as CoachPage, CoachProfile, CoachPublicPlanDetail, CoachPublicPlanSummary, CoachPlanField } from '../types/coach.types'
import { useAuth } from '../../auth/context/auth-context'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { ApiError } from '../../../shared/api/client'
import { CoachProfileSkeleton } from '../../../shared/components/feedback/LoadingStates'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import PurchasePlanAction from '../../purchases/components/PurchasePlanAction'
import Seo from '../../../shared/seo/Seo'
import { coachMetaDescription, getRoutePolicy, planMetaDescription, ROBOTS_INDEX, ROBOTS_NOINDEX, ROBOTS_NOINDEX_FOLLOW } from '../../../shared/seo/site'
import NotFoundPage from '../../../shared/pages/NotFoundPage'
import { coachProfileJsonLd, directoryJsonLd, planServiceJsonLd } from '../../../shared/seo/structured-data'
import { PublicDataContext, directoryPage, directoryPath } from '../../../shared/ssr/public-data'
import './coaching.css'

// Public API currently accepts only page/size. For an active search, load and
// filter the full catalog once per effective query, then paginate the matches.
function createDirectoryLoader(search: string, specialty: string, locale: string, pageSize: number) {
  let matches: CoachPage['content'] | undefined
  return async (page: number, signal: AbortSignal): Promise<CoachPage> => {
    if (!search && !specialty) return coachService.search({ page, size: pageSize }, signal)
    if (!matches) {
      const first = await coachService.search({ page: 0, size: 100 }, signal)
      const all = [...first.content]
      for (let index = 1; index < first.totalPages; index++) {
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
        all.push(...(await coachService.search({ page: index, size: 100 }, signal)).content)
      }
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      const term = search.toLocaleLowerCase(locale)
      matches = all.filter(item => (!specialty || item.specialties?.includes(specialty)) && (!term || `${item.displayName} ${item.headline ?? ''} ${item.bio ?? ''} ${item.specialties?.join(' ') ?? ''}`.toLocaleLowerCase(locale).includes(term)))
    }
    return { page, size: pageSize, totalElements: matches.length, totalPages: Math.ceil(matches.length / pageSize), content: matches.slice(page * pageSize, (page + 1) * pageSize) }
  }
}

function PublicCoachingExperience({ workspace = false }: { workspace?: boolean }) {
  const { t, i18n } = useTranslation()
  const { coachId, planId } = useParams()
  const { pathname, search: locationSearch } = useLocation()
  const { isPreview } = useAuth()
  const pageSize = workspace ? 12 : 20
  const requestedPage = !workspace && !coachId ? directoryPage(locationSearch) : 0
  const boot = useContext(PublicDataContext)
  const keyPath = coachId ? pathname : directoryPath(requestedPage)
  const [seed] = useState(() => !workspace && boot?.path === keyPath ? boot : null)
  const [seedLocation] = useState(() => pathname + locationSearch)
  const directorySeed = seedLocation === pathname + locationSearch ? seed : null
  const [coach, setCoach] = useState<CoachProfile | null>(seed?.coach ?? null)
  const [plan, setPlan] = useState<CoachPublicPlanDetail | null>(seed?.plan ?? null)
  const searchInput = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [requestState, setRequestState] = useState(() => ({
    key: seed && coachId ? `${coachId}-${planId ?? ''}-0` : '',
    done: Boolean(seed && coachId), error: seed?.error ?? '', notFound: seed?.status === 404,
  }))
  const [retry, setRetry] = useState(0)
  const fa = i18n.resolvedLanguage === 'fa' || i18n.language === 'fa'
  const locale = fa ? 'fa-IR' : 'en-US'
  const tr = (en: string, faText: string) => fa ? faText : en
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : workspace ? '/athlete/coaches' : '/coaches'
  const number = (value: number) => formatNumber(value, locale)
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [query])
  const directoryLoader = useMemo(() => createDirectoryLoader(search, specialty, locale, pageSize), [search, specialty, locale, pageSize])
  const initialDirectory = directorySeed && directorySeed.path === keyPath && !search && !specialty && retry === 0 ? directorySeed : null
  const directory = usePaginatedQuery(directoryLoader, {
    enabled: !coachId, revision: retry,
    initialPage: search || specialty ? 0 : requestedPage,
    initialData: initialDirectory?.directory, initialError: initialDirectory?.error,
  })
  const page = directory.data
  const invalidPublicRoute = !workspace && getRoutePolicy(pathname).kind === 'not-found'
  const requestKey = `${coachId ?? 'directory'}-${planId ?? ''}-${retry}`
  const loading = !coachId ? directory.loading : requestState.key !== requestKey || !requestState.done
  const error = !coachId ? (directory.error ? getUserErrorMessage(directory.error, t, 'errors.loadCoaches') : '') : requestState.key === requestKey ? (seed?.path === pathname && retry === 0 && seed.error ? t(requestState.notFound ? 'publicPlan.notFound' : 'errors.loadCoachProfile') : requestState.error) : ''

  useEffect(() => {
    if (!coachId || invalidPublicRoute) return
    if (seed?.path === pathname && retry === 0 && requestState.key === requestKey && requestState.done) return
    let active = true
    const controller = new AbortController()
    const finish = (errorMessage = '', notFound = false) => { if (active && !controller.signal.aborted) setRequestState({ key: requestKey, done: true, error: errorMessage, notFound }) }
    const isMissing = (err: unknown) => err instanceof ApiError && err.status === 404
    if (!planId) coachService.getProfile(coachId, controller.signal).then(result => { if (active) setCoach(result); finish() }).catch(err => finish(getUserErrorMessage(err, t, 'errors.loadCoachProfile'), isMissing(err)))
    else Promise.all([planService.getPublicPlan(coachId, planId, controller.signal), coachService.getProfile(coachId, controller.signal)]).then(([result, profile]) => { if (active) { setPlan(result); setCoach(profile) }; finish() }).catch(err => finish(getUserErrorMessage(err, t, 'publicPlan.loadError'), isMissing(err)))
    return () => { active = false; controller.abort() }
  }, [coachId, planId, retry, t, requestKey, invalidPublicRoute, pathname, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo(0, 0) }, [coachId, planId])
  const visible = page?.content ?? []
  const specialties = [...new Set([...(specialty ? [specialty] : []), ...visible.flatMap(item => item.specialties ?? []).filter(Boolean)])]

  const retryAction = <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-4 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent hover:brightness-110">{t('publicCoaches.tryAgain')}</button>
  const pageTitle = planId ? t('publicCoaches.coachingPlan') : coachId ? t('publicCoaches.coachProfile') : t('publicCoaches.findCoach')

  const publicCoachesPath = '/coaches'
  const currentRequestDone = requestState.key === requestKey && requestState.done
  const detailFailed = currentRequestDone && Boolean(requestState.error)
  const detailNotFound = currentRequestDone && requestState.notFound
  const canonicalCoachParam = coachId && /^\d+$/.test(coachId) ? String(Number(coachId)) : coachId
  const canonicalPlanParam = planId && /^\d+$/.test(planId) ? String(Number(planId)) : planId
  const coachLoaded = Boolean(!planId && currentRequestDone && !detailFailed && coach && Number(coach.coach_id) === Number(coachId))
  const planLoaded = Boolean(planId && currentRequestDone && !detailFailed && plan && Number(plan.id) === Number(planId) && Number(plan.coach_id) === Number(coachId))
  const detailRobots = workspace
    ? ROBOTS_NOINDEX
    : detailNotFound
      ? ROBOTS_NOINDEX_FOLLOW
      : ROBOTS_INDEX
  const directorySeoPath = workspace ? pathname : directoryPath(requestedPage)
  const coachSeoPath = workspace ? pathname : `${publicCoachesPath}/${canonicalCoachParam}`
  const planSeoPath = workspace ? pathname : `${publicCoachesPath}/${canonicalCoachParam}/plans/${canonicalPlanParam}`
  const seoProps = !coachId
    ? {
        title: tr('Find a coach and training plans | Vigo', 'فهرست مربیان و پلن‌های تمرینی | ویگو'),
        description: tr(
          'Compare Vigo coaches by specialty, experience and plan price. Browse coach profiles and choose the training plan that fits your goals.',
          'مربیان ویگو را بر اساس تخصص، سابقه و هزینه پلن مقایسه کنید، پروفایل مربی را ببینید و برنامه مربیگری مناسب خود را انتخاب کنید.',
        ),
        path: directorySeoPath,
        canonical: workspace || directorySeed?.status === 404 ? null : directorySeoPath,
        robots: workspace || directorySeed?.status === 404 ? ROBOTS_NOINDEX : ROBOTS_INDEX,
        jsonLd: !workspace && page && !search && !specialty
          ? directoryJsonLd(page.content.map(item => ({ coachId: item.coachId, displayName: item.displayName })), fa, directorySeoPath)
          : null,
      }
    : planId
      ? planLoaded && plan
        ? {
            title: `${plan.title} | ${tr('Vigo coaching plan', 'پلن مربیگری ویگو')}`,
            description: planMetaDescription(plan, fa),
            path: planSeoPath,
            canonical: workspace ? null : planSeoPath,
            robots: workspace ? ROBOTS_NOINDEX : ROBOTS_INDEX,
            jsonLd: workspace ? null : planServiceJsonLd(plan, plan.id, coach && Number(coach.coach_id) === Number(coachId) ? coach.display_name : null, String(canonicalCoachParam), fa),
          }
        : {
            title: tr('Coaching plan details | Vigo', 'جزئیات پلن مربیگری | ویگو'),
            description: tr('Coaching plan details, included services and pricing on Vigo.', 'مشخصات، خدمات، مدت و هزینه پلن مربیگری در ویگو.'),
            path: planSeoPath,
            canonical: workspace || detailNotFound ? null : planSeoPath,
            robots: detailRobots,
            jsonLd: null,
          }
      : coachLoaded && coach
        ? {
            title: `${coach.display_name || tr('Coach', 'مربی')} | ${tr('Coach profile on Vigo', 'پروفایل مربی در ویگو')}`,
            description: coachMetaDescription(coach, fa),
            path: coachSeoPath,
            canonical: workspace ? null : `/coaches/${coach.coach_id || canonicalCoachParam}`,
            image: getAvatarUrl(coach.avatar_url),
            imageAlt: coach.display_name
              ? `${coach.display_name} — ${tr('Vigo coach', 'مربی ویگو')}`
              : tr('Vigo coach profile', 'پروفایل مربی در ویگو'),
            type: 'profile' as const,
            robots: workspace ? ROBOTS_NOINDEX : ROBOTS_INDEX,
            jsonLd: workspace ? null : coachProfileJsonLd({ ...coach, avatar_url: getAvatarUrl(coach.avatar_url) }, fa),
          }
        : {
            title: tr('Coach profile | Vigo', 'پروفایل مربی | ویگو'),
            description: tr('View the coach profile, specialties and training plans on Vigo.', 'مشاهده پروفایل، تخصص‌ها و پلن‌های مربیگری در ویگو.'),
            path: coachSeoPath,
            canonical: workspace || detailNotFound ? null : coachSeoPath,
            robots: detailRobots,
            jsonLd: null,
          }

  const Container = workspace ? 'div' : 'main'
  const experience = (
    <Container className={`coach-directory-page ${coachId ? 'coach-inner' : ''}`}>
      {!coachId ? (
        <>
          <section className="directory-banner">
            <VigoTrack className="public-banner-track public-banner-track--photo" />
            <div className="public-width">
              <p className="sport-kicker">{tr('Vigo coaches', 'مربیان ویگو')}</p>
              <h1>{tr('Find your', 'مربی خودت رو')} <span>{tr('coach.', 'پیدا کن.')}</span></h1>
              <div className="directory-search">
                <Icon name="search" size={22} />
                <input
                  ref={searchInput}
                  type="search"
                  aria-label={t('publicCoaches.searchCoaches')}
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder={t('publicCoaches.searchPlaceholder')}
                />
                {query && (
                  <button type="button" aria-label={t('publicCoaches.clearSearch')}
                    onClick={() => { setQuery(''); searchInput.current?.focus() }}>×</button>
                )}
              </div>
            </div>
          </section>

          <section className="public-width listing-wrap" id="coach-directory">
            <div className="listing-title">
              <h2>{t('publicCoaches.exploreCoaches')}</h2>
              {page && (
                <span aria-live="polite">
                  {query.trim() || specialty
                    ? tr(`${number(page.totalElements)} matches`, `${number(page.totalElements)} نتیجه`)
                    : tr(`${number(page.totalElements)} coaches`, `${number(page.totalElements)} مربی`)}
                </span>
              )}
            </div>
            {!!specialties.length && <div className="filter-bar" role="group" aria-label={t('publicCoaches.specialties')}>
              <Icon name="filter" size={20} />
              {['', ...specialties].map(option => (
                <button
                  key={option}
                  type="button"
                  className="filter-chip"
                  aria-pressed={specialty === option}
                  onClick={() => setSpecialty(option)}
                >
                  {option || t('publicCoaches.all')}
                </button>
              ))}
            </div>}

            <PaginatedContent page={directory.page} pendingPage={directory.pendingPage} hasData={!!page}>
            {error && !page ? (
              <div className="api-state error" role="alert">
                <strong>{tr('Could not load coaches', 'دریافت اطلاعات مربیان ممکن نشد')}</strong>
                <span>{error}</span>
                {retryAction}
              </div>
            ) : loading && !page ? (
              <div className="coach-grid" role="status" aria-busy="true">
                <span className="sr-only">{tr('Loading coaches', 'در حال دریافت مربیان')}</span>
                {Array.from({ length: 6 }, (_, index) => <Skeleton className="h-80 rounded-2xl" key={index} />)}
              </div>
            ) : visible.length > 0 ? (
              <div className="coach-grid">
                {visible.map((item, index) => (
                  <DirectoryCoachCard
                    key={item.coachId}
                    coach={item}
                    locale={locale}
                    coachesPath={coachesPath}
                    priorityImage={index < 2}
                  />
                ))}
              </div>
            ) : (
              <div className="api-state">
                <strong>{query || specialty ? tr('No matching coaches found.', 'مربی‌ای مطابق جست‌وجوی شما پیدا نشد.') : tr('No coaches are available yet.', 'هنوز مربی‌ای ثبت نشده است.')}</strong>
                {(query || specialty) && (
                  <button type="button" className="filter-chip active mt-3 min-h-11" onClick={() => { setQuery(''); setSpecialty('') }}>
                    {tr('Clear filters', 'پاک کردن فیلترها')}
                  </button>
                )}
              </div>
            )}

            </PaginatedContent>
            {page && <Pagination page={directory.page} totalPages={directory.totalPages} range={directory.range} pendingPage={directory.pendingPage} onPageChange={directory.goTo} pageHref={!workspace && !search && !specialty ? directoryPath : undefined} error={error} onRetry={directory.retry}/>}
          </section>
        </>
      ) : planId ? (
        <>
          <Link to={`${coachesPath}/${coachId}`} className={outline}><span className={arrow}><Icon name="back" size={17} /></span>{tr('Back to coach', 'بازگشت به مربی')}</Link>
          {loading ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div> : error ? <ErrorPanel message={error} retry={retryAction} tr={tr} notFound={detailNotFound} /> : plan ? <PlanDetails plan={plan} locale={locale} tr={tr} isPreview={isPreview ?? false} /> : null}
        </>
      ) : (
        <>
          <Link to={coachesPath} className={`${outline} coach-back-link`}><span className={arrow}><Icon name="back" size={17} /></span>{tr('Back to coaches', 'بازگشت به مربیان')}</Link>
          {loading ? <CoachProfileSkeleton /> : error ? <ErrorPanel message={error} retry={retryAction} tr={tr} notFound={detailNotFound} /> : coach ? <CoachDetails coach={coach} locale={locale} tr={tr} coachesPath={coachesPath} /> : null}
        </>
      )}
      {!workspace && <footer className="directory-footer"><span>VIGO · Coaching</span><span>{tr('Train with purpose.', 'هدفمند تمرین کن.')}</span></footer>}
    </Container>
  )
  const layout = workspace
    ? <AthleteWorkspaceShell active="coaches"><div className="coach-public-design">{experience}</div></AthleteWorkspaceShell>
    : <CoachPublicLayout title={pageTitle} wide>{experience}</CoachPublicLayout>

  if (invalidPublicRoute) return <NotFoundPage />
  if (!coachId && directorySeed?.status === 404) return <><Seo {...seoProps} /><NotFoundPage /></>

  return (
    <>
      <Seo {...seoProps} />
      {layout}
    </>
  )
}

type Translate = (en: string, fa: string) => string

const glyphs = {
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.1a4 4 0 0 1 0 7.8M22 21v-2a4 4 0 0 0-3-3.9M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  right: 'M4 12h15m-6-6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  back: 'M20 12H5m6-6-6 6 6 6',
  search: 'm21 21-4.4-4.4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  filter: 'M4 7h16M7 12h10m-7 5h4',
  medal: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-7 4-2 9 5-3 5 3-2-9',
  check: 'm5 12 4 4L19 6',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  image: 'M4 4h16v16H4zM4 16l5-5 4 4 2-2 5 5m-5-9h.01',
} as const

function Icon({ name, size = 18 }: { name: keyof typeof glyphs; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={glyphs[name]} /></svg>
}

const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-extrabold text-on-accent hover:brightness-110'
const outline = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-edge bg-panel px-4 text-sm font-bold text-ink hover:bg-soft'
const arrow = 'inline-flex rtl:rotate-180'
const tones = {
  plain: 'border-edge bg-panel text-ink',
  sage: 'border-edge bg-surface-muted text-fg',
  moss: 'border-edge bg-brand/10 text-fg',
  forest: 'border-transparent bg-sidebar text-sidebar-fg',
  lime: 'border-transparent bg-brand text-on-brand',
}
const tile = 'min-w-0 rounded-2xl border'

function Photo({ src, alt, className, fallback, loading, decoding, fetchPriority }: { src?: string | null; alt: string; className?: string; fallback: ReactNode; loading?: 'lazy' | 'eager'; decoding?: 'async' | 'sync'; fetchPriority?: 'high' | 'low' | 'auto' }) {
  const [failed, setFailed] = useState<string | null>(null)
  return src && failed !== src ? <img className={className} src={src} alt={alt} loading={loading} decoding={decoding} fetchPriority={fetchPriority} onError={() => setFailed(src)} /> : <>{fallback}</>
}

function Block({ tone = 'plain', className = '', title, children }: { tone?: keyof typeof tones; className?: string; title?: string; children: ReactNode }) {
  return <section className={`${tile} ${tones[tone]} flex flex-col items-stretch justify-start p-4 sm:p-6 ${className}`}>
    {title && <h2 className="mb-3 self-start text-xl leading-tight font-extrabold">{title}</h2>}{children}
  </section>
}

function CoachPhoto({ coach, className, priority = false }: { coach: CoachProfile | CoachPage['content'][number]; className: string; priority?: boolean }) {
  const name = 'display_name' in coach ? coach.display_name : coach.displayName
  const directoryCoach = 'coachId' in coach ? coach : null
  const coachId = directoryCoach?.coachId
  const [resolved, setResolved] = useState<{ id: number; url: string | null } | null>(null)
  useEffect(() => {
    if (!coachId || directoryCoach?.profile_image_url) return
    const controller = new AbortController()
    coachService.getProfile(String(coachId), controller.signal)
      .then(card => { if (!controller.signal.aborted) setResolved({ id: coachId, url: card.avatar_url ?? null }) })
      .catch(() => { /* Keep the directory avatar if the card is temporarily unavailable. */ })
    return () => controller.abort()
  }, [coachId, directoryCoach?.profile_image_url])
  const avatar = directoryCoach
    ? directoryCoach.profile_image_url || (resolved?.id === coachId ? resolved?.url : null) || directoryCoach.avatarUrl
    : (coach as CoachProfile).avatar_url
  const initials = (name ?? '').trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('')
  return <div className={`relative overflow-hidden bg-surface-muted text-fg ${className}`}>
    <Photo src={getAvatarUrl(avatar)} alt={name || 'Vigo coach'} loading={priority ? 'eager' : 'lazy'} decoding="async" className="absolute inset-0 size-full object-cover object-[center_12%]" fallback={<div className="coach-placeholder"><span>{initials || 'V'}</span><small>VIGO</small></div>} />
  </div>
}

function Money({ price, compare, locale, currency, tr, large }: { price?: number | null; compare?: number | null; locale: string; currency?: string | null; tr: Translate; large?: boolean }) {
  function format(value: number) {
    const code = currency?.toUpperCase()
    const formatted = new Intl.NumberFormat(locale).format(value)
    if (!code) return formatted
    if (code === 'IRR') return `${formatted} ${tr('IRR', 'ریال')}`
    try { return new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay: 'code' }).format(value) }
    catch { return `${formatted} ${code}` }
  }
  if (typeof price !== 'number' || !Number.isFinite(price)) return <span className="text-sm">{tr('Price unavailable', 'قیمت اعلام نشده')}</span>
  return <div className="flex flex-wrap items-baseline gap-x-2"><strong className={`font-extrabold break-words ${large ? 'text-3xl leading-tight sm:text-4xl' : 'text-base'}`}>{format(price)}</strong>{typeof compare === 'number' && compare > price && <del className="text-sm">{format(compare)}</del>}</div>
}

function planPricing(plan: CoachPublicPlanSummary | CoachPublicPlanDetail) {
  const price = plan.price
  const compare = plan.compare_at_price
  const saving = typeof compare === 'number' && compare > price ? Math.floor((1 - price / compare) * 100) : 0
  return { price, compare, currency: plan.currency, saving }
}

function PlanMoney({ plan, tr, locale, large }: { plan: CoachPublicPlanSummary | CoachPublicPlanDetail; tr: Translate; locale: string; large?: boolean }) {
  const { price, compare, currency } = planPricing(plan)
  return <Money price={price} compare={compare} currency={currency} tr={tr} locale={locale} large={large} />
}

function OfferBadges({ plan, tr, locale }: { plan: CoachPublicPlanSummary | CoachPublicPlanDetail; tr: Translate; locale: string }) {
  const { saving } = planPricing(plan)
  const percent = new Intl.NumberFormat(locale, { style: 'percent' }).format(saving / 100)
  if (!plan.is_recommended && !saving) return null
  return <div className="flex min-h-7 flex-wrap items-center gap-2">
    {plan.is_recommended && <span className="rounded-full bg-lime px-2.5 py-1 text-xs font-extrabold text-on-lime">{tr('Recommended', 'پیشنهادی')}</span>}
    {saving > 0 && <span className="rounded-full border border-edge bg-panel px-2.5 py-1 text-xs font-extrabold text-ink">{tr(`Save ${percent}`, `${percent} تخفیف`)}</span>}
  </div>
}

function DirectoryCoachCard({ coach, locale, coachesPath, priorityImage }: { coach: CoachPage['content'][number]; locale: string; coachesPath: string; priorityImage: boolean }) {
  const { t } = useTranslation()
  const name = coach.displayName?.trim() || (locale === 'fa-IR' ? 'مربی ویگو' : 'Vigo coach')
  const price = coach.price ?? coach.minPlanPrice
  const currency = coach.currency?.toUpperCase()
  const currencyLabel = currency === 'IRR' ? t('common.irr') : currency

  return (
    <Link to={`${coachesPath}/${coach.coachId}`} className="coach-card" aria-label={`${t('common.viewProfile')}: ${name}`}>
      <div className="coach-image">
        <CoachPhoto coach={coach} className="coach-photo-fill" priority={priorityImage} />
        {coach.has_active_plan && (
          <span className="coach-plan-status">{t('coachDirectory.activePlan')}</span>
        )}
      </div>
      <div className="coach-meta">
        <h3 dir="auto">{name}</h3>
        {coach.headline && <p className="coach-headline" dir="auto">{coach.headline}</p>}

        {!!coach.specialties?.length && <div className="coach-specialties">
          {coach.specialties.slice(0, 3).map(item => <span key={item} dir="auto">{item}</span>)}
        </div>}
        <div className="coach-card-details">
          <span><Icon name="medal" size={15} />{formatNumber(coach.experienceYears ?? 0, locale)} {t('common.years')}</span>
          <span><Icon name="people" size={15} />{formatNumber(coach.activeAthletesCount ?? 0, locale)} {t('common.activeAthletes')}</span>
        </div>

        <div className="coach-card-footer">
          <div className="coach-price">
            {price != null ? <>
              <small>{t('common.startingFrom')}</small>
              <strong>{formatNumber(price, locale)}{currencyLabel ? ` ${currencyLabel}` : ''}</strong>
            </> : <strong>{locale === 'fa-IR' ? 'قیمت اعلام نشده' : 'Price not listed'}</strong>}
          </div>
          <span className="coach-card-link">{t('common.viewProfile')}<Icon name="right" /></span>
        </div>
      </div>
    </Link>
  )
}

function displayValue(value: unknown, t: Translate, locale: string): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return new Intl.NumberFormat(locale).format(value)
  if (typeof value === 'boolean') return value ? t('Yes', 'بله') : t('No', 'خیر')
  if (Array.isArray(value)) return value.map(item => displayValue(item, t, locale)).filter(Boolean).join(t(', ', '، '))
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return displayValue(record.label ?? record.name ?? record.title ?? record.value ?? record.code, t, locale)
  }
  return ''
}

function Fields({ fields, t, locale, embedded }: { fields?: CoachPlanField[] | null; t: Translate; locale: string; embedded?: boolean }) {
  if (!fields?.length) return null
  return <dl className={`grid gap-2 ${embedded ? 'mt-4' : 'sm:grid-cols-2'}`}>{fields.map((field, index) => {
    const value = displayValue(field.selected_options, t, locale) || displayValue(field.value, t, locale)
    return <div key={field.id} className={`min-w-0 rounded-xl px-3.5 py-3 text-sm break-words ${embedded ? 'bg-panel text-ink' : index % 2 ? 'bg-sage' : 'bg-panel'}`}>
      <dt className="font-bold text-muted">{field.label || field.code}</dt>
      <dd className="mt-1 text-base font-extrabold">{value || t('Not specified', 'مشخص نشده')}</dd>
      {field.help_text && <dd className="mt-1 leading-6 text-muted">{field.help_text}</dd>}
    </div>
  })}</dl>
}

function PlanOffer({ plan, coachId, t, locale, coachesPath }: { plan: CoachPublicPlanSummary; coachId: string; t: Translate; locale: string; coachesPath: string }) {
  const { t: translate } = useTranslation()
  const number = new Intl.NumberFormat(locale)
  const title = plan.title || t('Coaching plan', 'برنامه مربیگری')
  return <article className={`${tile} group flex flex-col overflow-hidden bg-panel text-fg transition-all duration-200 hover:-translate-y-1 hover:border-brand/70 hover:shadow-[0_14px_36px_color-mix(in_srgb,var(--brand)_16%,transparent)] ${plan.is_recommended ? 'border-brand' : 'border-edge'}`}>
    <div className={`flex flex-1 flex-col border-b border-edge p-5 sm:p-6 ${plan.is_recommended ? 'bg-forest text-on-forest' : 'bg-sage text-ink'}`}>
      <OfferBadges plan={plan} tr={t} locale={locale} />
      <h3 dir="auto" className="mt-2 text-2xl font-extrabold break-words">{title}</h3>
      {plan.summary && <p dir="auto" className="mt-2 mb-4 text-sm leading-6 break-words">{plan.summary}</p>}
      <div className="mt-auto pt-3">
        <p className="mb-1 text-sm font-bold">{t('Total plan price', 'قیمت کل برنامه')}</p>
        <PlanMoney plan={plan} tr={t} locale={locale} large />
        {plan.duration_days != null && <p className="mt-2 flex items-center gap-2 text-sm font-bold"><Icon name="clock" size={16} />{t(`${number.format(plan.duration_days)} days of coaching`, `${number.format(plan.duration_days)} روز مربیگری`)}</p>}
      </div>
    </div>
    <div className="flex flex-col p-5 sm:p-6">
      {!!plan.features?.length && <><p className="text-sm font-extrabold">{t('Plan highlights', 'ویژگی‌های برنامه')}</p><ul className="mt-3 mb-5 grid gap-2.5 text-sm">{plan.features.map(feature => <li key={feature.id} className="flex items-start gap-2 break-words"><span className="mt-0.5 text-accent"><Icon name="check" size={16} /></span>{feature.label || feature.code}</li>)}</ul></>}
      <Link className={`${action} mt-auto w-full justify-between transition-transform hover:-translate-y-0.5`} to={`${coachesPath}/${coachId}/plans/${plan.id}`} aria-label={`${translate('common.viewPlan')}: ${title}`}>{translate('common.viewPlan')}<span className={arrow}><Icon name="right" size={16} /></span></Link>
    </div>
  </article>
}

function CoachDetails({ coach, locale, tr, coachesPath }: { coach: CoachProfile; locale: string; tr: Translate; coachesPath: string }) {
  const plans = [...(coach.plans ?? [])].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
  const certs = coach.certifications?.map(cert => displayValue(cert, tr, locale)).filter(Boolean) ?? []
  const handle = coach.instagram_handle?.trim().replace(/^@/, '')
  const number = (value: number) => new Intl.NumberFormat(locale).format(value)
  const initials = (coach.display_name ?? '').trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('')

  return <>
    <section className="profile-hero">
      <VigoTrack className="public-banner-track" />
      <div className="profile-photo">
        <Photo
          src={getAvatarUrl(coach.avatar_url)}
          alt={coach.display_name || tr('Coach', 'مربی')}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="profile-coach-image"
          fallback={<div className="coach-placeholder"><span>{initials || 'V'}</span><small>VIGO</small></div>}
        />
        {coach.has_active_plan && <span>{tr('Plans available', 'پلن فعال')}</span>}
      </div>
      <div className="profile-copy">
        <span className="sport-kicker">{tr('Vigo coach', 'مربی ویگو')}</span>
        <h1 dir="auto">{coach.display_name || tr('Coach', 'مربی')}</h1>
        {coach.headline && <p dir="auto">{coach.headline}</p>}
        {!!coach.specialties.length && <div className="coach-specialties">
          {coach.specialties.map(item => <span key={item} dir="auto">{item}</span>)}
        </div>}
        <div className="profile-numbers">
          <div>
            <strong>{number(coach.experience_years)}</strong>
            <span>{tr('years of experience', 'سال تجربه')}</span>
          </div>
          <div>
            <strong>{number(coach.active_athletes_count ?? 0)}</strong>
            <span>{tr('active athletes', 'ورزشکار فعال')}</span>
          </div>
          {handle && (
            <div>
              <strong>@</strong>
              <span dir="ltr">{handle}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          className="sport-button"
          onClick={() => document.getElementById('plans')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}
        >
          {tr('Coaching plans', 'مشاهده پلن‌ها')}
          <Icon name="right" />
        </button>
      </div>
    </section>

    <section className="bio-section">
      <div className="section-title">
        <h2>{tr('About the coach', 'درباره مربی')}</h2>
      </div>
      <p dir="auto">{coach.bio || tr('No biography has been added.', 'این مربی هنوز بیوگرافی ثبت نکرده است.')}</p>
      {!!certs.length && (
        <div className="credential-row">
          {certs.map((cert, index) => (
            <span key={index}><Icon name="check" />{cert}</span>
          ))}
        </div>
      )}
    </section>

    <section className="coach-plans-section mt-2" id="plans">
      <div className="coach-plans-heading">
        <h2 className="text-2xl font-extrabold">{tr('Coaching plans', 'برنامه‌های مربیگری')}</h2>
        <p className="mt-2 text-sm text-muted">{tr('Compare the price, duration, and support included in each plan.', 'قیمت، مدت و نوع پشتیبانی هر برنامه را مقایسه کن.')}</p>
      </div>
      {plans.length ? (
        <div className="coach-plan-grid">
          {plans.map(item => <PlanOffer key={item.id} plan={item} coachId={coach.coach_id} t={tr} locale={locale} coachesPath={coachesPath} />)}
        </div>
      ) : (
        <Block tone="plain" className="mt-3"><p className="text-sm text-muted">{tr('This coach has no active plans right now.', 'این مربی در حال حاضر برنامه فعالی ندارد.')}</p></Block>
      )}
    </section>
  </>
}

function PlanDetails({ plan, locale, tr, isPreview }: { plan: CoachPublicPlanDetail; locale: string; tr: Translate; isPreview: boolean }) {
  const { t: translate } = useTranslation()
  const review = useRef<HTMLDialogElement>(null)
  const { user } = useAuth()
  const number = (value: number) => new Intl.NumberFormat(locale).format(value)
  const days = (value: number) => tr(`${number(value)} days`, `${number(value)} روز`)
  const title = plan.title || translate('publicCoaches.coachingPlan')
  const timing = [
    { value: plan.duration_days, label: tr('Coaching duration', 'مدت مربیگری'), icon: 'clock' },
    { value: plan.first_delivery_days, label: tr('First delivery', 'اولین تحویل'), icon: 'pulse' },
  ] as const
  const hasOverview = !!(plan.description || plan.includes?.length)
  const hasDetails = !!(plan.features?.length || plan.general_fields?.length)
  return <div className={`grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] ${hasOverview || hasDetails ? 'lg:grid-rows-[auto_1fr]' : ''}`}>
    <section className={`coach-plan-banner ${tile} ${tones.forest} relative isolate flex min-h-60 flex-col justify-end overflow-hidden p-5 sm:p-8`}>
      <VigoTrack className="public-banner-track" />
      <div className="mb-auto flex items-center gap-2 pb-6 text-sm font-extrabold text-lime"><Icon name="pulse" />{tr('VIGO coaching plan', 'برنامه مربیگری ویگو')}</div>
      <h1 dir="auto" className="text-3xl leading-tight font-extrabold break-words sm:text-5xl">{title}</h1>
      {plan.summary && <p dir="auto" className="mt-3 max-w-prose leading-7 break-words">{plan.summary}</p>}
    </section>
    <aside aria-label={tr('Plan summary', 'خلاصه برنامه')} className={`${tile} ${tones.plain} self-start overflow-y-auto overscroll-contain lg:sticky lg:top-[92px] lg:max-h-[calc(100dvh-108px)] lg:col-start-2 lg:row-start-1 ${hasOverview || hasDetails ? 'lg:row-span-2' : ''}`}>
      <div className="border-b border-edge bg-sage p-5 sm:p-6">
        <OfferBadges plan={plan} tr={tr} locale={locale} />
        <p className="mt-2 mb-1 text-sm font-bold">{tr('Total plan price', 'قیمت کل برنامه')}</p>
        <PlanMoney plan={plan} tr={tr} locale={locale} large />
      </div>
      <div className="p-5 sm:p-6">
        {(plan.duration_days != null || plan.first_delivery_days != null) && <dl className="mb-4 grid divide-y divide-border-default">{timing.map(item => item.value != null && <div key={item.icon} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
          <dt className="inline-flex items-center gap-2 font-bold text-muted"><Icon name={item.icon} size={17} />{item.label}</dt><dd className="font-extrabold">{days(item.value)}</dd>
        </div>)}</dl>}
        <button type="button" className={`${action} w-full justify-between`} onClick={() => review.current?.showModal()}>{tr('Buy this plan', 'خرید این برنامه')}<span className={arrow}><Icon name="right" size={17} /></span></button>
        <p className="mt-3 text-center text-sm text-muted">{isPreview ? tr('Preview only — no order will be placed.', 'فقط پیش‌نمایش؛ سفارشی ثبت نمی‌شود.') : tr('Review the plan before creating your order.', 'پیش از ثبت سفارش، مشخصات برنامه را بررسی کنید.')}</p>
      </div>
    </aside>
    {(hasOverview || hasDetails) && <div className="grid min-w-0 gap-4 lg:col-start-1 lg:row-start-2">
      {hasOverview && <Block>
        {plan.description && <><h2 className="text-xl font-extrabold">{tr('About this plan', 'درباره این برنامه')}</h2><p dir="auto" className="mt-2 max-w-prose leading-7 break-words whitespace-pre-line text-muted">{plan.description}</p></>}
        {!!plan.includes?.length && <div className={plan.description ? 'mt-5 border-t border-edge pt-5' : ''}>
          <h2 className="mb-3 text-xl font-extrabold">{tr('What’s included', 'خدمات برنامه')}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">{plan.includes.map(item => <li key={item.id} className="flex min-w-0 items-center gap-2 rounded-xl bg-sage p-3 text-sm font-extrabold break-words"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-forest text-on-forest"><Icon name="check" size={15} /></span>{item.label || item.code}</li>)}</ul>
        </div>}
      </Block>}
      {hasDetails && <Block title={tr('Plan details', 'جزئیات برنامه')}>
        {!!plan.features?.length && <div className="grid gap-2">{plan.features.map(feature => <article key={feature.id} className="rounded-xl bg-sage p-4 break-words">
          <div className="flex items-start gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-panel text-accent"><Icon name="check" size={16} /></span><div className="min-w-0"><h3 className="font-extrabold">{feature.label || feature.code}</h3>{feature.category && <p className="text-sm font-bold text-muted">{feature.category}</p>}</div></div>
          {feature.description && <p className="mt-2 text-sm leading-6 text-muted">{feature.description}</p>}
          <Fields fields={feature.fields} t={tr} locale={locale} embedded />
        </article>)}</div>}
        {!!plan.general_fields?.length && <div className={`${plan.features?.length ? 'mt-4' : ''} rounded-xl bg-sage p-3 sm:p-4`}><h3 className="mb-2 font-extrabold">{tr('Plan specifications', 'مشخصات برنامه')}</h3><Fields fields={plan.general_fields} t={tr} locale={locale} /></div>}
      </Block>}
    </div>}
    <dialog ref={review} aria-labelledby="plan-review-title" className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%_-_2rem))] overflow-y-auto rounded-3xl border border-edge bg-panel p-5 text-ink backdrop:bg-black/65 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 id="plan-review-title" className="text-xl font-extrabold">{tr('Review your plan', 'بررسی نهایی برنامه')}</h2><form method="dialog"><button autoFocus className="grid size-9 place-items-center rounded-full border border-edge text-xl hover:bg-sage" aria-label={tr('Close', 'بستن')}>×</button></form></div>
      <div className="mt-4 rounded-xl bg-sage p-4"><h3 dir="auto" className="mb-2 font-extrabold break-words">{title}</h3><PlanMoney plan={plan} tr={tr} locale={locale} />
        {timing.map(item => item.value != null && <p key={item.icon} className="mt-2 text-sm text-muted">{item.label}: {days(item.value)}</p>)}
      </div>
      <div className="mt-5"><PurchasePlanAction key={`${user?.user_id ?? 'guest'}:${plan.id}`} planId={plan.id} /></div>
    </dialog>
  </div>
}

function ErrorPanel({ message, retry, tr, notFound = false }: { message: string; retry: ReactNode; tr: Translate; notFound?: boolean }) {
  return <section role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-fg"><h1 className="font-extrabold">{notFound ? tr('This page could not be found', 'صفحه موردنظر پیدا نشد') : tr('Could not load these details.', 'بارگیری جزئیات انجام نشد.')}</h1><p className="mt-2">{message}</p>{notFound ? null : retry}</section>
}

export default PublicCoachingExperience
