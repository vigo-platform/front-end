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
const { savePayload, emptyDraft, publishableKinds, canPublishDraft, structuredReplacements, moveDay, currentDelivery, validationIssues, nextDay, draftMatchesOverview, programNumber, deliveryMethodFor, structuredPublishScope, initialDeliveryMethods, overviewMatchesDelivery, sameProgramOverview } = await load('model.ts')
const { dynamicProgramService: api } = await load('service.ts')
const { needsReload, dynamicError, writeOutcomeUncertain } = await load('errors.ts')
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

const frozenWorkout = {
  days: [{ day_number: 1, title: 'Training', is_rest_day: false, exercises: [
    { position: 1, exercise: { name: 'Frozen exercise', name_fa: 'حرکت', id: 3, category: 'STRENGTH' }, sets: 2, reps_min: 5, rest_seconds: 30 },
  ] }], summary: { training_days: 1, rest_days: 0, total_exercises: 1, total_sets: 2 },
}
const frozenSupplement = {
  items: [{ position: 1, supplement: null, name: 'Custom item', unit: 'CAPSULE', dose: 1, timing: 'WITH_MEAL', frequency: 'DAILY' }],
  summary: { count: 1 },
}
const response = data => new Response(JSON.stringify({ success: true, data }), { status: 200 })

test('unchanged structured draft is not republishable solely because a different service was delivered as FILE', () => {
  const overview = {
    draft: { draft_version: 2, has_unpublished_changes: false },
    delivery: { source: 'FILE', program_revision: 4, services: [
      { service: 'WORKOUT', source: 'DYNAMIC', program_revision: 3 },
      { service: 'NUTRITION', source: 'FILE', program_revision: 4 },
    ] },
  }
  assert.equal(canPublishDraft(overview, ['WORKOUT']), false)
  assert.equal(canPublishDraft(overview, ['NUTRITION']), true)
  assert.equal(canPublishDraft(overview, ['WORKOUT', 'NUTRITION']), true)
  assert.equal(canPublishDraft(overview, ['SUPPLEMENT']), true)
  assert.equal(canPublishDraft({ ...overview, draft: { draft_version: 3, has_unpublished_changes: true } }, ['WORKOUT']), true)
  assert.equal(canPublishDraft({ ...overview, draft: { draft_version: 0, has_unpublished_changes: true } }, ['WORKOUT']), false)
  assert.equal(canPublishDraft(overview, []), false)
  assert.deepEqual(structuredReplacements(overview, ['WORKOUT', 'NUTRITION', 'SUPPLEMENT']), ['WORKOUT'])
  assert.deepEqual(structuredReplacements(overview, ['NUTRITION']), [])
})

test('delivery method is independent per service and Bruno 67 blocks file-selected nonempty draft sections', () => {
  const overview = { delivery: { services: [{ service:'WORKOUT', source:'DYNAMIC' },{ service:'NUTRITION', source:'FILE' }] } }
  assert.equal(deliveryMethodFor(overview,'WORKOUT'),'dynamic')
  assert.equal(deliveryMethodFor(overview,'NUTRITION'),'file')
  assert.equal(deliveryMethodFor(overview,'SUPPLEMENT'),'file')
  const scope=structuredPublishScope(document,['WORKOUT','NUTRITION','SUPPLEMENT'],{WORKOUT:'dynamic',NUTRITION:'file',SUPPLEMENT:'dynamic'})
  assert.deepEqual(scope.publishable,['WORKOUT','NUTRITION','SUPPLEMENT'])
  assert.deepEqual(scope.conflicting,['NUTRITION'])
  assert.deepEqual(scope.fileDraftKinds,['NUTRITION'])
  const partial={...document,nutrition:{days:[]}}
  const partialScope=structuredPublishScope(partial,['WORKOUT','NUTRITION','SUPPLEMENT'],{WORKOUT:'dynamic',NUTRITION:'file',SUPPLEMENT:'dynamic'})
  assert.deepEqual(partialScope.conflicting,[])
  assert.deepEqual(partialScope.fileDraftKinds,['NUTRITION'])
  const cleared={...document,nutrition:null}
  assert.deepEqual(structuredPublishScope(cleared,['WORKOUT','NUTRITION','SUPPLEMENT'],{WORKOUT:'dynamic',NUTRITION:'file',SUPPLEMENT:'dynamic'}),{publishable:['WORKOUT','SUPPLEMENT'],conflicting:[],fileDraftKinds:[]})
})

test('method defaults prioritize each published source and use draft content only for undelivered services', () => {
  const overview = { subscription_id:22, allowed_kinds:['WORKOUT','NUTRITION','SUPPLEMENT'], delivery:{program_revision:3,services:[{service:'WORKOUT',source:'DYNAMIC',program_revision:1},{service:'NUTRITION',source:'FILE',program_revision:3}]}}
  assert.deepEqual(initialDeliveryMethods(overview,document),{WORKOUT:'dynamic',NUTRITION:'file',SUPPLEMENT:'dynamic'})
  assert.deepEqual(initialDeliveryMethods(overview,null),{WORKOUT:'dynamic',NUTRITION:'file',SUPPLEMENT:'file'})
  assert.equal(overviewMatchesDelivery(overview,22,3),true)
  assert.equal(overviewMatchesDelivery(overview,22,2),false)
  assert.equal(overviewMatchesDelivery(overview,23,3),false)
  assert.equal(overviewMatchesDelivery(undefined,22,3),false)
  const base={...overview,subscription_status:'ACTIVE',assessment:{available:true,revision:1},draft:{draft_version:2,has_unpublished_changes:true}}
  assert.equal(sameProgramOverview(base,{...base,allowed_kinds:[...base.allowed_kinds].reverse(),delivery:{...base.delivery,services:[...base.delivery.services].reverse()}}),true)
  assert.equal(sameProgramOverview(base,{...base,draft:{...base.draft,draft_version:3}}),false)
  assert.equal(sameProgramOverview(base,{...base,assessment:{available:true,revision:2}}),false)
  assert.equal(sameProgramOverview(base,{...base,delivery:{...base.delivery,services:[{service:'WORKOUT',source:'FILE',program_revision:1},base.delivery.services[1]]}}),false)
})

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

