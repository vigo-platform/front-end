import { foodUnits, frequencies, kinds, mealTypes, sectionKey, supplementUnits, timings } from './model'
import type { ProgramKind } from './types'

type Row = Record<string, unknown>
type Check = (value: unknown) => boolean
const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown): value is string => typeof value === 'string'
const nonemptyText = (value: unknown) => text(value) && value.trim().length > 0
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
export const integer = (value: unknown, min = 0): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min
const optional = (check: Check): Check => value => value == null || check(value)
const list = (value: unknown, check: Check) => Array.isArray(value) && value.every(check)
const fields = (value: unknown, checks: Record<string, Check>) =>
  record(value) && Object.entries(checks).every(([key, check]) => check(value[key]))
const distinctRows = (value: unknown, key: string, check: Check) =>
  Array.isArray(value) && value.every(row => record(row) && check(row)) && new Set(value.map(row => row[key])).size === value.length
const nested = (key: string, check: Check, identity = 'position'): Check => value => fields(value, { [key]: items => distinctRows(items, identity, check) })
const kindCheck = (v: unknown): v is ProgramKind => kinds.some(kind => kind === v)
export const sourceCheck = (v: unknown) => v === 'FILE' || v === 'DYNAMIC'
export const distinctKinds = (v: unknown) => Array.isArray(v) && v.every(kindCheck) && new Set(v).size === v.length
const sameKinds = (a: unknown, b: unknown) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every(kind => b.includes(kind))
const optionalText = optional(text)
const optionalNumber = optional(number)
const nullableId = (v: unknown) => v === null || positiveInteger(v)
const positiveInteger = (v: unknown) => integer(v, 1)
const choice = (values: string[]): Check => value => text(value) && values.includes(value)
const position = { position: positiveInteger }
const day = { day_number: positiveInteger, title: text, notes: optionalText }
const workoutItem = { ...position, name: optionalText, sets: number, reps_min: optionalNumber, reps_max: optionalNumber, duration_seconds: optionalNumber, rest_seconds: optionalNumber, tempo: optionalText, rpe: optionalNumber, notes: optionalText }
const mealItem = { ...position, name: optionalText, amount: number, unit: choice(foodUnits), note: optionalText }
const meal = { ...position, title: text, meal_type: choice(mealTypes), time_hint: optionalText, notes: optionalText }
const supplementItem = { ...position, name: optionalText, dose: number, unit: choice(supplementUnits), timing: choice(timings), frequency: choice(frequencies), notes: optionalText }
const checkWorkoutDays = (check: Check) => nested('days', d => fields(d, { ...day, is_rest_day: v => typeof v === 'boolean', exercises: items => distinctRows(items, 'position', check) }), 'day_number')
const checkNutritionDays = (check: Check, extraDay: Record<string, Check> = {}, extraMeal: Record<string, Check> = {}) =>
  nested('days', d => fields(d, { ...day, ...extraDay, meals: meals => distinctRows(meals, 'position', m => fields(m, { ...meal, ...extraMeal, items: items => distinctRows(items, 'position', check) })) }), 'day_number')

// Validate fields consumed by the editors/readers, not server-side business rules.
export function draftDocument(value: unknown) {
  return fields(value, {
    workout: optional(checkWorkoutDays(e => fields(e, { ...workoutItem, exercise_id: nullableId }))),
    nutrition: optional(checkNutritionDays(i => fields(i, { ...mealItem, food_id: nullableId }))),
    supplement: optional(nested('items', i => fields(i, { ...supplementItem, supplement_id: nullableId }))),
  })
}
const macros = { kcal: optionalNumber, protein_g: optionalNumber, carb_g: optionalNumber, fat_g: optionalNumber }
const totals = (v: unknown) => fields(v, { ...macros, unknown_items: integer })
const workoutSummary = (v: unknown) => fields(v, { training_days: integer, rest_days: integer, total_exercises: integer, total_sets: integer })
const nutritionSummary = (v: unknown) => fields(v, { days: integer, meals: integer, unknown_items: integer })
const supplementSummary = (v: unknown) => fields(v, { count: integer })
export function draftSummary(value: unknown) {
  return fields(value, { workout: optional(workoutSummary), nutrition: optional(v => nutritionSummary(v) && fields(v, { daily_average: a => fields(a, macros) })), supplement: optional(supplementSummary) })
}
const named = (v: unknown) => fields(v, { name: optionalText, name_fa: optionalText, name_en: optionalText }) &&
  record(v) && [v.name, v.name_fa, v.name_en].some(nonemptyText)
