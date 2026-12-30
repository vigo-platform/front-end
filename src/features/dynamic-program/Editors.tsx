import { useContext, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, FilterSelect } from '../../shared/components/ui'
import { isPersianLanguage } from '../../shared/utils/language'
import { toPersianDigits } from '../../shared/utils/date'
import { catalogName, foodUnits, frequencies, mealTypes, move, moveDay, nextDay, ordered, programNumber, sortDays, remove, replace, supplementUnits, timings } from './model'
import CatalogPicker from './CatalogPicker'
import type { DraftDocument, WorkoutDay, WorkoutExercise, Meal, MealItem, NutritionDay, SupplementItem, CatalogKind, CatalogItem } from './types'

import { IssueContext } from './issue-context'
import { editorKey } from './editor-identity'
import { focusAddedRow, removeEditorRow } from './editor-focus'
interface FieldControl {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}
function Field({ label, path, required = false, hint, children }: { label: string; path: string; required?: boolean; hint?: string; children: (props: FieldControl) => ReactNode }) {
  const { t } = useTranslation()
  const id = useId()
  const issues = useContext(IssueContext).filter(i => i.path === path)
  const describedBy = [hint && id + '-hint', issues.length && id + '-errors'].filter(Boolean).join(' ')
  return <div className="cw-field dp-field" data-issue-path={path} data-invalid={!!issues.length}>
    <label htmlFor={id}>{t('dynamicProgram.' + label)}{required && <span aria-hidden="true" className="dp-required"> *</span>}</label>
    {children({ id, 'aria-invalid': issues.length ? true : undefined, 'aria-describedby': describedBy || undefined })}
    {hint && <small id={id + '-hint'}>{t('dynamicProgram.' + hint)}</small>}
    {issues.length > 0 && <div id={id + '-errors'}>{issues.map((i, index) => <small className="cw-field-error" key={index}>{t('dynamicProgram.' + i.code, { defaultValue: t('dynamicProgram.unknownIssue') })}</small>)}</div>}
  </div>
}
function TextField({ label, path, value, onChange, max = 120, multiline = false, required = false }: { label: string; path: string; value?: string | null; onChange: (value: string) => void; max?: number; multiline?: boolean; required?: boolean }) {
  return <Field label={label} path={path} required={required}>{props => multiline
    ? <textarea {...props} dir="auto" required={required} rows={2} maxLength={max} value={value ?? ''} onChange={e => onChange(e.target.value)}/>
    : <input {...props} dir="auto" required={required} type="text" maxLength={max} value={value ?? ''} onChange={e => onChange(e.target.value)}/>}</Field>
}
function NumberField({ label, path, value, onChange, min, max, step = 1, required = false, hint }: { label: string; path: string; value?: number | null; onChange: (value: number | null) => void; min: number; max: number; step?: number; required?: boolean; hint?: string }) {
  return <Field label={label} path={path} required={required} hint={hint}>{props => <input {...props} required={required} type="number" dir="ltr" inputMode={step < 1 ? 'decimal' : 'numeric'} min={min} max={max} step={step} value={value ?? ''} onChange={e => onChange(e.target.value === '' || !Number.isFinite(e.target.valueAsNumber) ? null : e.target.valueAsNumber)}/>}</Field>
}
function Choice({ label, path, value, options, onChange, disabled }: { label: string; path: string; value: string; options: string[]; onChange: (value: string) => void; disabled: boolean }) {
  const { t } = useTranslation()
  return <Field label={label} path={path} required>{props => <FilterSelect {...props} label={t('dynamicProgram.' + label)} disabled={disabled} value={value} onChange={onChange} options={options.map(value => ({ value, label: t('dynamicProgram.' + value) }))}/>}</Field>
}
function MealTime({ path, value, disabled, onChange }: { path: string; value?: string | null; disabled: boolean; onChange: (value: string) => void }) {
  const { t, i18n } = useTranslation()
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? '')
  const [hour, minute] = valid ? value!.split(':') : ['', '']
  const choices = (count: number) => Array.from({ length: count }, (_, number) => {
    const value = String(number).padStart(2, '0')
    return { value, label: isPersianLanguage(i18n) ? toPersianDigits(value) : value }
  })
  return <Field label="time" path={path}>{props => <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
    <FilterSelect compact {...props} label={t('dynamicProgram.timeHour')} disabled={disabled} value={hour}
      options={[{ value: '', label: t('dynamicProgram.timeUnset') }, ...choices(24)]}
      onChange={next => onChange(next ? next + ':' + (minute || '00') : '')}/>
    <span aria-hidden="true" className="text-fg-muted">:</span>
    <FilterSelect compact aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']} label={t('dynamicProgram.timeMinute')} disabled={disabled || !hour} value={minute}
      options={choices(60)} onChange={next => onChange(hour + ':' + next)}/>
  </div>}</Field>
}
/** A stale catalog reference is actionable without throwing away the coach's sets/dose/notes. */
function CatalogReferenceIssue({ path, token, kind, disabled, onPick }: { path: string; token: string; kind: CatalogKind; disabled: boolean; onPick: (item: CatalogItem | null) => void | string }) {
  const { t } = useTranslation()
  const issues = useContext(IssueContext).filter(i => i.path === path)
  if (!issues.length) return null
  return <div className="vg-inset vg-stack dp-catalog-issue" data-issue-path={path} tabIndex={-1}>
    {issues.map((issue, index) => <small className="cw-field-error" key={index}>{t('dynamicProgram.' + issue.code,{defaultValue:t('dynamicProgram.unknownIssue')})}</small>)}
    <CatalogPicker token={token} kind={kind} label={t('dynamicProgram.replaceCatalogItem')} disabled={disabled} onPick={onPick}/>
  </div>
}
function ItemActions({ label, index, total, onMove, onRemove, confirmRemove }: { label: string; index: number; total: number; onMove: (step: number) => void; onRemove: () => void; confirmRemove?: string }) {
  const { t } = useTranslation()
  const controls = useRef<HTMLDivElement>(null)
  function shift(step: number) {
    const opener = document.activeElement
    const focusedHere = opener instanceof HTMLElement && !!controls.current?.contains(opener)
    onMove(step)
    requestAnimationFrame(() => {
      if (!focusedHere || !controls.current?.isConnected || !opener.matches(':disabled')) return
      if (document.activeElement === opener || document.activeElement === document.body) controls.current.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
    })
  }
  return <div className="dp-item-actions" role="group" aria-label={label} ref={controls}>
    <Button size="sm" variant="ghost" aria-label={t('dynamicProgram.moveUp')} title={t('dynamicProgram.moveUp')} disabled={index === 0} onClick={() => shift(-1)}>↑</Button>
    <Button size="sm" variant="ghost" aria-label={t('dynamicProgram.moveDown')} title={t('dynamicProgram.moveDown')} disabled={index === total - 1} onClick={() => shift(1)}>↓</Button>
    <Button data-row-remove size="sm" variant="danger" onClick={event => { if (!confirmRemove || window.confirm(confirmRemove)) removeEditorRow(event.currentTarget, onRemove) }}>{t('dynamicProgram.remove')}</Button>
  </div>
}
/** Native disclosures keep form fields mounted, including local catalog and input state.
 * The initial open state is stable across reorders; the user (or issue focus) can open a row. */