test('overview and draft must agree on subscription, version and service entitlements, irrespective of order', () => {
  const draft = { subscription_id: 22, draft_version: 3, allowed_kinds: ['NUTRITION', 'WORKOUT'] }
  const overview = { subscription_id: 22, draft: { draft_version: 3 }, allowed_kinds: ['WORKOUT', 'NUTRITION'] }
  assert.equal(draftMatchesOverview(draft, overview), true)
  assert.equal(draftMatchesOverview(draft, { ...overview, subscription_id: 23 }), false)
  assert.equal(draftMatchesOverview(draft, { ...overview, draft: { draft_version: 4 } }), false)
  assert.equal(draftMatchesOverview(draft, { ...overview, allowed_kinds: ['WORKOUT', 'SUPPLEMENT'] }), false)
  assert.equal(draftMatchesOverview(draft, { ...overview, allowed_kinds: ['WORKOUT'] }), false)
  assert.equal(programNumber(12.5, true), '۱۲٫۵')
  assert.equal(programNumber(12.5, false), '12.5')
})

test('Bruno 73/74 preserve field paths and require explicit reload after concurrency errors', () => {
  const issues = [{ path: 'workout.days[0].exercises[0].sets', code: 'OUT_OF_RANGE' }, { path: 'workout.days[0].exercises[1].name', code: 'REQUIRED' }]
  assert.deepEqual(validationIssues({ issues: [...issues, null, { path: 3, code: 'BAD' }] }), issues)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_DRAFT_CONFLICT', 409, { draft_version: 2 })), true)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_REVISION_CONFLICT', 409, { program_revision: 3 })), true)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_DRAFT_CHANGED', 409, { draft_version: 3 })), true)
  assert.equal(needsReload(new ApiError(null, 'ASSESSMENT_REVISION_MISMATCH', 409, null)), true)
  assert.equal(needsReload(new ApiError(null, 'VALIDATION_FAILED', 400, { issues })), false)
  assert.equal(needsReload(new ApiError(null, 'SUBSCRIPTION_NOT_ACTIVE', 403, null)), true)
  assert.equal(needsReload(new ApiError(null, 'PROGRAM_DRAFT_NOT_FOUND', 404, null)), true)
  assert.equal(needsReload(new ApiError(null, 'FORBIDDEN', 403, null)), true)
  assert.equal(writeOutcomeUncertain(new TypeError('network failure')), true)
  assert.equal(writeOutcomeUncertain(new ApiError(null, 'INVALID_PROGRAM_RESPONSE', 502, null)), true)
  assert.equal(writeOutcomeUncertain(new ApiError(null, 'UNKNOWN_ERROR', 503, null)), true)
  assert.equal(writeOutcomeUncertain(new ApiError(null, 'VALIDATION_FAILED', 400, { issues })), false)
  assert.equal(writeOutcomeUncertain(new ApiError(null, 'PROGRAM_DRAFT_CONFLICT', 409, null)), false)
  assert.equal(dynamicError(new ApiError(null, 'PROGRAM_EMPTY', 409, null), 'publishError'), 'dynamicProgram.empty')
})

test('Bruno clients use exact routes, method, bearer, version and no-store', async () => {
  const original = globalThis.fetch
  const calls = []
  const overview = { subscription_id: 22, allowed_kinds: ['WORKOUT'], assessment: { available: false }, delivery: { program_revision: 4, source: 'FILE', services: [] }, draft: { draft_version: 0, has_unpublished_changes: false } }
  const draft = { subscription_id: 22, draft_version: 0, allowed_kinds: ['WORKOUT'], assessment_revision: null, content: null }
  const saved = { ...draft, draft_version: 1, content: document, summary: { workout: null, nutrition: null, supplement: null } }
  const published = { subscription_id: 22, program_revision: 5, source: 'DYNAMIC', kinds: ['WORKOUT'] }
  const deliveries = [{ service: 'WORKOUT', source: 'DYNAMIC', program_revision: 5, content: frozenWorkout }, { service: 'NUTRITION', source: 'FILE', program_revision: 6, content: null }]
  const responses = [overview, draft, saved, { content: [{ id: 8, name: 'Exercise', owner: 'GLOBAL', category: 'STRENGTH' }], totalElements: 41, page: 1, size: 20 }, { content: [], totalElements: 0, page: 0, size: 20 }, { content: [], totalElements: 0, page: 0, size: 20 }, published,
    { subscription_id: 22, current_revision: 6, items: [] }, { revision: 6, source: 'FILE', kinds: ['NUTRITION'], files: [{ service: 'NUTRITION', file_id: 'file' }], content: null }, { subscription_id: 22, program_revision: 6, source: 'FILE', content: null, kinds: [], deliveries }]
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
    await api.publish('coach', 22, 4, 1, { kinds: ['WORKOUT'], assessment_revision: null })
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
    assert.deepEqual(JSON.parse(calls[6].options.body), { expected_revision: 4, draft_version: 1, kinds: ['WORKOUT'] })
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
    assert.match(html, language === 'en' ? /Items with unknown nutrition values/ : /ارزش غذایی/)
    assert.match(html, language === 'en' ? /<bdi dir="ltr">8–12<\/bdi>/ : /<bdi dir="ltr">۸–۱۲<\/bdi>/)
    assert.doesNotMatch(html, /<input|<textarea|dynamicProgram\./)
  }
  assert.deepEqual(Object.keys(dynamicProgramCopy.en).sort(), Object.keys(dynamicProgramCopy.fa).sort())
})

