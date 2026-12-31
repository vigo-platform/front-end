import LocalizedInput from '../../../shared/components/forms/LocalizedInput'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { exerciseLibrary } from '../data/exercises'
import { loadWorkoutDraft, saveWorkoutDraft } from '../services/workout-draft.service'
import type { WorkoutDraft } from '../types/workout.types'
import { useTranslation } from 'react-i18next'

function WorkoutBuilderPage() {
  const { t } = useTranslation()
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
      setSaveMessage(t("ui.Add a workout title before saving."))
      return
    }
    if (draft.exercises.length === 0) {
      setSaveMessage(t("ui.Add at least one exercise before saving."))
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
      setSaveMessage(t("ui.Check exercise parameters: sets (1–20), reps (1–100), rest (0–600 seconds)."))
      return
    }

    const savedDraft = saveWorkoutDraft(draft)
    setDraft(savedDraft)
    setSaveMessage(t("ui.Draft saved in this browser."))
  }

  return (
    <AppShell title={t("ui.Workout builder")}>
      <div className="mx-auto w-full max-w-6xl space-y-7">
        <section>
          <Link to={coachPath} className="text-sm font-medium text-fg-secondary hover:text-fg">
            {t("ui.← Coach workspace")}
          </Link>
          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">
                {t("ui.Workout builder")}
              </h2>
              <p className="mt-2 text-sm text-fg-secondary">
                {t("ui.Organize exercises and set the training parameters.")}
              </p>
            </div>
            <Link
              to={coachPath + '/exercises'}
              className="inline-flex h-11 items-center justify-center rounded-full border border-border-default bg-surface px-5 text-sm font-semibold transition hover:bg-surface-muted"
            >
              {t("ui.Browse exercise library")}
            </Link>
          </div>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="space-y-5">
            <div className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h3 className="font-semibold">{t("ui.Workout details")}</h3>
              <label className="mt-5 block">
                <span className="mb-2 block text-sm font-medium">{t("ui.Workout title")}</span>
                <input
                  value={draft.title}
                  onChange={(event) => updateDraft({ title: event.target.value })}
                  maxLength={100}
                  placeholder={t("ui.e.g. Upper body strength")}
                  className="h-12 w-full rounded-xl border border-border-default px-4 text-sm outline-none focus:border-brand-hover"
                />
              </label>
              <label className="mt-4 block">
                <span className="mb-2 block text-sm font-medium">{t("ui.Description")}</span>
                <textarea
                  value={draft.description}
                  onChange={(event) =>
                    updateDraft({ description: event.target.value })
                  }
                  rows={3}
                  maxLength={500}
                  placeholder={t("ui.Add a short note about this workout")}
                  className="w-full resize-y rounded-xl border border-border-default px-4 py-3 text-sm outline-none focus:border-brand-hover"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{t("ui.Selected exercises")}</h3>
                  <p className="mt-1 text-xs text-fg-secondary">
                    {t('ui.Exercises in this draft', { count: draft.exercises.length })}
                  </p>
                </div>
                <Link
                  to={coachPath + '/exercises'}
                  className="text-sm font-semibold text-success-fg hover:underline"
                >
                  + {t('ui.Add exercises')}
                </Link>
              </div>

              {selectedExercises.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-border-default px-5 py-10 text-center">
                  <p className="font-medium">{t("ui.Your workout is empty")}</p>
                  <p className="mt-2 text-sm text-fg-secondary">
                    {t("ui.Choose exercises from the library to start building.")}
                  </p>
                  <Link
                    to={coachPath + '/exercises'}
                    className="mt-4 inline-flex rounded-full bg-fg px-4 py-2.5 text-xs font-semibold text-fg-inverse"
                  >
                    {t("ui.Browse exercises")}
                  </Link>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {selectedExercises.map((item, index) => (
                    <article
                      key={item.exercise_id}
                      className="rounded-xl border border-border-default p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-xs font-bold text-fg-secondary">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold">
                              {item.exercise ? t('ui.exercise.' + item.exercise.id + '.name') : t('ui.Exercise unavailable')}
                            </h4>
                            <p className="mt-1 text-xs text-fg-secondary">
                              {item.exercise ? t('ui.exercise.' + item.exercise.id + '.muscle_group') : t('ui.Unknown muscle group')}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeExercise(item.exercise_id)}
                          className="text-xs font-medium text-danger-fg hover:underline"
                        >
                          {t("ui.Remove")}
                        </button>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-3">
                        {([
                          ['sets', 'Sets', 1, 20],
                          ['reps', 'Reps', 1, 100],
                          ['rest_seconds', 'Rest (sec)', 0, 600],
                        ] as const).map(([field, label, min, max]) => (
                          <label key={field} className="min-w-0">
                            <span className="mb-1.5 block text-xs text-fg-secondary">
                              {t('ui.' + label)}
                            </span>
                            <LocalizedInput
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
                              className="h-10 w-full rounded-lg border border-border-default px-3 text-sm outline-none focus:border-brand-hover"
                            />
                          </label>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="rounded-2xl border border-border-default bg-surface p-5">
              <h3 className="font-semibold">{t("ui.Workout summary")}</h3>
              <div className="mt-5 flex items-center justify-between border-b border-border-default pb-3 text-sm">
                <span className="text-fg-secondary">{t("ui.Exercises")}</span>
                <span className="font-semibold">{draft.exercises.length}</span>
              </div>
              <div className="flex items-center justify-between py-3 text-sm">
                <span className="text-fg-secondary">{t("ui.Total sets")}</span>
                <span className="font-semibold">
                  {draft.exercises.reduce((total, item) => total + item.sets, 0)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSave}
                className="mt-4 h-11 w-full rounded-full bg-fg px-5 text-sm font-semibold text-fg-inverse transition hover:bg-sidebar-hover"
              >
                {t("ui.Save draft")}
              </button>
              {saveMessage && (
                <p role="status" className="mt-3 text-xs leading-5 text-fg-secondary">
                  {saveMessage}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-border-default bg-surface-muted p-5">
              <p className="text-sm font-semibold">{t("ui.Publishing is not connected yet")}</p>
              <p className="mt-2 text-xs leading-5 text-fg-secondary">
                {t('ui.The current repository does not include a Workout API contract. This draft is saved locally and cannot yet be published or assigned to an athlete.')}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}

export default WorkoutBuilderPage