function EditorDisclosure({ children, label, initialOpen = false, hint }: { children: ReactNode; label: string; initialOpen?: boolean; hint?: string }) {
  const [startOpen] = useState(initialOpen)
  return <details className="dp-editor-disclosure" data-editor-disclosure open={startOpen}>
    <summary><span>{label}{hint && <small>{hint}</small>}</span><span className="dp-chevron" aria-hidden="true"/></summary>
    <div className="dp-disclosure-content vg-stack">{children}</div>
  </details>
}

function DayPanel({ path, title, label, count, initialOpen, group, children }: { path: string; title: string; label: string; count: string; initialOpen: boolean; group: string; children: ReactNode }) {
  const { t } = useTranslation()
  const [startOpen] = useState(initialOpen)
  const issues = useContext(IssueContext).some(issue => issue.path === path || issue.path.startsWith(path + '.'))
  return <details className="dp-day dp-day-panel" data-editor-row data-editor-disclosure data-issue-path={path} name={group} open={startOpen} tabIndex={-1}>
    <summary className="dp-day-summary">
      <span className="dp-day-number">{label}</span>
      <span className="dp-day-summary-text">{title && title !== label && <b dir="auto">{title}</b>}<small>{count}</small></span>
      {issues && <span className="dp-day-error">{t('dynamicProgram.needsReview')}</span>}
      <span className="dp-chevron" aria-hidden="true"/>
    </summary>
    {children}
  </details>
}

