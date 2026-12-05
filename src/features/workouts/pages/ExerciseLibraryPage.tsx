import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { exerciseLibrary } from '../data/exercises'
import { loadWorkoutDraft, saveWorkoutDraft } from '../services/workout-draft.service'
import type { ExerciseCategory } from '../types/workout.types'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner } from '../../../shared/components/ui'

type CategoryFilter = 'ALL' | ExerciseCategory

const categoryLabels: Record<CategoryFilter, string> = {
  ALL: 'All exercises',
  STRENGTH: 'Strength',
  CARDIO: 'Cardio',
  MOBILITY: 'Mobility',
  CORE: 'Core',
}

const categoryIcons: Record<CategoryFilter, 'dumbbell' | 'activity' | 'layers' | 'target' | 'grid'> = {
  ALL: 'grid',
  STRENGTH: 'dumbbell',
  CARDIO: 'activity',
  MOBILITY: 'layers',
  CORE: 'target',
}

function ExerciseLibraryPage() {
  const { isPreview } = useAuth()
  const coachPath = isPreview ? '/_preview/coach' : '/coach'
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('ALL')
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    loadWorkoutDraft().exercises.map((item) => item.exercise_id),
  )

  const filteredExercises = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return exerciseLibrary.filter((exercise) => {
      const matchesCategory =
        category === 'ALL' || exercise.category === category
      const searchableText = [
        exercise.name,
        exercise.muscle_group,
        exercise.equipment,
        exercise.description,
      ]
        .join(' ')
        .toLowerCase()

      return matchesCategory && searchableText.includes(normalizedSearch)
    })
  }, [category, search])

  function toggleExercise(exerciseId: string) {
    const draft = loadWorkoutDraft()
    const alreadySelected = draft.exercises.some(
      (item) => item.exercise_id === exerciseId,
    )

    const nextExercises = alreadySelected
      ? draft.exercises.filter((item) => item.exercise_id !== exerciseId)
      : [
          ...draft.exercises,
          { exercise_id: exerciseId, sets: 3, reps: 10, rest_seconds: 60 },
        ]

    saveWorkoutDraft({ ...draft, exercises: nextExercises })
    setSelectedIds(nextExercises.map((item) => item.exercise_id))
  }

  return (
    <AppShell title="Exercise library">
      <div className="mx-auto w-full max-w-[1280px] space-y-6">
        <PageHeader
          backTo={{ href: coachPath, label: 'Coach workspace' }}
          eyebrow="Movement catalogue"
          title="Exercise library"
          description="Find movements and add them to your current workout draft."
          actions={
            <Link to={coachPath + '/workouts/new'} className="btn btn-dark btn-sm">
              <Icon name="builder" size={15} />
              Open workout builder
              <span className="ms-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-ink">
                {selectedIds.length}
              </span>
            </Link>
          }
        />

        <NoticeBanner tone="info">
          Sample exercise catalog for frontend development. It is not yet connected to the backend
          exercise service.
        </NoticeBanner>

        {/* ------------------------------------------------------------ Filters */}
        <section className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search exercises</span>
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute inset-y-0 start-3 my-auto text-faint"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by exercise, muscle group, or equipment"
              className="field ps-9"
            />
          </label>

          <div className="hide-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5">
            {(Object.keys(categoryLabels) as CategoryFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={category === value}
                onClick={() => setCategory(value)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
                  category === value
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-paper text-muted hover:border-ink/40 hover:text-ink'
                }`}
              >
                <Icon name={categoryIcons[value]} size={13} />
                {categoryLabels[value]}
              </button>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ Results */}
        {filteredExercises.length === 0 ? (
          <EmptyState
            icon="search"
            title="No exercises found"
            description="Try another search term or category."
          />
        ) : (
          <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredExercises.map((exercise) => {
              const isSelected = selectedIds.includes(exercise.id)

              return (
                <article
                  key={exercise.id}
                  className={`group flex min-h-[228px] flex-col rounded-[18px] border p-5 transition duration-300 ${
                    isSelected
                      ? 'border-accent-deep/60 bg-accent/[0.08]'
                      : 'border-line bg-paper hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-[0_16px_36px_-24px_rgba(12,17,14,0.5)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-[10px] ${
                        isSelected ? 'bg-accent text-ink' : 'bg-soft-gray text-ink'
                      }`}
                    >
                      <Icon name={categoryIcons[exercise.category]} size={16} />
                    </span>
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">
                      {exercise.equipment}
                    </span>
                  </div>

                  <h3 className="mt-4 text-[16px] font-extrabold tracking-[-0.015em] text-ink">
                    {exercise.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-[1.8] text-muted">
                    {exercise.description}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-line/80 pt-4">
                    <div className="min-w-0">
                      <p className="truncate text-[10.5px] font-bold text-ink">{exercise.muscle_group}</p>
                      <p className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                        {categoryLabels[exercise.category]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExercise(exercise.id)}
                      aria-pressed={isSelected}
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-extrabold transition ${
                        isSelected
                          ? 'border border-ink/15 bg-paper text-ink hover:border-danger/40 hover:text-danger'
                          : 'bg-ink text-paper hover:bg-forest'
                      }`}
                    >
                      <Icon name={isSelected ? 'check' : 'plus'} size={13} strokeWidth={2.2} />
                      {isSelected ? 'Added' : 'Add'}
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </div>
    </AppShell>
  )
}

export default ExerciseLibraryPage