test('Bruno 69–70 validate frozen snapshots and mixed deliveries in either publication order', async () => {
  const original = globalThis.fetch
  const workoutDelivery = { service: 'WORKOUT', source: 'DYNAMIC', program_revision: 2, content: frozenWorkout }
  const fileDelivery = { service: 'NUTRITION', source: 'FILE', program_revision: 1, content: null }
  const content = { schema: 1, kinds: ['WORKOUT'], workout: frozenWorkout }
  const latest = { subscription_id: 22, source: 'DYNAMIC', program_revision: 2, kinds: ['WORKOUT'], content, deliveries: [workoutDelivery, fileDelivery] }
  try {
    globalThis.fetch = async () => response(latest)
    assert.equal((await api.athlete('athlete', 22)).deliveries[1].source, 'FILE')
    const fileLatest = { ...latest, source: 'FILE', program_revision: 3, kinds: [], content: null, deliveries: [workoutDelivery, { ...fileDelivery, program_revision: 3 }] }
    globalThis.fetch = async () => response(fileLatest)
    assert.deepEqual((await api.athlete('athlete', 22)).deliveries[0].content, frozenWorkout)
    // Unsupported schema, missing nested arrays, duplicate service, unexpected source,
    // a file falsely carrying structured data, and a response for a different subscription.
    for (const invalid of [
      { ...latest, content: { ...content, schema: 2 } },
      { ...latest, content: { ...content, workout: null } },
      { ...latest, deliveries: [{ ...workoutDelivery, content: { ...frozenWorkout, days: [null] } }, fileDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, content: { ...frozenWorkout, days: [...frozenWorkout.days, ...frozenWorkout.days] } }, fileDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, content: { ...frozenWorkout, days: [{ ...frozenWorkout.days[0], exercises: [...frozenWorkout.days[0].exercises, ...frozenWorkout.days[0].exercises] }] } }, fileDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, content: { ...frozenWorkout, summary: null } }, fileDelivery] },
      { ...latest, deliveries: [workoutDelivery, workoutDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, program_revision: 3 }, fileDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, program_revision: 1 }, fileDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, program_revision: 1 }, { ...fileDelivery, program_revision: 2 }] },
      { ...latest, content: { ...content, kinds: ['WORKOUT', 'SUPPLEMENT'], supplement: frozenSupplement }, kinds: ['WORKOUT', 'SUPPLEMENT'] },
      { ...latest, deliveries: [{ ...workoutDelivery, service: 'PROGRAM' }, fileDelivery] },
      { ...latest, deliveries: [{ ...workoutDelivery, content: frozenSupplement }, fileDelivery] },
      { ...latest, deliveries: [workoutDelivery, { ...fileDelivery, source: 'OTHER' }] },
      { ...latest, deliveries: [workoutDelivery, { ...fileDelivery, content: frozenWorkout }] },
      { ...latest, subscription_id: 99 },
    ]) {
      globalThis.fetch = async () => response(invalid)
      await assert.rejects(api.athlete('athlete', 22), { code: 'INVALID_PROGRAM_RESPONSE', status: 502 })
    }
    const revision = { revision: 2, source: 'DYNAMIC', kinds: ['WORKOUT'], files: [], content }
    globalThis.fetch = async () => response(revision)
    assert.deepEqual((await api.revision('coach', 22, 2)).content, content)
    globalThis.fetch = async () => response({ ...revision, kinds: ['SUPPLEMENT'] })
    await assert.rejects(api.revision('coach', 22, 2), { code: 'INVALID_PROGRAM_RESPONSE' })
    globalThis.fetch = async () => response({ ...revision, source: 'FILE', content: null })
    await assert.rejects(api.revision('coach', 22, 2), { code: 'INVALID_PROGRAM_RESPONSE' })
  } finally { globalThis.fetch = original }
})

test('malformed draft and catalog responses fail without mounting an invalid editor', async () => {
  const original = globalThis.fetch
  try {
    const draft = { subscription_id: 22, draft_version: 1, allowed_kinds: ['WORKOUT'], content: { workout: { days: [null] }, nutrition: null, supplement: null } }
    globalThis.fetch = async () => response(draft)
    await assert.rejects(api.draft('coach', 22), { code: 'INVALID_PROGRAM_RESPONSE' })
    for (const data of [
      { ...draft, content: document, assessment_revision: '2' },
      { ...draft, content: { ...document, workout: { days: [...document.workout.days, ...document.workout.days] } } },
      { ...draft, content: { ...document, supplement: { items: [{ ...document.supplement.items[0], unit: 'UNSUPPORTED' }] } } },
    ]) {
      globalThis.fetch = async () => response(data)
      await assert.rejects(api.draft('coach', 22), { code: 'INVALID_PROGRAM_RESPONSE' })
    }
    for (const page of [
      { page: 0, size: 0.5, totalElements: 3, content: [] },
      { page: 0, size: 20, totalElements: 3, content: [null] },
      { page: 0, size: 20, totalElements: 3, content: [{ id: 1, category: 'STRENGTH', name: { bad: true }, owner: 'GLOBAL' }] },
      { page: 0, size: 20, totalElements: 2, content: Array.from({length: 2}, () => ({ id: 1, category: 'STRENGTH', name: 'Exercise', owner: 'GLOBAL' })) },
    ]) {
      globalThis.fetch = async () => response(page)
      await assert.rejects(api.catalog('coach', 'exercises', 0, { q: '', category: '' }), { code: 'INVALID_PROGRAM_RESPONSE' })
    }
    globalThis.fetch = async () => response({ page: 0, size: 20, totalElements: 0, content: [] })
    assert.equal((await api.catalog('coach', 'exercises', 2, { q: '', category: '' })).totalPages, 0)
  } finally { globalThis.fetch = original }
})

