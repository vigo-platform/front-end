import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const load = name => server.ssrLoadModule('/src/features/dynamic-program/' + name)
const { savePayload, emptyDraft, publishableKinds, moveDay, currentDelivery, validationIssues, nextDay } = await load('model.ts')
const { dynamicProgramService: api } = await load('service.ts')
const { needsReload, dynamicError } = await load('errors.ts')
const { dynamicProgramCopy } = await load('copy.ts')
const { SnapshotView } = await load('SnapshotView.tsx')
const { ApiError } = await server.ssrLoadModule('/src/shared/api/client.ts')

const document = {
  workout: { days: [{ day_number: 1, title: 'Training', is_rest_day: false, notes: 'Coach note', exercises: [
    { position: 9, exercise_id: 1, name: 'Resolved name', sets: 4, reps_min: 8, reps_max: 12, rest_seconds: 90, rpe: 7.5, exercise: { name: 'snapshot only' } },
    { position: 7, exercise_id: null, name: 'Custom exercise', sets: 3, duration_seconds: 45 },
  ] }] },
  nutrition: { days: [{ day_number: 1, title: 'Day one', meals: [{ position: 5, meal_type: 'BREAKFAST', title: 'Meal', time_hint: '07:30', items: [{ position: 5, food_id: 3, amount: 100, unit: 'GRAM', kcal: 123 }, { position: 2, food_id: null, name: 'Custom food', amount: 1, unit: 'SERVING' }] }] }] },
  supplement: { items: [{ position: 8, supplement_id: 1, name: 'Resolved', dose: 1, unit: 'CAPSULE', timing: 'WITH_MEAL', frequency: 'DAILY' }] },
}

test('Bruno 63 strict whole draft request contains allowed kinds, ordered positions and no snapshot metadata', () => {
  const request = JSON.parse(JSON.stringify(savePayload(document, ['WORKOUT', 'NUTRITION'], 0, 3)))
  assert.deepEqual(Object.keys(request), ['draft_version', 'assessment_revision', 'content'])
  assert.equal(request.draft_version, 0)
  assert.equal(request.assessment_revision, 3)
  assert.equal(request.content.supplement, null)
  const [first, second] = request.content.workout.days[0].exercises
  assert.deepEqual(first, { position: 1, exercise_id: 1, sets: 4, reps_min: 8, reps_max: 12, rest_seconds: 90, rpe: 7.5 })
  assert.equal(second.name, 'Custom exercise')
  assert.equal(second.position, 2)
  assert.equal(request.content.nutrition.days[0].meals[0].position, 1)
  assert.equal(request.content.nutrition.days[0].meals[0].items[0].kcal, undefined)
  assert.equal(savePayload(emptyDraft(), ['WORKOUT'], 1, null).assessment_revision, undefined)
  assert.equal(document.workout.days[0].exercises[0].position, 9)
})

test('only nonempty entitled kinds publish; rest days and meals without items are not publishable', () => {
  assert.deepEqual(publishableKinds(document, ['NUTRITION']), ['NUTRITION'])
  const empty = { workout: { days: [{ day_number: 2, title: 'Rest', is_rest_day: true, exercises: [] }] }, nutrition: { days: [{ meals: [{ items: [] }] }] }, supplement: { items: [] } }
  assert.deepEqual(publishableKinds(empty, ['WORKOUT', 'NUTRITION', 'SUPPLEMENT']), [])
  assert.equal(nextDay([{ day_number: 1 }, { day_number: 3 }]), 2)
  assert.deepEqual(moveDay([{ day_number: 1, title: 'First' }, { day_number: 3, title: 'Third' }], 1, -1), [{ day_number: 1, title: 'Third' }, { day_number: 3, title: 'First' }])
})

