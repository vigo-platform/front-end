import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { formatDateValue } from '../../../shared/utils/date'
import { useAuth } from '../../auth/context/auth-context'
import { programService } from '../services/program.service'
import type {
  AthleteProgram,
  ProgramMacroTotals,
  ProgramSnapshotNutrition,
  ProgramSnapshotSupplement,
  ProgramSnapshotWorkout,
} from '../types/program.types'
import { kindLabel, mealTypeLabel, sourceLabel, timingLabel, frequencyLabel } from '../utils/program-draft'

type State = 'idle' | 'loading' | 'ready' | 'waiting' | 'unavailable' | 'error'
type Outcome = { state: Exclude<State, 'loading' | 'idle'>; program: AthleteProgram | null; error: string }

function Num({ value }: { value: number | null | undefined }) {
  if (value == null) return <>—</>
  return <>{Number.isInteger(value) ? value.toLocaleString() : value.toLocaleString(undefined, { maximumFractionDigits: 1 })}</>
}

function Macros({ totals }: { totals: ProgramMacroTotals }) {
  return <div className="flex flex-wrap gap-2 text-[11px] text-fg-secondary">
    <span className="rounded-lg bg-surface-muted px-2 py-1"><b><Num value={totals.kcal} /></b> kcal</span>
    <span className="rounded-lg bg-surface-muted px-2 py-1">{'پروتئین '} <b><Num value={totals.protein_g} /></b> g</span>
    <span className="rounded-lg bg-surface-muted px-2 py-1">{'کربوهیدرات '} <b><Num value={totals.carb_g} /></b> g</span>
    <span className="rounded-lg bg-surface-muted px-2 py-1">{'چربی '} <b><Num value={totals.fat_g} /></b> g</span>
    {totals.unknown_items > 0 && <span className="rounded-lg bg-warning-surface px-2 py-1 text-warning-fg">{totals.unknown_items.toLocaleString()} مورد بدون مقدار تغذیه‌ای</span>}
  </div>
}

