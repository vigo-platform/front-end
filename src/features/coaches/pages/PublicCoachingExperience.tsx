import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CoachPublicLayout from '../components/CoachPublicLayout'
import { coachService } from '../services/coach.service'
import { planService } from '../services/plan.service'
import { getAvatarUrl } from '../utils/avatar'
import { formatNumber } from '../utils/public-plan-format'
import type { CoachDirectoryItem, CoachDirectoryPage as CoachPage, CoachProfile, CoachPublicPlanDetail, CoachPublicPlanSummary, CoachPlanField } from '../types/coach.types'
import { useAuth } from '../../auth/context/auth-context'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { CoachDirectorySkeleton, CoachProfileSkeleton } from '../../../shared/components/feedback/LoadingStates'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import PurchasePlanAction from '../../purchases/components/PurchasePlanAction'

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
        .then(result => {
          if (active) setPage(result)
          finish()
        })
        .catch(err => finish(getUserErrorMessage(err, t, 'errors.loadCoaches')))
    } else if (!planId) {
      coachService.getProfile(coachId)
        .then(result => {
          if (active) setCoach(result)
          finish()
        })
        .catch(err => finish(getUserErrorMessage(err, t, 'errors.loadCoachProfile')))
    } else {
      const controller = new AbortController()
      planService.getPublicPlan(coachId, planId, controller.signal)
        .then(result => {
          if (active) setPlan(result)
          finish()
        })
        .catch(err => {
          if (active && !controller.signal.aborted) {
            finish(getUserErrorMessage(err, t, 'publicPlan.loadError'))
          }
        })
      return () => {
        active = false
        controller.abort()
      }
    }

    return () => { active = false }
  }, [coachId, planId, pageNumber, retry, t, requestKey])

  useEffect(() => { window.scrollTo(0, 0) }, [coachId, planId])

  const coaches = useMemo(() => page?.content ?? [], [page])
  const specialties = useMemo(() => [...new Set(coaches.flatMap(item => item.specialties ?? []))], [coaches])
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase(i18n.language)
    return coaches.filter(item =>
      (!specialty || item.specialties?.includes(specialty)) &&
      (!term || [item.displayName, item.headline ?? '', item.bio ?? '', ...(item.specialties ?? [])]
        .join(' ').toLocaleLowerCase(i18n.language).includes(term)),
    )
  }, [coaches, query, specialty, i18n.language])

  const retryAction = <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-4 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-on-brand hover:bg-brand-hover">{tr('Try again', 'تلاش دوباره')}</button>
  const pageTitle = planId ? tr('Coaching plan', 'برنامه مربیگری') : coachId ? tr('Coach profile', 'پروفایل مربی') : tr('Find a coach', 'پیدا کردن مربی')

  return (
    <CoachPublicLayout title={pageTitle}>
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {!coachId ? (
          <>
            <section className="grid gap-3 md:grid-cols-[.9fr_1.1fr]">
              <div className="flex flex-col items-start justify-center rounded-[1.75rem] border border-border-default bg-surface-muted px-6 py-8 sm:px-9 sm:py-10">
                <p className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[.14em] text-brand"><span className="h-0.5 w-6 bg-current" />VIGO COACHING</p>
                <h1 className="mt-4 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{tr('Train with', 'با برنامه')}<br /><span className="text-brand">{tr('a plan.', 'تمرین کن.')}</span></h1>
                <p className="mt-4 max-w-sm text-base leading-7 text-fg-secondary">{tr('Find a coach who knows your sport, understands your goals, and builds a plan around you.', 'مربی‌ای پیدا کن که ورزش تو را می‌شناسد و برنامه‌ای متناسب با هدف و شرایطت می‌سازد.')}</p>
                <a href="#coach-directory" className="mt-5 inline-flex min-h-11 items-center gap-3 rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">{tr('Meet the coaches', 'آشنایی با مربی‌ها')} ↓</a>
              </div>
              <div className="relative isolate flex min-h-[260px] items-end overflow-hidden rounded-[1.75rem] bg-sidebar p-6 text-sidebar-fg sm:min-h-[360px] sm:p-8">
                <img src="/images/landing/feature-coach-discovery.webp" alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-65" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <span className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-extrabold text-on-brand">✳ {tr('The training floor', 'دنیای تمرین')}</span>
              </div>
            </section>
            <section id="coach-directory" className="scroll-mt-24 space-y-4">
              <div className="grid gap-3 lg:grid-cols-[3fr_1fr]">
                <div className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-3xl font-extrabold tracking-tight">{tr('Find a coach', 'پیدا کردن مربی')}</h2>
                    <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-bold text-fg-secondary">{tr('Approved coaches', 'مربیان تاییدشده')}</span>
                  </div>
                  <p className="mt-2 text-sm text-fg-secondary">{tr('See how they coach, who they work with, and what their plans include.', 'با تخصص، تجربه و برنامه‌های مربی‌ها آشنا شو.')}</p>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <label className="flex min-h-12 flex-1 items-center gap-3 rounded-xl border border-border-default bg-surface-subtle px-4 text-fg-muted">
                      <span aria-hidden="true">⌕</span><span className="sr-only">{tr('Search coaches', 'جستجوی مربیان')}</span>
                      <input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder={tr('Search by name or specialty…', 'جستجو بر اساس نام یا تخصص…')} className="w-full min-w-0 bg-transparent text-sm text-fg outline-none placeholder:text-fg-muted" />
                    </label>
                    <label className="relative flex min-h-12 items-center rounded-xl border border-border-default bg-surface-subtle px-4">
                      <span className="sr-only">{tr('Filter by specialty', 'فیلتر بر اساس تخصص')}</span>
                      <select value={specialty} onChange={event => setSpecialty(event.target.value)} className="min-h-12 min-w-36 appearance-none bg-transparent pe-6 text-sm font-bold text-fg">
                        <option value="">{tr('All specialties', 'همه تخصص‌ها')}</option>
                        {specialties.map(item => <option key={item} value={item}>{item}</option>)}
                      </select><span className="pointer-events-none absolute end-3">⌄</span>
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-default bg-success-surface p-5">
                  <div><p className="text-3xl font-extrabold tabular-nums">{number(page?.totalElements ?? 0)}</p><p className="mt-1 text-sm font-bold text-success-fg">{tr('Coaches available', 'مربی در دسترس')}</p></div><span className="text-3xl text-success-fg">♧</span>
                </div>
              </div>
              {error && <div role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-5 text-sm text-danger-fg">{tr('Could not load coaches.', 'بارگیری مربیان انجام نشد.')}{retryAction}</div>}
              {loading ? <CoachDirectorySkeleton count={6} /> : !error && visible.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visible.map((item, index) => <CoachCard key={item.coachId} coach={item} index={pageNumber * PAGE_SIZE + index + 1} locale={locale} tr={tr} coachesPath={coachesPath} />)}
                </div>
              ) : !error ? <div className="rounded-2xl border border-dashed border-border-default bg-surface p-10 text-center text-sm text-fg-secondary">{tr('No coaches match your search on this page.', 'در این صفحه مربی مطابق جستجوی شما پیدا نشد.')}</div> : null}
              {!!page && page.totalPages > 1 && <nav aria-label={tr('Pagination', 'صفحه‌بندی')} className="flex items-center justify-between gap-3">
                <button disabled={pageNumber <= 0} onClick={() => setPageNumber(value => value - 1)} className="rounded-xl border border-border-default bg-surface px-4 py-3 text-sm font-bold disabled:opacity-40">{tr('Previous', 'قبلی')}</button>
                <span className="text-sm font-bold text-fg-secondary">{tr('Page', 'صفحه')} {number(pageNumber + 1)} {tr('of', 'از')} {number(page.totalPages)}</span>
                <button disabled={pageNumber + 1 >= page.totalPages} onClick={() => setPageNumber(value => value + 1)} className="rounded-xl border border-border-default bg-surface px-4 py-3 text-sm font-bold disabled:opacity-40">{tr('Next', 'بعدی')}</button>
              </nav>}
            </section>
          </>
        ) : planId ? (
          <>
            <Link to={`${coachesPath}/${coachId}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-default bg-surface px-4 text-sm font-bold text-fg-secondary hover:border-brand">← {tr('Back to coach', 'بازگشت به مربی')}</Link>
            {loading ? <div className="grid gap-4 lg:grid-cols-[1fr_360px]"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div> : error ? <ErrorPanel message={error} retry={retryAction} tr={tr} /> : plan ? <PlanDetails plan={plan} locale={locale} tr={tr} /> : null}
            {plan && !loading && <div className="rounded-2xl border border-border-default bg-surface p-4"><PurchasePlanAction planId={plan.id} /></div>}
          </>
        ) : (
          <>
            <Link to={coachesPath} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-default bg-surface px-4 text-sm font-bold text-fg-secondary hover:border-brand">← {tr('Back to coaches', 'بازگشت به مربیان')}</Link>
            {loading ? <CoachProfileSkeleton /> : error ? <ErrorPanel message={error} retry={retryAction} tr={tr} /> : coach ? <CoachDetails coach={coach} locale={locale} tr={tr} coachesPath={coachesPath} /> : null}
          </>
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-4 text-xs font-semibold text-fg-muted"><span>{tr('VIGO · Coaching', 'ویگو · مربیگری')}</span><span>{tr('Train with purpose.', 'هدفمند تمرین کن.')}</span></footer>
      </div>
    </CoachPublicLayout>
  )
}

type Translate = (en: string, fa: string) => string

function CoachCard({ coach, index, locale, tr, coachesPath }: { coach: CoachDirectoryItem; index: number; locale: string; tr: Translate; coachesPath: string }) {
  const avatar = getAvatarUrl(coach.avatarUrl)
  const price = coach.minPlanPrice ?? coach.price
  return <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border-default bg-surface transition duration-300 hover:-translate-y-1 hover:border-brand hover:shadow-xl">
    <div className="relative">
      {avatar ? <img src={avatar} alt={coach.displayName} className="h-56 w-full object-cover" /> : <div className="grid h-56 place-items-center bg-surface-muted text-5xl font-extrabold text-brand">{coach.displayName?.slice(0, 1) || 'V'}</div>}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/75 to-transparent px-4 pb-3 pt-12 text-white"><span className="font-mono text-sm font-bold">{new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(index)}</span>{coach.has_active_plan && <span className="bg-brand px-2 py-1 text-xs font-extrabold text-on-brand">{tr('Plans available', 'برنامه فعال')}</span>}</div>
    </div>
    <div className="flex flex-1 flex-col p-5">
      <h3 dir="auto" className="text-xl font-extrabold">{coach.displayName || tr('Coach', 'مربی')}</h3>
      <p dir="auto" className="mt-1 text-sm font-semibold text-fg-secondary">{coach.headline || tr('Fitness coach', 'مربی ورزشی')}</p>
      <div className="mt-3 flex flex-wrap gap-2">{coach.specialties?.map(tag => <span key={tag} className="rounded-full bg-success-surface px-3 py-1 text-xs font-bold text-success-fg">{tag}</span>)}</div>
      <div className="mt-auto grid grid-cols-2 gap-2 pt-5 text-sm font-bold">
        <div className="rounded-xl bg-surface-muted p-3"><p className="text-xs text-fg-muted">{tr('Experience', 'سابقه')}</p><p className="mt-1">{coach.experienceYears != null ? tr(`${formatNumber(coach.experienceYears, locale)} years`, `${formatNumber(coach.experienceYears, locale)} سال`) : '—'}</p></div>
        <div className="rounded-xl bg-surface-muted p-3"><p className="text-xs text-fg-muted">{tr('Athletes', 'ورزشکار')}</p><p className="mt-1">{coach.activeAthletesCount == null ? '—' : formatNumber(coach.activeAthletesCount, locale)}</p></div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-default pt-4">
        <div><p className="text-xs text-fg-muted">{tr('Starting from', 'شروع از')}</p><strong className="text-sm font-extrabold">{price == null ? tr('Price unavailable', 'قیمت اعلام نشده') : `${formatNumber(price, locale)} ${coach.currency === 'IRR' && locale === 'fa-IR' ? 'ریال' : coach.currency ?? ''}`}</strong></div>
        <Link to={`${coachesPath}/${coach.coachId}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-extrabold text-brand underline-offset-4 hover:underline">{tr('View profile', 'مشاهده پروفایل')} <span aria-hidden="true">↗</span></Link>
      </div>
    </div>
  </article>
}

function CoachDetails({ coach, locale, tr, coachesPath }: { coach: CoachProfile; locale: string; tr: Translate; coachesPath: string }) {
  const plans = [...(coach.plans ?? [])].sort((a, b) => a.display_order - b.display_order || a.id - b.id)
  const avatar = getAvatarUrl(coach.avatar_url)
  const handle = coach.instagram_handle?.trim().replace(/^@/, '')
  return <div className="space-y-5">
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_2fr]">
      <div className="min-h-64 overflow-hidden rounded-2xl bg-surface-muted">{avatar ? <img src={avatar} alt={coach.display_name} className="size-full min-h-64 object-cover" /> : <div className="grid min-h-64 place-items-center text-6xl font-extrabold text-brand">{coach.display_name?.slice(0, 1) || 'V'}</div>}</div>
      <div className="flex flex-col justify-center rounded-2xl bg-sidebar p-6 text-sidebar-fg sm:p-8">
        <p className="text-sm font-extrabold text-brand">{tr('COACH PROFILE', 'پروفایل مربی')}</p>
        <h1 dir="auto" className="mt-3 text-3xl font-extrabold sm:text-5xl">{coach.display_name}</h1>
        <p dir="auto" className="mt-2 text-sidebar-muted">{coach.headline || tr('Fitness coach', 'مربی ورزشی')}</p>
        <div className="mt-4 flex flex-wrap gap-2">{coach.specialties?.map(tag => <span key={tag} className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-on-brand">{tag}</span>)}
          {handle && /^[\w.]+$/.test(handle) && <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex min-h-10 items-center text-sm font-bold text-brand underline">@{handle}</a>}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Metric label={tr('Experience', 'سابقه')} value={tr(`${formatNumber(coach.experience_years, locale)} years`, `${formatNumber(coach.experience_years, locale)} سال`)} />
          <Metric label={tr('Active athletes', 'ورزشکار فعال')} value={coach.active_athletes_count == null ? '—' : formatNumber(coach.active_athletes_count, locale)} />
          <Metric label={tr('Plans', 'برنامه‌ها')} value={formatNumber(plans.length, locale)} />
        </div>
      </div>
    </section>
    <section className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8">
      <p className="text-xs font-extrabold uppercase tracking-[.16em] text-success-fg">{tr('VIGO COACH', 'مربی ویگو')}</p>
      <h2 className="mt-2 text-2xl font-extrabold">{tr('About the coach', 'درباره مربی')}</h2>
      <p dir="auto" className="mt-4 whitespace-pre-line text-sm leading-8 text-fg-secondary">{coach.bio || tr('No biography has been added.', 'هنوز بیوگرافی ثبت نشده است.')}</p>
    </section>
    {!!coach.certifications?.length && <section className="rounded-2xl border border-border-default bg-surface p-6"><h2 className="text-xl font-extrabold">{tr('Certifications', 'مدارک و گواهی‌ها')}</h2><ul className="mt-4 grid gap-3 sm:grid-cols-2">{coach.certifications.map((cert, i) => <li key={cert.title + i} className="rounded-xl bg-surface-muted p-4"><p className="font-bold">{cert.title}</p>{cert.issuer && <p className="mt-1 text-sm text-fg-secondary">{cert.issuer}</p>}</li>)}</ul></section>}
    {!!coach.result_image_urls?.length && <section className="rounded-2xl border border-border-default bg-surface p-6"><h2 className="text-xl font-extrabold">{tr('Athlete results', 'نتایج ورزشکاران')}</h2><div className="mt-4 grid gap-3 sm:grid-cols-3">{coach.result_image_urls.map((src, i) => <img key={src + i} src={src} alt={tr(`Athlete result ${i + 1}`, `نتیجه ورزشکار ${i + 1}`)} className="aspect-[4/3] w-full rounded-xl object-cover" loading="lazy" />)}</div></section>}
    <section className="overflow-hidden rounded-2xl border border-border-default bg-surface">
      <div className="flex items-end justify-between gap-3 bg-surface-muted p-5 sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-success-fg">{tr('MARKETPLACE', 'بازار مربیگری')}</p><h2 className="mt-1 text-2xl font-extrabold">{tr('Coaching plans', 'برنامه‌های مربیگری')}</h2></div><span className="rounded-xl bg-surface px-3 py-2 text-sm font-bold">{formatNumber(plans.length, locale)}</span></div>
      <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">{plans.length ? plans.map(item => <PlanCard key={item.id} plan={item} to={`${coachesPath}/${coach.coach_id}/plans/${item.id}`} locale={locale} tr={tr} />) : <p className="p-5 text-sm text-fg-secondary">{tr('No active coaching plans are available right now.', 'در حال حاضر برنامه فعالی برای این مربی وجود ندارد.')}</p>}</div>
    </section>
  </div>
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-white/10 bg-white/5 p-3"><p className="text-xs text-sidebar-muted">{label}</p><p className="mt-2 text-xl font-extrabold">{value}</p></div>
}

function PlanCard({ plan, to, locale, tr }: { plan: CoachPublicPlanSummary; to: string; locale: string; tr: Translate }) {
  const saving = plan.compare_at_price != null && plan.compare_at_price > plan.price ? Math.floor((1 - plan.price / plan.compare_at_price) * 100) : 0
  return <article className={`flex flex-col overflow-hidden rounded-2xl border ${plan.is_recommended ? 'border-brand' : 'border-border-default'} bg-surface`}>
    <div className={`flex flex-1 flex-col p-5 ${plan.is_recommended ? 'bg-sidebar text-sidebar-fg' : 'bg-surface-muted text-fg'}`}>
      {(plan.is_recommended || saving > 0) && <div className="mb-2 flex flex-wrap gap-2">{plan.is_recommended && <span className="w-fit rounded-full bg-brand px-3 py-1 text-xs font-extrabold text-on-brand">{tr('Recommended', 'پیشنهادی')}</span>}{saving > 0 && <span className="w-fit rounded-full border border-border-default px-3 py-1 text-xs font-extrabold">{tr(`Save ${saving}%`, `${saving}٪ تخفیف`)}</span>}</div>}
      <h3 dir="auto" className="text-2xl font-extrabold">{plan.title}</h3>
      {plan.summary && <p dir="auto" className="mt-2 text-sm leading-6 opacity-80">{plan.summary}</p>}
      <div className="mt-auto pt-5"><p className="text-xs font-bold opacity-70">{tr('Total plan price', 'قیمت کل برنامه')}</p><p className="mt-1 text-2xl font-extrabold">{formatNumber(plan.price, locale)} {plan.currency === 'IRR' && locale === 'fa-IR' ? 'ریال' : plan.currency}</p>{saving > 0 && <del className="mt-1 block text-xs opacity-70">{formatNumber(plan.compare_at_price!, locale)} {plan.currency === 'IRR' && locale === 'fa-IR' ? 'ریال' : plan.currency}</del>}{plan.duration_days != null && <p className="mt-2 text-sm font-bold">{formatNumber(plan.duration_days, locale)} {tr('days', 'روز')}</p>}</div>
    </div>
    <div className="p-5"><ul className="mb-5 grid gap-2 text-sm">{plan.features?.map(feature => <li key={feature.id} className="flex items-start gap-2"><span className="text-brand">✓</span>{feature.label || feature.code}</li>)}</ul><Link to={to} className="flex min-h-11 items-center justify-between rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">{tr('View plan', 'مشاهده برنامه')} <span>↗</span></Link></div>
  </article>
}

function PlanDetails({ plan, locale, tr }: { plan: CoachPublicPlanDetail; locale: string; tr: Translate }) {
  const day = (value: number) => `${formatNumber(value, locale)} ${tr('days', 'روز')}`
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
    <section className="relative isolate flex min-h-64 flex-col justify-end overflow-hidden rounded-2xl bg-sidebar p-6 text-sidebar-fg sm:p-9">
      <div className="absolute -end-10 -top-20 -z-10 size-72 rounded-full border-[3rem] border-brand/10" />
      <p className="mb-auto text-sm font-extrabold text-brand">{tr('VIGO COACHING PLAN', 'برنامه مربیگری ویگو')}</p>
      <h1 dir="auto" className="mt-8 text-3xl font-extrabold sm:text-5xl">{plan.title}</h1>
      {plan.summary && <p dir="auto" className="mt-3 max-w-prose text-sm leading-7 text-sidebar-muted">{plan.summary}</p>}
      <div className="mt-5 flex flex-wrap gap-2">{plan.includes?.map(item => <span key={item.id} className="rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold">{item.label}</span>)}</div>
    </section>
    <aside className="self-start overflow-hidden rounded-2xl border border-border-default bg-surface lg:sticky lg:top-24">
      <div className="border-b border-border-default bg-surface-muted p-5">{plan.is_recommended && <span className="rounded-full bg-brand px-3 py-1 text-xs font-extrabold text-on-brand">{tr('Recommended', 'پیشنهادی')}</span>}<p className="mt-3 text-xs font-bold text-fg-muted">{tr('Total plan price', 'قیمت کل برنامه')}</p><p className="mt-1 text-3xl font-extrabold">{formatNumber(plan.price, locale)} {plan.currency === 'IRR' && locale === 'fa-IR' ? 'ریال' : plan.currency}</p></div>
      <dl className="grid gap-3 p-5">{plan.duration_days != null && <div><dt className="text-xs text-fg-muted">{tr('Coaching duration', 'مدت مربیگری')}</dt><dd className="mt-1 font-extrabold">{day(plan.duration_days)}</dd></div>}{plan.first_delivery_days != null && <div><dt className="text-xs text-fg-muted">{tr('First delivery', 'اولین تحویل')}</dt><dd className="mt-1 font-extrabold">{day(plan.first_delivery_days)}</dd></div>}</dl>
    </aside>
    {(plan.description || plan.includes?.length || plan.general_fields?.length || plan.features?.length) && <div className="grid min-w-0 gap-4 lg:col-start-1">
      {plan.description && <section className="rounded-2xl border border-border-default bg-surface p-6"><h2 className="text-xl font-extrabold">{tr('About this plan', 'درباره این برنامه')}</h2><p dir="auto" className="mt-3 whitespace-pre-line text-sm leading-7 text-fg-secondary">{plan.description}</p></section>}
      {!!plan.general_fields?.length && <Fields fields={plan.general_fields} locale={locale} tr={tr} title={tr('Plan specifications', 'مشخصات برنامه')} />}
      {!!plan.features?.length && <section className="rounded-2xl border border-border-default bg-surface p-6"><h2 className="text-xl font-extrabold">{tr('Plan details', 'جزئیات برنامه')}</h2><div className="mt-4 grid gap-3">{plan.features.map(feature => <article key={feature.id} className="rounded-xl bg-surface-muted p-4"><h3 className="font-extrabold">{feature.label || feature.code}</h3>{feature.description && <p className="mt-2 text-sm leading-6 text-fg-secondary">{feature.description}</p>}{!!feature.fields?.length && <Fields fields={feature.fields} locale={locale} tr={tr} />}</article>)}</div></section>}
      {!!plan.includes?.length && <section className="rounded-2xl border border-border-default bg-surface p-6"><h2 className="text-xl font-extrabold">{tr('What’s included', 'خدمات برنامه')}</h2><ul className="mt-4 grid gap-2 sm:grid-cols-2">{plan.includes.map(item => <li key={item.id} className="rounded-xl bg-surface-muted p-3 text-sm font-bold">✓ {item.label}</li>)}</ul></section>}
    </div>}
  </div>
}

function Fields({ fields, locale, tr, title }: { fields: CoachPlanField[]; locale: string; tr: Translate; title?: string }) {
  const valueOf = (field: CoachPlanField) => {
    const selected = field.selected_options?.map(option => option.label).filter(Boolean) ?? []
    const raw = selected.length ? selected : Array.isArray(field.value) ? field.value : [field.value]
    const values = raw.filter(value => value !== null && value !== undefined && value !== false && value !== '').map(value => typeof value === 'number' ? formatNumber(value, locale) : typeof value === 'boolean' ? tr('Yes', 'بله') : typeof value === 'string' ? value : String(value))
    return values.join(locale === 'fa-IR' ? '، ' : ', ') || tr('Not specified', 'مشخص نشده')
  }
  return <section className="rounded-2xl border border-border-default bg-surface p-6">{title && <h2 className="text-xl font-extrabold">{title}</h2>}<dl className="mt-4 grid gap-2 sm:grid-cols-2">{fields.map(field => <div key={field.id} className="rounded-xl bg-surface-muted p-4"><dt className="text-xs font-semibold text-fg-muted">{field.label || field.code}</dt><dd className="mt-2 text-sm font-extrabold">{valueOf(field)}</dd>{field.help_text && <p className="mt-1 text-xs leading-5 text-fg-muted">{field.help_text}</p>}</div>)}</dl></section>
}

function ErrorPanel({ message, retry, tr }: { message: string; retry: ReactNode; tr: Translate }) {
  return <section role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-fg"><h2 className="font-extrabold">{tr('Could not load these details.', 'بارگیری جزئیات انجام نشد.')}</h2><p className="mt-2">{message}</p>{retry}</section>
}

export default PublicCoachingExperience
