import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { isPersianLanguage } from '../../shared/utils/language'
import { catalogName, programNumber } from './model'
import type { DraftSummary, Macros, ProgramSnapshot, SnapshotNutrition, SnapshotSection, SnapshotSupplement, SnapshotWorkout } from './types'
import '../coaches/components/programs.css'
import './dynamic-program.css'
import { ProgramSections, ReaderDays } from './ProgramNavigation'
import './program-reader.css'

export function StatGrid({ stats }: { stats: [string, number | string | null | undefined][] }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  return <dl className="dp-stats">{stats.map(([label, value]) => <div key={label}><dt>{t('dynamicProgram.' + label)}</dt><dd>{typeof value === 'number' ? programNumber(value, fa) : typeof value === 'string' && (label === 'reps' || label === 'tempo') ? <bdi dir="ltr">{value}</bdi> : value ?? '—'}</dd></div>)}</dl>
}
export function MacroGrid({ macros }: { macros: Macros }) {
  return <StatGrid stats={ [['kcal', macros.kcal], ['protein', macros.protein_g], ['carbs', macros.carb_g], ['fat', macros.fat_g]] }/>
}
function UnknownMacros({ count }: { count: number }) {
  const { t, i18n } = useTranslation()
  return count > 0 ? <p className="dp-unknown">{t('dynamicProgram.unknown', { number: count.toLocaleString(isPersianLanguage(i18n) ? 'fa-IR' : 'en-US') })}</p> : null
}
export function DraftSummaryView({ summary }: { summary: DraftSummary }) {
  const { t } = useTranslation()
  return <div className="vg-stack">
    <h3 className="font-bold">{t('dynamicProgram.summary')}</h3>
    {summary.workout && <StatGrid stats={ [['trainingDays', summary.workout.training_days], ['restDays', summary.workout.rest_days], ['exercises', summary.workout.total_exercises], ['totalSets', summary.workout.total_sets]] }/>}
    {summary.nutrition && <><StatGrid stats={ [['days', summary.nutrition.days], ['meals', summary.nutrition.meals]] }/><small>{t('dynamicProgram.dailyAverage')}</small><MacroGrid macros={summary.nutrition.daily_average}/><UnknownMacros count={summary.nutrition.unknown_items}/></>}
    {summary.supplement && <StatGrid stats={ [['items', summary.supplement.count]] }/>}
  </div>
}
function Notes({ children }: { children?: ReactNode }) { return children ? <p dir="auto" className="dp-notes">{children}</p> : null }

