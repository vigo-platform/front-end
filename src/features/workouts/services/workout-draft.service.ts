import type { WorkoutDraft, WorkoutExercise } from '../types/workout.types'

import type { UserProfile } from '../../athlete-workouts/types/user.types'

const DRAFT_STORAGE_KEY = 'vigo.coach.workoutDraft'

export function workoutDraftOwner(user: UserProfile | null, preview?: boolean): string | null {
  if (preview) return 'preview'
  return user?.role === 'COACH' && user.status === 'ACTIVE' ? 'account.' + encodeURIComponent(user.user_id) : null
}

export function createEmptyWorkoutDraft(): WorkoutDraft {
  return {
    title: '',
    description: '',
    exercises: [],
    updated_at: null,
  }
}

export function loadWorkoutDraft(owner: string | null): WorkoutDraft {
  if (!owner) return createEmptyWorkoutDraft()
  try {
    const storedDraft = localStorage.getItem(DRAFT_STORAGE_KEY + '.' + owner)
    if (!storedDraft) return createEmptyWorkoutDraft()

    const parsed = JSON.parse(storedDraft) as Partial<WorkoutDraft>
    if (!Array.isArray(parsed.exercises)) return createEmptyWorkoutDraft()

    return {
      title: typeof parsed.title === 'string' ? parsed.title : '',
      description:
        typeof parsed.description === 'string' ? parsed.description : '',
      exercises: parsed.exercises as WorkoutExercise[],
      updated_at:
        typeof parsed.updated_at === 'string' ? parsed.updated_at : null,
    }
  } catch {
    return createEmptyWorkoutDraft()
  }
}

export function saveWorkoutDraft(owner: string | null, draft: WorkoutDraft): WorkoutDraft {
  const savedDraft: WorkoutDraft = {
    ...draft,
    updated_at: new Date().toISOString(),
  }

  if (owner) localStorage.setItem(DRAFT_STORAGE_KEY + '.' + owner, JSON.stringify(savedDraft))
  return savedDraft
}
