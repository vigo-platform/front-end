import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readConfig, runReadOnly } from './integration/dynamic-program-readonly.mjs'

const env = {
  VIGO_TEST_ENV_CONFIRMED: '1',
  VIGO_TEST_API_URL: 'http://127.0.0.1:5187',
  VIGO_TEST_SUBSCRIPTION_ID: '22',
  VIGO_TEST_FOREIGN_SUBSCRIPTION_ID: '23',
  USER_BEARER_TOKEN: 'synthetic-coach',
  USER_ATHLETE_BEARER_TOKEN: 'synthetic-athlete',
}
test('real contract check requires explicit test credentials and rejects production or unsafe origins before I/O', () => {
  for (const override of [
    { VIGO_TEST_ENV_CONFIRMED: '' }, { VIGO_TEST_API_URL: '' }, { VIGO_TEST_API_URL: 'https://api.vigoapp.ir' }, { VIGO_TEST_API_URL: 'https://api.vigoapp.ir.' },
    { VIGO_TEST_API_URL: 'http://remote.test' }, { VIGO_TEST_API_URL: 'https://user:pass@remote.test' },
    { VIGO_TEST_API_URL: 'https://remote.test/path' }, { USER_ATHLETE_BEARER_TOKEN: '' },
    { VIGO_TEST_SUBSCRIPTION_ID: '0' }, { VIGO_TEST_FOREIGN_SUBSCRIPTION_ID: '22' },
  ]) assert.throws(() => readConfig({ ...env, ...override }))
  assert.equal(readConfig(env).id, 22)
})

test('real HTTP contract checker runs the frontend service without writes and reports fixture coverage', async () => {
  const calls = []
  const reports = []
  const coachPath = '/api/v1/coaches/me/subscriptions/22/program'
  const athletePath = '/api/v1/users/me/subscriptions/22/program'
  const workout = {
    days: [{ day_number: 1, title: 'Synthetic', is_rest_day: false, exercises: [
      { position: 1, exercise: { name: 'Synthetic' }, sets: 1, reps_min: 1, rest_seconds: 60 },
    ] }],
    summary: { training_days: 1, rest_days: 0, total_exercises: 1, total_sets: 1 },
  }
  const deliveries = [{ service: 'WORKOUT', source: 'DYNAMIC', program_revision: 1 }, { service: 'NUTRITION', source: 'FILE', program_revision: 2 }]
  const revisions = [
    { revision: 2, source: 'FILE', kinds: [], files: [{ service: 'NUTRITION', file_id: 'synthetic-file' }] },
    { revision: 1, source: 'DYNAMIC', kinds: ['WORKOUT'], files: [] },
  ]
  let invalidAthlete = false
  let redirect = false
  const http = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    calls.push({ method: req.method, path })
    const coach = req.headers.authorization === 'Bearer synthetic-coach'
    const send = (status, data, code) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: status === 200, data, code }))
    }
    if (path === coachPath && redirect) { res.writeHead(302, { Location: '/unexpected' }); res.end(); return }
    if (path === '/api/v1/coaches/me/subscriptions/23/program') return send(404, null, 'NOT_FOUND')
    if (path.startsWith(coachPath) && !coach || path === athletePath && coach) return send(403, null, 'FORBIDDEN')
    if (path === coachPath) return send(200, {
      subscription_id: 22, subscription_status: 'ACTIVE', allowed_kinds: ['WORKOUT', 'NUTRITION'],
      assessment: { available: false, revision: null }, draft: { draft_version: 0, has_unpublished_changes: false },
      delivery: { program_revision: 2, source: 'FILE', services: deliveries },
    })
    if (path === coachPath + '/draft') return send(200, { subscription_id: 22, draft_version: 0, allowed_kinds: ['WORKOUT', 'NUTRITION'], content: null })
    if (path.startsWith('/api/v1/program-catalog/')) return send(200, { content: [], page: 0, size: 20, totalElements: 0 })
    if (path === coachPath + '/revisions') return send(200, { subscription_id: 22, current_revision: 2, items: revisions })
    if (path === coachPath + '/revisions/1') return send(200, { ...revisions[1], content: { schema: 1, kinds: ['WORKOUT'], workout } })
    if (path === coachPath + '/revisions/2') return send(200, { ...revisions[0], content: null })
    if (path === athletePath) return send(200, {
      subscription_id: 22, program_revision: 2, source: 'FILE', kinds: [], content: null,
      deliveries: [{ ...deliveries[0], content: invalidAthlete ? {} : workout }, { ...deliveries[1], content: null }],
    })
    send(404, null, 'NOT_FOUND')
  })
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve))
  try {
    const config = readConfig({ ...env, VIGO_TEST_API_URL: 'http://127.0.0.1:' + http.address().port })
    await runReadOnly(config, message => reports.push(message))
    assert.ok(reports.some(line => line.includes('DYNAMIC + FILE')))
    assert.ok(reports.some(line => line.includes('PASS 76')))
    assert.ok(reports.some(line => line.includes('READ-ONLY CHECK COMPLETE')))
    assert.ok(calls.every(call => call.method === 'GET'))
    assert.ok(!JSON.stringify(reports).includes('synthetic'))
    invalidAthlete = true
    await assert.rejects(runReadOnly(config, () => {}), /Failed: 70 athlete program HTTP 502 INVALID_PROGRAM_RESPONSE/)
    redirect = true
    await assert.rejects(runReadOnly(config, () => {}), /Failed: 61–62 overview and draft/)
    assert.equal(calls.some(call => call.path === '/unexpected'), false)
  } finally { await new Promise(resolve => http.close(resolve)) }
})
