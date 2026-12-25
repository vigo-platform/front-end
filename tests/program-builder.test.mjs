import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyContent, normalizeContent, renumber, publishableKinds, nextDayNumber, emptyExercise,
  emptyMeal, emptyMealItem, emptySupplementItem, issueCode, issuesUnder, issueText, kindLabel,
  sourceLabel, mealTypeLabel, timingLabel, frequencyLabel, MEAL_TYPES, SUPPLEMENT_UNITS,
  SUPPLEMENT_TIMINGS, SUPPLEMENT_FREQUENCIES, FOOD_UNITS,
} from '../src/features/programs/utils/program-draft.ts'
import { errorTranslationKey } from '../src/shared/api/error-codes.ts'

test('empty draft content only contains kinds allowed by the purchase snapshot', () => {
  assert.deepEqual(emptyContent(['WORKOUT', 'NUTRITION']), { workout: { days: [] }, nutrition: { days: [] }, supplement: null })
  assert.deepEqual(emptyContent(['SUPPLEMENT']), { workout: null, nutrition: null, supplement: { items: [] } })
  assert.deepEqual(emptyContent([]), { workout: null, nutrition: null, supplement: null })
})

test('normalizeContent nulls sections of kinds outside the plan and fills missing allowed sections', () => {
  const content = { workout: { days: [{ day_number: 1, title: 'A', is_rest_day: false, notes: null, exercises: [] }] }, nutrition: { days: [] }, supplement: { items: [] } }
  const normalized = normalizeContent(content, ['WORKOUT'])
  assert.equal(normalized.workout.days.length, 1)
  assert.equal(normalized.nutrition, null)
  assert.equal(normalized.supplement, null)
  assert.deepEqual(normalizeContent(null, ['NUTRITION']), { workout: null, nutrition: { days: [] }, supplement: null })
})

test('renumber keeps positions 1..n in array order for exercises, meals, items and supplements', () => {
  const content = {
    workout: { days: [{ day_number: 2, title: 'A', is_rest_day: false, notes: null, exercises: [
      { ...emptyExercise(9), name: 'a' }, { ...emptyExercise(7), name: 'b' },
    ] }] },
    nutrition: { days: [{ day_number: 1, title: 'D', notes: null, meals: [
      { ...emptyMeal(5, false), items: [{ ...emptyMealItem(4), name: 'x' }, { ...emptyMealItem(8), name: 'y' }] },
      { ...emptyMeal(6, false), items: [] },
    ] }] },
    supplement: { items: [{ ...emptySupplementItem(3), name: 's1' }, { ...emptySupplementItem(2), name: 's2' }] },
  }
  const next = renumber(content)
  assert.deepEqual(next.workout.days[0].exercises.map(ex => ex.position), [1, 2])
  assert.deepEqual(next.nutrition.days[0].meals.map(meal => meal.position), [1, 2])
  assert.deepEqual(next.nutrition.days[0].meals[0].items.map(item => item.position), [1, 2])
  assert.deepEqual(next.supplement.items.map(item => item.position), [1, 2])
})

test('publishableKinds mirrors the server rule: rest days, empty meals and empty lists are not publishable', () => {
  const empty = emptyContent(['WORKOUT', 'NUTRITION', 'SUPPLEMENT'])
  assert.deepEqual(publishableKinds(empty), [])
  const restOnly = {
    workout: { days: [{ day_number: 1, title: 'Rest', is_rest_day: true, notes: null, exercises: [] }] },
    nutrition: { days: [{ day_number: 1, title: 'D', notes: null, meals: [{ ...emptyMeal(1, false), items: [] }] }] },
    supplement: { items: [] },
  }
  assert.deepEqual(publishableKinds(restOnly), [])
  const full = {
    workout: { days: [{ day_number: 1, title: 'A', is_rest_day: false, notes: null, exercises: [emptyExercise(1)] }] },
    nutrition: { days: [{ day_number: 1, title: 'D', notes: null, meals: [{ ...emptyMeal(1, false), items: [emptyMealItem(1)] }] }] },
    supplement: { items: [emptySupplementItem(1)] },
  }
  assert.deepEqual(publishableKinds(full), ['WORKOUT', 'NUTRITION', 'SUPPLEMENT'])
})

