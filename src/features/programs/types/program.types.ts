/** Typed DTOs of the Dynamic Program Builder REST contract (user.yaml 1.10.0, snake_case fields). */

export type ProgramKind = 'WORKOUT' | 'NUTRITION' | 'SUPPLEMENT'
export type ProgramSource = 'FILE' | 'DYNAMIC'
export type ProgramServiceCode = 'PROGRAM' | ProgramKind
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'PRE_WORKOUT' | 'POST_WORKOUT'
export type FoodUnit = 'SERVING' | 'GRAM'
export type SupplementUnit = 'GRAM' | 'MILLIGRAM' | 'CAPSULE' | 'TABLET' | 'SCOOP' | 'MILLILITER' | 'DROP'
export type SupplementTiming = 'MORNING' | 'PRE_WORKOUT' | 'POST_WORKOUT' | 'WITH_MEAL' | 'BEFORE_SLEEP' | 'ANYTIME'
export type SupplementFrequency = 'DAILY' | 'TRAINING_DAYS' | 'REST_DAYS' | 'WEEKLY' | 'AS_NEEDED'

export interface ProgramIssue {
  path: string
  code: string
}

/** A draft document as stored and returned by C2/C3. Sections are null when absent. */
export interface ProgramDraftExercise {
  position: number
  exercise_id: number | null
  name: string
  sets: number
  reps_min: number | null
  reps_max: number | null
  duration_seconds: number | null
  rest_seconds: number
  tempo: string | null
  rpe: number | null
  notes: string | null
}

export interface ProgramDraftWorkoutDay {
  day_number: number
  title: string
  is_rest_day: boolean
  notes: string | null
  exercises: ProgramDraftExercise[]
}

export interface ProgramDraftWorkoutSection {
  days: ProgramDraftWorkoutDay[]
}

export interface ProgramDraftMealItem {
  position: number
  food_id: number | null
  name: string
  amount: number | null
  unit: FoodUnit | null
  note: string | null
}

export interface ProgramDraftMeal {
  position: number
  meal_type: MealType | null
  title: string
  time_hint: string | null
  notes: string | null
  items: ProgramDraftMealItem[]
}

export interface ProgramDraftNutritionDay {
  day_number: number
  title: string
  notes: string | null
  meals: ProgramDraftMeal[]
}

export interface ProgramDraftNutritionSection {
  days: ProgramDraftNutritionDay[]
}

export interface ProgramDraftSupplementItem {
  position: number
  supplement_id: number | null
  name: string
  dose: number | null
  unit: SupplementUnit | null
  timing: SupplementTiming | null
  frequency: SupplementFrequency | null
  notes: string | null
}

export interface ProgramDraftSupplementSection {
  items: ProgramDraftSupplementItem[]
}

export interface ProgramDraftDocument {
  workout: ProgramDraftWorkoutSection | null
  nutrition: ProgramDraftNutritionSection | null
  supplement: ProgramDraftSupplementSection | null
}

export interface ProgramWorkoutSummary {
  training_days: number
  rest_days: number
  total_exercises: number
  total_sets: number
}

export interface ProgramDailyAverage {
  kcal: number
  protein_g: number
  carb_g: number
  fat_g: number
}

export interface ProgramNutritionSummary {
  days: number
  meals: number
  unknown_items: number
  daily_average: ProgramDailyAverage
}

export interface ProgramSupplementSummary {
  count: number
}

export interface ProgramDraftSummary {
  workout: ProgramWorkoutSummary | null
  nutrition: ProgramNutritionSummary | null
  supplement: ProgramSupplementSummary | null
}

export interface ProgramDraftView {
  subscription_id: number
  draft_version: number
  updated_at: string | null
  allowed_kinds: ProgramKind[]
  assessment_revision: number | null
  content: ProgramDraftDocument | null
}

export interface ProgramDraftSaved extends ProgramDraftView {
  content: ProgramDraftDocument
  summary: ProgramDraftSummary
}

export interface ProgramDraftSaveRequest {
  draft_version: number
  assessment_revision?: number | null
  content: ProgramDraftDocument | null
}

export interface ProgramAssessmentInfo {
  available: boolean
  revision: number | null
  submitted_at: string | null
}

export interface ProgramServiceDelivery {
  service: ProgramServiceCode
  source: ProgramSource
  program_revision: number
  published_at: string | null
}

export interface ProgramDeliveryInfo {
  status: 'WAITING_FOR_PROGRAM' | 'DELIVERED'
  source: ProgramSource | null
  program_revision: number
  published_at: string | null
  services: ProgramServiceDelivery[]
}

export interface ProgramDraftInfo {
  exists: boolean
  draft_version: number
  updated_at: string | null
  has_unpublished_changes: boolean
}

export interface ProgramOverview {
  subscription_id: number
  plan_id: number
  athlete_id: number | null
  athlete_display_name: string | null
  plan_title: string | null
  subscription_status: string
  starts_at: string | null
  ends_at: string | null
  allowed_kinds: ProgramKind[]
  assessment: ProgramAssessmentInfo
  delivery: ProgramDeliveryInfo
  draft: ProgramDraftInfo
}

export interface ProgramPublishRequest {
  expected_revision: number
  draft_version: number
}

export interface ProgramPublishResult {
  subscription_id: number
  program_revision: number
  source: 'DYNAMIC'
  kinds: ProgramKind[]
  published_at: string
  assessment_revision: number | null
}

export interface ProgramRevisionFile {
  service: ProgramServiceCode
  file_id: string
}