test('assessment link in the saved response must match the requested link', async () => {
  const original = globalThis.fetch
  const body = savePayload(document, ['WORKOUT'], 1, 3)
  const valid = { subscription_id: 22, draft_version: 2, allowed_kinds: ['WORKOUT'], assessment_revision: 3, content: document, summary: { workout: null, nutrition: null, supplement: null } }
  try {
    globalThis.fetch = async () => response(valid)
    assert.equal((await api.save('coach', 22, body)).assessment_revision, 3)
    for (const revision of [null, 4, '3']) {
      globalThis.fetch = async () => response({ ...valid, assessment_revision: revision })
      await assert.rejects(api.save('coach', 22, body), { code: 'INVALID_PROGRAM_RESPONSE' })
    }
  } finally { globalThis.fetch = original }
})

test('Bruno conflict and validation responses, including uncertain or oversized writes, do not report success', async () => {
  const original = globalThis.fetch
  const body = savePayload(document, ['WORKOUT'], 1, null)
  try {
    for (const [status, code, payload] of [
      [400, 'VALIDATION_FAILED', { issues: [{ path: 'workout.days[0].exercises[0].sets', code: 'OUT_OF_RANGE' }] }],
      [409, 'PROGRAM_DRAFT_CONFLICT', { draft_version: 2 }],
      [409, 'ASSESSMENT_REVISION_MISMATCH', null],
      [409, 'PROGRAM_KIND_NOT_IN_PLAN', {kind: 'WORKOUT'}],
      [413, 'PROGRAM_TOO_LARGE', null],
      [403, 'SUBSCRIPTION_NOT_ACTIVE', null],
    ]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ success: false, code, data: payload }), { status })
      await assert.rejects(api.save('coach', 22, body), { code, status })
    }
    for (const code of ['PROGRAM_REVISION_CONFLICT', 'PROGRAM_DRAFT_CHANGED', 'PROGRAM_EMPTY', 'PROGRAM_DRAFT_NOT_FOUND']) {
      const status = code === 'PROGRAM_DRAFT_NOT_FOUND' ? 404 : 409
      globalThis.fetch = async () => new Response(JSON.stringify({ success: false, code }), { status })
      await assert.rejects(api.publish('coach', 22, 1, 1, { kinds: ['WORKOUT'], assessment_revision: null }), { code, status })
    }
    let called = false
    globalThis.fetch = async () => { called = true; return response({}) }
    await assert.rejects(api.save('coach', 22, { ...body, content: { ...body.content, workout: {days:[{...document.workout.days[0], notes:'ش'.repeat(140000)}]} } }), { code: 'PROGRAM_TOO_LARGE' })
    assert.equal(called, false)
    await assert.rejects(api.publish('coach', 22, 1, 1, { kinds: ['WORKOUT'], assessment_revision: null }), { code: 'INVALID_PROGRAM_RESPONSE' })
  } finally { globalThis.fetch = original }
})

test('editor identities survive day/item reorder and do not enter the strict API payload', async () => {
  const { identifyDraft, editorIdentity } = await load('editor-identity.ts')
  const { ordered, move } = await load('model.ts')
  const initial = identifyDraft(structuredClone(document))
  const day = initial.workout.days[0]
  const [first, second] = day.exercises
  assert.notEqual(first[editorIdentity], second[editorIdentity])
  const changed = identifyDraft({
    ...initial,
    workout: { days: [{ ...day, exercises: ordered(move(day.exercises, 0, 1)) }] },
  })
  assert.equal(changed.workout.days[0].exercises[0][editorIdentity], second[editorIdentity])
  assert.equal(changed.workout.days[0].exercises[1][editorIdentity], first[editorIdentity])
  const payload = savePayload(changed, ['WORKOUT'], 1, null)
  assert.deepEqual(Object.getOwnPropertySymbols(payload.content.workout.days[0].exercises[0]), [])
  const saved = identifyDraft(JSON.parse(JSON.stringify(payload.content)), changed)
  assert.equal(saved.workout.days[0].exercises[0][editorIdentity], second[editorIdentity])
  assert.equal(saved.workout.days[0][editorIdentity], day[editorIdentity])
  assert.notEqual(identifyDraft(payload.content).workout.days[0][editorIdentity], day[editorIdentity])
})

test('editable validation reflects Bruno workout combinations, required fields and decimal precision', async () => {
  const { validateEditableDraft, issueLocation } = await load('editor-validation.ts')
  const allowed = ['WORKOUT', 'NUTRITION', 'SUPPLEMENT']
  assert.deepEqual(validateEditableDraft(document, allowed), [])
  assert.deepEqual(validateEditableDraft(emptyDraft(), allowed), [])
  const invalid = structuredClone(document)
  const ex = invalid.workout.days[0].exercises[0]
  Object.assign(ex, { sets: null, reps_min: null, reps_max: 8, duration_seconds: null, rpe: 7.25 })
  invalid.workout.days[0].day_number = 3
  invalid.nutrition.days[0].meals[0].items[1].amount = 0.001
  invalid.supplement.items[0].dose = 1.234
  const issues = validateEditableDraft(invalid, allowed)
  assert.deepEqual(issues, [
    { path: 'workout.days[0].exercises[0].sets', code: 'REQUIRED' },
    { path: 'workout.days[0].exercises[0].rpe', code: 'INVALID_FORMAT' },
    { path: 'workout.days[0].exercises[0].reps_max', code: 'INVALID_COMBINATION' },
    { path: 'workout.days[0].exercises[0].duration_seconds', code: 'REQUIRED' },
    { path: 'nutrition.days[0].meals[0].items[1].amount', code: 'OUT_OF_RANGE' },
    { path: 'supplement.items[0].dose', code: 'INVALID_FORMAT' },
  ])
  assert.deepEqual(issueLocation(issues[0].path, invalid), [{key:'WORKOUT'}, {key:'day',number:3}, {key:'exerciseNumber',number:1}, {key:'sets'}])
  assert.deepEqual(validateEditableDraft(invalid, ['NUTRITION']), [issues[4]])
  ex.sets = 4; ex.reps_min = 6; ex.rpe = 7.5
  assert.deepEqual(validateEditableDraft(invalid, ['WORKOUT']), [])
})

