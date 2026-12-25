import { useState } from 'react'
import { programService } from '../services/program.service'
import type { ExerciseCatalogItem, ProgramDraftExercise, ProgramDraftWorkoutDay, ProgramDraftWorkoutSection, ProgramIssue } from '../types/program.types'
import { emptyExercise, emptyWorkoutDay, issueCode, issuesUnder, issueText, MAX_DAYS, nextDayNumber } from '../utils/program-draft'
import CatalogPicker from './CatalogPicker'
import { inputClass } from './program-classes'
import { ProgramField } from './ProgramField'

const num = (value: string) => (value.trim() === '' ? null : Number(value))
const label = (fa: boolean, f: string, e: string) => (fa ? f : e)

/** WORKOUT editor: days, rest days and exercises picked from the backend exercise catalogue. */
export default function WorkoutEditor({ token, fa, section, issues, onChange }: {
  token: string
  fa: boolean
  section: ProgramDraftWorkoutSection
  issues: ProgramIssue[]
  onChange: (next: ProgramDraftWorkoutSection) => void
}) {
  const [picker, setPicker] = useState<{ day: number; exercise: number | null } | null>(null)
  const days = section.days
  const issue = (path: string) => issueCode(issues, 'workout.' + path)

  const setDays = (next: ProgramDraftWorkoutDay[]) => onChange({ days: next })
  const updateDay = (index: number, patch: Partial<ProgramDraftWorkoutDay>) =>
    setDays(days.map((day, i) => (i === index ? { ...day, ...patch } : day)))
  const updateExercise = (dayIndex: number, index: number, patch: Partial<ProgramDraftExercise>) =>
    updateDay(dayIndex, { exercises: days[dayIndex].exercises.map((ex, i) => (i === index ? { ...ex, ...patch } : ex)) })

  function pick(exerciseId: number, name: string) {
    if (!picker) return
    const target = picker
    setPicker(null)
    if (target.exercise === null) {
      const existing = days[target.day].exercises
      updateDay(target.day, {
        exercises: [...existing, { ...emptyExercise(existing.length + 1), exercise_id: exerciseId, name }],
      })
    } else {
      updateExercise(target.day, target.exercise, { exercise_id: exerciseId, name })
    }
  }

  const rootIssue = issue('days')
  return <div className="space-y-4">
    {rootIssue && <p role="alert" className="rounded-xl bg-danger-surface p-3 text-xs text-danger-fg">{issueText(rootIssue, fa)}</p>}
    {days.length === 0 && <p className="rounded-2xl border border-dashed border-border-default p-4 text-sm text-fg-secondary">
      {label(fa, 'هنوز روز تمرینی اضافه نشده است. با دکمهٔ زیر شروع کنید.', 'No workout day yet. Start with the button below.')}
    </p>}
    {days.map((day, dayIndex) => {
      const dayPrefix = `days[${dayIndex}]`
      return <section key={dayIndex} className="space-y-3 rounded-2xl border border-border-default bg-surface p-4">
        <div className="flex flex-wrap items-end gap-3">
          <ProgramField label={label(fa, 'شماره روز', 'Day number')} issue={issue(`${dayPrefix}.day_number`)} className="w-24">
            <select className={inputClass} value={day.day_number} onChange={event => updateDay(dayIndex, { day_number: Number(event.target.value) })}>
              {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map(number => <option key={number} value={number}>{number.toLocaleString(fa ? 'fa' : 'en')}</option>)}
            </select>
          </ProgramField>
          <ProgramField label={label(fa, 'عنوان روز', 'Day title')} issue={issue(`${dayPrefix}.title`)} className="min-w-40 flex-1">
            <input className={inputClass} value={day.title} maxLength={80} onChange={event => updateDay(dayIndex, { title: event.target.value })} />
          </ProgramField>
          <ProgramField label={label(fa, 'نوع روز', 'Day type')} className="w-36">
            <label className="flex min-h-10 items-center gap-2 text-xs font-bold text-fg">
              <input type="checkbox" checked={day.is_rest_day} onChange={event => updateDay(dayIndex, { is_rest_day: event.target.checked, ...(event.target.checked ? { exercises: [] } : {}) })} />
              {label(fa, 'روز استراحت', 'Rest day')}
            </label>
          </ProgramField>
          <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-danger-fg hover:bg-surface-muted" onClick={() => { setPicker(null); setDays(days.filter((_, i) => i !== dayIndex)) }}>
            {label(fa, 'حذف روز', 'Remove day')}
          </button>
        </div>
        <ProgramField label={label(fa, 'یادداشت روز (اختیاری)', 'Day notes (optional)')} issue={issue(`${dayPrefix}.notes`)}>
          <input className={inputClass} value={day.notes ?? ''} maxLength={400} onChange={event => updateDay(dayIndex, { notes: event.target.value || null })} />
        </ProgramField>
        {issue(`${dayPrefix}.exercises`) && <p role="alert" className="block text-[11px] text-danger-fg">{issueText(issue(`${dayPrefix}.exercises`), fa)}</p>}
        {day.is_rest_day
          ? <p className="text-xs text-fg-muted">{label(fa, 'روز استراحت حرکتی ندارد.', 'A rest day has no exercises.')}</p>
          : <>
              {day.exercises.map((ex, exIndex) => {
                const prefix = `${dayPrefix}.exercises[${exIndex}]`
                const exIssue = (field: string) => issue(`${prefix}.${field}`)
                return <div key={exIndex} className="space-y-3 rounded-xl border border-border-default bg-surface-subtle p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    {ex.exercise_id != null
                      ? <>
                          <p className="min-h-10 flex-1 py-2 text-sm font-bold text-fg">{ex.name} <span className="text-xs font-normal text-fg-muted">#{ex.exercise_id.toLocaleString(fa ? 'fa' : 'en')}</span></p>
                          <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg" onClick={() => setPicker({ day: dayIndex, exercise: exIndex })}>
                            {label(fa, 'تغییر حرکت از کاتالوگ', 'Change from catalogue')}
                          </button>
                        </>
                      : <ProgramField label={label(fa, 'نام حرکت اختصاصی', 'Custom exercise name')} issue={exIssue('name')} className="min-w-40 flex-1">
                          <input className={inputClass} value={ex.name} maxLength={120} onChange={event => updateExercise(dayIndex, exIndex, { name: event.target.value })} />
                        </ProgramField>}
                    {ex.exercise_id == null && <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg" onClick={() => setPicker({ day: dayIndex, exercise: exIndex })}>
                      {label(fa, 'انتخاب از کاتالوگ', 'Pick from catalogue')}
                    </button>}
                    <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-danger-fg" onClick={() => updateDay(dayIndex, { exercises: day.exercises.filter((_, i) => i !== exIndex) })}>
                      {label(fa, 'حذف حرکت', 'Remove exercise')}
                    </button>
                  </div>
                  {exIssue('exercise_id') && <p role="alert" className="text-[11px] text-danger-fg">{issueText(exIssue('exercise_id'), fa)}</p>}
                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    <ProgramField label={label(fa, 'ست', 'Sets')} issue={exIssue('sets')}>
                      <input className={inputClass} type="number" min={1} max={20} value={ex.sets} onChange={event => updateExercise(dayIndex, exIndex, { sets: Number(event.target.value) })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'تکرار از', 'Reps min')} issue={exIssue('reps_min')}>
                      <input className={inputClass} type="number" min={1} max={100} value={ex.reps_min ?? ''} onChange={event => updateExercise(dayIndex, exIndex, { reps_min: num(event.target.value) })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'تکرار تا', 'Reps max')} issue={exIssue('reps_max')}>
                      <input className={inputClass} type="number" min={1} max={100} value={ex.reps_max ?? ''} onChange={event => updateExercise(dayIndex, exIndex, { reps_max: num(event.target.value) })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'مدت (ثانیه)', 'Duration (seconds)')} issue={exIssue('duration_seconds')} hint={label(fa, 'اگر تکرار ندارید', 'When there is no rep range')}>
                      <input className={inputClass} type="number" min={1} max={3600} value={ex.duration_seconds ?? ''} onChange={event => updateExercise(dayIndex, exIndex, { duration_seconds: num(event.target.value) })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'استراحت (ثانیه)', 'Rest (seconds)')} issue={exIssue('rest_seconds')}>
                      <input className={inputClass} type="number" min={0} max={600} value={ex.rest_seconds} onChange={event => updateExercise(dayIndex, exIndex, { rest_seconds: Number(event.target.value) })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'شدت RPE (اختیاری)', 'RPE (optional)')} issue={exIssue('rpe')}>
                      <input className={inputClass} type="number" min={1} max={10} step={0.5} value={ex.rpe ?? ''} onChange={event => updateExercise(dayIndex, exIndex, { rpe: num(event.target.value) })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'تمپو (اختیاری)', 'Tempo (optional)')} issue={exIssue('tempo')}>
                      <input className={inputClass} value={ex.tempo ?? ''} maxLength={12} onChange={event => updateExercise(dayIndex, exIndex, { tempo: event.target.value || null })} />
                    </ProgramField>
                    <ProgramField label={label(fa, 'یادداشت (اختیاری)', 'Notes (optional)')} issue={exIssue('notes')}>
                      <input className={inputClass} value={ex.notes ?? ''} maxLength={300} onChange={event => updateExercise(dayIndex, exIndex, { notes: event.target.value || null })} />
                    </ProgramField>
                  </div>
                  {picker?.day === dayIndex && picker.exercise === exIndex && <CatalogPicker<ExerciseCatalogItem>
                    fa={fa}
                    label={label(fa, 'انتخاب حرکت از کاتالوگ', 'Pick an exercise from the catalogue')}
                    placeholder={label(fa, 'نام حرکت…', 'Exercise name…')}
                    title={item => (fa ? item.name_fa || item.name : item.name)}
                    load={(q, page) => programService.exercises(token, { q: q || undefined, page, size: 10 })}
                    onSelect={item => pick(item.id, item.name)}
                  />}
                </div>
              })}
              {picker?.day === dayIndex && picker.exercise === null && <CatalogPicker<ExerciseCatalogItem>
                fa={fa}
                label={label(fa, 'انتخاب حرکت از کاتالوگ', 'Pick an exercise from the catalogue')}
                placeholder={label(fa, 'نام حرکت…', 'Exercise name…')}
                title={item => (fa ? item.name_fa || item.name : item.name)}
                load={(q, page) => programService.exercises(token, { q: q || undefined, page, size: 10 })}
                onSelect={item => pick(item.id, item.name)}
              />}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={day.exercises.length >= 60} className="min-h-10 rounded-xl bg-brand px-4 text-xs font-bold text-on-brand disabled:opacity-60"
                  onClick={() => setPicker({ day: dayIndex, exercise: null })}>
                  {label(fa, 'افزودن حرکت از کاتالوگ', 'Add exercise from catalogue')}
                </button>
                <button type="button" disabled={day.exercises.length >= 60} className="min-h-10 rounded-xl border border-border-default px-4 text-xs font-bold text-fg disabled:opacity-60"
                  onClick={() => updateDay(dayIndex, { exercises: [...day.exercises, emptyExercise(day.exercises.length + 1)] })}>
                  {label(fa, 'افزودن حرکت اختصاصی', 'Add custom exercise')}
                </button>
              </div>
            </>}
        {issuesUnder(issues, `workout.${dayPrefix}`).length > 0 && <p className="text-[11px] text-fg-muted">{label(fa, 'این روز خطا دارد؛ پیام‌ها کنار هر فیلد نمایش داده شده‌اند.', 'This day has errors; messages are shown next to each field.')}</p>}
      </section>
    })}
    <button type="button" disabled={days.length >= MAX_DAYS} className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-60"
      onClick={() => setDays([...days, emptyWorkoutDay(nextDayNumber(days), fa)])}>
      {label(fa, 'افزودن روز تمرین', 'Add workout day')}
    </button>
  </div>
}
