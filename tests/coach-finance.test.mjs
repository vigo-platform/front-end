import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { tomanToRial, formatToman, dateRange, currentMonth, tehranInstant, exactRial, chartPercent } = await server.ssrLoadModule('/src/features/coach-finance/format.ts')
const { createFinanceApi, normalizeFinancePage } = await server.ssrLoadModule('/src/features/coach-finance/service.ts')
const { financeError } = await server.ssrLoadModule('/src/features/coach-finance/errors.ts')
const { ApiError } = await server.ssrLoadModule('/src/shared/api/client.ts')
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
const period = dateRange('2026-12-01','2026-12-31')
const manual = { ...period, coachAthleteId:81 }
const online = { ...period, athleteId:501 }
const totals = { currency:'IRR',grossAmount:'100',reversedAmount:'30',netAmount:'70' }
const onlineTotals = { currency:'IRR',testAmount:'100',unknownAmount:'0',realAmount:'0' }
const receipt = {id:123,coachAthleteId:81,amount:10,currency:'IRR',method:'CASH',paidAt:period.from,createdAt:period.from,status:'RECORDED',reversedAt:null}
const quote = {orderId:123,athleteId:501,plan:{planId:12,title:'Mock plan',amount:0,currency:'IRR'},settledAt:period.from,settlementKind:'TEST',subscriptionActivationStatus:'ACTIVATED'}
const paged = (...items) => ({items,page:0,size:20,totalElements:items.length})
const reply = data => new Response(JSON.stringify({success:true,data}),{status:200})
const invalid = error => error instanceof ApiError && error.code === 'INVALID_FINANCE_RESPONSE'
test('contract client routes source filters, excludes list-only status from aggregates and retains UUID', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url,options) => {
    calls.push({url, options})
    const path = new URL(url,'http://localhost').pathname
    if (options.method === 'POST') return reply(receipt)
    if (path.endsWith('/summary')) return reply(totals)
    if (path.endsWith('/series')) return reply({currency:'IRR',timezone:'Asia/Tehran',granularity:'WEEK',buckets:[]})
    return reply(paged())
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

test('finance accepts exact source schemas and rejects missing, inconsistent or unsafe amounts', async () => {
  const original = globalThis.fetch
  let data
  globalThis.fetch = async () => reply(data)
  try {
    const api = createFinanceApi('mock')
    data = totals
    assert.deepEqual(await api.manualSummary(manual),totals)
    for (const bad of [null, {}, {...totals,currency:'USD'}, {...totals,netAmount:'71'}, {...totals,netAmount:70}, {...totals,netAmount:'-70'}]) {
      data = bad
      await assert.rejects(api.manualSummary(manual),invalid)
    }
    data = onlineTotals
    assert.deepEqual(await api.onlineSummary(online),onlineTotals)
    data = {...onlineTotals,unknownAmount:undefined}
    await assert.rejects(api.onlineSummary(online),invalid)
    data = paged(receipt)
    assert.deepEqual((await api.manualList(manual,undefined,0)).items,[receipt])
    for (const bad of [null, {...receipt,amount:Number.MAX_SAFE_INTEGER+1}, {...receipt,amount:0}, {...receipt,method:'WIRE'}, {...receipt,status:'REVERSED'}]) {
      data = paged(bad)
      await assert.rejects(api.manualList(manual,undefined,0),invalid)
    }
    data = paged(receipt,receipt)
    await assert.rejects(api.manualList(manual,undefined,0),invalid)
    data = paged(quote)
    assert.equal((await api.onlineList(online,0)).items[0].plan.amount,0)
    data = paged({...quote,settlementKind:'PAID'})
    await assert.rejects(api.onlineList(online,0),invalid)
    data = paged({...totals,coachAthleteId:81,count:2})
    assert.equal((await api.manualGroups(manual,0)).items[0].count,2)
    data = paged({...onlineTotals,athleteId:501,count:1})
    assert.equal((await api.onlineGroups(online,0)).items[0].athleteId,501)
    data = paged({...onlineTotals,athleteId:501})
    await assert.rejects(api.onlineGroups(online,0),invalid)
  } finally {globalThis.fetch=original}
})
test('series validates Tehran half-open coverage and rejects inconsistent buckets', async () => {
  const original = globalThis.fetch
  const bucket = {...totals,start:period.from,end:period.to,count:2}
  const good = {currency:'IRR',timezone:'Asia/Tehran',granularity:'MONTH',buckets:[bucket]}
  let data = good
  globalThis.fetch = async () => reply(data)
  try {
    const api = createFinanceApi('mock')
    assert.deepEqual(await api.manualSeries(manual,'MONTH'),good)
    for (const bad of [{...good,timezone:'UTC'}, {...good,granularity:'DAY'}, {...good,buckets:[{...bucket,end:'2026-12-10T00:00:00Z'}]}, {...good,buckets:[bucket,bucket]}, {...good,buckets:[{...bucket,count:null}]}]) {
      data = bad
      await assert.rejects(api.manualSeries(manual,'MONTH'),invalid)
    }
    data = { ...good, buckets:[] }
    assert.deepEqual((await api.manualSeries(manual,'MONTH')).buckets,[])
  } finally {globalThis.fetch=original}
})
test('write confirmation must identify the original operation, not just HTTP success', async () => {
  const original = globalThis.fetch
  let data = receipt
  globalThis.fetch = async () => reply(data)
  const body = {coachAthleteId:81,amount:10,currency:'IRR',method:'CASH',paidAt:period.from,idempotencyKey:'07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e'}
  try {
    const api = createFinanceApi('mock')
    assert.equal((await api.create(body)).id,123)
    for (const bad of [{...receipt,coachAthleteId:82}, {...receipt,amount:11}, {...receipt,paidAt:period.to}, {...receipt,method:'OTHER'}]) {
      data = bad
      await assert.rejects(api.create(body),invalid)
    }
    const reverse = {reason:'Duplicate',idempotencyKey:body.idempotencyKey}
    data = receipt
    await assert.rejects(api.reverse(123,reverse),invalid)
    data = {...receipt,status:'REVERSED',reversedAt:period.to}
    assert.equal((await api.reverse(123,reverse)).status,'REVERSED')
    await assert.rejects(api.reverse(124,reverse),invalid)
  } finally {globalThis.fetch=original}
})
test('finance displays safe diagnostic codes without raw response data or invented HTTP status', () => {
  const malformed = financeError(new ApiError('secret','INVALID_FINANCE_RESPONSE',502,{private:'secret'}))
  assert.deepEqual(malformed,{key:'coachFinance.invalidResponse',code:'INVALID_FINANCE_RESPONSE',status:undefined})
  assert.equal(financeError(new ApiError('secret','FINANCE_UNAVAILABLE',503,null)).status,503)
  assert.equal(financeError(new ApiError('secret','invalid <private>',500,null)).code,'UNKNOWN_ERROR')
  assert.equal(financeError(new TypeError('secret')).code,'NETWORK_ERROR')
})
