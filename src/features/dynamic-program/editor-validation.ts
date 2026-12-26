import { editorIdentity } from './editor-identity'
import { foodUnits, frequencies, mealTypes, sectionKey, sortDays, supplementUnits, timings } from './model'
import type { DraftDocument, ProgramIssue, ProgramKind } from './types'

/** Fast feedback for the editable fields in Bruno 63 / ProgramDocumentCodec.
 * Backend validation, entitlement, catalog, assessment and revision checks remain authoritative. */
export function validateEditableDraft(content: DraftDocument, allowed: ProgramKind[]): ProgramIssue[] {
  const issues: ProgramIssue[] = []
  const issue = (path: string, code: string) => issues.push({ path, code })
  const requiredText = (path: string, value: string | null | undefined) => {
    if (!value?.trim()) issue(path, 'REQUIRED')
  }
  const int = (path: string, value: number | null | undefined, min: number, max: number, required = false) => {
    if (value == null) { if (required) issue(path, 'REQUIRED'); return }
    if (!Number.isInteger(value)) issue(path, 'INVALID_VALUE_TYPE')
    else if (value < min || value > max) issue(path, 'OUT_OF_RANGE')
  }
  const decimal = (path: string, value: number | null | undefined, min: number, max: number, factor: number, required = false) => {
    if (value == null) { if (required) issue(path, 'REQUIRED'); return }
    if (!Number.isFinite(value) || value < min || value > max) issue(path, 'OUT_OF_RANGE')
    else if (Math.abs(value * factor - Math.round(value * factor)) > 1e-8) issue(path, 'INVALID_FORMAT')
  }
  const choice = (path: string, value: string, values: string[]) => {
    if (!value) issue(path, 'REQUIRED')
    else if (!values.includes(value)) issue(path, 'UNKNOWN_VALUE')
  }
  if (allowed.includes('WORKOUT') && content.workout) {
    sortDays(content.workout.days).forEach((day, di) => {
      const path = `workout.days[${di}]`
      requiredText(path + '.title', day.title)
      if (day.is_rest_day && day.exercises.length) issue(path + '.exercises', 'NOT_ALLOWED')
      day.exercises.forEach((ex, ei) => {
        const p = path + `.exercises[${ei}]`
        if (ex.exercise_id == null) requiredText(p + '.name', ex.name)
        int(p + '.sets', ex.sets, 1, 20, true)
        int(p + '.reps_min', ex.reps_min, 1, 100)
        int(p + '.reps_max', ex.reps_max, 1, 100)
        int(p + '.duration_seconds', ex.duration_seconds, 1, 3600)
        int(p + '.rest_seconds', ex.rest_seconds, 0, 600)
        decimal(p + '.rpe', ex.rpe, 1, 10, 2)
        if (ex.reps_max != null && ex.reps_min == null) issue(p + '.reps_max', 'INVALID_COMBINATION')
        else if (ex.reps_max != null && ex.reps_min != null && ex.reps_max < ex.reps_min) issue(p + '.reps_max', 'OUT_OF_RANGE')
        if (ex.reps_min == null && ex.duration_seconds == null) issue(p + '.duration_seconds', 'REQUIRED')
      })
    })
  }
  if (allowed.includes('NUTRITION') && content.nutrition) {
    sortDays(content.nutrition.days).forEach((day, di) => {
      const path = `nutrition.days[${di}]`
      requiredText(path + '.title', day.title)
      day.meals.forEach((meal, mi) => {
        const p = path + `.meals[${mi}]`
        requiredText(p + '.title', meal.title)
        choice(p + '.meal_type', meal.meal_type, mealTypes)
        if (meal.time_hint?.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(meal.time_hint.trim())) issue(p + '.time_hint', 'INVALID_FORMAT')
        meal.items.forEach((item, ii) => {
          const field = p + `.items[${ii}]`
          if (item.food_id == null) requiredText(field + '.name', item.name)
          decimal(field + '.amount', item.amount, 0.01, 5000, 100, true)
          choice(field + '.unit', item.unit, foodUnits)
        })
      })
    })
  }
  if (allowed.includes('SUPPLEMENT') && content.supplement) {
    content.supplement.items.forEach((item, ii) => {
      const path = `supplement.items[${ii}]`
      if (item.supplement_id == null) requiredText(path + '.name', item.name)
      decimal(path + '.dose', item.dose, 0.01, 10000, 100, true)
      choice(path + '.unit', item.unit, supplementUnits)
      choice(path + '.timing', item.timing, timings)
      choice(path + '.frequency', item.frequency, frequencies)
    })
  }
  return mergeIssues(issues)
}

