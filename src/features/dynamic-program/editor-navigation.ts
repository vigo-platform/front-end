import type { DraftDocument, ProgramKind, ProgramIssue, WorkoutDay, NutritionDay } from './types'
import { sortDays } from './model'
import { validateEditableDraft } from './editor-validation'

export const daySlots = [1, 2, 3, 4, 5, 6, 7] as const
/** Select a real day after deletion or draft reload without changing DTO numbering. */
export function selectedDayNumber(days: {day_number:number}[], requested: number): number {
  return days.some(day=>day.day_number===requested) ? requested : sortDays(days)[0]?.day_number ?? 1
}
export type EditorRowKind = 'workoutDay' | 'nutritionDay' | 'exercise' | 'meal' | 'food' | 'supplement'
export type EditorLocation = {
  kind: ProgramKind; row: EditorRowKind; path: string; fieldPath: string
  dayNumber?: number; mealIndex?: number; index?: number
}

/** Resolve an issue against existing DTO rows. These indexes are never UI keys. */
export function editorLocation(content: DraftDocument, path: string): EditorLocation | undefined {
  const supp = /^supplement\.items\[(\d+)\](?:\.[a-z_]+)?$/.exec(path)
  if (supp) {
    const index = Number(supp[1])
    if (content.supplement?.items[index]) return {kind:'SUPPLEMENT',row:'supplement',path:`supplement.items[${index}]`,fieldPath:path,index}
    return
  }
  const match = /^(workout|nutrition)\.days\[(\d+)\](.*)$/.exec(path)
  if (!match) return
  const di = Number(match[2]), tail = match[3]
  const dayPath = `${match[1]}.days[${di}]`
  if (match[1] === 'workout') {
    const day = sortDays(content.workout?.days ?? [])[di]
    if (!day) return
    const ex = /^\.exercises\[(\d+)\](?:\.[a-z_]+)?$/.exec(tail)
    if (ex) {
      const index = Number(ex[1])
      if (day.exercises[index]) return {kind:'WORKOUT',row:'exercise',path:`${dayPath}.exercises[${index}]`,fieldPath:path,dayNumber:day.day_number,index}
      return
    }
    if (!tail || /^\.[a-z_]+$/.test(tail)) return {kind:'WORKOUT',row:'workoutDay',path:dayPath,fieldPath:tail === '.exercises' ? dayPath + '.is_rest_day' : path,dayNumber:day.day_number}
  } else {
    const day = sortDays(content.nutrition?.days ?? [])[di]
    if (!day) return
    const meal = /^\.meals\[(\d+)\](.*)$/.exec(tail)
    if (meal) {
      const mealIndex = Number(meal[1]), value = day.meals[mealIndex]
      if (!value) return
      const mealPath = `${dayPath}.meals[${mealIndex}]`
      const food = /^\.items\[(\d+)\](?:\.[a-z_]+)?$/.exec(meal[2])
      if (food) {
        const index = Number(food[1])
        if (value.items[index]) return {kind:'NUTRITION',row:'food',path:`${mealPath}.items[${index}]`,fieldPath:path,dayNumber:day.day_number,mealIndex,index}
        return
      }
      if (!meal[2] || /^\.[a-z_]+$/.test(meal[2])) return {kind:'NUTRITION',row:'meal',path:mealPath,fieldPath:path,dayNumber:day.day_number,mealIndex}
      return
    }
    if (!tail || /^\.[a-z_]+$/.test(tail)) return {kind:'NUTRITION',row:'nutritionDay',path:dayPath,fieldPath:path,dayNumber:day.day_number}
  }
}

/** Form validation reuses the established draft rules; other rows are checked
 * on explicit Save draft, so a coach can repair them individually. */
export function validateEditorRow(content: DraftDocument, kind: ProgramKind, path: string): ProgramIssue[] {
  return validateEditableDraft(content,[kind]).filter(issue => issue.path === path ||
    (issue.path.startsWith(path + '.') && /^[a-z_]+$/.test(issue.path.slice(path.length + 1))))
}

/** Copy into an empty slot only. JSON drops the editor identity symbols while
 * preserving every DTO value and the local catalog display names. */
export function copyDay<T extends WorkoutDay | NutritionDay>(days: T[], day: T, target: number): T[] {
  if (!daySlots.some(n => n===target) || days.some(d => d.day_number===target)) return days
  const clone = JSON.parse(JSON.stringify(day)) as T
  return sortDays([...days,{...clone,day_number:target}])
}
