import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CoachPublicLayout from '../components/CoachPublicLayout'
import { coachService } from '../services/coach.service'
import { planService } from '../services/plan.service'
import { getAvatarUrl } from '../utils/avatar'
import { formatNumber } from '../utils/public-plan-format'
import type { CoachDirectoryPage as CoachPage, CoachProfile, CoachPublicPlanDetail, CoachPublicPlanSummary, CoachPlanField } from '../types/coach.types'
import { useAuth } from '../../auth/context/auth-context'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { CoachDirectorySkeleton, CoachProfileSkeleton } from '../../../shared/components/feedback/LoadingStates'
import Skeleton from '../../../shared/components/feedback/Skeleton'

const PAGE_SIZE = 6

function PublicCoachingExperience() {
  const { t, i18n } = useTranslation()
  const { coachId, planId } = useParams()
  const { isPreview } = useAuth()
  const [page, setPage] = useState<CoachPage | null>(null)
  const [coach, setCoach] = useState<CoachProfile | null>(null)
  const [plan, setPlan] = useState<CoachPublicPlanDetail | null>(null)
  const [pageNumber, setPageNumber] = useState(0)
  const [query, setQuery] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [specialtyOpen, setSpecialtyOpen] = useState(false)
  const specialtyMenuRef = useRef<HTMLDivElement>(null)
  const [requestState, setRequestState] = useState({ key: '', done: false, error: '' })
  const [retry, setRetry] = useState(0)
  const fa = i18n.resolvedLanguage === 'fa' || i18n.language === 'fa'
  const locale = fa ? 'fa-IR' : 'en-US'
  const tr = (en: string, faText: string) => fa ? faText : en
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/coaches'
  const number = (value: number) => formatNumber(value, locale)
  const requestKey = `${coachId ?? 'directory'}-${planId ?? ''}-${pageNumber}-${retry}`
  const loading = requestState.key !== requestKey || !requestState.done
  const error = requestState.key === requestKey ? requestState.error : ''

  useEffect(() => {
    let active = true
    const finish = (errorMessage = '') => {
      if (active) setRequestState({ key: requestKey, done: true, error: errorMessage })
    }

    if (!coachId) {
      coachService.search({ page: pageNumber, size: PAGE_SIZE })
        .then(result => { if (active) setPage(result); finish() })
        .catch(err => finish(getUserErrorMessage(err, t, 'errors.loadCoaches')))
    } else if (!planId) {
      coachService.getProfile(coachId)
        .then(result => { if (active) setCoach(result); finish() })
        .catch(err => finish(getUserErrorMessage(err, t, 'errors.loadCoachProfile')))
    } else {
      const controller = new AbortController()
      planService.getPublicPlan(coachId, planId, controller.signal)
        .then(result => { if (active) setPlan(result); finish() })
        .catch(err => {
          if (active && !controller.signal.aborted) finish(getUserErrorMessage(err, t, 'publicPlan.loadError'))
        })
      return () => { active = false; controller.abort() }
    }

    return () => { active = false }
  }, [coachId, planId, pageNumber, retry, t, requestKey])

  useEffect(() => { window.scrollTo(0, 0) }, [coachId, planId])

  useEffect(() => {
    if (!specialtyOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !specialtyMenuRef.current?.contains(event.target)) setSpecialtyOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSpecialtyOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [specialtyOpen])

  const coaches = useMemo(() => page?.content ?? [], [page])
  const specialties = useMemo(() => [...new Set(coaches.flatMap(item => item.specialties ?? []))], [coaches])
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase(locale)
    return coaches.filter(item =>
      (!specialty || item.specialties?.includes(specialty)) &&
      (!term || [item.displayName, item.headline ?? '', item.bio ?? '', ...(item.specialties ?? [])]
        .join(' ').toLocaleLowerCase(locale).includes(term)),
    )
  }, [coaches, query, specialty, locale])

  const retryAction = <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-4 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent hover:brightness-110">{tr('Try again', 'تلاش دوباره')}</button>
  const pageTitle = planId ? tr('Coaching plan', 'برنامه مربیگری') : coachId ? tr('Coach profile', 'پروفایل مربی') : tr('Find a coach', 'پیدا کردن مربی')

  return (
    <CoachPublicLayout title={pageTitle}>
      <main className={fa ? 'mx-auto w-full max-w-[1224px] space-y-5 font-vazirmatn' : 'mx-auto w-full max-w-[1224px] space-y-5 font-manrope'}>
        {!coachId ? (
          <>
            <section className="grid gap-3 sm:gap-4 md:grid-cols-[0.9fr_1.1fr]">
              <div className={`${tile} ${tones.sage} relative isolate flex flex-col items-start justify-center overflow-hidden px-5 py-7 sm:px-8 md:py-9 lg:px-10`}>
                <div aria-hidden="true" className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-brand/15 blur-3xl" />
                <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -start-20 h-56 w-56 rounded-full bg-brand/10 blur-3xl" />
                <h1 className="relative text-[clamp(2.9rem,6.6vw,5.5rem)] leading-[.97] font-extrabold tracking-[-.06em]">{tr('Train with', 'با برنامه')}<br /><span className="text-accent">{tr('a plan.', 'تمرین کن.')}</span></h1>
                <p className="relative mt-4 max-w-[23rem] text-base leading-7 font-medium text-muted">{tr('Find a coach who knows your sport, understands your goals, and builds a plan around you.', 'مربی‌ای پیدا کن که ورزش تو را می‌شناسد و برنامه‌ای متناسب با هدف و شرایطت می‌سازد.')}</p>
              </div>
              <div className="relative isolate min-h-[220px] overflow-hidden rounded-2xl bg-forest md:min-h-[360px]">
                <Photo src={`${import.meta.env.BASE_URL}images/hero.webp`} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[87%_40%]" fallback={<div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_right,#33583e,transparent_70%)]" />} />
                <svg aria-hidden="true" className="absolute start-4 top-4 size-9 text-lime sm:start-6 sm:top-6" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 18h26M18 5v26M5 11V5h6m14 0h6v6m0 14v6h-6M11 31H5v-6" /></svg>
                <span className="absolute end-0 bottom-0 inline-flex items-center gap-2 bg-accent px-4 py-2.5 text-sm font-extrabold text-on-accent tracking-[.12em]"><Icon name="pulse" size={18} />{tr('The training floor', 'سالن تمرین')}</span>
              </div>
            </section>

            <section id="coach-directory" className="scroll-mt-24">
              <div className="mb-3 grid gap-3 sm:mb-4 sm:gap-4 lg:grid-cols-[3fr_1fr]">
                <div className={`${tile} ${tones.plain} p-4 sm:p-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2.5"><h2 className="text-3xl leading-tight font-extrabold tracking-tight">{tr('Find a coach', 'پیدا کردن مربی')}</h2></div>
                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                    <label className="flex min-h-12 flex-1 items-center gap-2.5 rounded-xl border border-edge bg-panel px-3.5 text-muted transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-focus-ring">
                      <Icon name="search" /><span className="sr-only">{tr('Search coaches', 'جستجوی مربیان')}</span>
                      <input type="search" placeholder={tr('Search by name or specialty…', 'جستجو بر اساس نام یا تخصص…')} value={query} onChange={event => setQuery(event.target.value)} className="w-full min-w-0 self-stretch rounded bg-transparent text-sm font-semibold text-ink placeholder:text-muted" />
                    </label>
                    <div ref={specialtyMenuRef} className="relative min-w-0 sm:w-56">
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={specialtyOpen}
                        aria-controls="coach-specialty-menu"
                        onClick={() => setSpecialtyOpen(open => !open)}
                        className={`flex min-h-12 w-full items-center gap-2.5 rounded-xl border bg-panel px-3.5 text-start text-sm font-bold text-ink transition-all hover:border-brand/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${specialtyOpen ? 'border-brand ring-2 ring-focus-ring' : 'border-edge'}`}
                      >
                        <Icon name="filter" size={17} />
                        <span className="min-w-0 flex-1 truncate">{specialty || tr('All specialties', 'همه تخصص‌ها')}</span>
                        {specialty && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand/10 text-xs text-brand">{specialties.length ? '1' : ''}</span>}
                        <span className={`shrink-0 text-muted transition-transform ${specialtyOpen ? 'rotate-180' : ''}`}><Icon name="down" size={15} /></span>
                      </button>
                      {specialtyOpen && (
                        <div id="coach-specialty-menu" role="menu" aria-label={tr('Filter by specialty', 'فیلتر بر اساس تخصص')} className="absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-64 overflow-y-auto rounded-xl border border-edge bg-panel p-1.5 shadow-[0_16px_40px_rgb(0_0_0/18%)]">
                          <button type="button" role="menuitemradio" aria-checked={!specialty} onClick={() => { setSpecialty(''); setSpecialtyOpen(false) }} className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-start text-sm transition-colors ${!specialty ? 'bg-brand/10 font-extrabold text-brand' : 'text-ink hover:bg-surface-muted'}`}>
                            <span>{tr('All specialties', 'همه تخصص‌ها')}</span>{!specialty && <Icon name="check" size={16} />}
                          </button>
                          {specialties.map(tag => (
                            <button key={tag} type="button" role="menuitemradio" aria-checked={specialty === tag} onClick={() => { setSpecialty(tag); setSpecialtyOpen(false) }} className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-start text-sm transition-colors ${specialty === tag ? 'bg-brand/10 font-extrabold text-brand' : 'text-ink hover:bg-surface-muted'}`}>
                              <span className="min-w-0 break-words">{tag}</span>{specialty === tag && <Icon name="check" size={16} />}
                            </button>
                          ))}
                          {!specialties.length && <p className="px-3 py-3 text-xs text-muted">{tr('No specialties available yet.', 'هنوز تخصصی ثبت نشده است.')}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div role="status" className={`${tile} ${tones.moss} flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5`}>
                  <div>{page ? <><p className="text-3xl leading-none font-extrabold tabular-nums">{number(query || specialty ? visible.length : page.totalElements)}</p><p className="mt-1.5 text-sm font-extrabold">{query || specialty ? tr('Matches on this page', 'نتیجه در این صفحه') : tr(page.totalElements === 1 ? 'Coach available' : 'Coaches available', 'مربی در دسترس')}</p></> : <p className="text-sm font-bold">{tr('Coach directory', 'فهرست مربیان')}</p>}</div>
                  <Icon name="people" size={24} />
                </div>
              </div>
              {error ? <div role="alert" className={`${panel} mt-4 p-6 text-sm`}>{tr('Could not load coaches.', 'بارگیری مربیان انجام نشد.')}<br />{retryAction}</div>
                : loading ? <CoachDirectorySkeleton count={6} />
                : visible.length > 0 ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.map(item => <CoachCard key={item.coachId} coach={item} t={tr} locale={locale} index={pageNumber * PAGE_SIZE + coaches.indexOf(item) + 1} coachesPath={coachesPath} />)}</div>
                : <div className={`${panel} p-6 text-sm text-muted`}>{query || specialty ? tr('No coaches match your search on this page.', 'در این صفحه مربی مطابق جستجوی شما پیدا نشد.') : tr('No coaches are listed on this page.', 'مربی‌ای در این صفحه فهرست نشده است.')}{(query || specialty) && <button type="button" className="ms-3 text-accent underline" onClick={() => { setQuery(''); setSpecialty('') }}>{tr('Clear filters', 'پاک کردن فیلترها')}</button>}</div>}
              {!!page && page.totalPages > 1 && <nav aria-label={tr('Pagination', 'صفحه‌بندی')} className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button type="button" className={outline} disabled={pageNumber <= 0} onClick={() => setPageNumber(value => value - 1)}>{tr('Previous', 'قبلی')}</button>
                <span className="text-sm font-bold text-muted">{tr('Page', 'صفحه')} {number(pageNumber + 1)} {tr('of', 'از')} {number(page.totalPages)}</span>
                <button type="button" className={outline} disabled={pageNumber + 1 >= page.totalPages} onClick={() => setPageNumber(value => value + 1)}>{tr('Next', 'بعدی')}</button>
              </nav>}
            </section>
          </>
        ) : planId ? (
          <>
            <Link to={`${coachesPath}/${coachId}`} className={outline}><span className={arrow}><Icon name="back" size={17} /></span>{tr('Back to coach', 'بازگشت به مربی')}</Link>
            {loading ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div> : error ? <ErrorPanel message={error} retry={retryAction} tr={tr} /> : plan ? <PlanDetails plan={plan} locale={locale} tr={tr} /> : null}
          </>
        ) : (
          <>
            <Link to={coachesPath} className={outline}><span className={arrow}><Icon name="back" size={17} /></span>{tr('Back to coaches', 'بازگشت به مربیان')}</Link>
            {loading ? <CoachProfileSkeleton /> : error ? <ErrorPanel message={error} retry={retryAction} tr={tr} /> : coach ? <CoachDetails coach={coach} locale={locale} tr={tr} coachesPath={coachesPath} /> : null}
          </>
        )}
        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-edge pt-3 text-sm font-semibold text-muted"><span>VIGO · Coaching</span><span>{tr('Train with purpose.', 'هدفمند تمرین کن.')}</span></footer>
      </main>
    </CoachPublicLayout>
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
const panel = 'rounded-[22px] border border-edge bg-panel'
const arrow = 'inline-flex rtl:rotate-180'
const tones = {
  plain: 'border-edge bg-panel text-ink',
  sage: 'border-edge bg-surface-muted text-fg',
  moss: 'border-edge bg-brand/10 text-fg',
  forest: 'border-transparent bg-sidebar text-sidebar-fg',
  lime: 'border-transparent bg-brand text-on-brand',
}
const tile = 'min-w-0 rounded-2xl border'

function Photo({ src, alt, className, fallback }: { src?: string | null; alt: string; className?: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null)
  return src && failed !== src ? <img className={className} src={src} alt={alt} onError={() => setFailed(src)} /> : <>{fallback}</>
}

function Block({ tone = 'plain', className = '', title, children }: { tone?: keyof typeof tones; className?: string; title?: string; children: ReactNode }) {
  return <section className={`${tile} ${tones[tone]} flex flex-col items-stretch justify-start p-4 sm:p-6 ${className}`}>
    {title && <h2 className="mb-3 self-start text-xl leading-tight font-extrabold">{title}</h2>}{children}
  </section>
}

function Metric({ icon, value, label, tone = 'sage' }: { icon: keyof typeof glyphs; value: string; label: string; tone?: keyof typeof tones }) {
  return <div className={`${tile} ${tones[tone]} flex min-h-28 flex-col justify-between gap-3 p-3 sm:p-4`}>
    <Icon name={icon} size={20} />
    <div><p className="text-2xl leading-tight font-extrabold tabular-nums sm:text-3xl">{value}</p><p className="mt-1 text-sm font-bold">{label}</p></div>
  </div>
}

function Studs() {
  return <span aria-hidden="true" className="inline-grid grid-cols-3 gap-1.5">{Array.from({ length: 6 }, (_, i) => <span key={i} className="size-2 rounded-full bg-current" />)}</span>
}

function CoachPhoto({ coach, className }: { coach: CoachProfile | CoachPage['content'][number]; className: string }) {
  const name = 'display_name' in coach ? coach.display_name : coach.displayName
  const avatar = 'avatarUrl' in coach ? coach.avatarUrl : coach.avatar_url
  const initials = (name ?? '').trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('')
  return <div className={`relative overflow-hidden bg-[#293d2d] text-[#d8edc5] ${className}`}>
    <Photo src={getAvatarUrl(avatar)} alt="" className="absolute inset-0 size-full object-cover object-[center_12%]" fallback={<div className="grid size-full place-items-center bg-[radial-gradient(ellipse_at_top,#47614b,transparent_80%)] text-4xl font-extrabold">{initials || <Icon name="people" size={36} />}</div>} />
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
  return <div className="flex min-h-7 flex-wrap items-center gap-2">
    {plan.is_recommended && <span className="rounded-full bg-lime px-2.5 py-1 text-xs font-extrabold text-on-lime">{tr('Recommended', 'پیشنهادی')}</span>}
    {saving > 0 && <span className="rounded-full border border-edge bg-panel px-2.5 py-1 text-xs font-extrabold text-ink">{tr(`Save ${percent}`, `${percent} تخفیف`)}</span>}
  </div>
}

function CoachCard({ coach, t, locale, index, coachesPath }: { coach: CoachPage['content'][number]; t: Translate; locale: string; index: number; coachesPath: string }) {
  const number = (value: number) => new Intl.NumberFormat(locale).format(value)
  const price = coach.price ?? coach.minPlanPrice
  return <article className={`${tile} ${tones.plain} group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-brand/70 hover:shadow-[0_14px_36px_color-mix(in_srgb,var(--brand)_16%,transparent)]`}>
    <div className="relative">
      <CoachPhoto coach={coach} className="aspect-[1.75] min-h-[156px]" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#121915] to-transparent px-4 pt-8 pb-3">
        <span aria-hidden="true" className="font-mono text-sm font-bold text-[#eff5e8]">{new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(index)}</span>
        {coach.has_active_plan && <span className="inline-flex items-center gap-1.5 bg-lime px-2 py-1 text-xs font-extrabold text-on-lime"><span className="size-1.5 bg-[#386331]" />{t('Plans available', 'برنامه فعال')}</span>}
      </div>
    </div>
    <div className="flex flex-1 flex-col px-4 pt-4 sm:px-5">
      <h3 dir="auto" className="text-xl leading-snug font-extrabold break-words">{coach.displayName || t('Coach', 'مربی')}</h3>
      <p dir="auto" className="mt-1 text-sm font-semibold text-muted">{coach.headline || t('Fitness coach', 'مربی ورزشی')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">{coach.specialties?.map((tag, i) => <span key={`${tag}-${i}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-accent"><span aria-hidden="true" className="size-1 bg-current" /><bdi>{tag}</bdi></span>)}</div>
      <div className="mt-auto pt-3">
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          {coach.experienceYears != null && <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 rounded-lg bg-sage px-2.5 py-2"><Icon name="medal" size={16} />{t(`${number(coach.experienceYears)} years`, `${number(coach.experienceYears)} سال`)}</span>}
          {coach.activeAthletesCount != null && <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 rounded-lg bg-moss px-2.5 py-2"><Icon name="people" size={16} />{t(`${number(coach.activeAthletesCount)} athletes`, `${number(coach.activeAthletesCount)} ورزشکار`)}</span>}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-edge py-3">
          <div><p className="text-sm font-semibold text-muted">{price != null ? t('Starting from', 'شروع از') : t('Plan pricing', 'قیمت برنامه')}</p><Money price={price} compare={coach.price != null ? coach.compare_at_price : null} currency={coach.currency} tr={t} locale={locale} /></div>
          <Link to={`${coachesPath}/${coach.coachId}`} className="inline-flex min-h-11 items-center gap-2 rounded-sm px-1 text-sm font-extrabold text-accent underline-offset-4 hover:underline" aria-label={`${t('View profile', 'مشاهده پروفایل')}: ${coach.displayName}`}>{t('View profile', 'مشاهده پروفایل')}<span className={arrow}><Icon name="right" size={18} /></span></Link>
        </div>
      </div>
    </div>
  </article>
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
    <div className="flex flex-1 flex-col p-5 sm:p-6">
      {!!plan.features?.length && <><p className="text-sm font-extrabold">{t('Plan highlights', 'ویژگی‌های برنامه')}</p><ul className="mt-3 mb-5 grid gap-2.5 text-sm">{plan.features.map(feature => <li key={feature.id} className="flex items-start gap-2 break-words"><span className="mt-0.5 text-accent"><Icon name="check" size={16} /></span>{feature.label || feature.code}</li>)}</ul></>}
      <Link className={`${action} mt-auto w-full justify-between transition-transform hover:-translate-y-0.5`} to={`${coachesPath}/${coachId}/plans/${plan.id}`} aria-label={`${t('View plan', 'مشاهده برنامه')}: ${title}`}>{t('View plan', 'مشاهده برنامه')}<span className={arrow}><Icon name="right" size={16} /></span></Link>
    </div>
  </article>
}

function CoachDetails({ coach, locale, tr, coachesPath }: { coach: CoachProfile; locale: string; tr: Translate; coachesPath: string }) {
  const plans = [...(coach.plans ?? [])].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
  const certs = coach.certifications?.map(cert => displayValue(cert, tr, locale)).filter(Boolean)
  const handle = coach.instagram_handle?.trim().replace(/^@/, '')
  const number = (value: number) => new Intl.NumberFormat(locale).format(value)
  const hasMetrics = coach.experience_years != null || coach.active_athletes_count != null
  return <div className="grid min-w-0 gap-3 sm:gap-4">
    <section className="grid gap-3 sm:grid-cols-[2fr_3fr] sm:gap-4 lg:grid-cols-[3fr_5fr_2fr]">
      <CoachPhoto coach={coach} className="min-h-52 rounded-2xl sm:min-h-64" />
      <Block tone="forest" className={`flex min-h-52 flex-col justify-center ${hasMetrics ? '' : 'lg:col-span-2'}`}>
        <div className="flex items-start justify-between gap-4 text-lime"><p className="text-sm font-extrabold">{tr('Coach profile', 'پروفایل مربی')}</p><Studs /></div>
        <h1 dir="auto" className="mt-3 text-3xl font-extrabold break-words sm:text-5xl">{coach.display_name || tr('Coach', 'مربی')}</h1>
        <p dir="auto" className="mt-2">{coach.headline || tr('Fitness coach', 'مربی ورزشی')}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">{coach.specialties?.map((tag, index) => <span key={index} className="rounded-lg bg-lime px-3 py-1.5 text-sm font-bold text-on-lime break-words">{tag}</span>)}
          {handle && /^[\w.]+$/.test(handle) && <a className="inline-flex min-h-11 items-center font-bold text-accent underline" href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer" dir="ltr">@{handle}</a>}
        </div>
      </Block>
      {hasMetrics && <div className="grid auto-cols-fr grid-flow-col gap-3 sm:col-span-2 lg:col-span-1 lg:grid-flow-row">
        {coach.experience_years != null && <Metric icon="medal" value={number(coach.experience_years)} label={tr('Years of experience', 'سال سابقه')} tone="moss" />}
        {coach.active_athletes_count != null && <Metric icon="people" value={number(coach.active_athletes_count)} label={tr('Active athletes', 'ورزشکار فعال')} tone="lime" />}
      </div>}
    </section>
    <div className={`grid gap-3 sm:gap-4 ${certs?.length ? 'md:grid-cols-[3fr_2fr]' : ''}`}>
      <Block tone="plain" title={tr('About the coach', 'درباره مربی')}>
        <p dir="auto" className="w-full self-start text-start text-sm leading-7 break-words whitespace-pre-line text-muted">{coach.bio || tr('No biography has been added.', 'هنوز بیوگرافی ثبت نشده است.')}</p>
      </Block>
      {!!certs?.length && <Block tone="sage" title={tr('Certifications', 'مدارک و گواهی‌ها')}><ul className="grid gap-2">{certs.map((cert, i) => <li key={i} className="flex items-center gap-2 text-sm font-bold break-words"><Icon name="medal" size={16} />{cert}</li>)}</ul></Block>}
    </div>
    <section className="mt-2">
      <h2 className="text-2xl font-extrabold">{tr('Coaching plans', 'برنامه‌های مربیگری')}</h2>
      {plans.length ? <><p className="mt-1 mb-4 text-sm text-muted">{tr('Compare the price, duration, and support included in each plan.', 'قیمت، مدت و نوع پشتیبانی هر برنامه را مقایسه کن.')}</p><div className={`grid gap-4 ${plans.length > 1 ? 'md:grid-cols-2' : ''}`}>{plans.map(item => <PlanOffer key={item.id} plan={item} coachId={coach.coach_id} t={tr} locale={locale} coachesPath={coachesPath} />)}</div></> : <Block tone="plain" className="mt-3"><p className="text-sm text-muted">{tr('This coach has no active plans right now.', 'این مربی در حال حاضر برنامه فعالی ندارد.')}</p></Block>}
    </section>
    {!!coach.result_image_urls?.length && <Block tone="sage" title={tr('Athlete results', 'نتایج ورزشکاران')}>
      <div className="grid gap-3 sm:grid-cols-3">{coach.result_image_urls.map((src, i) => <div key={`${src}-${i}`} className="aspect-[4/3] overflow-hidden rounded-xl bg-soft"><Photo src={src} alt={tr(`Athlete result ${i + 1}`, `نتیجه ورزشکار ${i + 1}`)} className="size-full object-cover" fallback={<div className="flex size-full items-center justify-center gap-2 text-sm text-muted"><Icon name="image" />{tr('Image unavailable', 'تصویر در دسترس نیست')}</div>} /></div>)}</div>
    </Block>}
  </div>
}

function PlanDetails({ plan, locale, tr }: { plan: CoachPublicPlanDetail; locale: string; tr: Translate }) {
  const review = useRef<HTMLDialogElement>(null)
  const number = (value: number) => new Intl.NumberFormat(locale).format(value)
  const days = (value: number) => tr(`${number(value)} days`, `${number(value)} روز`)
  const title = plan.title || tr('Coaching plan', 'برنامه مربیگری')
  const timing = [
    { value: plan.duration_days, label: tr('Coaching duration', 'مدت مربیگری'), icon: 'clock' },
    { value: plan.first_delivery_days, label: tr('First delivery', 'اولین تحویل'), icon: 'pulse' },
  ] as const
  const hasOverview = !!(plan.description || plan.includes?.length)
  const hasDetails = !!(plan.features?.length || plan.general_fields?.length)
  return <div className={`grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] ${hasOverview || hasDetails ? 'lg:grid-rows-[auto_1fr]' : ''}`}>
    <section className={`${tile} ${tones.forest} relative isolate flex min-h-60 flex-col justify-end overflow-hidden p-5 sm:p-8`}>
      <svg aria-hidden="true" className="pointer-events-none absolute -end-12 -top-14 -z-10 size-72 text-lime opacity-15 sm:size-96" viewBox="0 0 200 200" fill="none" stroke="currentColor"><circle cx="100" cy="100" r="78" /><circle cx="100" cy="100" r="58" /><circle cx="100" cy="100" r="38" /><path d="M100 7v186M7 100h186" /></svg>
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
        <button type="button" className={`${action} w-full justify-between`} onClick={() => review.current?.showModal()}>{tr('Review this plan', 'بررسی نهایی برنامه')}<span className={arrow}><Icon name="right" size={17} /></span></button>
        <p className="mt-3 text-center text-sm text-muted">{tr('Online checkout isn’t available in this preview.', 'پرداخت آنلاین در این پیش‌نمایش در دسترس نیست.')}</p>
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
    <dialog ref={review} aria-labelledby="plan-review-title" className="m-auto w-[min(32rem,calc(100%_-_2rem))] rounded-2xl border border-edge bg-panel p-5 text-ink backdrop:bg-black/65 sm:p-6">
      <h2 id="plan-review-title" className="text-xl font-extrabold">{tr('Review your plan', 'بررسی نهایی برنامه')}</h2>
      <div className="mt-4 rounded-xl bg-sage p-4"><h3 dir="auto" className="mb-2 font-extrabold break-words">{title}</h3><PlanMoney plan={plan} tr={tr} locale={locale} />
        {timing.map(item => item.value != null && <p key={item.icon} className="mt-2 text-sm text-muted">{item.label}: {days(item.value)}</p>)}
      </div>
      <p className="mt-3 text-sm leading-6 text-muted">{tr('This is a preview. No order has been placed and you won’t be charged.', 'این فقط پیش‌نمایش است. سفارشی ثبت نشده و مبلغی پرداخت نمی‌شود.')}</p>
      <form method="dialog" className="mt-4"><button autoFocus className={outline}>{tr('Back to plan', 'بازگشت به برنامه')}</button></form>
    </dialog>
  </div>
}

function ErrorPanel({ message, retry, tr }: { message: string; retry: ReactNode; tr: Translate }) {
  return <section role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-fg"><h2 className="font-extrabold">{tr('Could not load these details.', 'بارگیری جزئیات انجام نشد.')}</h2><p className="mt-2">{message}</p>{retry}</section>
}

export default PublicCoachingExperience