function EditorEmpty({ title, hint }: { title: string; hint: string }) {
  return <div className="dp-editor-empty dp-days-full"><b>{title}</b><p>{hint}</p></div>
}

type EditorProps<T> = { token: string; section: T | null; onChange: (value: T) => void; disabled: boolean }

export function WorkoutEditor({ token, section, onChange, disabled }: EditorProps<NonNullable<DraftDocument['workout']>>) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const days = section?.days ?? []
  const dayGroup = useId()
  const setDays = (value: WorkoutDay[]) => onChange({ days: sortDays(value) })
  const number = nextDay(days)
  return <div className="dp-editor-days dp-day-list">
    {days.map((day, di) => {
      const path = `workout.days[${di}]`
      const update = (patch: Partial<WorkoutDay>) => setDays(replace(days, di, { ...day, ...patch }))
      const exercises = (value: WorkoutExercise[]) => update({ exercises: ordered(value) })
      return <DayPanel key={editorKey(day, di)} path={path} label={t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })} title={day.title} count={day.is_rest_day ? t('dynamicProgram.restDay') : t('dynamicProgram.exerciseCount', { count: day.exercises.length, number: programNumber(day.exercises.length, fa) })} group={dayGroup} initialOpen={di === 0}>
        <div className="vg-line dp-day-controls"><h3>{t('dynamicProgram.dayDetails')}</h3><ItemActions label={t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })} index={di} total={days.length} onMove={step => setDays(moveDay(days, di, step))} onRemove={() => setDays(remove(days, di))} confirmRemove={day.exercises.length ? t('dynamicProgram.confirmRemoveDay') : undefined}/></div>
        <TextField required label="dayTitle" path={path + '.title'} value={day.title} max={80} onChange={title => update({ title })}/>
        <label className="vg-choice" data-issue-path={path + '.is_rest_day'}><input type="checkbox" checked={day.is_rest_day} onChange={e => { if (!e.target.checked || !day.exercises.length || window.confirm(t('dynamicProgram.removeRest'))) update({ is_rest_day: e.target.checked, exercises: e.target.checked ? [] : day.exercises }) }}/>{t('dynamicProgram.restDay')}</label>
        <EditorDisclosure label={t('dynamicProgram.notes')} initialOpen={!!day.notes}><TextField label="notes" path={path + '.notes'} value={day.notes} max={400} multiline onChange={notes => update({ notes })}/></EditorDisclosure>
        {!day.is_rest_day && <>
          <div className="dp-editor-group-heading"><h3>{t('dynamicProgram.exercises')}</h3><small>{t('dynamicProgram.exerciseCount', { count: day.exercises.length, number: programNumber(day.exercises.length, fa) })}</small></div>
          {day.exercises.map((ex, ei) => {
            const ep = path + `.exercises[${ei}]`
            const patch = (change: Partial<WorkoutExercise>) => exercises(replace(day.exercises, ei, { ...ex, ...change }))
            return <article className="dp-item vg-stack" key={editorKey(ex, ei)} data-editor-row data-issue-path={ep} tabIndex={-1}>
              <div className="vg-line dp-editor-row-heading"><div className="dp-row-name"><span>{programNumber(ei + 1, fa)}</span><b dir="auto">{ex.name || t('dynamicProgram.customLabel')}</b></div><ItemActions label={t('dynamicProgram.exerciseNumber', { number: programNumber(ei + 1, fa) })} index={ei} total={day.exercises.length} onMove={step => exercises(move(day.exercises, ei, step))} onRemove={() => exercises(remove(day.exercises, ei))}/></div>
              <CatalogReferenceIssue path={ep + '.exercise_id'} token={token} kind="exercises" disabled={disabled} onPick={item => { patch({ exercise_id: item?.id ?? null, name: item ? catalogName(item, fa) : '' }); return ep + (item ? '.sets' : '.name') }}/>
              {ex.exercise_id === null && <TextField required label="name" path={ep + '.name'} value={ex.name} onChange={name => patch({ name })}/>}
              <div className="dp-fields dp-main-fields">
                <NumberField required label="sets" path={ep + '.sets'} value={ex.sets} min={1} max={20} onChange={sets => patch({ sets })}/>
                <NumberField label="repsMin" path={ep + '.reps_min'} value={ex.reps_min} min={1} max={100} onChange={reps_min => patch({ reps_min })}/>
                <NumberField label="repsMax" path={ep + '.reps_max'} value={ex.reps_max} min={1} max={100} onChange={reps_max => patch({ reps_max })}/>
                <NumberField hint="repsOrDuration" label="duration" path={ep + '.duration_seconds'} value={ex.duration_seconds} min={1} max={3600} onChange={duration_seconds => patch({ duration_seconds })}/>
                <NumberField label="rest" path={ep + '.rest_seconds'} value={ex.rest_seconds} min={0} max={600} onChange={rest_seconds => patch({ rest_seconds })}/>
              </div>
              <EditorDisclosure label={t('dynamicProgram.extraExerciseDetails')} initialOpen={ex.rpe != null || !!ex.tempo || !!ex.notes}>
                <div className="dp-fields">
                  <NumberField label="rpe" path={ep + '.rpe'} value={ex.rpe} min={1} max={10} step={0.5} onChange={rpe => patch({ rpe })}/>
                  <TextField label="tempo" path={ep + '.tempo'} value={ex.tempo} max={12} onChange={tempo => patch({ tempo })}/>
                </div>
                <TextField label="notes" path={ep + '.notes'} value={ex.notes} max={300} multiline onChange={notes => patch({ notes })}/>
              </EditorDisclosure>
            </article>
          })}
          <CatalogPicker token={token} kind="exercises" label={t('dynamicProgram.addExercise')} disabled={disabled || day.exercises.length >= 60} onPick={item => { exercises([...day.exercises, { position: day.exercises.length + 1, exercise_id: item?.id ?? null, name: item ? catalogName(item, fa) : '', sets: null, rest_seconds: 60 }]); return path + `.exercises[${day.exercises.length}]` + (item ? '.sets' : '.name') }}/>
        </>}
      </DayPanel>
    })}
    {!days.length && <EditorEmpty title={t('dynamicProgram.emptyWorkout')} hint={t('dynamicProgram.emptyWorkoutHint')}/>}
    <Button className="dp-days-full dp-add-day" data-row-add variant="outline" disabled={disabled || number === undefined} onClick={event => {
      if (number === undefined) return
      const next = sortDays([...days, { day_number: number, title: t('dynamicProgram.day', { number: programNumber(number, fa) }), is_rest_day: false, exercises: [] }])
      setDays(next)
      focusAddedRow(event.currentTarget, `workout.days[${next.findIndex(day => day.day_number === number)}].title`)
    }}>+ {t('dynamicProgram.addDay')}</Button>
  </div>
}