function WorkoutView({ section, fa }: { section: ProgramSnapshotWorkout; fa: boolean }) {
  return <div className="space-y-3">
    {section.days.map(day => <article key={day.day_number} className="rounded-2xl border border-border-default bg-surface-subtle p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold text-fg">{fa ? `روز ${day.day_number}` : `Day ${day.day_number}`} · {day.title}</h4>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${day.is_rest_day ? 'bg-surface-muted text-fg-muted' : 'bg-success-surface text-success-fg'}`}>
          {day.is_rest_day ? (fa ? 'استراحت' : 'Rest') : (fa ? 'تمرین' : 'Training')}
        </span>
      </div>
      {day.notes && <p className="mt-2 text-xs leading-5 text-fg-secondary">{day.notes}</p>}
      {day.exercises.length > 0 && <ol className="mt-3 space-y-2">
        {day.exercises.map(ex => <li key={ex.position} className="rounded-xl bg-surface p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-fg">{ex.exercise ? (fa ? ex.exercise.name_fa || ex.exercise.name : ex.exercise.name) : ex.name}</b>
            <span className="text-xs text-fg-secondary">
              {ex.sets.toLocaleString()} × {ex.reps_min != null ? `${ex.reps_min.toLocaleString()}${ex.reps_max != null ? `–${ex.reps_max.toLocaleString()}` : ''}` : ex.duration_seconds != null ? `${ex.duration_seconds.toLocaleString()} ${fa ? 'ثانیه' : 's'}` : '—'}
              {' · '}{fa ? 'استراحت' : 'rest'} {ex.rest_seconds.toLocaleString()}{fa ? ' ثانیه' : 's'}
            </span>
          </div>
          {(ex.tempo || ex.rpe != null || ex.notes) && <p className="mt-1 text-[11px] text-fg-muted">
            {[ex.tempo && `Tempo ${ex.tempo}`, ex.rpe != null && `RPE ${ex.rpe}`, ex.notes].filter(Boolean).join(' · ')}
          </p>}
        </li>)}
      </ol>}
    </article>)}
  </div>
}

function NutritionView({ section, fa }: { section: ProgramSnapshotNutrition; fa: boolean }) {
  return <div className="space-y-3">
    {section.days.map(day => <article key={day.day_number} className="rounded-2xl border border-border-default bg-surface-subtle p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold text-fg">{fa ? `روز ${day.day_number}` : `Day ${day.day_number}`} · {day.title}</h4>
        <Macros totals={day.totals} />
      </div>
      {day.notes && <p className="mt-2 text-xs leading-5 text-fg-secondary">{day.notes}</p>}
      <div className="mt-3 space-y-3">
        {day.meals.map(meal => <div key={meal.position} className="rounded-xl bg-surface p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-sm text-fg">{meal.title} <span className="text-xs font-normal text-fg-muted">· {mealTypeLabel(meal.meal_type, fa)}{meal.time_hint ? ` · ${meal.time_hint}` : ''}</span></b>
            <Macros totals={meal.totals} />
          </div>
          {meal.notes && <p className="mt-1 text-xs text-fg-secondary">{meal.notes}</p>}
          <ul className="mt-2 space-y-1 text-xs text-fg-secondary">
            {meal.items.map(item => <li key={item.position} className="flex flex-wrap justify-between gap-2">
              <span className="font-bold text-fg">{item.food ? (fa ? item.food.name_fa : item.food.name_en || item.food.name_fa) : item.name}</span>
              <span>
                {item.amount.toLocaleString()} {item.unit === 'SERVING' ? (fa ? 'واحد' : 'serving') : 'g'}
                {item.kcal != null && <> · <Num value={item.kcal} /> kcal · P <Num value={item.protein_g} /> · C <Num value={item.carb_g} /> · F <Num value={item.fat_g} /></>}
              </span>
            </li>)}
          </ul>
        </div>)}
      </div>
    </article>)}
  </div>
}

function SupplementView({ section, fa }: { section: ProgramSnapshotSupplement; fa: boolean }) {
  return <ul className="space-y-2">
    {section.items.map(item => <li key={item.position} className="rounded-2xl border border-border-default bg-surface-subtle p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-fg">{item.name}</b>
        <span className="text-xs text-fg-secondary">{item.dose.toLocaleString()} {item.unit} · {timingLabel(item.timing, fa)} · {frequencyLabel(item.frequency, fa)}</span>
      </div>
      {item.notes && <p className="mt-1 text-xs text-fg-muted">{item.notes}</p>}
    </li>)}
  </ul>
}

/** Athlete-facing viewer of the latest published program (file, dynamic or waiting). Drafts never reach this component. */
export default function AthleteProgramPanel({ subscriptionId, active }: { subscriptionId: number; active: boolean }) {
  const { accessToken, isPreview } = useAuth()
  const { t, i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const tr = (f: string, e: string) => (fa ? f : e)
  const enabled = active && Boolean(accessToken) && !isPreview
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${subscriptionId}:${attempt}`
  // The outcome is keyed by the request it answers; while no outcome matches the current key, the panel is loading.
  const [outcome, setOutcome] = useState<{ key: string; value: Outcome } | null>(null)

  useEffect(() => {
    if (!enabled || !accessToken) return
    let alive = true
    programService.athleteProgram(accessToken, subscriptionId)
      .then(data => { if (alive) setOutcome({ key: requestKey, value: { state: 'ready', program: data, error: '' } }) })
      .catch((e: unknown) => {
        if (!alive) return
        if (e instanceof ApiError && e.code === 'PROGRAM_NOT_ASSIGNED') {
          setOutcome({ key: requestKey, value: { state: 'waiting', program: null, error: '' } }); return
        }
        // Flag off or the role/endpoint is unavailable: fall back silently to the existing file UI.
        if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 404 || e.code === 'PROGRAM_UNAVAILABLE')) {
          setOutcome({ key: requestKey, value: { state: 'unavailable', program: null, error: '' } }); return
        }
        setOutcome({ key: requestKey, value: { state: 'error', program: null, error: getUserErrorMessage(e, t, 'errors.programUnavailable') } })
      })
    return () => { alive = false }
  }, [accessToken, enabled, requestKey, subscriptionId, t])

  if (!enabled) return null
  const current = outcome && outcome.key === requestKey ? outcome.value : null
  const state: State = current ? current.state : 'loading'
  const program = current?.program ?? null
  const error = current?.error ?? ''

  if (state === 'unavailable') return null
  if (state === 'loading') return <div role="status" className="rounded-2xl border border-border-default bg-surface-subtle p-4 text-sm text-fg-muted">{tr('در حال بارگذاری برنامهٔ درون‌برنامه‌ای…', 'Loading the in-app program…')}</div>
  if (state === 'waiting') return <div className="rounded-2xl border border-dashed border-border-default bg-surface-subtle p-4 text-sm leading-6 text-fg-secondary">
    {tr('هنوز برنامه‌ای منتشر نشده است. مربی پس از آماده‌سازی، برنامه را همین‌جا نمایش می‌دهد.', 'No program has been published yet. Once your coach prepares it, it appears here.')}
  </div>
  if (state === 'error' || !program) return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger-border bg-danger-surface p-4 text-sm text-danger-fg">
    <span className="flex-1">{error}</span>
    <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg" onClick={() => setAttempt(value => value + 1)}>{tr('تلاش مجدد', 'Retry')}</button>
  </div>

  const dynamicDeliveries = program.deliveries.filter(delivery => delivery.source === 'DYNAMIC' && delivery.content)
  const workout = dynamicDeliveries.find(delivery => delivery.service === 'WORKOUT')?.content as ProgramSnapshotWorkout | undefined
  const nutrition = dynamicDeliveries.find(delivery => delivery.service === 'NUTRITION')?.content as ProgramSnapshotNutrition | undefined
  const supplement = dynamicDeliveries.find(delivery => delivery.service === 'SUPPLEMENT')?.content as ProgramSnapshotSupplement | undefined
  const hasDynamic = Boolean(workout || nutrition || supplement)
  const kinds = program.kinds.length ? program.kinds : dynamicDeliveries.map(delivery => delivery.service)

  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-default bg-surface-subtle p-4">
      <div>
        <h3 className="font-extrabold text-fg">{tr('برنامهٔ درون‌برنامه‌ای شما', 'Your in-app program')}</h3>
        <p className="mt-1 text-xs text-fg-muted">
          {tr('نسخه', 'Revision')} {program.program_revision.toLocaleString(fa ? 'fa' : 'en')} · {sourceLabel(program.source, fa)}
          {program.published_at && ` · ${formatDateValue(program.published_at, fa, { dateStyle: 'medium' })}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {kinds.map(kind => <span key={kind} className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-bold text-fg-secondary">{kindLabel(kind, fa)}</span>)}
      </div>
    </header>
    {!hasDynamic && <p className="rounded-2xl border border-border-default bg-surface p-4 text-sm leading-6 text-fg-secondary">
      {tr('برنامهٔ فعلی شما به‌صورت فایل ارائه شده است؛ فایل‌های هر خدمت را از بخش زیر دریافت کنید.', 'Your current program is delivered as a file; download each service from the section below.')}
    </p>}
    {workout && <section className="space-y-2"><h3 className="text-sm font-extrabold text-fg">{tr('برنامه تمرینی', 'Workout program')}</h3><WorkoutView section={workout} fa={fa} /></section>}
    {nutrition && <section className="space-y-2"><h3 className="text-sm font-extrabold text-fg">{tr('برنامه تغذیه', 'Nutrition program')}</h3><NutritionView section={nutrition} fa={fa} /></section>}
    {supplement && <section className="space-y-2"><h3 className="text-sm font-extrabold text-fg">{tr('برنامه مکمل', 'Supplement program')}</h3><SupplementView section={supplement} fa={fa} /></section>}
    {hasDynamic && <p className="text-[11px] leading-5 text-fg-muted">
      {tr('این نسخه ثابت است و پس از انتشار تغییر نمی‌کند؛ نسخه‌های جدیدتر در همین بخش نمایش داده می‌شوند.', 'This revision is frozen after publishing; newer revisions appear in this section.')}
    </p>}
  </div>
}