test('Bruno 73/74 preserve field paths and require explicit reload after concurrency errors', () => {
  const issues = [{ path: 'workout.days[0].exercises[0].sets', code: 'OUT_OF_RANGE' }, { path: 'workout.days[0].exercises[1].name', code: 'REQUIRED' }]
  assert.deepEqual(validationIssues({ issues: [...issues, null, { path: 3, code: 'BAD' }] }), issues)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_DRAFT_CONFLICT', 409, { draft_version: 2 })), true)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_REVISION_CONFLICT', 409, { program_revision: 3 })), true)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_DRAFT_CHANGED', 409, { draft_version: 3 })), true)
  assert.equal(needsReload(new ApiError(null, 'ASSESSMENT_REVISION_MISMATCH', 409, null)), true)
  assert.equal(needsReload(new ApiError(null, 'VALIDATION_FAILED', 400, { issues })), false)
  assert.equal(dynamicError(new ApiError(null, 'PROGRAM_EMPTY', 409, null), 'publishError'), 'dynamicProgram.empty')
})

test('Bruno clients use exact routes, method, bearer, version and no-store', async () => {
  const original = globalThis.fetch
  const calls = []
  const overview = { subscription_id: 22, allowed_kinds: ['WORKOUT'], assessment: { available: false }, delivery: { program_revision: 4, services: [] }, draft: { draft_version: 0 } }
  const draft = { subscription_id: 22, draft_version: 0, allowed_kinds: ['WORKOUT'], assessment_revision: null, content: null }
  const saved = { ...draft, draft_version: 1, content: document, summary: {} }
  const published = { subscription_id: 22, program_revision: 5, source: 'DYNAMIC', kinds: ['WORKOUT'] }
  const deliveries = [{ service: 'WORKOUT', source: 'DYNAMIC', program_revision: 5, content: { days: [] } }, { service: 'NUTRITION', source: 'FILE', program_revision: 6, content: null }]
  const responses = [overview, draft, saved, { content: [{ id: 8 }], totalElements: 41, page: 1, size: 20 }, { content: [], totalElements: 0, page: 0, size: 20 }, { content: [], totalElements: 0, page: 0, size: 20 }, published,
    { subscription_id: 22, current_revision: 6, items: [] }, { revision: 6, source: 'FILE', files: [{ service: 'NUTRITION', file_id: 'file' }], content: null }, { subscription_id: 22, program_revision: 6, source: 'FILE', content: null, deliveries }]
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    return new Response(JSON.stringify({ success: true, data: responses.shift() }), { status: 200 })
  }
  try {
    await api.overview('coach', 22)
    await api.draft('coach', 22)
    await api.save('coach', 22, savePayload(document, ['WORKOUT'], 0, null))
    const page = await api.catalog('coach', 'exercises', 1, { q: 'squat', category: 'STRENGTH', equipment_level: 'GYM' })
    assert.equal(page.totalPages, 3)
    await api.catalog('coach', 'foods', 0, { q: 'egg', category: 'PROTEIN', equipment_level: 'ignored' })
    await api.catalog('coach', 'supplements', 0, { q: '', category: '' })
    await api.publish('coach', 22, 4, 1)
    await api.revisions('coach', 22)
    await api.revision('coach', 22, 6)
    const result = await api.athlete('athlete', 22)
    assert.equal(currentDelivery(result.deliveries, 'WORKOUT').source, 'DYNAMIC')
    assert.equal(currentDelivery(result.deliveries, 'NUTRITION').source, 'FILE')
    assert.equal(result.source, 'FILE')
    assert.equal(result.content, null)
    const path = '/api/v1/coaches/me/subscriptions/22/program'
    assert.ok(calls[0].url.endsWith(path))
    assert.ok(calls[1].url.endsWith(path + '/draft'))
    assert.equal(calls[2].options.method, 'PUT')
    assert.equal(JSON.parse(calls[2].options.body).draft_version, 0)
    assert.match(calls[3].url, /program-catalog\/exercises\?page=1&size=20&q=squat&category=STRENGTH&equipment_level=GYM/)
    assert.doesNotMatch(calls[4].url, /equipment_level/)
    assert.match(calls[5].url, /program-catalog\/supplements\?page=0&size=20/)
    assert.ok(calls[6].url.endsWith(path + '/publish'))
    assert.equal(calls[6].options.method, 'POST')
    assert.deepEqual(JSON.parse(calls[6].options.body), { expected_revision: 4, draft_version: 1 })
    assert.ok(calls[7].url.endsWith(path + '/revisions'))
    assert.ok(calls[8].url.endsWith(path + '/revisions/6'))
    assert.ok(calls[9].url.endsWith('/api/v1/users/me/subscriptions/22/program'))
    assert.ok(calls.every(call => call.options.cache === 'no-store'))
    assert.equal(calls[9].options.headers.get('Authorization'), 'Bearer athlete')
  } finally { globalThis.fetch = original }
})