test('server field errors follow their original rows on reorder or unrelated edits and are cleared when fixed', async () => {
  const { identifyDraft } = await load('editor-identity.ts')
  const { reconcileServerIssues } = await load('editor-validation.ts')
  const { ordered, move } = await load('model.ts')
  const before = identifyDraft(structuredClone(document))
  const day = before.workout.days[0]
  const issues = [
    {path:'workout.days[0].exercises[0].exercise_id',code:'CATALOG_ITEM_NOT_FOUND'},
    {path:'workout.days[0].exercises[1].sets',code:'OUT_OF_RANGE'},
    {path:'nutrition.days[0].meals[0].items[0].amount',code:'OUT_OF_RANGE'},
  ]
  const next = identifyDraft({...before, workout:{days:[{...day,exercises:ordered(move(day.exercises, 0, 1))}]}})
  const remapped = reconcileServerIssues(issues,before,next,'WORKOUT')
  assert.deepEqual(remapped,[{...issues[0],path:'workout.days[0].exercises[1].exercise_id'},{...issues[1],path:'workout.days[0].exercises[0].sets'},issues[2]])
  const replaced = identifyDraft({...next, workout:{days:[{...next.workout.days[0], exercises:next.workout.days[0].exercises.map((e,i)=>i===1?{...e,exercise_id:99}:e)}]}})
  const remaining = reconcileServerIssues(remapped,next,replaced,'WORKOUT')
  assert.deepEqual(remaining,[{...issues[1],path:'workout.days[0].exercises[0].sets'},issues[2]])
  const fixed = identifyDraft({...replaced, workout:{days:[{...replaced.workout.days[0], exercises:replaced.workout.days[0].exercises.map((e,i)=>i===0?{...e,sets:5}:e)}]}})
  assert.deepEqual(reconcileServerIssues(remaining,replaced,fixed,'WORKOUT'),[issues[2]])
  const dependent = identifyDraft({...before, workout:{days:[{...day, exercises:[{...day.exercises[0],reps_min:null},day.exercises[1]]}]}})
  const dependentIssue = {path:'workout.days[0].exercises[0].reps_max',code:'INVALID_COMBINATION'}
  const corrected = identifyDraft({...dependent, workout:{days:[{...dependent.workout.days[0], exercises:[{...dependent.workout.days[0].exercises[0],reps_min:8},day.exercises[1]]}]}})
  assert.deepEqual(reconcileServerIssues([dependentIssue],dependent,corrected,'WORKOUT'),[])
})

test('memory-only recovery is isolated to a workspace and must match both version and entitlements', async () => {
  const { DraftRecoveryStore, recoveryMatches } = await load('draft-recovery.ts')
  const store = new DraftRecoveryStore(true)
  const draft = { draftVersion: 3, allowed: ['WORKOUT', 'NUTRITION'], assessment: 1, content: document }
  store.keep(22, draft)
  assert.equal(store.get(22), draft)
  assert.equal(store.get(23), undefined)
  assert.equal(new DraftRecoveryStore(true).get(22), undefined)
  assert.equal(recoveryMatches(draft, 3, ['NUTRITION','WORKOUT']), true)
  assert.equal(recoveryMatches(draft, 4, ['NUTRITION','WORKOUT']), false)
  assert.equal(recoveryMatches(draft, 3, ['WORKOUT']), false)
  store.discard(22)
  assert.equal(store.get(22), undefined)
  const disabled = new DraftRecoveryStore(false)
  disabled.keep(22,draft)
  assert.equal(disabled.get(22),undefined)
})

test('publish confirmation must match the saved draft’s expected service kinds and assessment revision', async () => {
  const original = globalThis.fetch
  const expected = { kinds: ['WORKOUT', 'SUPPLEMENT'], assessment_revision: 3 }
  const published = { subscription_id: 22, program_revision: 2, source: 'DYNAMIC', kinds: ['SUPPLEMENT', 'WORKOUT'], assessment_revision: 3 }
  try {
    globalThis.fetch = async () => response(published)
    assert.deepEqual(await api.publish('coach', 22, 1, 1, expected), published)
    for (const invalid of [{ ...published, kinds: ['WORKOUT'] }, { ...published, assessment_revision: 2 }, { ...published, assessment_revision: null }]) {
      globalThis.fetch = async () => response(invalid)
      await assert.rejects(api.publish('coach', 22, 1, 1, expected), { code: 'INVALID_PROGRAM_RESPONSE' })
    }
  } finally { globalThis.fetch = original }
})

test('unsupported supplement default units cannot initialize an invalid draft choice', async () => {
  const original = globalThis.fetch
  const item = { id: 8, name_fa: 'Fixture', owner: 'GLOBAL', category: 'CREATINE' }
  const page = { content: [{ ...item, default_unit: 'SCOOP' }], totalElements: 1, page: 0, size: 20 }
  try {
    globalThis.fetch = async () => response(page)
    assert.equal((await api.catalog('coach', 'supplements', 0, { q:'', category:'' })).content[0].default_unit, 'SCOOP')
    globalThis.fetch = async () => response({ ...page, content: [{ ...item, default_unit: 'UNSUPPORTED' }] })
    await assert.rejects(api.catalog('coach', 'supplements', 0, { q:'', category:'' }), { code: 'INVALID_PROGRAM_RESPONSE' })
  } finally { globalThis.fetch = original }
})

