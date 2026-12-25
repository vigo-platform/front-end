import type {
  FoodUnit,
  MealType,
  ProgramDraftDocument,
  ProgramDraftExercise,
  ProgramDraftMeal,
  ProgramDraftMealItem,
  ProgramDraftNutritionDay,
  ProgramDraftSupplementItem,
  ProgramDraftWorkoutDay,
  ProgramIssue,
  ProgramKind,
  ProgramServiceCode,
  ProgramSource,
  SupplementFrequency,
  SupplementTiming,
  SupplementUnit,
} from '../types/program.types'

export const MAX_DAYS = 7
export const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'PRE_WORKOUT', 'POST_WORKOUT']
export const FOOD_UNITS: FoodUnit[] = ['SERVING', 'GRAM']
export const SUPPLEMENT_UNITS: SupplementUnit[] = ['GRAM', 'MILLIGRAM', 'CAPSULE', 'TABLET', 'SCOOP', 'MILLILITER', 'DROP']
export const SUPPLEMENT_TIMINGS: SupplementTiming[] = ['MORNING', 'PRE_WORKOUT', 'POST_WORKOUT', 'WITH_MEAL', 'BEFORE_SLEEP', 'ANYTIME']
export const SUPPLEMENT_FREQUENCIES: SupplementFrequency[] = ['DAILY', 'TRAINING_DAYS', 'REST_DAYS', 'WEEKLY', 'AS_NEEDED']
export const PROGRAM_KINDS: ProgramKind[] = ['WORKOUT', 'NUTRITION', 'SUPPLEMENT']

/** Empty document that only contains the kinds the purchased plan snapshot allows (non-allowed sections stay null). */
export function emptyContent(allowed: ProgramKind[]): ProgramDraftDocument {
  return {
    workout: allowed.includes('WORKOUT') ? { days: [] } : null,
    nutrition: allowed.includes('NUTRITION') ? { days: [] } : null,
    supplement: allowed.includes('SUPPLEMENT') ? { items: [] } : null,
  }
}

/** Ensures disallowed sections are null (the server rejects a non-null section of a kind not in the plan) and fills missing allowed sections. */
export function normalizeContent(content: ProgramDraftDocument | null | undefined, allowed: ProgramKind[]): ProgramDraftDocument {
  const base = emptyContent(allowed)
  if (!content) return base
  return {
    workout: allowed.includes('WORKOUT') ? content.workout ?? { days: [] } : null,
    nutrition: allowed.includes('NUTRITION') ? content.nutrition ?? { days: [] } : null,
    supplement: allowed.includes('SUPPLEMENT') ? content.supplement ?? { items: [] } : null,
  }
}

/** Server-assigned positions are 1..n in array order; keep the local document consistent before every save. */
export function renumber(content: ProgramDraftDocument): ProgramDraftDocument {
  return {
    workout: content.workout
      ? {
          days: content.workout.days.map(day => ({
            ...day,
            exercises: day.exercises.map((exercise, index) => ({ ...exercise, position: index + 1 })),
          })),
        }
      : null,
    nutrition: content.nutrition
      ? {
          days: content.nutrition.days.map(day => ({
            ...day,
            meals: day.meals.map((meal, index) => ({
              ...meal,
              position: index + 1,
              items: meal.items.map((item, itemIndex) => ({ ...item, position: itemIndex + 1 })),
            })),
          })),
        }
      : null,
    supplement: content.supplement
      ? { items: content.supplement.items.map((item, index) => ({ ...item, position: index + 1 })) }
      : null,
  }
}

/** Client mirror of the server publish rule: only kinds with publishable content are published. */
export function publishableKinds(content: ProgramDraftDocument): ProgramKind[] {
  const kinds: ProgramKind[] = []
  if (content.workout?.days.some(day => day.exercises.length > 0)) kinds.push('WORKOUT')
  if (content.nutrition?.days.some(day => day.meals.some(meal => meal.items.length > 0))) kinds.push('NUTRITION')
  if (content.supplement?.items.length) kinds.push('SUPPLEMENT')
  return kinds
}

export function nextDayNumber(days: { day_number: number }[]): number {
  const used = new Set(days.map(day => day.day_number))
  for (let value = 1; value <= MAX_DAYS; value++) if (!used.has(value)) return value
  return MAX_DAYS
}

export function emptyWorkoutDay(dayNumber: number, fa: boolean): ProgramDraftWorkoutDay {
  return { day_number: dayNumber, title: fa ? `روز ${dayNumber}` : `Day ${dayNumber}`, is_rest_day: false, notes: null, exercises: [] }
}

export function emptyExercise(position = 1): ProgramDraftExercise {
  return {
    position,
    exercise_id: null,
    name: '',
    sets: 3,
    reps_min: 10,
    reps_max: null,
    duration_seconds: null,
    rest_seconds: 60,
    tempo: null,
    rpe: null,
    notes: null,
  }
}

export function emptyNutritionDay(dayNumber: number, fa: boolean): ProgramDraftNutritionDay {
  return { day_number: dayNumber, title: fa ? `روز ${dayNumber}` : `Day ${dayNumber}`, notes: null, meals: [] }
}

