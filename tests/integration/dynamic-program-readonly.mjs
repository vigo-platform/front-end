// Opt-in, real HTTP contract check. Uses the same service/response validation as the UI.
// No writes, storage downloads, token output, or fallback to the default production URL.
import { createServer } from 'vite'
import { pathToFileURL } from 'node:url'

const fail = message => { throw new Error(message) }
const check = (condition, message) => { if (!condition) fail(message) }
const testId = value => /^\d+$/.test(value ?? '') && Number.isSafeInteger(Number(value)) && Number(value) > 0

export function readConfig(env) {
  check(env.VIGO_TEST_ENV_CONFIRMED === '1', 'Confirm a dedicated test environment with VIGO_TEST_ENV_CONFIRMED=1')
  let base
  try { base = new URL(env.VIGO_TEST_API_URL) } catch { fail('Set VIGO_TEST_API_URL to the test API origin') }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
  check(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password &&
    (base.protocol === 'https:' || (loopback && base.protocol === 'http:')), 'Use an HTTPS test origin or HTTP loopback')
  check(!['api.vigoapp.ir', 'vigoapp.ir', 'www.vigoapp.ir'].includes(base.hostname.replace(/\.$/, '')), 'Production origin is not allowed')
  check(testId(env.VIGO_TEST_SUBSCRIPTION_ID), 'Set the ID of an active test subscription')
  check(env.USER_BEARER_TOKEN && env.USER_ATHLETE_BEARER_TOKEN && env.USER_BEARER_TOKEN !== env.USER_ATHLETE_BEARER_TOKEN,
    'Set separate test coach and athlete bearer tokens in your local environment')
  const id = Number(env.VIGO_TEST_SUBSCRIPTION_ID)
  const foreign = env.VIGO_TEST_FOREIGN_SUBSCRIPTION_ID
  check(!foreign || (testId(foreign) && Number(foreign) !== id), 'Use a distinct, approved test foreign subscription ID')
  return { origin: base.origin, id, foreign: foreign ? Number(foreign) : undefined, coach: env.USER_BEARER_TOKEN, athlete: env.USER_ATHLETE_BEARER_TOKEN }
}

function deliveryKeys(rows) {
  return rows.map(({ service, source, program_revision }) => JSON.stringify([service, source, program_revision])).sort().join('|')
}

