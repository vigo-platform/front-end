import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import { formatDateValue } from '../../../shared/utils/date'
import { useAuth } from '../../auth/context/auth-context'
import { programService } from '../services/program.service'
import type {
  ProgramDraftDocument,
  ProgramDraftSummary,
  ProgramIssue,
  ProgramKind,
  ProgramOverview,
} from '../types/program.types'
import {
  emptyContent,
  issueText,
  kindLabel,
  normalizeContent,
  publishableKinds,
  renumber,
  sourceLabel,
} from '../utils/program-draft'
import WorkoutEditor from '../components/WorkoutEditor'
import NutritionEditor from '../components/NutritionEditor'
import SupplementEditor from '../components/SupplementEditor'

type Banner = { kind: 'error' | 'success' | 'info'; text: string; reload?: boolean }

export default function CoachProgramBuilderPage() {
  const { subscriptionId } = useParams()
  const { accessToken, isPreview } = useAuth()
  const { t, i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const tr = (f: string, e: string) => (fa ? f : e)
  const numericId = Number(subscriptionId)
  const validId = /^[1-9]\d*$/.test(subscriptionId ?? '') && Number.isSafeInteger(numericId)
  const id = validId ? numericId : 0

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [overview, setOverview] = useState<ProgramOverview | null>(null)
  const [allowed, setAllowed] = useState<ProgramKind[]>([])
  const [content, setContent] = useState<ProgramDraftDocument | null>(null)
  const [draftVersion, setDraftVersion] = useState(0)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [summary, setSummary] = useState<ProgramDraftSummary | null>(null)
  const [issues, setIssues] = useState<ProgramIssue[]>([])
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null)
  const [banner, setBanner] = useState<Banner | null>(null)
  const [tab, setTab] = useState<ProgramKind>('WORKOUT')
  const [attempt, setAttempt] = useState(0)

  // Loading flags are reset by the retry handler and the initial state; the loader only updates state
  // after the request resolves.
  useEffect(() => {
    if (!accessToken || isPreview || !id) return
    const token = accessToken
    const controller = new AbortController()
    async function load() {
      try {
        const [ov, draft] = await Promise.all([
          programService.overview(token, id),
          programService.draft(token, id),
        ])
        if (controller.signal.aborted) return
        const kinds = ov.allowed_kinds
        setOverview(ov)
        setAllowed(kinds)
        setContent(normalizeContent(draft.content ?? emptyContent(kinds), kinds))
        setDraftVersion(draft.draft_version)
        setUpdatedAt(draft.updated_at)
        setSummary(null); setIssues([]); setDirty(false); setBanner(null)
        setTab(current => (kinds.includes(current) ? current : kinds[0] ?? 'WORKOUT'))
      } catch (e) {
        if (controller.signal.aborted) return
        // When the server flag is off the route is rejected with 401/403; show one friendly message.
        const unavailable = e instanceof ApiError && (e.status === 401 || e.status === 403 || e.code === 'UNAUTHORIZED' || e.code === 'FORBIDDEN')
        setLoadError(unavailable ? t('errors.programUnavailable') : getUserErrorMessage(e, t, 'errors.programUnavailable'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [accessToken, id, isPreview, t, attempt])

  function retry() {
    setLoading(true)
    setLoadError('')
    setAttempt(value => value + 1)
  }

  function change(next: ProgramDraftDocument) {
    setContent(next)
    setDirty(true)
    setBanner(null)
  }

  function handleFailure(e: unknown) {
    if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') {
      const list = (e.data as { issues?: ProgramIssue[] } | null)?.issues
      const next = Array.isArray(list) ? list : []
      setIssues(next)
      setBanner({
        kind: 'error',
        text: next.length
          ? tr('برنامه خطا دارد؛ پیام‌ها کنار فیلدها و در فهرست بالا نمایش داده شده‌اند.', 'The program has errors; messages are shown next to the fields and in the list above.')
          : getUserErrorMessage(e, t, 'errors.invalidRequest'),
      })
      return
    }
    setIssues([])
    const reload = e instanceof ApiError && ['PROGRAM_DRAFT_CONFLICT', 'PROGRAM_DRAFT_CHANGED', 'PROGRAM_REVISION_CONFLICT', 'PROGRAM_KIND_NOT_IN_PLAN', 'ASSESSMENT_REVISION_MISMATCH', 'PROGRAM_DRAFT_NOT_FOUND'].includes(e.code)
    setBanner({ kind: 'error', text: getUserErrorMessage(e, t, 'errors.programUnavailable'), reload })
  }

  async function save() {
    if (!accessToken || !content || !overview || busy) return
    setBusy('save'); setBanner(null); setIssues([])
    try {
      const assessmentRevision = overview.assessment.available ? overview.assessment.revision : null
      const saved = await programService.saveDraft(accessToken, id, {
        draft_version: draftVersion,
        ...(assessmentRevision != null ? { assessment_revision: assessmentRevision } : {}),
        content: renumber(normalizeContent(content, allowed)),
      })
      setDraftVersion(saved.draft_version)
      setContent(normalizeContent(saved.content, allowed))
      setUpdatedAt(saved.updated_at)
      setSummary(saved.summary)
      setIssues([]); setDirty(false)
      setBanner({ kind: 'success', text: tr(`پیش‌نویس ذخیره شد (نسخهٔ ${saved.draft_version}).`, `Draft saved (version ${saved.draft_version}).`) })
      const fresh = await programService.overview(accessToken, id).catch(() => null)
      if (fresh) setOverview(fresh)
    } catch (e) {
      handleFailure(e)
    } finally {
      setBusy(null)
    }
  }

  async function publish() {
    if (!accessToken || !content || !overview || busy) return
    if (dirty) {
      setBanner({ kind: 'error', text: tr('برای انتشار، ابتدا پیش‌نویس را ذخیره کنید.', 'Save the draft before publishing.') })
      return
    }
    if (publishableKinds(content).length === 0) {
      setBanner({ kind: 'error', text: t('errors.programEmpty') })
      return
    }
    setBusy('publish'); setBanner(null); setIssues([])
    try {
      const result = await programService.publish(accessToken, id, {
        expected_revision: overview.delivery.program_revision,
        draft_version: draftVersion,
      })
      setBanner({
        kind: 'success',
        text: tr(
          `نسخهٔ ${result.program_revision} منتشر شد (${result.kinds.map(kind => kindLabel(kind, true)).join('، ')}).`,
          `Revision ${result.program_revision} was published (${result.kinds.map(kind => kindLabel(kind, false)).join(', ')}).`,
        ),
      })
      setSummary(null)
      const fresh = await programService.overview(accessToken, id).catch(() => null)
      if (fresh) setOverview(fresh)
    } catch (e) {
      handleFailure(e)
    } finally {
      setBusy(null)
    }
  }

  const back = <Link className="inline-flex items-center gap-2 text-sm font-bold text-fg-secondary hover:text-fg" to={isPreview ? '/_preview/coach' : '/coach/delivery'}>
    <span aria-hidden="true">{fa ? '→' : '←'}</span>{tr('بازگشت به تحویل برنامه', 'Back to program delivery')}
  </Link>

  if (isPreview || !accessToken) return <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
    {back}
    <div className="rounded-2xl border border-border-default bg-surface p-5 text-sm leading-6 text-fg-secondary">
      {tr('ساخت برنامهٔ درون‌برنامه‌ای در حالت پیش‌نمایش در دسترس نیست؛ برای استفاده به حساب مربی وارد شوید.', 'The in-app program builder is not available in preview; sign in as a coach to use it.')}
    </div>
  </main>

  if (!validId) return <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
    {back}
    <div role="alert" className="rounded-2xl border border-danger-border bg-danger-surface p-5 text-sm text-danger-fg">{tr('شناسهٔ اشتراک نامعتبر است.', 'Invalid subscription id.')}</div>
  </main>

  if (loading && !overview) return <main className="mx-auto flex min-h-48 w-full max-w-3xl flex-col items-center justify-center gap-4 p-4">{back}<Spinner size="lg" /></main>

  if (loadError || !overview || !content) return <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
    {back}
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger-border bg-danger-surface p-5 text-sm text-danger-fg">
      <span className="flex-1">{loadError || t('errors.programUnavailable')}</span>
      <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg" onClick={retry}>
        {tr('تلاش مجدد', 'Retry')}
      </button>
    </div>
  </main>

  const kinds = publishableKinds(content)
  const targetRevision = overview.delivery.program_revision + 1
  const activeTab = allowed.includes(tab) ? tab : allowed[0]
  const assessment = overview.assessment

  return <main className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        {back}
        <h1 className="text-2xl font-extrabold text-fg sm:text-3xl">{tr('برنامه‌ساز درون‌برنامه‌ای', 'In-app program builder')}</h1>
        <p className="text-sm text-fg-secondary">
          {overview.athlete_display_name ?? tr('ورزشکار', 'Athlete')} · {overview.plan_title ?? '—'} · #{overview.subscription_id}
        </p>
      </div>
      <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-bold text-fg-secondary">
        {tr('نسخهٔ فعلی برنامه: ', 'Current program revision: ')}{overview.delivery.program_revision.toLocaleString(fa ? 'fa' : 'en')}
      </span>
    </header>

    <section className="grid gap-3 rounded-2xl border border-border-default bg-surface-subtle p-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <p className="text-[11px] text-fg-muted">{tr('وضعیت تحویل', 'Delivery status')}</p>
        <p className="mt-1 text-sm font-bold text-fg">{overview.delivery.status === 'DELIVERED' ? tr('تحویل شده', 'Delivered') : tr('در انتظار برنامه', 'Waiting for program')}</p>
        <p className="text-[11px] text-fg-muted">{sourceLabel(overview.delivery.source, fa)}{overview.delivery.published_at ? ` · ${formatDateValue(overview.delivery.published_at, fa, { dateStyle: 'medium' })}` : ''}</p>
      </div>
      <div>
        <p className="text-[11px] text-fg-muted">{tr('پیش‌نویس', 'Draft')}</p>
        <p className="mt-1 text-sm font-bold text-fg">{tr('نسخهٔ ', 'Version ')}{draftVersion.toLocaleString(fa ? 'fa' : 'en')}{dirty ? ` · ${tr('ذخیره‌نشده', 'unsaved')}` : ''}</p>
        <p className="text-[11px] text-fg-muted">{updatedAt ? formatDateValue(updatedAt, fa, { dateStyle: 'medium' }) : tr('هنوز ذخیره نشده', 'Not saved yet')}{overview.draft.has_unpublished_changes ? ` · ${tr('تغییرات منتشرنشده', 'unpublished changes')}` : ''}</p>
      </div>
      <div>
        <p className="text-[11px] text-fg-muted">{tr('ارزیابی ورزشکار', 'Athlete assessment')}</p>
        <p className="mt-1 text-sm font-bold text-fg">{assessment.available ? tr(`ارسال شده (نسخهٔ ${assessment.revision ?? '—'})`, `Submitted (revision ${assessment.revision ?? '—'})`) : tr('هنوز در دسترس نیست', 'Not available yet')}</p>
        {assessment.available
          ? <Link className="text-[11px] font-bold text-brand hover:underline" to={`/coach/subscriptions/${overview.subscription_id}/assessment`}>{tr('مشاهدهٔ ارزیابی', 'View assessment')}</Link>
          : <p className="text-[11px] text-fg-muted">{tr('ساختار برنامه را می‌توانید بسازید؛ ارزیابی هنوز ارسال نشده است.', 'You can still build the program; the assessment has not been submitted yet.')}</p>}
      </div>
      <div>
        <p className="text-[11px] text-fg-muted">{tr('بخش‌های مجاز این پلن', 'Kinds included in this plan')}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {aspectChips(allowed, fa)}
          {allowed.length === 0 && <span className="text-xs text-fg-muted">{tr('هیچ بخش قابل ساختنی در این پلن وجود ندارد.', 'No buildable kind is included in this plan.')}</span>}
        </div>
      </div>
    </section>

    {banner && <div role={banner.kind === 'error' ? 'alert' : 'status'} className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 text-sm ${banner.kind === 'error' ? 'border-danger-border bg-danger-surface text-danger-fg' : banner.kind === 'success' ? 'border-success-border bg-success-surface text-success-fg' : 'border-border-default bg-surface-subtle text-fg-secondary'}`}>
      <span className="flex-1 leading-6">{banner.text}</span>
      {banner.reload && <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg" onClick={retry}>
        {tr('بارگذاری نسخهٔ تازه', 'Load the latest version')}
      </button>}
    </div>}

    {issues.length > 0 && <section aria-label={tr('خطاهای اعتبارسنجی', 'Validation issues')} className="rounded-2xl border border-danger-border bg-danger-surface p-4 text-xs text-danger-fg">
      <h2 className="font-bold">{tr(`خطاهای اعتبارسنجی (${issues.length.toLocaleString()})`, `Validation issues (${issues.length.toLocaleString()})`)}</h2>
      <ul className="mt-2 space-y-1">
        {issues.slice(0, 12).map((issue, index) => <li key={`${issue.path}:${issue.code}:${index}`}><code dir="ltr" className="font-bold">{issue.path}</code> — {issueText(issue.code, fa)}</li>)}
      </ul>
      {issues.length > 12 && <p className="mt-2">{tr(`و ${(issues.length - 12).toLocaleString()} خطای دیگر.`, `and ${(issues.length - 12).toLocaleString()} more.`)}</p>}
    </section>}

    <section className="rounded-2xl border border-border-default bg-surface p-4 sm:p-5">
      <div role="tablist" aria-label={tr('بخش‌های برنامه', 'Program sections')} className="flex flex-wrap gap-2">
        {allowed.map(kind => <button key={kind} type="button" role="tab" aria-selected={activeTab === kind}
          className={`min-h-10 rounded-xl px-4 text-xs font-bold ${activeTab === kind ? 'bg-brand text-on-brand' : 'border border-border-default bg-surface text-fg hover:bg-surface-muted'}`}
          onClick={() => setTab(kind)}>
          {kindLabel(kind, fa)}
        </button>)}
      </div>
      <div className="mt-4" role="tabpanel">
        {!activeTab && <p className="rounded-2xl border border-dashed border-border-default p-4 text-sm text-fg-secondary">{tr('این پلن هیچ بخش قابل ساختنی ندارد.', 'This plan has no buildable section.')}</p>}
        {activeTab === 'WORKOUT' && <WorkoutEditor token={accessToken} fa={fa} section={content.workout ?? { days: [] }} issues={issues}
          onChange={next => change(normalizeContent({ ...content, workout: next }, allowed))} />}
        {activeTab === 'NUTRITION' && <NutritionEditor token={accessToken} fa={fa} section={content.nutrition ?? { days: [] }} issues={issues}
          onChange={next => change(normalizeContent({ ...content, nutrition: next }, allowed))} />}
        {activeTab === 'SUPPLEMENT' && <SupplementEditor token={accessToken} fa={fa} section={content.supplement ?? { items: [] }} issues={issues}
          onChange={next => change(normalizeContent({ ...content, supplement: next }, allowed))} />}
      </div>
    </section>

    {summary && <section className="rounded-2xl border border-border-default bg-surface-subtle p-4 text-xs text-fg-secondary">
      <h2 className="text-sm font-extrabold text-fg">{tr('خلاصهٔ پیش‌نویس ذخیره‌شده', 'Saved draft summary')}</h2>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {summary.workout && <p>{tr('تمرین: ', 'Workout: ')}{summary.workout.training_days.toLocaleString()} {tr('روز تمرین', 'training days')} · {summary.workout.rest_days.toLocaleString()} {tr('روز استراحت', 'rest days')} · {summary.workout.total_exercises.toLocaleString()} {tr('حرکت', 'exercises')} · {summary.workout.total_sets.toLocaleString()} {tr('ست', 'sets')}</p>}
        {summary.nutrition && <p>{tr('تغذیه: ', 'Nutrition: ')}{summary.nutrition.days.toLocaleString()} {tr('روز', 'days')} · {summary.nutrition.meals.toLocaleString()} {tr('وعده', 'meals')} · {tr('میانگین روزانه ', 'daily average ')}{summary.nutrition.daily_average.kcal.toLocaleString(undefined, { maximumFractionDigits: 1 })} kcal · {tr('اقلام بدون مقدار ', 'unknown items ')}{summary.nutrition.unknown_items.toLocaleString()}</p>}
        {summary.supplement && <p>{tr('مکمل: ', 'Supplements: ')}{summary.supplement.count.toLocaleString()} {tr('مورد', 'items')}</p>}
      </div>
    </section>}

    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-default bg-surface p-4 sm:p-5">
      <p className="max-w-xl text-xs leading-5 text-fg-muted">
        {dirty
          ? tr('تغییرات ذخیره‌نشده دارید؛ برای انتشار ابتدا پیش‌نویس را ذخیره کنید.', 'You have unsaved changes; save the draft before publishing.')
          : kinds.length === 0
            ? tr('برای انتشار، حداقل یک حرکت تمرینی، مادهٔ غذایی یا مکمل اضافه کنید.', 'Add at least one workout exercise, meal item or supplement to publish.')
            : tr(`با انتشار، نسخهٔ ${targetRevision.toLocaleString(fa ? 'fa' : 'en')} ساخته می‌شود و برای ورزشکار نمایش داده می‌شود.`, `Publishing creates revision ${targetRevision.toLocaleString()} and shows it to the athlete.`)}
      </p>
      <div className="flex flex-wrap gap-2">
        <LoadingButton className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-60"
          disabled={busy !== null || loading} loading={busy === 'save'} onAction={save}>
          {tr('ذخیرهٔ پیش‌نویس', 'Save draft')}
        </LoadingButton>
        <LoadingButton className="min-h-10 rounded-xl bg-brand px-4 text-xs font-bold text-on-brand disabled:opacity-60"
          disabled={busy !== null || loading || dirty || kinds.length === 0} loading={busy === 'publish'} onAction={publish}>
          {tr(`انتشار نسخهٔ ${targetRevision.toLocaleString(fa ? 'fa' : 'en')}`, `Publish revision ${targetRevision.toLocaleString()}`)}
        </LoadingButton>
      </div>
    </section>
  </main>
}

function aspectChips(allowed: ProgramKind[], fa: boolean) {
  return allowed.map(kind => <span key={kind} className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-bold text-fg-secondary">{kindLabel(kind, fa)}</span>)
}
