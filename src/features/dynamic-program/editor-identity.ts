import type { DraftDocument } from './types'
import { sortDays } from './model'

/** Editor identity is independent from the API position. Symbols survive immutable spreads
 * but are never serialized to JSON or sent in the strict Bruno request. */
export const editorIdentity = Symbol('program-editor-row')
export interface EditorRow { [editorIdentity]?: string }
let sequence = 0

function identify<T extends EditorRow>(row: T, previous?: EditorRow): T {
  return { ...row, [editorIdentity]: row[editorIdentity] ?? previous?.[editorIdentity] ?? `program-row-${++sequence}` }
}

export function editorKey(row: EditorRow, fallback: number) {
  return row[editorIdentity] ?? fallback
}

/** Preserve React identity across edits and a confirmed save. On reload, omit previous. */
export function identifyDraft(content: DraftDocument, previous?: DraftDocument): DraftDocument {
  return {
    workout: content.workout ? { days: sortDays(content.workout.days).map(day => {
      const old = previous?.workout?.days.find(d => d.day_number === day.day_number)
      return identify({ ...day, exercises: day.exercises.map(ex => identify(ex, old?.exercises.find(e => e.position === ex.position))) }, old)
    }) } : null,
    nutrition: content.nutrition ? { days: sortDays(content.nutrition.days).map(day => {
      const old = previous?.nutrition?.days.find(d => d.day_number === day.day_number)
      return identify({ ...day, meals: day.meals.map(meal => {
        const oldMeal = old?.meals.find(m => m.position === meal.position)
        return identify({ ...meal, items: meal.items.map(item => identify(item, oldMeal?.items.find(i => i.position === item.position))) }, oldMeal)
      }) }, old)
    }) } : null,
    supplement: content.supplement ? { items: content.supplement.items.map(item => identify(item, previous?.supplement?.items.find(i => i.position === item.position))) } : null,
  }
}