export function mergeIssues(...lists: ProgramIssue[][]): ProgramIssue[] {
  const seen = new Set<string>()
  return lists.flat().filter(issue => {
    const id = JSON.stringify([issue.path, issue.code])
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

export function issueKind(path: string): ProgramKind | undefined {
  return (Object.keys(sectionKey) as ProgramKind[]).find(kind => path === sectionKey[kind] || path.startsWith(sectionKey[kind] + '.'))
}

type PathToken = string | number
function tokens(path: string): PathToken[] {
  if (!/^[a-z_]+(?:\.[a-z_]+|\[\d+\])*$/i.test(path)) return []
  return [...path.matchAll(/([a-z_]+)|\[(\d+)\]/gi)].map(match => match[1] ?? Number(match[2]))
}
function valueAt(value: unknown, key: PathToken | symbol): unknown {
  return value != null && typeof value === 'object' ? (value as Record<PropertyKey, unknown>)[key] : undefined
}

/** Local rules are recomputed after edits. Preserve errors for unchanged server
 * fields, including across row reorder; drop errors whose value or dependent
 * field changed so the next save can revalidate them. */
export function reconcileServerIssues(issues: ProgramIssue[], before: DraftDocument, after: DraftDocument, changed: ProgramKind): ProgramIssue[] {
  return issues.flatMap(issue => {
    if (issueKind(issue.path) !== changed) return [issue]
    let old: unknown = before, next: unknown = after
    let oldParent: unknown, nextParent: unknown
    let path = ''
    const parts = tokens(issue.path)
    if (!parts.length) return []
    for (const token of parts) {
      oldParent = old; nextParent = next
      if (typeof token === 'number') {
        if (!Array.isArray(old) || !Array.isArray(next)) return []
        const oldRow = old[token]
        const id = valueAt(oldRow, editorIdentity)
        if (id == null) return []
        const index = next.findIndex(row => valueAt(row, editorIdentity) === id)
        if (index < 0) return []
        old = oldRow; next = next[index]; path += `[${index}]`
      } else {
        old = valueAt(old, token); next = valueAt(next, token); path += (path ? '.' : '') + token
      }
    }

    // Some server validation rules depend on another field, not just the value
    // named in the error. A changed dependency needs a fresh validation.
    const field = parts.at(-1)
    const dependencies = field === 'reps_max' || field === 'duration_seconds' ? ['reps_min']
      : field === 'name' ? ['exercise_id', 'food_id', 'supplement_id']
      : field === 'exercises' && issue.code === 'NOT_ALLOWED' ? ['is_rest_day'] : []
    if (dependencies.some(key => valueAt(oldParent, key) !== valueAt(nextParent, key))) return []
    // Position/day uniqueness is validated on the entire collection; let the
    // server (and the ordered editor) revalidate it after an edit.
    if (issue.code === 'DUPLICATE') return []
    if (issue.code === 'CATALOG_ITEM_NOT_FOUND') return old === next && old != null ? [{ ...issue, path }] : []
    const unchanged = Array.isArray(old) && Array.isArray(next) && issue.code === 'TOO_MANY'
      ? old.length === next.length : Object.is(old, next) || JSON.stringify(old) === JSON.stringify(next)
    return unchanged ? [{ ...issue, path }] : []
  })
}

const fieldLabels: Record<string, string> = {
  title: 'dayTitle', day_number: 'dayNumber', is_rest_day: 'restDay', notes: 'notes', note: 'notes',
  name: 'name', exercise_id: 'exercise', food_id: 'foodItem', supplement_id: 'supplementItem',
  sets: 'sets', reps_min: 'repsMin', reps_max: 'repsMax', duration_seconds: 'duration',
  rest_seconds: 'rest', rpe: 'rpe', tempo: 'tempo', meal_type: 'mealType', time_hint: 'time',
  amount: 'amount', dose: 'dose', unit: 'unit', timing: 'timing', frequency: 'frequency',
  position: 'position', days: 'days', exercises: 'exercises', meals: 'meals', items: 'items',
}

/** Human-readable hierarchy for the error summary; indexes stay internal. */
export function issueLocation(path: string, content: DraftDocument): { key: string; number?: number }[] {
  const kind = issueKind(path)
  if (!kind) return [{ key: 'PROGRAM' }]
  const parts: { key: string; number?: number }[] = [{ key: kind }]
  const steps = tokens(path)
  let current: unknown = content
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    if (typeof step === 'string') {
      current = valueAt(current, step)
      const index = steps[i + 1]
      if (typeof index === 'number') {
        current = valueAt(current, index)
        const key = step === 'days' ? 'day' : step === 'exercises' ? 'exerciseNumber' : step === 'meals' ? 'meal' : kind === 'NUTRITION' ? 'foodNumber' : 'supplementNumber'
        const number = step === 'days' ? valueAt(current, 'day_number') : undefined
        parts.push({ key, number: typeof number === 'number' ? number : index + 1 })
        i++
      } else if (i === steps.length - 1 && fieldLabels[step]) {
        parts.push({ key: step === 'title' && path.includes('.meals[') ? 'mealTitle' : fieldLabels[step] })
      }
    }
  }
  return parts
}
