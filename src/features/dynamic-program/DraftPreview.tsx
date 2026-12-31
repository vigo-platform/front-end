import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../shared/components/ui'
import { ProgramDialog } from './EditorForm'
import { SnapshotWorkoutView, SnapshotSupplementView } from './SnapshotView'
import type { DraftDocument, ProgramKind } from './types'
import { isPersianLanguage } from '../../shared/utils/language'
import { programNumber } from './model'
import { ProgramSections, ReaderDays } from './ProgramNavigation'

/** Review an editable DTO without pretending it is the frozen revision. */
export default function DraftPreview({ content, allowed, active, unsaved = false, editing = false }: { content: DraftDocument; allowed: ProgramKind[]; active?: ProgramKind; unsaved?: boolean; editing?: boolean }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [open, setOpen] = useState(false)
  const title = t(editing ? 'dynamicProgram.reviewWorkingDraft' : unsaved ? 'dynamicProgram.reviewLocalEdits' : 'dynamicProgram.review')
  const workout = allowed.includes('WORKOUT') ? content.workout : null
  const nutrition = allowed.includes('NUTRITION') ? content.nutrition : null
  const supplement = allowed.includes('SUPPLEMENT') ? content.supplement : null
  const exercises = workout?.days.flatMap(day => day.exercises) ?? []
  return <div className="dp-draft-preview">
    <Button variant="outline" size="sm" aria-haspopup="dialog" aria-label={title} onClick={() => setOpen(true)}>{unsaved ? title : t('dynamicProgram.reviewAction')}</Button>
    {open && <ProgramDialog title={title} wide onClose={()=>setOpen(false)}><div className="vg-stack">
      <p>{t(editing ? 'dynamicProgram.reviewWorkingHint' : unsaved ? 'dynamicProgram.reviewLocalHint' : 'dynamicProgram.reviewHint')}</p>
      <ProgramSections initial={active} sections={[
        ...(workout?.days.length ? [{ service: 'WORKOUT', content: <SnapshotWorkoutView section={{
        days: workout.days.map(day => ({ ...day, exercises: day.exercises.map(exercise => ({ ...exercise, exercise: null })) })),
        summary: { training_days: workout.days.filter(day => !day.is_rest_day).length, rest_days: workout.days.filter(day => day.is_rest_day).length, total_exercises: exercises.length, total_sets: exercises.reduce((sum, ex) => sum + (ex.sets ?? 0), 0) },
      }}/> }] : []),
        ...(nutrition?.days.length ? [{service: 'NUTRITION', content: <div className="dp-reader vg-stack">
        <ReaderDays days={nutrition.days}>{day => <section key={day.day_number} className="dp-reader-day vg-stack"><h3>{t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })}{day.title !== t('dynamicProgram.day', { number: programNumber(day.day_number, fa) }) && <> · <bdi>{day.title}</bdi></>}</h3>{day.notes && <p dir="auto" className="dp-notes">{day.notes}</p>}
          {day.meals.map(meal => <article key={meal.position} className="dp-reader-item dp-read-meal vg-stack"><div className="vg-line"><b dir="auto">{meal.title}</b><small>{t('dynamicProgram.' + meal.meal_type)} {meal.time_hint && <bdi>{meal.time_hint}</bdi>}</small></div>{meal.notes && <p className="dp-notes" dir="auto">{meal.notes}</p>}
            {meal.items.map(item => <div key={item.position} className="dp-reader-food"><div className="vg-line"><b dir="auto">{item.name}</b><small>{item.amount == null ? '—' : programNumber(item.amount, fa)} {t('dynamicProgram.' + item.unit)}</small></div>{item.note && <p className="dp-notes" dir="auto">{item.note}</p>}</div>)}
          </article>)}
        </section>}</ReaderDays>
      </div> }] : []),
        ...(supplement?.items.length ? [{service: 'SUPPLEMENT', content: <SnapshotSupplementView section={{ items: supplement.items.map(item => ({ ...item, supplement: null })), summary: { count: supplement.items.length } }}/> }] : []),
      ]}/>
    </div></ProgramDialog>}
  </div>
}
