import type { EditorRow } from './editor-identity'

export type ProgramKind = 'WORKOUT' | 'NUTRITION' | 'SUPPLEMENT'
export type ProgramSource = 'FILE' | 'DYNAMIC'
export type CatalogKind = 'exercises' | 'foods' | 'supplements'
export interface WorkoutExercise extends EditorRow {
  position: number; exercise_id: number | null; name?: string | null; sets: number | null
  reps_min?: number | null; reps_max?: number | null; duration_seconds?: number | null
  rest_seconds?: number | null; tempo?: string | null; rpe?: number | null; notes?: string | null
}
export interface WorkoutDay extends EditorRow { day_number: number; title: string; is_rest_day: boolean; notes?: string | null; exercises: WorkoutExercise[] }
export interface MealItem extends EditorRow { position: number; food_id: number | null; name?: string | null; amount: number | null; unit: string; note?: string | null }
export interface Meal extends EditorRow { position: number; meal_type: string; title: string; time_hint?: string | null; notes?: string | null; items: MealItem[] }
export interface NutritionDay extends EditorRow { day_number: number; title: string; notes?: string | null; meals: Meal[] }
export interface SupplementItem extends EditorRow { position: number; supplement_id: number | null; name?: string | null; dose: number | null; unit: string; timing: string; frequency: string; notes?: string | null }
export interface DraftDocument {
  workout: { days: WorkoutDay[] } | null
  nutrition: { days: NutritionDay[] } | null
  supplement: { items: SupplementItem[] } | null
}
export interface Macros { kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null }
export interface MacroTotals extends Macros { unknown_items: number }
export interface WorkoutSummary { training_days: number; rest_days: number; total_exercises: number; total_sets: number }
export interface NutritionSummary { days: number; meals: number; unknown_items: number; daily_average: Macros }
export interface DraftSummary { workout: WorkoutSummary | null; nutrition: NutritionSummary | null; supplement: { count: number } | null }
export interface ServiceDelivery { service: string; source: ProgramSource; program_revision: number; published_at: string | null }
export interface ProgramOverview {
  subscription_id: number; allowed_kinds: ProgramKind[]; subscription_status: string
  assessment: { available: boolean; revision: number | null; submitted_at: string | null }
  delivery: { status: 'WAITING_FOR_PROGRAM' | 'DELIVERED'; source: ProgramSource | null; program_revision: number; services: ServiceDelivery[]; published_at: string | null }
  draft: { exists: boolean; draft_version: number; updated_at: string | null; has_unpublished_changes: boolean; unpublished_kinds?: ProgramKind[] }
}
export interface DraftView { subscription_id: number; draft_version: number; updated_at: string | null; allowed_kinds: ProgramKind[]; assessment_revision: number | null; content: DraftDocument | null }
export interface DraftSaved extends DraftView { summary: DraftSummary }
export interface SaveDraftRequest { draft_version: number; assessment_revision?: number; content: DraftDocument }
export interface PublishResult { subscription_id: number; program_revision: number; source: 'DYNAMIC'; kinds: ProgramKind[]; published_at: string; assessment_revision: number | null }
export interface RevisionFile { service: string; file_id: string }
export interface RevisionItem { revision: number; source: ProgramSource; published_at: string | null; kinds: string[]; files: RevisionFile[]; draft_version?: number | null; assessment_revision?: number | null }
export interface RevisionList { subscription_id: number; current_revision: number; items: RevisionItem[] }
export interface RevisionDetail extends RevisionItem { content: ProgramSnapshot | null }
export interface CatalogItem {
  id: number; owner: 'GLOBAL' | 'OWN'; scope?: 'GLOBAL' | 'COACH'; category: string; name?: string | null; name_fa?: string | null; name_en?: string | null
  muscle_group?: string | null; equipment_level?: string; description?: string | null
  serving_label?: string; serving_grams?: number; kcal?: number; protein_g?: number; carb_g?: number; fat_g?: number; fiber_g?: number | null
  default_unit?: string; default_note?: string | null
}
export interface CatalogPage { content: CatalogItem[]; page: number; size: number; totalElements: number; totalPages: number }
export interface SnapshotExercise extends Omit<WorkoutExercise, 'exercise_id'> { exercise: CatalogItem | null }
export interface SnapshotWorkout { days: (Omit<WorkoutDay, 'exercises'> & { exercises: SnapshotExercise[] })[]; summary: WorkoutSummary }
export interface SnapshotFood extends Omit<MealItem, 'food_id'>, Macros { food: CatalogItem | null; grams: number | null }
export interface SnapshotMeal extends Omit<Meal, 'items'> { items: SnapshotFood[]; totals: MacroTotals }
export interface SnapshotNutrition { days: (Omit<NutritionDay, 'meals'> & { meals: SnapshotMeal[]; totals: MacroTotals })[]; summary: Omit<NutritionSummary, 'daily_average'> }
export interface SnapshotSupplement { items: (Omit<SupplementItem, 'supplement_id'> & { supplement: CatalogItem | null })[]; summary: { count: number } }
export interface ProgramSnapshot { schema: 1; kinds: ProgramKind[]; workout?: SnapshotWorkout; nutrition?: SnapshotNutrition; supplement?: SnapshotSupplement }
export type SnapshotSection = SnapshotWorkout | SnapshotNutrition | SnapshotSupplement
export interface AthleteDelivery extends ServiceDelivery { content: SnapshotSection | null }
export interface AthleteProgram { subscription_id: number; program_revision: number; source: ProgramSource; published_at: string | null; kinds: string[]; content: ProgramSnapshot | null; deliveries: AthleteDelivery[] }
export interface ProgramIssue { path: string; code: string }