function MealEditor({ meal, path, index, total, token, disabled, onChange, onMove, onRemove }: { meal: Meal; path: string; index: number; total: number; token: string; disabled: boolean; onChange: (meal: Meal) => void; onMove: (step: number) => void; onRemove: () => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const patch = (value: Partial<Meal>) => onChange({ ...meal, ...value })
  const items = (value: MealItem[]) => patch({ items: ordered(value) })
  return <article className="dp-item vg-stack" data-editor-row data-issue-path={path} tabIndex={-1}>
    <div className="vg-line dp-editor-row-heading"><div className="dp-row-name"><span>{programNumber(index + 1, fa)}</span><b dir="auto">{meal.title || t('dynamicProgram.meal', { number: programNumber(index + 1, fa) })}</b></div><ItemActions label={t('dynamicProgram.meal', { number: programNumber(index + 1, fa) })} index={index} total={total} onMove={onMove} onRemove={onRemove} confirmRemove={meal.items.length ? t('dynamicProgram.confirmRemoveMeal') : undefined}/></div>
    <EditorDisclosure label={t('dynamicProgram.mealDetails')} hint={t('dynamicProgram.foodCount', { count: meal.items.length, number: programNumber(meal.items.length, fa) })} initialOpen>
    <div className="dp-fields dp-meal-fields">
      <TextField required label="mealTitle" path={path + '.title'} max={80} value={meal.title} onChange={title => patch({ title })}/>
      <Choice disabled={disabled} label="mealType" path={path + '.meal_type'} value={meal.meal_type} options={mealTypes} onChange={meal_type => patch({ meal_type })}/>
      <MealTime disabled={disabled} path={path + '.time_hint'} value={meal.time_hint} onChange={time_hint => patch({ time_hint })}/>
    </div>
    <EditorDisclosure label={t('dynamicProgram.notes')} initialOpen={!!meal.notes}><TextField label="notes" path={path + '.notes'} max={400} value={meal.notes} multiline onChange={notes => patch({ notes })}/></EditorDisclosure>
    <div className="dp-editor-group-heading"><h4>{t('dynamicProgram.foods')}</h4><small>{t('dynamicProgram.foodCount', { count: meal.items.length, number: programNumber(meal.items.length, fa) })}</small></div>
    {meal.items.map((item, ii) => {
      const ip = path + `.items[${ii}]`
      const update = (value: Partial<MealItem>) => items(replace(meal.items, ii, { ...item, ...value }))
      return <div className="dp-subitem vg-stack" key={editorKey(item, ii)} data-editor-row data-issue-path={ip} tabIndex={-1}>
        <div className="vg-line dp-editor-row-heading"><div className="dp-row-name"><span>{programNumber(ii + 1, fa)}</span><b dir="auto">{item.name || t('dynamicProgram.customLabel')}</b></div><ItemActions label={t('dynamicProgram.foodNumber', { number: programNumber(ii + 1, fa) })} index={ii} total={meal.items.length} onMove={step => items(move(meal.items, ii, step))} onRemove={() => items(remove(meal.items, ii))}/></div>
        <CatalogReferenceIssue path={ip + '.food_id'} token={token} kind="foods" disabled={disabled} onPick={choice => { update({ food_id: choice?.id ?? null, name: choice ? catalogName(choice, fa) : '' }); return ip + (choice ? '.amount' : '.name') }}/>
        {item.food_id === null && <TextField required label="name" path={ip + '.name'} value={item.name} onChange={name => update({ name })}/>}
        <div className="dp-fields dp-paired-fields"><NumberField required label="amount" path={ip + '.amount'} value={item.amount} min={0.01} max={5000} step={0.01} onChange={amount => update({ amount })}/><Choice disabled={disabled} label="unit" path={ip + '.unit'} options={foodUnits} value={item.unit} onChange={unit => update({ unit })}/></div>
        <EditorDisclosure label={t('dynamicProgram.notes')} initialOpen={!!item.note}><TextField label="notes" path={ip + '.note'} max={200} value={item.note} onChange={note => update({ note })}/></EditorDisclosure>
      </div>
    })}
    <CatalogPicker token={token} kind="foods" label={t('dynamicProgram.addFood')} disabled={disabled || meal.items.length >= 50} onPick={item => { items([...meal.items, { position: meal.items.length + 1, food_id: item?.id ?? null, name: item ? catalogName(item, fa) : '', amount: null, unit: item ? 'SERVING' : 'GRAM' }]); return path + `.items[${meal.items.length}]` + (item ? '.amount' : '.name') }}/>
    </EditorDisclosure>
  </article>
}

export function NutritionEditor({ token, section, onChange, disabled }: EditorProps<NonNullable<DraftDocument['nutrition']>>) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const days = section?.days ?? []
  const dayGroup = useId()
  const setDays = (value: NutritionDay[]) => onChange({ days: sortDays(value) })
  const number = nextDay(days)
  return <div className="dp-editor-days dp-day-list">
    {days.map((day, di) => {
      const path = `nutrition.days[${di}]`
      const update = (patch: Partial<NutritionDay>) => setDays(replace(days, di, { ...day, ...patch }))
      const meals = (value: Meal[]) => update({ meals: ordered(value) })
      return <DayPanel key={editorKey(day, di)} path={path} label={t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })} title={day.title} count={t('dynamicProgram.mealCount', { count: day.meals.length, number: programNumber(day.meals.length, fa) })} group={dayGroup} initialOpen={di === 0}>
        <div className="vg-line dp-day-controls"><h3>{t('dynamicProgram.dayDetails')}</h3><ItemActions label={t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })} index={di} total={days.length} onMove={step => setDays(moveDay(days, di, step))} onRemove={() => setDays(remove(days, di))} confirmRemove={day.meals.length ? t('dynamicProgram.confirmRemoveDay') : undefined}/></div>
        <TextField required label="dayTitle" path={path + '.title'} value={day.title} max={80} onChange={title => update({ title })}/>
        <EditorDisclosure label={t('dynamicProgram.notes')} initialOpen={!!day.notes}><TextField label="notes" path={path + '.notes'} value={day.notes} multiline max={400} onChange={notes => update({ notes })}/></EditorDisclosure>
        <div className="dp-editor-group-heading"><h3>{t('dynamicProgram.meals')}</h3><small>{t('dynamicProgram.mealCount', { count: day.meals.length, number: programNumber(day.meals.length, fa) })}</small></div>
        {day.meals.map((meal, mi) => <MealEditor key={editorKey(meal, mi)} meal={meal} path={path + `.meals[${mi}]`} index={mi} total={day.meals.length} token={token} disabled={disabled} onChange={value => meals(replace(day.meals, mi, value))} onMove={step => meals(move(day.meals, mi, step))} onRemove={() => meals(remove(day.meals, mi))}/>)}
        <Button data-row-add variant="outline" disabled={disabled || day.meals.length >= 15} onClick={event => {
          meals([...day.meals, { position: day.meals.length + 1, meal_type: 'BREAKFAST', title: t('dynamicProgram.meal', { number: programNumber(day.meals.length + 1, fa) }), items: [] }])
          focusAddedRow(event.currentTarget, path + `.meals[${day.meals.length}].title`)
        }}>+ {t('dynamicProgram.addMeal')}</Button>
      </DayPanel>
    })}
    {!days.length && <EditorEmpty title={t('dynamicProgram.emptyNutrition')} hint={t('dynamicProgram.emptyNutritionHint')}/>}
    <Button className="dp-days-full dp-add-day" data-row-add variant="outline" disabled={disabled || number === undefined} onClick={event => {
      if (number === undefined) return
      const next = sortDays([...days, { day_number: number, title: t('dynamicProgram.day', { number: programNumber(number, fa) }), meals: [] }])
      setDays(next)
      focusAddedRow(event.currentTarget, `nutrition.days[${next.findIndex(day => day.day_number === number)}].title`)
    }}>+ {t('dynamicProgram.addDay')}</Button>
  </div>
}