export function SnapshotWorkoutView({ section }: { section: SnapshotWorkout }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  return <div className="dp-reader vg-stack">
    <StatGrid stats={ [['trainingDays', section.summary.training_days], ['restDays', section.summary.rest_days], ['exercises', section.summary.total_exercises], ['totalSets', section.summary.total_sets]] }/>
    <ReaderDays days={section.days}>{day => <section key={day.day_number} className="dp-reader-day vg-stack">
      <div className="vg-line"><h3>{t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })}{day.title !== t('dynamicProgram.day', { number: programNumber(day.day_number, fa) }) && <> · <bdi>{day.title}</bdi></>}</h3>{day.is_rest_day && <span className="vg-status">{t('dynamicProgram.restDay')}</span>}</div>
      <Notes>{day.notes}</Notes>
      {day.exercises.map(ex => {
        const details: { label: string; value: string | number }[] = [
          ...(ex.sets != null ? [{ label: 'sets', value: programNumber(ex.sets, fa) }] : []),
          ...(ex.reps_min != null ? [{ label: 'reps', value: ex.reps_max != null && ex.reps_max !== ex.reps_min ? `${programNumber(ex.reps_min, fa)}–${programNumber(ex.reps_max, fa)}` : programNumber(ex.reps_min, fa) }] : []),
          ...(ex.duration_seconds != null ? [{ label: 'duration', value: programNumber(ex.duration_seconds, fa) }] : []),
          ...(ex.rest_seconds != null ? [{ label: 'rest', value: programNumber(ex.rest_seconds, fa) }] : []),
          ...(ex.tempo ? [{ label: 'tempo', value: ex.tempo }] : []),
          ...(ex.rpe != null ? [{ label: 'rpe', value: programNumber(ex.rpe, fa) }] : []),
        ]
        return <article className="dp-reader-item dp-exercise-reader" key={ex.position}>
          <div className="dp-exercise-heading">
            <span className="dp-read-index">{programNumber(ex.position,fa)}</span>
            <b dir="auto">{ex.exercise ? catalogName(ex.exercise, fa) : ex.name}</b>
            {!!details.length && <dl className="dp-exercise-meta">{details.map(({ label, value }) => <div key={label}><dt>{t('dynamicProgram.' + label)}</dt><dd>{(label === 'reps' || label === 'tempo') ? <bdi dir="ltr">{value}</bdi> : value}</dd></div>)}</dl>}
          </div>
          <Notes>{ex.notes}</Notes>
        </article>
      })}
    </section>}</ReaderDays>
  </div>
}
export function SnapshotNutritionView({ section }: { section: SnapshotNutrition }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  return <div className="dp-reader vg-stack">
    <StatGrid stats={ [['days', section.summary.days], ['meals', section.summary.meals]] }/><UnknownMacros count={section.summary.unknown_items}/>
    <ReaderDays days={section.days}>{day => <section key={day.day_number} className="dp-reader-day vg-stack">
      <h3>{t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })}{day.title !== t('dynamicProgram.day', { number: programNumber(day.day_number, fa) }) && <> · <bdi>{day.title}</bdi></>}</h3><Notes>{day.notes}</Notes>
      <div className="dp-day-totals"><small>{t('dynamicProgram.knownTotals')}</small><MacroGrid macros={day.totals}/><UnknownMacros count={day.totals.unknown_items}/></div>
      {day.meals.map(meal => <article className="dp-reader-item dp-read-meal vg-stack" key={meal.position}>
        <div className="vg-line"><b dir="auto">{meal.title}</b><small>{t('dynamicProgram.' + meal.meal_type)} {meal.time_hint && <bdi>{meal.time_hint}</bdi>}</small></div>
        <Notes>{meal.notes}</Notes>
        {meal.items.map(item => <div className="dp-reader-food" key={item.position}>
          <div className="vg-line"><b dir="auto">{item.food ? catalogName(item.food, fa) : item.name}</b><small>{item.amount == null ? '—' : programNumber(item.amount, fa)} {t('dynamicProgram.' + item.unit)}</small></div>
          <MacroGrid macros={item}/><Notes>{item.note}</Notes>
        </div>)}
        <div className="dp-meal-totals"><small>{t('dynamicProgram.knownTotals')}</small><MacroGrid macros={meal.totals}/><UnknownMacros count={meal.totals.unknown_items}/></div>
      </article>)}
    </section>}</ReaderDays>
  </div>
}
export function SnapshotSupplementView({ section }: { section: SnapshotSupplement }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  return <div className="dp-reader vg-stack">
    <StatGrid stats={ [['items', section.summary.count]] }/>
    {section.items.map(item => <article className="dp-reader-item dp-read-supplement" key={item.position}>
      <b dir="auto">{item.supplement ? catalogName(item.supplement, fa) : item.name}</b>
      <StatGrid stats={ [['dose', (item.dose == null ? '—' : programNumber(item.dose, fa)) + ' ' + t('dynamicProgram.' + item.unit)], ['timing', t('dynamicProgram.' + item.timing)], ['frequency', t('dynamicProgram.' + item.frequency)]] }/>
      <Notes>{item.notes}</Notes>
    </article>)}
  </div>
}
export function SnapshotSectionView({ kind, section }: { kind: string; section: SnapshotSection }) {
  if (kind === 'WORKOUT') return <SnapshotWorkoutView section={section as SnapshotWorkout}/>
  if (kind === 'NUTRITION') return <SnapshotNutritionView section={section as SnapshotNutrition}/>
  if (kind === 'SUPPLEMENT') return <SnapshotSupplementView section={section as SnapshotSupplement}/>
  return null
}
export function SnapshotView({ snapshot }: { snapshot: ProgramSnapshot }) {
  const sections = [
    ...(snapshot.workout ? [{service: 'WORKOUT', content: <SnapshotWorkoutView section={snapshot.workout}/>}] : []),
    ...(snapshot.nutrition ? [{service: 'NUTRITION', content: <SnapshotNutritionView section={snapshot.nutrition}/>}] : []),
    ...(snapshot.supplement ? [{service: 'SUPPLEMENT', content: <SnapshotSupplementView section={snapshot.supplement}/>}] : []),
  ]
  return <div className="vg-stack"><ProgramSections sections={sections}/></div>
}
