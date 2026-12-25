import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { tomanToRial, formatToman, dateRange, currentMonth, tehranInstant, exactRial, chartPercent } = await server.ssrLoadModule('/src/features/coach-finance/format.ts')
const { createFinanceApi, normalizeFinancePage } = await server.ssrLoadModule('/src/features/coach-finance/service.ts')
const { financeCopy } = await server.ssrLoadModule('/src/features/coach-finance/copy.ts')

test('toman conversion preserves exact rials and rejects invalid or unsafe input', () => {
  assert.equal(tomanToRial('۱٬۵۰۰٬۰۰۰٫۵'),15000005)
  assert.equal(tomanToRial('0.1'),1)
  assert.equal(tomanToRial('900719925474099.1'),Number.MAX_SAFE_INTEGER)
  for (const amount of ['0','-1','1.25','900719925474099.2','abc','1e6']) assert.equal(tomanToRial(amount),null)
  assert.equal(formatToman('90071992547409919','en'),'9,007,199,254,740,991.9')
  assert.throws(()=>exactRial(Number.MAX_SAFE_INTEGER+1))
  assert.equal(chartPercent('100000000000000000000',200000000000000000000n),50)
})
test('Gregorian reporting period is half-open and independent of browser timezone', () => {
  assert.deepEqual(currentMonth(new Date('2026-12-31T21:00:00Z')), {fromDate:'2027-01-01',throughDate:'2027-01-31'})
  assert.deepEqual(dateRange('2026-12-01','2026-12-31'),{from:'2026-11-30T20:30:00.000Z',to:'2026-12-31T20:30:00.000Z'})
  assert.equal(tehranInstant('2026-02-30T09:00'),null)
  assert.equal(dateRange('2024-01-01','2025-01-01'),null)
  assert.equal(dateRange('2026-12-31','2026-12-01'),null)
})
test('normalizes the proposed analytics pagination and existing roster-style pages', () => {
  assert.equal(normalizeFinancePage({items:[1],page:0,size:20,totalElements:41}).totalPages,3)
  assert.deepEqual(normalizeFinancePage({content:[1],page:0,size:1,totalElements:1,totalPages:1}).items,[1])
  assert.throws(()=>normalizeFinancePage({items:[],page:0,size:0,totalElements:0}))
  assert.throws(()=>normalizeFinancePage({items:[1,2],page:0,size:1,totalElements:2}))
  assert.throws(()=>normalizeFinancePage({items:[],page:0,size:20,totalElements:41,totalPages:1}))
  assert.throws(()=>normalizeFinancePage({items:[],page:0,size:20,totalElements:0,totalPages:-1}))
})
test('contract client routes source filters, excludes list-only status from aggregates and retains UUID', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url,options) => {
    calls.push({url, options})
    return new Response(JSON.stringify({success:true,data:{items:[],page:0,size:20,totalElements:0}}),{status:200})
  }
  try {
    const api = createFinanceApi('token')
    const period = dateRange('2026-12-01','2026-12-31')
    const manual = {...period,coachAthleteId:81,method:'CASH'}
    await api.manualList(manual,'REVERSED',0)
    await api.manualSummary(manual)
    await api.onlineSeries({...period,athleteId:501,method:'CHECKOUT',settlementKind:'TEST'},'WEEK')
    await api.onlineList({...period,athleteId:501,method:'CHECKOUT'},0)
    const body = {coachAthleteId:81, amount:10, currency:'IRR', method:'CASH', paidAt:period.from,idempotencyKey:'07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e'}
    await api.create(body)
    assert.match(calls[0].url,/coachAthleteId=81.*method=CASH.*status=REVERSED/)
    assert.doesNotMatch(calls[1].url,/status=|page=/)
    assert.match(calls[2].url,/orders\/coach\/payments\/series.*athleteId=501.*settlementKind=TEST.*granularity=WEEK/)
    assert.doesNotMatch(calls[2].url,/coachAthleteId/)
    assert.match(calls[2].url,/method=CHECKOUT/)
    assert.match(calls[3].url,/orders\/coach\/payments.*athleteId=501.*method=CHECKOUT/)
    assert.equal(JSON.parse(calls[4].options.body).idempotencyKey,body.idempotencyKey)
    assert.equal(calls[4].options.headers.get('Authorization'),'Bearer token')
    assert.equal(calls[4].options.cache,'no-store')
  } finally {globalThis.fetch=original}
})
test('finance translations remain symmetrical', () => assert.deepEqual(Object.keys(financeCopy.fa).sort(),Object.keys(financeCopy.en).sort()))