export function SupplementEditor({ token, section, onChange, disabled }: EditorProps<NonNullable<DraftDocument['supplement']>>) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const entries = section?.items ?? []
  const items = (value: SupplementItem[]) => onChange({ items: ordered(value) })
  return <div className="vg-stack">
    {entries.map((item, index) => {
      const path = `supplement.items[${index}]`
      const update = (patch: Partial<SupplementItem>) => items(replace(entries, index, { ...item, ...patch }))
      return <article className="dp-item dp-supplement-card vg-stack" key={editorKey(item, index)} data-editor-row data-issue-path={path} tabIndex={-1}>
        <div className="vg-line dp-editor-row-heading"><div className="dp-row-name"><span>{programNumber(index + 1, fa)}</span><b dir="auto">{item.name || t('dynamicProgram.customLabel')}</b></div><ItemActions label={t('dynamicProgram.supplementNumber', { number: programNumber(index + 1, fa) })} index={index} total={entries.length} onMove={step => items(move(entries, index, step))} onRemove={() => items(remove(entries, index))}/></div>
        <CatalogReferenceIssue path={path + '.supplement_id'} token={token} kind="supplements" disabled={disabled} onPick={choice => { update({ supplement_id: choice?.id ?? null, name: choice ? catalogName(choice, fa) : '' }); return path + (choice ? '.dose' : '.name') }}/>
        {item.supplement_id === null && <TextField required label="name" path={path + '.name'} value={item.name} onChange={name => update({ name })}/>}
        <div className="dp-editor-group-heading"><h3>{t('dynamicProgram.doseDetails')}</h3></div>
        <div className="dp-fields dp-paired-fields">
          <NumberField required label="dose" path={path + '.dose'} value={item.dose} min={0.01} max={10000} step={0.01} onChange={dose => update({ dose })}/>
          <Choice disabled={disabled} label="unit" path={path + '.unit'} value={item.unit} options={supplementUnits} onChange={unit => update({ unit })}/>
        </div>
        <div className="dp-editor-group-heading"><h3>{t('dynamicProgram.scheduleDetails')}</h3></div>
        <div className="dp-fields dp-paired-fields">
          <Choice disabled={disabled} label="timing" path={path + '.timing'} value={item.timing} options={timings} onChange={timing => update({ timing })}/>
          <Choice disabled={disabled} label="frequency" path={path + '.frequency'} value={item.frequency} options={frequencies} onChange={frequency => update({ frequency })}/>
        </div>
        <EditorDisclosure label={t('dynamicProgram.notes')} initialOpen={!!item.notes}><TextField label="notes" path={path + '.notes'} max={400} value={item.notes} multiline onChange={notes => update({ notes })}/></EditorDisclosure>
      </article>
    })}
    {!entries.length && <EditorEmpty title={t('dynamicProgram.emptySupplement')} hint={t('dynamicProgram.emptySupplementHint')}/>}
    <CatalogPicker token={token} kind="supplements" label={t('dynamicProgram.addSupplement')} disabled={disabled || entries.length >= 50} onPick={item => { items([...entries, { position: entries.length + 1, supplement_id: item?.id ?? null, name: item ? catalogName(item, fa) : '', dose: null, unit: item?.default_unit ?? 'GRAM', timing: 'ANYTIME', frequency: 'DAILY' }]); return `supplement.items[${entries.length}]` + (item ? '.dose' : '.name') }}/>
  </div>
}
