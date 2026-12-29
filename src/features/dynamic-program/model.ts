import type { AthleteDelivery, CatalogItem, DraftDocument, DraftView, ProgramKind, ProgramIssue, WorkoutDay, NutritionDay, ProgramOverview, SaveDraftRequest } from './types'

export const kinds: ProgramKind[] = ['WORKOUT', 'NUTRITION', 'SUPPLEMENT']
export const sectionKey = { WORKOUT: 'workout', NUTRITION: 'nutrition', SUPPLEMENT: 'supplement' } as const
export type DeliveryMethod = 'file' | 'dynamic'
export function deliveryMethodFor(overview:ProgramOverview | undefined,service:string):DeliveryMethod {
  return overview?.delivery.services.find(row=>row.service===service)?.source==='DYNAMIC' ? 'dynamic' : 'file'
}
/** A published source takes precedence over an older structured draft. Only an
 * undelivered service defaults to Build when a structured section exists. */
export function initialDeliveryMethods(overview: ProgramOverview, content: DraftDocument | null | undefined): Partial<Record<ProgramKind, DeliveryMethod>> {
  return Object.fromEntries(overview.allowed_kinds.map(kind => {
    const current = overview.delivery.services.find(row => row.service === kind)
    return [kind, current ? deliveryMethodFor(overview, kind) : content?.[sectionKey[kind]] != null ? 'dynamic' : 'file']
  }))
}
export function overviewMatchesDelivery(overview: ProgramOverview | undefined, subscriptionId: number, revision: number) {
  return !!overview && overview.subscription_id === subscriptionId && overview.delivery.program_revision === revision
}
/** Both panels must observe the same server revision, draft and assessment before writing. */
export function sameProgramOverview(a: ProgramOverview, b: ProgramOverview) {
  return overviewMatchesDelivery(a, b.subscription_id, b.delivery.program_revision) &&
    a.delivery.status === b.delivery.status && a.delivery.services.length === b.delivery.services.length &&
    a.delivery.services.every(row=>b.delivery.services.some(other=>other.service===row.service && other.source===row.source && other.program_revision===row.program_revision)) &&
    a.draft.draft_version === b.draft.draft_version && a.draft.has_unpublished_changes === b.draft.has_unpublished_changes &&
    (a.draft.unpublished_kinds === undefined || b.draft.unpublished_kinds === undefined ? a.draft.unpublished_kinds === b.draft.unpublished_kinds : sameProgramKinds(a.draft.unpublished_kinds,b.draft.unpublished_kinds)) &&
    a.subscription_status === b.subscription_status && sameProgramKinds(a.allowed_kinds,b.allowed_kinds) &&
    a.assessment.available === b.assessment.available && a.assessment.revision === b.assessment.revision
}
export const emptyDraft = (): DraftDocument => ({ workout: null, nutrition: null, supplement: null })
export const mealTypes = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'PRE_WORKOUT', 'POST_WORKOUT']
export const foodUnits = ['SERVING', 'GRAM']
export const supplementUnits = ['GRAM', 'MILLIGRAM', 'CAPSULE', 'TABLET', 'SCOOP', 'MILLILITER', 'DROP']
export const timings = ['MORNING', 'PRE_WORKOUT', 'POST_WORKOUT', 'WITH_MEAL', 'BEFORE_SLEEP', 'ANYTIME']
export const frequencies = ['DAILY', 'TRAINING_DAYS', 'REST_DAYS', 'WEEKLY', 'AS_NEEDED']
export const catalogName = (item: Pick<CatalogItem, 'name' | 'name_fa' | 'name_en'>, fa: boolean) =>
  (fa ? item.name_fa || item.name || item.name_en : item.name_en || item.name || item.name_fa) || ''
export const programNumber = (value: number, fa: boolean) => value.toLocaleString(fa ? 'fa-IR' : 'en-US', { maximumFractionDigits: 2 })
export function sameProgramKinds(a: ProgramKind[], b: ProgramKind[]) {
  return a.length === b.length && a.every(kind => b.includes(kind))
}
/** The overview and draft are separate Bruno requests and can race another session. */
export function draftMatchesOverview(draft: Pick<DraftView, 'subscription_id' | 'draft_version' | 'allowed_kinds'>, overview: ProgramOverview) {
  return draft.subscription_id === overview.subscription_id && draft.draft_version === overview.draft.draft_version &&
    sameProgramKinds(draft.allowed_kinds, overview.allowed_kinds)
}
export const nextDay = (days: { day_number: number }[]) => [1, 2, 3, 4, 5, 6, 7].find(n => !days.some(d => d.day_number === n))
export function ordered<T extends { position: number }>(list: T[]): T[] {
  return list.map((item, index) => ({ ...item, position: index + 1 }))
}
export function move<T>(list: T[], index: number, step: number): T[] {
  const next = index + step
  if (next < 0 || next >= list.length) return list
  const result = [...list]; [result[index], result[next]] = [result[next], result[index]]
  return result
}
export function sortDays<T extends { day_number: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.day_number - b.day_number)
}
/** The API persists days sorted by day_number, so swap their numbers as well as positions. */
export function moveDay<T extends { day_number: number }>(list: T[], index: number, step: number): T[] {
  const target = index + step
  if (target < 0 || target >= list.length) return list
  return sortDays(list.map((day, i) => i === index ? { ...day, day_number: list[target].day_number } : i === target ? { ...day, day_number: list[index].day_number } : day))
}
export const replace = <T>(list: T[], index: number, item: T) => list.map((value, i) => i === index ? item : value)
export const remove = <T>(list: T[], index: number) => list.filter((_, i) => index !== i)

