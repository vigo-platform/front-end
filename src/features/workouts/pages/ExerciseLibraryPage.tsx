import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useAuth } from '../../auth/context/auth-context'
import { isPersianLanguage } from '../../../shared/utils/language'
import { programService } from '../../programs/services/program.service'
import type { ExerciseCatalogItem, ProgramCatalogPage } from '../../programs/types/program.types'

const CATEGORIES = ['STRENGTH', 'CARDIO', 'MOBILITY', 'CORE', 'FLEXIBILITY', 'PLYOMETRIC'] as const
const PAGE_SIZE = 12

/** Exercise library backed by the backend program catalogue (GLOBAL + the coach's own rows). */
function ExerciseLibraryPage() {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => (fa ? f : e)
  const { accessToken, isPreview } = useAuth()
  const coachPath = isPreview ? '/_preview/coach' : '/coach'
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<ProgramCatalogPage<ExerciseCatalogItem> | null>(null)
  const [loading, setLoading] = useState(Boolean(accessToken) && !isPreview)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  // The loader only updates state after the request resolves; loading/error are reset by the event handlers.
  useEffect(() => {
    if (!accessToken || isPreview) return
    const token = accessToken
    const controller = new AbortController()
    async function load() {
      try {
        const result = await programService.exercises(token, { q: query || undefined, category: category || undefined, page, size: PAGE_SIZE })
        if (!controller.signal.aborted) setData(result)
      } catch (e) {
        if (!controller.signal.aborted) setError(getUserErrorMessage(e, t, 'errors.programUnavailable'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [accessToken, category, isPreview, page, query, t, attempt])

  function reload() {
    setLoading(true)
    setError('')
  }

  const name = (item: ExerciseCatalogItem) => (fa ? item.name_fa || item.name : item.name)

  return (
    <AppShell title={tr('کتابخانهٔ حرکات ورزشی', 'Exercise library')}>
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Link to={coachPath} className="text-sm font-medium text-fg-secondary hover:text-fg">{tr('→ فضای مربی', '← Coach workspace')}</Link>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight">{tr('کتابخانهٔ حرکات ورزشی', 'Exercise library')}</h2>
            <p className="mt-2 text-sm text-fg-secondary">{tr('کاتالوگ رسمی حرکات: حرکات عمومی ویگو و حرکات اختصاصی خودتان. برای ساخت برنامه به بخش «برنامه‌ساز» بروید.', 'The official exercise catalogue: Vigo global exercises and your own custom rows. Use the program builder to build a program.')}</p>
          </div>
          <Link to={coachPath + '/workouts/new'} className="inline-flex h-11 items-center justify-center rounded-full bg-fg px-5 text-sm font-semibold text-fg-inverse transition hover:bg-sidebar-hover">
            {tr('رفتن به برنامه‌ساز', 'Open program builder')}
          </Link>
        </section>

        {isPreview ? <section className="rounded-2xl border border-border-default bg-surface-muted px-4 py-3 text-xs leading-5 text-fg-secondary">
          {tr('کاتالوگ در حالت پیش‌نمایش در دسترس نیست.', 'The catalogue is not available in preview.')}
        </section> : <>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={event => { event.preventDefault(); reload(); setPage(0); setQuery(search.trim()); setAttempt(value => value + 1) }}>
            <label className="flex-1">
              <span className="sr-only">{tr('جستجوی حرکت', 'Search exercises')}</span>
              <input value={search} onChange={event => setSearch(event.target.value)} maxLength={120} placeholder={tr('جستجو بر اساس نام حرکت…', 'Search by exercise name…')}
                className="h-12 w-full rounded-xl border border-border-default bg-surface px-4 text-sm outline-none transition focus:border-brand-hover" />
            </label>
            <label>
              <span className="sr-only">{tr('فیلتر دسته‌بندی', 'Filter by category')}</span>
              <select value={category} onChange={event => { reload(); setCategory(event.target.value); setPage(0) }}
                className="h-12 w-full rounded-xl border border-border-default bg-surface px-4 text-sm outline-none focus:border-brand-hover sm:min-w-48">
                <option value="">{tr('همهٔ دسته‌ها', 'All categories')}</option>
                {CATEGORIES.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <button type="submit" disabled={loading} className="h-12 rounded-xl bg-brand px-5 text-sm font-bold text-on-brand disabled:opacity-60">
              {loading ? '…' : tr('جستجو', 'Search')}
            </button>
          </form>

          {error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger-border bg-danger-surface p-4 text-sm text-danger-fg">
            <span className="flex-1">{error}</span>
            <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg" onClick={() => { reload(); setAttempt(value => value + 1) }}>{tr('تلاش مجدد', 'Retry')}</button>
          </div>}

          {!error && data && data.content.length === 0 && <div className="rounded-2xl border border-dashed border-border-default bg-surface px-6 py-14 text-center">
            <h3 className="font-semibold">{tr('حرکتی پیدا نشد', 'No exercises found')}</h3>
            <p className="mt-2 text-sm text-fg-secondary">{tr('عبارت جستجو یا دسته‌بندی دیگری را امتحان کنید.', 'Try another search term or category.')}</p>
          </div>}

          {!error && data && data.content.length > 0 && <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.content.map(item => <article key={item.id} className="flex min-h-44 flex-col rounded-2xl border border-border-default bg-surface p-5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-fg">{name(item)}</h3>
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-bold text-fg-secondary">{item.owner === 'OWN' ? tr('اختصاصی من', 'My custom') : 'Vigo'}</span>
              </div>
              {item.name_fa && item.name_fa !== name(item) && <p className="mt-1 text-xs text-fg-muted">{item.name_fa}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-fg-secondary">
                <span className="rounded-lg bg-surface-muted px-2 py-1">{item.category}</span>
                {item.muscle_group && <span className="rounded-lg bg-surface-muted px-2 py-1">{item.muscle_group}</span>}
                <span className="rounded-lg bg-surface-muted px-2 py-1">{item.equipment_level}</span>
                <span className="rounded-lg bg-surface-muted px-2 py-1">#{item.id}</span>
              </div>
              {item.description && <p className="mt-3 text-xs leading-5 text-fg-secondary">{item.description}</p>}
            </article>)}
          </section>}

          {!error && data && data.totalPages > 1 && <nav className="flex items-center justify-center gap-3" aria-label={tr('صفحه‌بندی کاتالوگ', 'Catalogue pagination')}>
            <button type="button" disabled={loading || page === 0} className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-50" onClick={() => { reload(); setPage(value => Math.max(0, value - 1)) }}>{tr('قبلی', 'Previous')}</button>
            <span className="text-xs text-fg-secondary">{tr('صفحهٔ ', 'Page ')}{(data.page + 1).toLocaleString(fa ? 'fa' : 'en')} / {data.totalPages.toLocaleString(fa ? 'fa' : 'en')}</span>
            <button type="button" disabled={loading || page + 1 >= data.totalPages} className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-50" onClick={() => { reload(); setPage(value => value + 1) }}>{tr('بعدی', 'Next')}</button>
          </nav>}
        </>}
      </div>
    </AppShell>
  )
}

export default ExerciseLibraryPage