test('Bruno 74–77 API errors are not converted to successful drafts or fallback file links', async () => {
  const original = globalThis.fetch
  try {
    for (const [status, code, data] of [[409, 'PROGRAM_DRAFT_CONFLICT', { draft_version: 2 }], [403, 'FORBIDDEN', null], [404, 'NOT_FOUND', null], [404, 'PROGRAM_NOT_ASSIGNED', null]]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ success: false, code, data }), { status })
      await assert.rejects(api.draft('coach', 22), err => err.code === code && err.status === status)
    }
  } finally { globalThis.fetch = original }
})

test('snapshot reader renders frozen names, notes, unknown macros, and no editable inputs in both languages', async () => {
  const snapshot = { schema: 1, kinds: ['WORKOUT', 'NUTRITION', 'SUPPLEMENT'],
    workout: { summary: { training_days: 1, rest_days: 0, total_exercises: 1, total_sets: 4 }, days: [{ day_number: 1, title: 'Day one', is_rest_day: false, notes: 'Frozen day note', exercises: [{ position: 1, exercise: { name: 'Frozen squat', name_fa: 'اسکوات ثبت‌شده' }, sets: 4, reps_min: 8, reps_max: 12, rest_seconds: 90 }] }] },
    nutrition: { summary: { days: 1, meals: 1, unknown_items: 1 }, days: [{ day_number: 1, title: 'Meal day', totals: { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, unknown_items: 1 }, meals: [{ position: 1, title: 'Meal', meal_type: 'BREAKFAST', items: [{ position: 1, food: null, name: 'Custom food', amount: 1, unit: 'SERVING', kcal: null, protein_g: null, carb_g: null, fat_g: null }], totals: { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, unknown_items: 1 } }] }] },
    supplement: { summary: { count: 1 }, items: [{ position: 1, name: 'Coach-selected item', supplement: null, dose: 1, unit: 'CAPSULE', timing: 'WITH_MEAL', frequency: 'DAILY' }] },
  }
  for (const language of ['en', 'fa']) {
    const i18n = createInstance()
    await i18n.init({ lng: language, fallbackLng: false, resources: { en: { translation: { dynamicProgram: dynamicProgramCopy.en } }, fa: { translation: { dynamicProgram: dynamicProgramCopy.fa } } } })
    const html = renderToStaticMarkup(h(I18nextProvider, { i18n }, h(SnapshotView, { snapshot })))
    assert.match(html, language === 'en' ? /Frozen squat/ : /اسکوات ثبت‌شده/)
    assert.match(html, /Frozen day note/)
    assert.match(html, /Custom food/)
    assert.match(html, language === 'en' ? /items have unknown nutrition values/ : /ارزش غذایی/)
    assert.doesNotMatch(html, /<input|<textarea|dynamicProgram\./)
  }
  assert.deepEqual(Object.keys(dynamicProgramCopy.en).sort(), Object.keys(dynamicProgramCopy.fa).sort())
})