export interface ProgramRevisionItem {
  revision: number
  source: ProgramSource
  published_at: string
  kinds: ProgramServiceCode[]
  assessment_revision: number | null
  draft_version: number | null
  file_id: string | null
  files: ProgramRevisionFile[]
}

export interface ProgramRevisionList {
  subscription_id: number
  current_revision: number
  items: ProgramRevisionItem[]
}

export interface ProgramRevisionDetail {
  revision: number
  source: ProgramSource
  published_at: string
  draft_version: number | null
  assessment_revision: number | null
  kinds: ProgramServiceCode[]
  files: ProgramRevisionFile[]
  content: ProgramSnapshot | null
}

export interface ProgramExerciseRef {
  id: number
  name: string
  name_fa: string | null
  category: string
  muscle_group: string | null
}

export interface ProgramFoodRef {
  id: number
  name_fa: string
  name_en: string | null
  category: string
}

export interface ProgramSupplementRef {
  id: number
  name_fa: string
  name_en: string | null
  category: string
}

export interface ProgramSnapshotExercise {
  position: number
  exercise: ProgramExerciseRef | null
  name?: string
  sets: number
  reps_min: number | null
  reps_max: number | null
  duration_seconds: number | null
  rest_seconds: number
  tempo: string | null
  rpe: number | null
  notes: string | null
}

export interface ProgramSnapshotWorkoutDay {
  day_number: number
  title: string
  is_rest_day: boolean
  notes: string | null
  exercises: ProgramSnapshotExercise[]
}

export interface ProgramSnapshotWorkout {
  days: ProgramSnapshotWorkoutDay[]
  summary: ProgramWorkoutSummary
}

export interface ProgramSnapshotMealItem {
  position: number
  food: ProgramFoodRef | null
  name?: string
  amount: number
  unit: FoodUnit
  grams: number | null
  kcal: number | null
  protein_g: number | null
  carb_g: number | null
  fat_g: number | null
}

export interface ProgramMacroTotals {
  kcal: number
  protein_g: number
  carb_g: number
  fat_g: number
  unknown_items: number
}

export interface ProgramSnapshotMeal {
  position: number
  meal_type: string
  title: string
  time_hint: string | null
  notes: string | null
  items: ProgramSnapshotMealItem[]
  totals: ProgramMacroTotals
}

export interface ProgramSnapshotNutritionDay {
  day_number: number
  title: string
  notes: string | null
  meals: ProgramSnapshotMeal[]
  totals: ProgramMacroTotals
}

export interface ProgramSnapshotNutrition {
  days: ProgramSnapshotNutritionDay[]
  summary: { days: number; meals: number; unknown_items: number }
}

export interface ProgramSnapshotSupplementItem {
  position: number
  supplement: ProgramSupplementRef | null
  name: string
  dose: number
  unit: string
  timing: string
  frequency: string
  notes: string | null
}

export interface ProgramSnapshotSupplement {
  items: ProgramSnapshotSupplementItem[]
  summary: { count: number }
}

export interface ProgramSnapshot {
  schema: 1
  kinds: ProgramKind[]
  workout?: ProgramSnapshotWorkout
  nutrition?: ProgramSnapshotNutrition
  supplement?: ProgramSnapshotSupplement
}

export interface AthleteProgramDelivery {
  service: ProgramServiceCode
  source: ProgramSource
  program_revision: number
  published_at: string | null
  content: ProgramSnapshotWorkout | ProgramSnapshotNutrition | ProgramSnapshotSupplement | null
}

export interface AthleteProgram {
  subscription_id: number
  program_revision: number
  source: ProgramSource
  published_at: string
  kinds: ProgramKind[]
  content: ProgramSnapshot | null
  deliveries: AthleteProgramDelivery[]
}

export interface ExerciseCatalogItem {
  id: number
  scope: 'GLOBAL' | 'COACH'
  owner: 'GLOBAL' | 'OWN'
  name: string
  name_fa: string | null
  category: 'STRENGTH' | 'CARDIO' | 'MOBILITY' | 'CORE' | 'FLEXIBILITY' | 'PLYOMETRIC'
  muscle_group: string | null
  equipment_level: 'NONE' | 'BASIC' | 'ADVANCED' | 'GYM'
  description: string | null
}

export interface FoodCatalogItem {
  id: number
  scope: 'GLOBAL' | 'COACH'
  owner: 'GLOBAL' | 'OWN'
  name_fa: string
  name_en: string | null
  category: 'PROTEIN' | 'CARBOHYDRATE' | 'FAT' | 'VEGETABLE' | 'FRUIT' | 'DAIRY' | 'LEGUME' | 'GRAIN' | 'BEVERAGE' | 'OTHER'
  serving_label: string
  serving_grams: number
  kcal: number
  protein_g: number
  carb_g: number
  fat_g: number
  fiber_g: number | null
}

export interface SupplementCatalogItem {
  id: number
  scope: 'GLOBAL' | 'COACH'
  owner: 'GLOBAL' | 'OWN'
  name_fa: string
  name_en: string | null
  category: 'PROTEIN' | 'CREATINE' | 'VITAMIN' | 'MINERAL' | 'OMEGA' | 'AMINO_ACID' | 'PRE_WORKOUT' | 'OTHER'
  default_unit: SupplementUnit
  default_note: string | null
}

export interface ProgramCatalogPage<T> {
  page: number
  size: number
  totalElements: number
  totalPages: number
  content: T[]
}

export interface CatalogQuery {
  q?: string
  category?: string
  equipment_level?: string
  page?: number
  size?: number
}