export function emptyMeal(position: number, fa: boolean): ProgramDraftMeal {
  return { position, meal_type: 'BREAKFAST', title: fa ? 'وعده' : 'Meal', time_hint: null, notes: null, items: [] }
}

export function emptyMealItem(position: number): ProgramDraftMealItem {
  return { position, food_id: null, name: '', amount: 1, unit: 'SERVING', note: null }
}

export function emptySupplementItem(position: number): ProgramDraftSupplementItem {
  return { position, supplement_id: null, name: '', dose: 1, unit: 'GRAM', timing: 'ANYTIME', frequency: 'DAILY', notes: null }
}

export function issueCode(issues: ProgramIssue[], path: string): string | undefined {
  return issues.find(issue => issue.path === path)?.code
}

export function issuesUnder(issues: ProgramIssue[], prefix: string): ProgramIssue[] {
  return issues.filter(issue => issue.path === prefix || issue.path.startsWith(prefix + '.') || issue.path.startsWith(prefix + '['))
}

export function issueText(code: string | undefined, fa: boolean): string {
  switch (code) {
    case 'REQUIRED':
      return fa ? 'این مقدار الزامی است.' : 'This value is required.'
    case 'OUT_OF_RANGE':
      return fa ? 'مقدار خارج از محدودهٔ مجاز است.' : 'Value is out of range.'
    case 'TOO_LONG':
      return fa ? 'متن بیش از حد طولانی است.' : 'Text is too long.'
    case 'TOO_MANY':
      return fa ? 'تعداد موارد بیش از حد مجاز است.' : 'Too many items.'
    case 'DUPLICATE':
      return fa ? 'این مقدار تکراری است.' : 'This value is duplicated.'
    case 'UNKNOWN_VALUE':
      return fa ? 'این گزینه مجاز نیست.' : 'This option is not allowed.'
    case 'INVALID_FORMAT':
      return fa ? 'قالب مقدار درست نیست.' : 'Invalid format.'
    case 'INVALID_COMBINATION':
      return fa ? 'این ترکیب مقادیر مجاز نیست.' : 'This combination is not allowed.'
    case 'NOT_ALLOWED':
      return fa ? 'این مورد در این بخش مجاز نیست.' : 'Not allowed here.'
    case 'UNKNOWN_FIELD':
      return fa ? 'فیلد ناشناخته است.' : 'Unknown field.'
    case 'CATALOG_ITEM_NOT_FOUND':
      return fa ? 'این مورد در کاتالوگ در دسترس نیست.' : 'This item is not available in the catalogue.'
    case 'INVALID_VALUE_TYPE':
      return fa ? 'نوع مقدار نامعتبر است.' : 'Invalid value type.'
    default:
      return fa ? 'مقدار نامعتبر است.' : 'Invalid value.'
  }
}

export function kindLabel(kind: ProgramKind | ProgramServiceCode, fa: boolean): string {
  switch (kind) {
    case 'WORKOUT':
      return fa ? 'برنامه تمرینی' : 'Workout program'
    case 'NUTRITION':
      return fa ? 'برنامه تغذیه' : 'Nutrition program'
    case 'SUPPLEMENT':
      return fa ? 'برنامه مکمل' : 'Supplement program'
    default:
      return fa ? 'برنامه' : 'Program'
  }
}

export function sourceLabel(source: ProgramSource | null | undefined, fa: boolean): string {
  if (source === 'DYNAMIC') return fa ? 'ساخته‌شده در اپ' : 'Built in the app'
  if (source === 'FILE') return fa ? 'فایل بارگذاری‌شده' : 'Uploaded file'
  return fa ? 'بدون انتشار' : 'Not published'
}

export function mealTypeLabel(type: string | null | undefined, fa: boolean): string {
  if (!type) return fa ? '—' : '—'
  const faLabels: Record<string, string> = {
    BREAKFAST: 'صبحانه', LUNCH: 'ناهار', DINNER: 'شام', SNACK: 'میان‌وعده', PRE_WORKOUT: 'قبل تمرین', POST_WORKOUT: 'بعد تمرین',
  }
  return fa ? faLabels[type] ?? type : type.replace(/_/g, ' ').toLowerCase()
}

export function timingLabel(value: string | null | undefined, fa: boolean): string {
  if (!value) return '—'
  const faLabels: Record<string, string> = {
    MORNING: 'صبح', PRE_WORKOUT: 'قبل تمرین', POST_WORKOUT: 'بعد تمرین', WITH_MEAL: 'همراه وعده', BEFORE_SLEEP: 'قبل خواب', ANYTIME: 'هر زمان',
  }
  return fa ? faLabels[value] ?? value : value.replace(/_/g, ' ').toLowerCase()
}

export function frequencyLabel(value: string | null | undefined, fa: boolean): string {
  if (!value) return '—'
  const faLabels: Record<string, string> = {
    DAILY: 'روزانه', TRAINING_DAYS: 'روزهای تمرین', REST_DAYS: 'روزهای استراحت', WEEKLY: 'هفتگی', AS_NEEDED: 'در صورت نیاز',
  }
  return fa ? faLabels[value] ?? value : value.replace(/_/g, ' ').toLowerCase()
}