test('loading skeletons announce their operation in either language while remaining decorative', async () => {
  const { default: ProgramLoading } = await load('ProgramLoading.tsx')
  for (const language of ['en', 'fa']) {
    const i18n = createInstance()
    await i18n.init({ lng: language, fallbackLng: false, resources: { en: { translation: { dynamicProgram: dynamicProgramCopy.en } }, fa: { translation: { dynamicProgram: dynamicProgramCopy.fa } } } })
    const html = renderToStaticMarkup(h(I18nextProvider, { i18n }, h(ProgramLoading, { label:'loadingCatalog' }, h('div', { 'aria-hidden': true }))))
    assert.match(html, /role="status"/)
    assert.match(html, /class="sr-only"/)
    assert.ok(html.includes(dynamicProgramCopy[language].loadingCatalog))
    assert.ok(html.includes('aria-hidden="true"'))
  }
})

test('unuploaded file selection recovery is memory-only and scoped to the subscription', async () => {
  const { DraftRecoveryStore } = await load('draft-recovery.ts')
  const store=new DraftRecoveryStore(true)
  const file=new File(['mock'], 'nutrition.pdf', {type:'application/pdf'})
  store.keepFiles(22,{NUTRITION:file})
  assert.equal(store.getFiles(22).NUTRITION,file)
  assert.equal(store.getFiles(23),undefined)
  store.discard(22)
  assert.equal(store.getFiles(22).NUTRITION,file)
  store.discardDelivery(22)
  assert.equal(store.getFiles(22),undefined)
  store.keepFiles(22,{NUTRITION:file});store.keepFiles(22,{NUTRITION:null})
  assert.equal(store.getFiles(22),undefined)
  store.keepFiles(22,{NUTRITION:file});store.clear()
  assert.equal(store.getFiles(22),undefined)
  const disabled=new DraftRecoveryStore(false)
  disabled.keepFiles(22,{NUTRITION:file})
  assert.equal(disabled.getFiles(22),undefined)
})

test('a delivery remount waits for an in-flight mutation in the same workspace', async () => {
  const { DraftRecoveryStore } = await load('draft-recovery.ts')
  const store=new DraftRecoveryStore(true)
  assert.equal(store.begin(22),true)
  assert.equal(store.begin(22),false)
  assert.equal(store.begin(23),true)
  let settled=false
  const waited=store.whenIdle(22).then(()=>{settled=true})
  await Promise.resolve()
  assert.equal(settled,false)
  store.end(23)
  assert.equal(settled,false)
  store.end(22)
  await waited
  assert.equal(settled,true)
  assert.equal(store.begin(22),true)
  store.end(22)
})

test('personal catalog forms enforce backend ranges, nullable fields and PATCH-only differences', async () => {
  const { parseCatalogValues, initialCatalogValues, canManageCatalogItem } = await load('catalog-model.ts')
  const exercise = { id: 101, owner: 'OWN', scope: 'COACH', name: 'Custom row', name_fa: 'حرکت', category: 'STRENGTH', equipment_level: 'BASIC', muscle_group: 'Back', description: 'Note' }
  assert.equal(canManageCatalogItem(exercise), true)
  assert.equal(canManageCatalogItem({ ...exercise, owner: 'GLOBAL', scope: 'GLOBAL' }), false)
  assert.deepEqual(parseCatalogValues('exercises', initialCatalogValues('exercises', exercise), exercise), { body: {}, issues: [] })
  assert.deepEqual(parseCatalogValues('exercises', { ...initialCatalogValues('exercises', exercise), description: '', muscle_group: ' Chest ' }, exercise),
    { body: { description: null, muscle_group: 'Chest' }, issues: [] })
  assert.equal(parseCatalogValues('exercises', { name: '', category: 'STRENGTH', equipment_level: 'NONE' }).issues[0].code, 'REQUIRED')
  const food = { name_fa: 'غذا', name_en: '', category: 'OTHER', serving_label: '100 g', serving_grams: '۱۰۰٫۲۵', kcal: '۱۲۰', protein_g: '۴', carb_g: '۲۰', fat_g: '۲٫۷', fiber_g: '' }
  const parsed = parseCatalogValues('foods', food)
  assert.deepEqual(parsed, { body: { name_fa: 'غذا', name_en: null, category: 'OTHER', serving_label: '100 g', serving_grams: 100.25, kcal: 120, protein_g: 4, carb_g: 20, fat_g: 2.7, fiber_g: null }, issues: [] })
  assert.deepEqual(parseCatalogValues('foods', { ...food, serving_grams: '0', fat_g: '2.73', protein_g: '-1', fiber_g: '100000' }).issues.map(x => [x.path, x.code]),
    [['serving_grams', 'OUT_OF_RANGE'], ['protein_g', 'OUT_OF_RANGE'], ['fat_g', 'INVALID_FORMAT'], ['fiber_g', 'OUT_OF_RANGE']])
  assert.equal(parseCatalogValues('supplements', { name_fa: 'مکمل', category: 'OTHER', default_unit: 'SERVING' }).issues[0].code, 'UNKNOWN_VALUE')
})

