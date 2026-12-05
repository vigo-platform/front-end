import type { PrescribedExercise } from '../types/athlete-workout.types'
import Icon from '../../../shared/components/Icon'

export interface WorkoutSetInput {
  actual_reps: string
  weight_kg: string
}

interface WorkoutExerciseCardProps {
  exercise: PrescribedExercise
  exerciseIndex: number
  inputs: Record<string, WorkoutSetInput>
  onInputChange: (
    key: string,
    field: keyof WorkoutSetInput,
    value: string,
  ) => void
}

function WorkoutExerciseCard({
  exercise,
  exerciseIndex,
  inputs,
  onInputChange,
}: WorkoutExerciseCardProps) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] bg-ink text-[10px] font-extrabold text-accent">
            {String(exerciseIndex + 1).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <h3 className="text-[14px] font-extrabold text-ink">{exercise.name}</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              {exercise.muscle_group} · {exercise.equipment}
            </p>
          </div>
        </div>
        <span className="numeral shrink-0 text-[15px] text-ink">
          {exercise.sets} × {exercise.reps}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="chip">
          <Icon name="target" size={11} />
          {exercise.reps} reps per set
        </span>
        <span className="chip">
          <Icon name="clock" size={11} />
          {exercise.rest_seconds}s rest
        </span>
      </div>

      <div className="mt-5 space-y-2.5">
        {Array.from({ length: exercise.sets }, (_, index) => {
          const setNumber = index + 1
          const key = `${exercise.exercise_id}-${setNumber}`

          return (
            <div
              key={key}
              className="grid grid-cols-[52px_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2 sm:gap-3"
            >
              <span className="pb-3 text-[10px] font-extrabold uppercase tracking-[0.1em] text-faint">
                Set {setNumber}
              </span>
              <label className="min-w-0">
                <span className="mb-1.5 block text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-faint">
                  Reps
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  required
                  inputMode="numeric"
                  value={inputs[key]?.actual_reps ?? ''}
                  onChange={(event) =>
                    onInputChange(key, 'actual_reps', event.target.value)
                  }
                  placeholder={String(exercise.reps)}
                  className="field h-10 px-3 text-center font-bold"
                />
              </label>
              <label className="min-w-0">
                <span className="mb-1.5 block text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-faint">
                  Weight (kg)
                </span>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  inputMode="decimal"
                  value={inputs[key]?.weight_kg ?? ''}
                  onChange={(event) =>
                    onInputChange(key, 'weight_kg', event.target.value)
                  }
                  placeholder="Optional"
                  className="field h-10 px-3 text-center font-bold"
                />
              </label>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default WorkoutExerciseCard