export async function runReadOnly(config, report = console.log) {
  // The actual frontend API client uses relative URLs in dev mode. Only allow
  // the exact selected test origin and GET paths implied by Bruno. Reject redirects.
  const nativeFetch = globalThis.fetch
  const oldBase = process.env.VITE_API_BASE_URL
  const prefix = '/api/v1/coaches/me/subscriptions/'
  const coachPath = prefix + config.id + '/program'
  const athletePath = '/api/v1/users/me/subscriptions/' + config.id + '/program'
  globalThis.fetch = (input, init = {}) => {
    const url = new URL(input, config.origin)
    const revisionPrefix = coachPath + '/revisions/'
    const revisionDetail = url.pathname.startsWith(revisionPrefix) && /^\d+$/.test(url.pathname.slice(revisionPrefix.length))
    const allowedPath = url.pathname === coachPath || url.pathname === coachPath + '/draft' ||
      url.pathname === coachPath + '/revisions' || revisionDetail ||
      url.pathname === athletePath || ['exercises', 'foods', 'supplements'].some(k => url.pathname === '/api/v1/program-catalog/' + k) ||
      (config.foreign && url.pathname === prefix + config.foreign + '/program')
    check(url.origin === config.origin && (init.method ?? 'GET') === 'GET' && init.body == null && allowedPath, 'Blocked request outside read-only test scope')
    return nativeFetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) })
  }
  process.env.VITE_API_BASE_URL = config.origin
  let server
  let step = 'load frontend service'
  try {
    server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'silent' })
    const { dynamicProgramService: api } = await server.ssrLoadModule('/src/features/dynamic-program/service.ts')
    const { draftMatchesOverview } = await server.ssrLoadModule('/src/features/dynamic-program/model.ts')
    const { ApiError } = await server.ssrLoadModule('/src/shared/api/client.ts')
    async function expectError(action, status, code) {
      try { await action() } catch (error) {
        if (error instanceof ApiError && error.status === status && error.code === code) return
        throw error
      }
      fail('Expected request to be denied')
    }
    const { id, coach, athlete } = config
    step = '61–62 overview and draft'
    const overview = await api.overview(coach, id)
    const draft = await api.draft(coach, id)
    check(overview.subscription_status === 'ACTIVE' && overview.allowed_kinds.length > 0, 'Use an active subscription with a program service')
    check(draftMatchesOverview(draft, overview), 'Overview and draft disagree; retry on a stable test subscription')
    report('PASS 61–62: overview and draft')
    for (const kind of ['exercises', 'foods', 'supplements']) {
      step = '64–66 catalog ' + kind
      const first = await api.catalog(coach, kind, 0, { q: '', category: '' })
      if (first.totalPages > 1) await api.catalog(coach, kind, 1, { q: '', category: '' })
      report('PASS catalog: ' + kind + (first.content.length ? '' : ' (empty; populated rows not covered)'))
    }
    step = '68–69 revision history'
    const history = await api.revisions(coach, id)
    check(history.current_revision === overview.delivery.program_revision, 'Delivery and history versions disagree')
    for (const source of ['DYNAMIC', 'FILE']) {
      const row = history.items.find(r => r.source === source)
      if (row) await api.revision(coach, id, row.revision)
      else report('NOT COVERED: ' + source + ' revision detail (no fixture)')
    }
    report('PASS 68–69: revision list and available detail types')
    step = '70 athlete program'
    if (overview.delivery.program_revision === 0) {
      await expectError(() => api.athlete(athlete, id), 404, 'PROGRAM_NOT_ASSIGNED')
      report('PASS 70: waiting for publication; published/mixed content not covered')
    } else {
      const published = await api.athlete(athlete, id)
      check(published.program_revision === overview.delivery.program_revision &&
        deliveryKeys(published.deliveries) === deliveryKeys(overview.delivery.services), 'Coach and athlete delivery versions/sources disagree')
      report('PASS 70: published content (' + [...new Set(published.deliveries.map(d => d.source))].sort().join(' + ') + ')')
    }
    step = '75 coach role gate'
    await expectError(() => api.overview(athlete, id), 403, 'FORBIDDEN')
    report('PASS 75: athlete denied coach API')
    step = '77 athlete role gate'
    await expectError(() => api.athlete(coach, id), 403, 'FORBIDDEN')
    report('PASS 77: coach denied athlete API')
    if (config.foreign) {
      step = '76 ownership'
      await expectError(() => api.overview(coach, config.foreign), 404, 'NOT_FOUND')
      report('PASS 76: foreign test subscription denied')
    } else report('NOT COVERED: 76 (no approved foreign test subscription ID)')
    report('READ-ONLY CHECK COMPLETE. Save, publish, actual signed downloads and write conflict tests still require separate Bruno tests.')
  } catch (error) {
    // Never include response bodies, user data, URLs, credentials or stack traces.
    const code = typeof error?.code === 'string' && /^[A-Z0-9_]{1,60}$/.test(error.code) ? ' ' + error.code : ''
    const status = Number.isInteger(error?.status) ? ' HTTP ' + error.status : ''
    fail('Failed: ' + step + status + code + '. Check access, API enablement and the test fixture.')
  } finally {
    globalThis.fetch = nativeFetch
    if (oldBase === undefined) delete process.env.VITE_API_BASE_URL
    else process.env.VITE_API_BASE_URL = oldBase
    await server?.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await runReadOnly(readConfig(process.env)) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