test('food catalog accepts decimal keyboard variants without rounding or confusing thousands', async () => {
  const { parseCatalogValues, initialCatalogValues, validCatalogWriteResult } = await load('catalog-model.ts')
  const base = { name_fa: 'غذا', name_en: 'Food', category: 'OTHER', serving_label: '30 g', serving_grams: '۳۰٫۲۵', kcal: '۱۷۴', protein_g: '۶٫۴', carb_g: '6.1', fat_g: '۱۵', fiber_g: '۳٫۵' }
  const expected = { name_fa: 'غذا', name_en: 'Food', category: 'OTHER', serving_label: '30 g', serving_grams: 30.25, kcal: 174, protein_g: 6.4, carb_g: 6.1, fat_g: 15, fiber_g: 3.5 }
  for (const [protein_g, carb_g, fiber_g] of [['۶٫۴','٦٫١','۳٫۵'], ['6.4','6.1','3.5'], ['۶/۴','6,1','۳،۵'], ['6,40','۶٫۱۰','٣/٥']]) {
    assert.deepEqual(parseCatalogValues('foods', { ...base, protein_g, carb_g, fiber_g }), { body: expected, issues: [] })
  }
  const item = { id: 5, owner: 'OWN', scope: 'COACH', ...expected }
  assert.ok(validCatalogWriteResult('foods', item))
  assert.deepEqual(parseCatalogValues('foods', { ...initialCatalogValues('foods', item), protein_g: '۶/۴' }, item), { body: {}, issues: [] })
  assert.deepEqual(parseCatalogValues('foods', { ...initialCatalogValues('foods', item), protein_g: '۶/۵' }, item), { body: { protein_g: 6.5 }, issues: [] })
  for (const protein_g of ['6.45', '6/4/2', '1,000', '۱٬۰۰۰', '۶٫۴٫۱', '6e1']) {
    assert.deepEqual(parseCatalogValues('foods', { ...base, protein_g }).issues, [{ path: 'protein_g', code: 'INVALID_FORMAT' }])
  }
  assert.deepEqual(parseCatalogValues('foods', { ...base, fiber_g: '' }).body.fiber_g, null)
})

test('personal catalog CRUD matches all nine routes and never sends owner fields', async () => {
  const { initialCatalogValues, parseCatalogValues } = await load('catalog-model.ts')
  const own = { owner: 'OWN', scope: 'COACH' }
  const fixtures = {
    exercises: { ...own, id: 101, name: 'Row', name_fa: null, category: 'STRENGTH', equipment_level: 'BASIC', muscle_group: null, description: 'Before' },
    foods: { ...own, id: 102, name_fa: 'غذا', name_en: 'Food', category: 'OTHER', serving_label: '100 g', serving_grams: 100, kcal: 120, protein_g: 4, carb_g: 20, fat_g: 2.7, fiber_g: 1 },
    supplements: { ...own, id: 103, name_fa: 'مکمل', name_en: 'Supplement', category: 'OTHER', default_unit: 'CAPSULE', default_note: 'Before' }
  }
  const originalFetch = globalThis.fetch
  let calls = []
  try {
    globalThis.fetch = async (url, init) => {
      const match = String(url).match(/program-catalog\/(exercises|foods|supplements)(?:\/(\d+))?$/)
      assert.ok(match)
      const current = fixtures[match[1]]
      const body = init.body ? JSON.parse(init.body) : undefined
      calls.push({ kind: match[1], method: init.method, id: match[2], body })
      assert.equal(init.headers.get('Authorization'), 'Bearer mock-coach')
      assert.equal(init.cache, 'no-store')
      return response(init.method === 'DELETE' ? null : { ...current, ...body })
    }
    for (const [kind, current] of Object.entries(fixtures)) {
      const body = parseCatalogValues(kind, initialCatalogValues(kind, current)).body
      const saved = await api.createCatalogItem('mock-coach', kind, body)
      assert.equal(saved.id, current.id)
      assert.deepEqual(Object.keys(body).filter(key => ['id', 'owner', 'scope', 'coach_id'].includes(key)), [])
      const key = kind === 'exercises' ? 'description' : kind === 'foods' ? 'fiber_g' : 'default_note'
      const patched = await api.updateCatalogItem('mock-coach', kind, saved, { [key]: null })
      assert.equal(patched[key], null)
      await api.deleteCatalogItem('mock-coach', kind, patched)
      assert.deepEqual(calls.slice(-3).map(({ method, id }) => [method, id]), [['POST', undefined], ['PATCH', String(current.id)], ['DELETE', String(current.id)]])
      assert.equal(calls.at(-1).body, undefined)
      const publicItem = { ...current, owner: 'GLOBAL', scope: 'GLOBAL' }
      assert.throws(() => api.updateCatalogItem('mock-coach', kind, publicItem, { [key]: null }), { code: 'FORBIDDEN' })
      assert.throws(() => api.deleteCatalogItem('mock-coach', kind, publicItem), { code: 'FORBIDDEN' })
    }
    assert.equal(calls.length, 9)
    await assert.rejects(api.createCatalogItem('mock-coach', 'exercises', { name: 'Row', coach_id: 7 }), { code: 'VALIDATION_FAILED' })
    assert.equal(calls.length, 9)
    globalThis.fetch = async () => new Response(JSON.stringify({ success: false, code: 'CATALOG_NAME_CONFLICT', data: null }), { status: 409 })
    await assert.rejects(api.createCatalogItem('mock-coach', 'exercises', { name: 'Row' }), { code: 'CATALOG_NAME_CONFLICT' })
  } finally { globalThis.fetch = originalFetch }
})