test('nextDayNumber returns the first unused day between 1 and 7', () => {
  assert.equal(nextDayNumber([]), 1)
  assert.equal(nextDayNumber([{ day_number: 1 }, { day_number: 2 }]), 3)
  assert.equal(nextDayNumber([{ day_number: 1 }, { day_number: 3 }]), 2)
  assert.equal(nextDayNumber([1, 2, 3, 4, 5, 6, 7].map(day_number => ({ day_number }))), 7)
})

test('validation issues are located by exact path or by section prefix', () => {
  const issues = [
    { path: 'workout.days[0].exercises[0].sets', code: 'OUT_OF_RANGE' },
    { path: 'workout.days[0].title', code: 'REQUIRED' },
    { path: 'workout.days[1].exercises[2].name', code: 'REQUIRED' },
    { path: 'nutrition.days[0].meals[0].items[1].amount', code: 'OUT_OF_RANGE' },
  ]
  assert.equal(issueCode(issues, 'workout.days[0].exercises[0].sets'), 'OUT_OF_RANGE')
  assert.equal(issueCode(issues, 'workout.days[0].exercises[1].sets'), undefined)
  assert.equal(issuesUnder(issues, 'workout.days[0]').length, 2)
  assert.equal(issuesUnder(issues, 'workout.days').length, 3)
  assert.equal(issuesUnder(issues, 'nutrition.days[0]').length, 1)
  assert.equal(issuesUnder(issues, 'supplement').length, 0)
  assert.match(issueText('CATALOG_ITEM_NOT_FOUND', false), /catalogue/i)
  assert.match(issueText('OUT_OF_RANGE', true), /محدوده/)
  assert.match(issueText(undefined, false), /invalid/i)
})

test('error codes of the dynamic program map to their localized keys', () => {
  const expected = {
    PROGRAM_KIND_NOT_IN_PLAN: 'errors.programKindNotInPlan',
    PROGRAM_DRAFT_CONFLICT: 'errors.programDraftConflict',
    PROGRAM_DRAFT_CHANGED: 'errors.programDraftChanged',
    PROGRAM_DRAFT_NOT_FOUND: 'errors.programDraftNotFound',
    PROGRAM_EMPTY: 'errors.programEmpty',
    PROGRAM_REVISION_CONFLICT: 'errors.programRevisionConflict',
    PROGRAM_NOT_ASSIGNED: 'errors.programNotAssigned',
    PROGRAM_SOURCE_NOT_FILE: 'errors.programSourceNotFile',
    PROGRAM_TOO_LARGE: 'errors.programTooLarge',
    ASSESSMENT_REVISION_MISMATCH: 'errors.assessmentRevisionMismatch',
    SUBSCRIPTION_NOT_ACTIVE: 'errors.subscriptionNotActive',
  }
  for (const [code, key] of Object.entries(expected)) {
    assert.equal(errorTranslationKey(code, 400, 'errors.action'), key, code)
  }
  // Generic status fallbacks stay unchanged for unrelated codes.
  assert.equal(errorTranslationKey('SOMETHING_ELSE', 403, 'errors.action'), 'errors.forbidden')
})

test('labels and option lists cover the contract enums', () => {
  assert.equal(kindLabel('WORKOUT', false), 'Workout program')
  assert.equal(kindLabel('SUPPLEMENT', true), 'برنامه مکمل')
  assert.equal(sourceLabel('DYNAMIC', false), 'Built in the app')
  assert.equal(sourceLabel(null, false), 'Not published')
  assert.equal(mealTypeLabel('POST_WORKOUT', false), 'post workout')
  assert.equal(timingLabel('BEFORE_SLEEP', false), 'before sleep')
  assert.equal(frequencyLabel('TRAINING_DAYS', false), 'training days')
  assert.deepEqual(MEAL_TYPES, ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'PRE_WORKOUT', 'POST_WORKOUT'])
  assert.deepEqual(FOOD_UNITS, ['SERVING', 'GRAM'])
  assert.equal(SUPPLEMENT_UNITS.length, 7)
  assert.equal(SUPPLEMENT_TIMINGS.length, 6)
  assert.equal(SUPPLEMENT_FREQUENCIES.length, 5)
})