function workoutDays(days: WorkoutDay[]) {
  return sortDays(days).map(d => ({ day_number: d.day_number, title: d.title, is_rest_day: d.is_rest_day, notes: d.notes, exercises: ordered(d.exercises).map(e => ({
    position: e.position, exercise_id: e.exercise_id, name: e.exercise_id === null ? e.name : undefined, sets: e.sets, reps_min: e.reps_min, reps_max: e.reps_max, duration_seconds: e.duration_seconds, rest_seconds: e.rest_seconds, tempo: e.tempo, rpe: e.rpe, notes: e.notes,
  })) }))
}
function nutritionDays(days: NutritionDay[]) {
  return sortDays(days).map(d => ({ day_number: d.day_number, title: d.title, notes: d.notes, meals: ordered(d.meals).map(m => ({
    position: m.position, meal_type: m.meal_type, title: m.title, time_hint: m.time_hint, notes: m.notes, items: ordered(m.items).map(i => ({
      position: i.position, food_id: i.food_id, name: i.food_id === null ? i.name : undefined, amount: i.amount, unit: i.unit, note: i.note,
    })),
  })) }))
}
/** Strict Bruno 63 envelope. Never send frozen snapshot fields, display names or UI state. */
export function savePayload(content: DraftDocument, allowed: ProgramKind[], version: number, assessment: number | null): SaveDraftRequest {
  return {
    draft_version: version,
    ...(assessment != null ? { assessment_revision: assessment } : {}),
    content: {
      workout: allowed.includes('WORKOUT') && content.workout ? { days: workoutDays(content.workout.days) } : null,
      nutrition: allowed.includes('NUTRITION') && content.nutrition ? { days: nutritionDays(content.nutrition.days) } : null,
      supplement: allowed.includes('SUPPLEMENT') && content.supplement ? { items: ordered(content.supplement.items).map(i => ({
        position: i.position, supplement_id: i.supplement_id, name: i.supplement_id === null ? i.name : undefined, dose: i.dose, unit: i.unit, timing: i.timing, frequency: i.frequency, notes: i.notes,
      })) } : null,
    },
  }
}
export function publishableKinds(content: DraftDocument, allowed: ProgramKind[]) {
  return allowed.filter(kind => kind === 'WORKOUT' ? content.workout?.days.some(d => !d.is_rest_day && d.exercises.length) : kind === 'NUTRITION' ? content.nutrition?.days.some(d => d.meals.some(m => m.items.length)) : content.supplement?.items.length)
}
/** Publish only changed selected kinds (or restore a selected FILE delivery).
 * Older overviews omit the per-kind flags; preserve their coarse eligibility. */
export function publicationKinds(overview: ProgramOverview, selected: ProgramKind[]) {
  if (overview.draft.draft_version <= 0) return []
  return selected.filter(kind => (overview.draft.unpublished_kinds?.includes(kind) ?? overview.draft.has_unpublished_changes) ||
    overview.delivery.services.find(d => d.service === kind)?.source !== 'DYNAMIC')
}
export function canPublishDraft(overview: ProgramOverview, publishable: ProgramKind[]) {
  return publicationKinds(overview, publishable).length > 0
}
/** Bruno 67 accepts selected kinds; file-selected saved content is retained but excluded. */
export function structuredPublishScope(content:DraftDocument,allowed:ProgramKind[],methods:Partial<Record<ProgramKind,DeliveryMethod>>) {
  const publishable=publishableKinds(content,allowed)
  const fileDraftKinds=allowed.filter(kind=>methods[kind]==='file' && content[sectionKey[kind]]!=null)
  return {publishable,conflicting:publishable.filter(kind=>methods[kind]==='file'),fileDraftKinds}
}
export function structuredReplacements(overview: ProgramOverview | undefined, services: string[]) {
  return services.filter(service => overview?.delivery.services.some(d => d.service === service && d.source === 'DYNAMIC'))
}
export function currentDelivery(deliveries: AthleteDelivery[], service: string) {
  return deliveries.find(d => d.service === service)
}
export function assessmentForDraft(overview: ProgramOverview, stored: number | null) {
  return stored ?? (overview.assessment.available ? overview.assessment.revision : null)
}
export function validationIssues(data: unknown): ProgramIssue[] {
  if (!data || typeof data !== 'object' || !('issues' in data) || !Array.isArray(data.issues)) return []
  return data.issues.filter((i): i is ProgramIssue => !!i && typeof i.path === 'string' && typeof i.code === 'string')
}