const frozenName = (v: unknown, key: string) => record(v) && (v[key] == null ? nonemptyText(v.name) : named(v[key]))

export function snapshotSection(kind: unknown, value: unknown) {
  if (!record(value)) return false
  switch (kind) {
    case 'WORKOUT': return workoutSummary(value.summary) && checkWorkoutDays(e => fields(e, workoutItem) && frozenName(e, 'exercise'))(value)
    case 'NUTRITION': return nutritionSummary(value.summary) && checkNutritionDays(i => fields(i, { ...mealItem, ...macros }) && frozenName(i, 'food'), { totals }, { totals })(value)
    case 'SUPPLEMENT': return supplementSummary(value.summary) && nested('items', i => fields(i, supplementItem) && frozenName(i, 'supplement'))(value)
    default: return false
  }
}
export function snapshot(value: unknown, expectedKinds: unknown) {
  return record(value) && value.schema === 1 && distinctKinds(value.kinds) && Array.isArray(value.kinds) && value.kinds.length > 0 &&
    sameKinds(value.kinds, expectedKinds) && kinds.every(kind => value.kinds instanceof Array && value.kinds.includes(kind)
      ? snapshotSection(kind, value[sectionKey[kind]]) : value[sectionKey[kind]] == null)
}
export function serviceDeliveries(value: unknown, revision: number, withContent: boolean) {
  return Array.isArray(value) && value.every(row => {
    if (!record(row) || !nonemptyText(row.service) || !sourceCheck(row.source) || !integer(row.program_revision, 1) || row.program_revision > revision) return false
    if (row.source === 'DYNAMIC' && !kindCheck(row.service)) return false
    return !withContent || (row.source === 'DYNAMIC' ? snapshotSection(row.service, row.content) : row.content == null)
  }) && new Set(value.map(row => row.service)).size === value.length
}
/** The latest revision and per-service current deliveries come from the same
 * delivery views. A concurrent read or malformed response must not mix a
 * different source/kind at the latest revision. Older services can still be current. */
export function latestDeliveryMatches(value: unknown, revision: number, source: unknown, expectedKinds?: unknown) {
  if (!Array.isArray(value)) return false
  const latest = value.filter(row => record(row) && row.program_revision === revision)
  if (revision === 0) return latest.length === 0 && value.length === 0 && source == null
  return latest.length > 0 && latest.every(row => row.source === source) &&
    (source !== 'DYNAMIC' || expectedKinds === undefined || sameKinds(latest.map(row => row.service), expectedKinds))
}
export function revisionItem(value: unknown) {
  return record(value) && integer(value.revision, 1) && sourceCheck(value.source) && optionalText(value.published_at) && list(value.kinds, nonemptyText) &&
    list(value.files, file => fields(file, { service: nonemptyText, file_id: nonemptyText })) &&
    (value.source === 'DYNAMIC' ? distinctKinds(value.kinds) && Array.isArray(value.kinds) && value.kinds.length > 0 && Array.isArray(value.files) && !value.files.length
      : Array.isArray(value.files) && value.files.length > 0)
}
export function catalogItem(value: unknown) {
  return record(value) && integer(value.id, 1) && (value.owner === 'GLOBAL' || value.owner === 'OWN') && nonemptyText(value.category) && named(value) &&
    (value.scope === undefined || (value.scope === 'COACH' && value.owner === 'OWN') || (value.scope === 'GLOBAL' && value.owner === 'GLOBAL')) &&
    fields(value, { equipment_level: optionalText, muscle_group: optionalText, description: optionalText, serving_label: optionalText, serving_grams: optionalNumber, kcal: optionalNumber, protein_g: optionalNumber, carb_g: optionalNumber, fat_g: optionalNumber, fiber_g: optionalNumber, default_unit: optionalText, default_note: optionalText })
}
