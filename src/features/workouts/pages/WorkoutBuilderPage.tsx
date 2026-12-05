import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { exerciseLibrary } from '../data/exercises'
import { loadWorkoutDraft, saveWorkoutDraft } from '../services/workout-draft.service'
import type { WorkoutDraft } from '../types/workout.types'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner } from '../../../shared/components/ui'

function WorkoutBuilderPage() {
  const { isPreview } = useAuth()
  const coachPath = isPreview ? '/_preview/coach' : '/coach'
  const [draft, setDraft] = useState<WorkoutDraft>(() => loadWorkoutDraft())
  const [saveMessage, setSaveMessage] = useState('')

  const selectedExercises = draft.exercises.map((item) => ({
    ...item,
    exercise: exerciseLibrary.find(
      (exercise) => exercise.id === item.exercise_id,
    ),
  }))

  function updateDraft(patch: Partial<WorkoutDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    setSaveMessage('')
  }

  function updateExercise(
    exerciseId: string,
    field: 'sets' | 'reps' | 'rest_seconds',
    value: number,
  ) {
    updateDraft({
      exercises: draft.exercises.map((item) =>
        item.exercise_id === exerciseId ? { ...item, [field]: value } : item,
      ),
    })
  }

  function removeExercise(exerciseId: string) {
    updateDraft({
      exercises: draft.exercises.filter(
        (item) => item.exercise_id !== exerciseId,
      ),
    })
  }

  function handleSave() {
    if (!draft.title.trim()) {
      setSaveMessage('Add a workout title before saving.')
      return
    }
    if (draft.exercises.length === 0) {
      setSaveMessage('Add at least one exercise before saving.')
      return
    }
    const hasInvalidParameters = draft.exercises.some(
      ({ sets, reps, rest_seconds }) =>
        !Number.isInteger(sets) ||
        sets < 1 ||
        sets > 20 ||
        !Number.isInteger(reps) ||
        reps < 1 ||
        reps > 100 ||
        !Number.isInteger(rest_seconds) ||
        rest_seconds < 0 ||
        rest_seconds > 600,
    )
    if (hasInvalidParameters) {
      setSaveMessage('Check exercise parameters: sets (1–20), reps (1–100), rest (0–600 seconds).')
      return
    }

    const savedDraft = saveWorkoutDraft(draft)
    setDraft(savedDraft)
    setSaveMessage('Draft saved in this browser.')
  }

  const totalSets = draft.exercises.reduce((total, item) => total + item.sets, 0)
  const totalReps = draft.exercises.reduce((total, item) => total + item.sets * item.reps, 0)

  return (
    <AppShell title="Workout builder">
      <div className="mx-auto w-full max-w-[1280px] space-y-6">
        <PageHeader
          backTo={{ href: coachPath, label: 'Coach workspace' }}
          eyebrow="Draft builder"
          title="Workout builder"
          description="Organise exercises and set the training parameters."
          actions={
            <Link to={coachPath + '/exercises'} className="btn btn-ghost btn-sm">
              <Icon name="library" size={15} />
              Browse exercise library
            </Link>
          }
        />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_336px]">
          <div className="space-y-5">
            {/* ----------------------------------------------------- Details */}
            <section className="card p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-soft-gray text-ink">
                  <Icon name="draft" size={15} />
                </span>
                <h2 className="text-[14px] font-extrabold text-ink">Workout details</h2>
              </div>

              <div className="mt-5 grid gap-4">
                <label className="block">
                  <span className="label">Workout title</span>
                  <input
                    value={draft.title}
                    onChange={(event) => updateDraft({ title: event.target.value })}
                    maxLength={100}
                    placeholder="e.g. Upper body strength"
                    className="field mt-2"
                  />
                  <span className="mt-1.5 block text-end text-[10px] text-faint">{draft.title.length}/100</span>
                </label>

                <label className="block">
                  <span className="label">Description</span>
                  <textarea
                    value={draft.description}
                    onChange={(event) => updateDraft({ description: event.target.value })}
                    rows={3}
                    maxLength={500}
                    placeholder="Add a short note about this workout"
                    className="field mt-2 resize-y"
                  />
                  <span className="mt-1.5 block text-end text-[10px] text-faint">
                    {draft.description.length}/500
                  </span>
                </label>
              </div>
            </section>

            {/* --------------------------------------------------- Exercises */}
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-extrabold text-ink">Selected exercises</h2>
                  <p className="mt-1 text-[11px] text-muted">
                    {draft.exercises.length} exercise(s) in this draft
                  </p>
                </div>
                <Link to={coachPath + '/exercises'} className="btn btn-ghost btn-sm">
                  <Icon name="plus" size={14} strokeWidth={2.2} />
                  Add exercises
                </Link>
              </div>

              {selectedExercises.length === 0 ? (
                <div className="mt-5">
                  <EmptyState
                    icon="dumbbell"
                    title="Your workout is empty"
                    description="Choose exercises from the library to start building."
                    action={
                      <Link to={coachPath + '/exercises'} className="btn btn-primary btn-sm">
                        Browse exercises
                      </Link>
                    }
                  />
                </div>
              ) : (
                <ol className="mt-5 space-y-3">
                  {selectedExercises.map((item, index) => (
                    <li key={item.exercise_id} className="rounded-[14px] border border-line bg-canvas/40 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ink text-[10px] font-extrabold text-accent">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate text-[13px] font-extrabold text-ink">
                              {item.exercise?.name ?? 'Exercise unavailable'}
                            </h3>
                            <p className="mt-0.5 truncate text-[10.5px] text-muted">
                              {item.exercise?.muscle_group ?? 'Unknown muscle group'}
                              {item.exercise?.equipment ? ` · ${item.exercise.equipment}` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeExercise(item.exercise_id)}
                          aria-label={`Remove ${item.exercise?.name ?? 'exercise'}`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-faint transition hover:bg-[#fdf0ea] hover:text-danger"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2.5">
                        {([
                          ['sets', 'Sets', 1, 20],
                          ['reps', 'Reps', 1, 100],
                          ['rest_seconds', 'Rest (sec)', 0, 600],
                        ] as const).map(([field, label, min, max]) => (
                          <label key={field} className="min-w-0">
                            <span className="mb-1.5 block text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-faint">
                              {label}
                            </span>
                            <input
                              type="number"
                              min={min}
                              max={max}
                              value={item[field]}
                              onChange={(event) =>
                                updateExercise(
                                  item.exercise_id,
                                  field,
                                  Number(event.target.value),
                                )
                              }
                              className="field h-10 px-3 text-center font-bold"
                            />
                          </label>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* ---------------------------------------------------------- Aside */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <section className="card-dark p-5">
              <div className="relative z-10">
                <p className="eyebrow text-accent">Summary</p>
                <h2 className="mt-2 text-[16px] font-extrabold text-white">Workout summary</h2>

                <dl className="mt-4 space-y-0">
                  {[
                    { label: 'Exercises', value: draft.exercises.length },
                    { label: 'Total sets', value: totalSets },
                    { label: 'Total reps', value: totalReps },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between border-b border-white/10 py-2.5 last:border-0"
                    >
                      <dt className="text-[11px] text-white/50">{row.label}</dt>
                      <dd className="numeral text-[17px] text-white">{row.value}</dd>
                    </div>
                  ))}
                </dl>

                <button type="button" onClick={handleSave} className="btn btn-primary mt-5 w-full">
                  <Icon name="check" size={15} strokeWidth={2.4} />
                  Save draft
                </button>

                {saveMessage && (
                  <p
                    role="status"
                    className="mt-3 rounded-[10px] border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] leading-5 text-white/70"
                  >
                    {saveMessage}
                  </p>
                )}
              </div>
            </section>

            <NoticeBanner tone="info" title="Publishing is not connected yet">
              The current repository does not include a Workout API contract. This draft is saved
              locally and cannot yet be published or assigned to an athlete.
            </NoticeBanner>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}

export default WorkoutBuilderPage