test('personal catalog pagination scans all server pages, caches the filtered result and rejects inconsistent pages', async () => {
  const { createCatalogPageLoader } = await load('catalog-query.ts')
  const items = Array.from({ length: 143 }, (_, index) => ({ id: index + 1, owner: index < 117 ? 'GLOBAL' : 'OWN', category: 'STRENGTH', name: 'Item ' + index }))
  const calls = []
  const read = async (page, _signal, size) => {
    calls.push([page, size])
    return { page, size, totalElements: items.length, totalPages: Math.ceil(items.length / size), content: items.slice(page * size, (page + 1) * size) }
  }
  const signal = new AbortController().signal
  const ownLoader = createCatalogPageLoader('own', read)
  let result = await ownLoader(0, signal)
  assert.deepEqual(calls, [[0, 100], [1, 100]])
  assert.equal(result.totalElements, 26)
  assert.equal(result.totalPages, 2)
  assert.equal(result.content[0].id, 118)
  result = await ownLoader(1, signal)
  assert.equal(result.content.length, 6)
  assert.equal(result.content.at(-1).id, 143)
  assert.equal(calls.length, 2)
  const allLoader = createCatalogPageLoader('all', read)
  assert.equal((await allLoader(0, signal)).totalElements, 143)
  assert.deepEqual(calls.at(-1), [0, 20])
  const inconsistent = createCatalogPageLoader('own', async (...args) => {
    const data = await read(...args)
    return data.page === 1 ? { ...data, totalElements: 144 } : data
  })
  await assert.rejects(inconsistent(0, signal), { code: 'INVALID_PROGRAM_RESPONSE' })
  const controller = new AbortController()
  const aborting = createCatalogPageLoader('own', async (...args) => { const data = await read(...args); controller.abort(); return data })
  await assert.rejects(aborting(0, controller.signal), { name: 'AbortError' })
})

test('all catalog cards use the shared overflow menu for personal mutations and keep public rows read-only', async () => {
  const { CatalogRow } = await load('CatalogPicker.tsx')
  for (const language of ['en', 'fa']) {
    const label = key => dynamicProgramCopy[language][key] ?? key
    const render = (owner, kind, disabled = false, pick) => renderToStaticMarkup(h(CatalogRow, {
      item: { id: 19, owner, scope: owner === 'OWN' ? 'COACH' : 'GLOBAL', name_fa: 'غذا', name_en: 'Food', category: 'OTHER', serving_label: '100 g', serving_grams: 100, kcal: 120, protein_g: 4, carb_g: 20, fat_g: 2.7 },
      kind, id: 'item-19', label, fa: language === 'fa', disabled, pick, onEdit() {}, onDelete() {},
    }))
    for (const kind of ['exercises', 'foods', 'supplements']) {
      const personal = render('OWN', kind)
      assert.match(personal, /class="vg-glass-trigger".*aria-expanded="false"/)
      assert.ok(personal.includes(label('catalogMoreActions')))
      assert.ok(personal.includes(label('catalogEditAction')))
      assert.ok(personal.includes(label('catalogDelete')))
      assert.match(personal, /class="vg-sub-menu-action is-delete"/)
      assert.doesNotMatch(personal, /dp-catalog-row-actions/)
      assert.match(render('OWN', kind, true), /class="vg-glass-trigger"[^>]*disabled=""/)
      const shared = render('GLOBAL', kind)
      assert.doesNotMatch(shared, /vg-glass-trigger|vg-sub-menu-action/)
      assert.ok(!shared.includes(label('catalogEditAction')))
      assert.ok(!shared.includes(label('catalogDelete')))
      assert.match(render('GLOBAL', kind, false, () => {}), /dp-catalog-row-actions/)
      assert.match(render('OWN', kind, false, () => {}), /dp-catalog-row-actions/)
    }
    assert.ok(render('GLOBAL', 'foods').includes(label('catalogPerServing')))
  }
})

test('single-day builder resolves exact issue locations across sparse days and meals', async () => {
  const { editorLocation, daySlots, selectedDayNumber, validateEditorRow, copyDay } = await load('editor-navigation.ts')
  const { identifyDraft, editorIdentity } = await load('editor-identity.ts')
  const input = identifyDraft(structuredClone(document))
  input.workout.days[0].day_number = 5
  input.workout.days.push({day_number:2,title:'Earlier',is_rest_day:false,exercises:[]})
  input.nutrition.days[0].day_number = 7
  assert.deepEqual(daySlots,[1,2,3,4,5,6,7])
  assert.equal(selectedDayNumber([],7),1)
  assert.equal(selectedDayNumber(input.workout.days,5),5)
  assert.equal(selectedDayNumber(input.workout.days,7),2)
  assert.equal(nextDay([]),1)
  assert.equal(nextDay(input.workout.days),1)
  assert.equal(nextDay(daySlots.map(day_number=>({day_number}))),undefined)
  assert.deepEqual(editorLocation(input,'workout.days[1].exercises[0].sets'),{kind:'WORKOUT',row:'exercise',path:'workout.days[1].exercises[0]',fieldPath:'workout.days[1].exercises[0].sets',dayNumber:5,index:0})
  assert.deepEqual(editorLocation(input,'nutrition.days[0].meals[0].items[1].amount'),{kind:'NUTRITION',row:'food',path:'nutrition.days[0].meals[0].items[1]',fieldPath:'nutrition.days[0].meals[0].items[1].amount',dayNumber:7,mealIndex:0,index:1})
  assert.equal(editorLocation(input,'nutrition.days[0].meals[2].title'),undefined)
  assert.equal(editorLocation(input,'supplement.items[0].dose').row,'supplement')
  input.workout.days[0].exercises[0].sets = null
  input.workout.days[0].exercises[1].sets = null
  assert.deepEqual(validateEditorRow(input,'WORKOUT','workout.days[1].exercises[0]'),[{path:'workout.days[1].exercises[0].sets',code:'REQUIRED'}])
  const copied=copyDay(input.workout.days,input.workout.days[0],3)
  assert.deepEqual(copied.map(d=>d.day_number),[2,3,5])
  assert.equal(copied[1].exercises[0][editorIdentity],undefined)
  copied[1].exercises[0].sets=8
  assert.equal(input.workout.days[0].exercises[0].sets,null)
  assert.equal(copyDay(input.workout.days,input.workout.days[0],2),input.workout.days)
  assert.equal(copyDay(input.workout.days,input.workout.days[0],8),input.workout.days)
})
