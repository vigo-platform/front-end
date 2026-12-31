import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { tomanToRial, formatToman, dateRange, currentMonth, tehranInstant, exactRial, chartPercent } = await server.ssrLoadModule('/src/features/coach-finance/format.ts')
const { createFinanceApi, normalizeFinancePage, normalizeFinanceReport } = await server.ssrLoadModule('/src/features/coach-finance/service.ts')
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
// Keep the full backend handoff response executable as a contract fixture.
const contract = readFileSync(new URL('../docs/coach-accounting-integration.md', import.meta.url), 'utf8')
const example = JSON.parse(contract.match(/```json\r?\n([\s\S]*?)\r?\n```/)[1]).data
const query = {...dateRange('2026-12-29','2026-12-29'),source:'ALL',granularity:'DAY',page:0,size:20,athletePage:0,athleteSize:20}
const manual = example.payments.items.find(row=>row.source==='MANUAL'&&row.status==='RECORDED')
function filtered(source, rows, amounts, request=query) {
  const summary={totalReceivedAmount:'0',manualGrossAmount:'0',manualReversedAmount:'0',manualNetAmount:'0',vigoRealAmount:'0',vigoTestAmount:'0',vigoUnknownAmount:'0',...amounts,count:rows.length}
  const group={coachAthleteId:81,athleteId:501,athleteName:'Sample athlete',...summary}
  const result={currency:'IRR',summary,series:{timezone:'Asia/Tehran',granularity:request.granularity,buckets:[{start:request.from,end:request.to,...summary}]},payments:{items:rows,page:0,size:request.size,totalElements:rows.length,totalPages:rows.length?1:0},byAthlete:{items:rows.length?[group]:[],page:0,size:request.athleteSize,totalElements:rows.length?1:0,totalPages:rows.length?1:0}}
  assert.ok(rows.every(row=>source==='ALL'||row.source===source))
  return result
}

test('documented unified report supports both sources with source-qualified IDs and correct totals',()=>{
  const report=normalizeFinanceReport(example,query)
  assert.equal(report.summary.totalReceivedAmount,'7500000')
  assert.equal(report.summary.manualGrossAmount,'3000000')
  assert.equal(report.summary.manualReversedAmount,'500000')
  assert.equal(report.summary.manualNetAmount,'2500000')
  assert.equal(report.summary.vigoTestAmount,'1000000')
  assert.equal(report.payments.totalElements,4)
  assert.equal(report.byAthlete.totalElements,1)
  assert.equal(report.payments.items[0].id,report.payments.items[1].id,'different sources may share numeric IDs')
  assert.notEqual(report.payments.items[0].source,report.payments.items[1].source)
})

test('one report route handles all source filters, roster identity, independent pages and authenticated writes',async t=>{
  let response=example
  const fetchMock=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({success:true,data:response}),{status:200}))
  const api=createFinanceApi('coach-token')
  const controller=new AbortController()
  await api.report(query,controller.signal)
  response=filtered('VIGO',example.payments.items.filter(row=>row.source==='VIGO'&&row.settlementKind==='TEST'),{vigoTestAmount:'1000000'})
  const vigo=await api.report({...query,source:'VIGO',coachAthleteId:81,settlementKind:'TEST'})
  assert.equal(vigo.summary.totalReceivedAmount,'0','fake checkout must not count as real received money')
  response=filtered('MANUAL',example.payments.items.filter(row=>row.status==='REVERSED'),{manualGrossAmount:'500000',manualReversedAmount:'500000'})
  const reversed=await api.report({...query,source:'MANUAL',coachAthleteId:81,status:'REVERSED',method:'CASH'})
  assert.equal(reversed.summary.manualNetAmount,'0')
  response=filtered('VIGO',[],{})
  assert.equal((await api.report({...query,source:'VIGO',coachAthleteId:99})).payments.totalElements,0)
  // Existing data can shrink; the server clamps each requested page independently.
  response=example
  await api.report({...query,page:5,athletePage:3})
  const body={coachAthleteId:81,amount:2500000,currency:'IRR',method:'CARD_TRANSFER',paidAt:manual.paidAt,idempotencyKey:'07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e'}
  response=manual
  await api.create(body)
  const reverseBody={reason:'Duplicate entry',idempotencyKey:'01fcbc0c-398a-412d-8fe7-7adbaed965ac'}
  response={...manual,status:'REVERSED',reversedAt:'2026-12-29T13:10:00Z',reversalReason:reverseBody.reason}
  await api.reverse(manual.id,reverseBody)
  const calls=fetchMock.mock.calls.map(call=>call.arguments)
  const base='/api/v1/coaches/me/finance/payments'
  for(const [url,options] of calls.slice(0,5)) {
    assert.equal(new URL(url,'https://example.test').pathname,base)
    assert.equal(options.method,'GET')
    assert.equal(options.body,undefined)
    assert.equal(options.headers.get('Authorization'),'Bearer coach-token')
    assert.equal(options.cache,'no-store')
  }
  assert.equal(calls[0][1].signal,controller.signal)
  const params=i=>new URL(calls[i][0],'https://example.test').searchParams
  assert.equal(params(0).get('source'),'ALL')
  assert.equal(params(1).get('source'),'VIGO')
  assert.equal(params(1).get('coachAthleteId'),'81')
  assert.equal(params(1).get('settlementKind'),'TEST')
  assert.equal(params(1).has('athleteId'),false)
  assert.equal(params(2).get('source'),'MANUAL')
  assert.equal(params(2).get('status'),'REVERSED')
  assert.equal(params(2).get('method'),'CASH')
  assert.equal(params(4).get('page'),'5')
  assert.equal(params(4).get('athletePage'),'3')
  assert.ok(calls[5][0].endsWith(base+'/manual'))
  assert.ok(calls[6][0].endsWith(base+'/manual/901/reverse'))
  assert.equal(calls[5][1].method,'POST')
  assert.equal(calls[6][1].method,'POST')
  assert.deepEqual(JSON.parse(calls[5][1].body),body)
  assert.deepEqual(JSON.parse(calls[6][1].body),reverseBody)
})

test('report rejects missing, inconsistent, cross-source and duplicate data rather than displaying zeroes',()=>{
  const rejects=(mutate,request=query)=>{
    const data=structuredClone(example); mutate(data)
    assert.throws(()=>normalizeFinanceReport(data,request),{code:'INVALID_FINANCE_RESPONSE'})
  }
  rejects(data=>delete data.summary)
  rejects(data=>{data.summary.totalReceivedAmount='8500000'})
  rejects(data=>{data.series.buckets[0].count=3})
  rejects(data=>{data.payments.totalPages=2})
  rejects(data=>{data.payments.items[2]=data.payments.items[0]})
  rejects(data=>{data.payments.items[0].paidAt='2020-01-01T00:00:00Z'})
  rejects(data=>{data.payments.items[0].coachAthleteId=99},{...query,coachAthleteId:81})
  rejects(()=>{},{...query,source:'MANUAL'})
  rejects(data=>{data.payments.items[0].amount=Number.MAX_SAFE_INTEGER+1})
})

test('finance workspace starts on all payments and exposes all three translated source tabs',async()=>{
  const {FinanceWorkspace}=await server.ssrLoadModule('/src/features/coach-finance/CoachFinancePage.tsx')
  const {default:i18n}=await server.ssrLoadModule('/src/i18n.ts')
  await i18n.changeLanguage('fa')
  const markup=renderToStaticMarkup(h(I18nextProvider,{i18n},h(FinanceWorkspace,{api:{},roster:{}})))
  assert.match(markup,/aria-pressed="true"[^>]*>همه پرداخت‌ها/)
  assert.match(markup,/aria-pressed="false"[^>]*>پرداخت‌های ویگو/)
  assert.match(markup,/aria-pressed="false"[^>]*>پرداخت‌های دستی/)
})
test('finance translations remain symmetrical', () => assert.deepEqual(Object.keys(financeCopy.fa).sort(),Object.keys(financeCopy.en).sort()))


test('create replay accepts a previously reversed receipt', async t => {
  const body = {
    coachAthleteId: manual.coachAthleteId,
    amount: Number(manual.amount),
    currency: 'IRR',
    method: manual.method,
    paidAt: manual.paidAt,
    idempotencyKey: '07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e'
  }

  const reversed = {
    ...manual,
    status: 'REVERSED',
    reversedAt: '2026-12-29T13:10:00Z',
    reversalReason: 'Duplicate entry'
  }

  let response = manual
  const fetchMock = t.mock.method(globalThis, 'fetch',
    async () => new Response(
      JSON.stringify({ success: true, data: response }),
      { status: 200 }
    )
  )

  const api = createFinanceApi('coach-token')

  const first = await api.create(body)
  assert.equal(first.status, 'RECORDED')

  response = reversed
  const replay = await api.create(body)

  assert.equal(replay.id, first.id)
  assert.equal(replay.status, 'REVERSED')
  assert.equal(replay.reversedAt, reversed.reversedAt)

  const calls = fetchMock.mock.calls
  assert.equal(calls.length, 2)
  assert.deepEqual(
    JSON.parse(calls[0].arguments[1].body),
    JSON.parse(calls[1].arguments[1].body)
  )
})


test('create replay still rejects invalid or mismatched receipts', async t => {
  const body = {
    coachAthleteId: manual.coachAthleteId,
    amount: Number(manual.amount),
    currency: 'IRR',
    method: manual.method,
    paidAt: manual.paidAt,
    idempotencyKey: '07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e'
  }

  let response = manual

  t.mock.method(globalThis, 'fetch', async () =>
    new Response(
      JSON.stringify({ success: true, data: response }),
      { status: 200 }
    )
  )

  const api = createFinanceApi('coach-token')

  const invalidRows = [
    { ...manual, status: 'REVERSED', reversedAt: null },
    { ...manual, status: 'UNKNOWN' },
    { ...manual, coachAthleteId: body.coachAthleteId + 1 },
    { ...manual, amount: String(body.amount + 1) },
    { ...manual, currency: 'USD' },
    { ...manual, method: 'CHECKOUT' },
    { ...manual, paidAt: '2020-01-01T00:00:00Z' },
    example.payments.items.find(row => row.source === 'VIGO')
  ]

  for (const row of invalidRows) {
    response = row
    await assert.rejects(
      () => api.create(body),
      { code: 'INVALID_FINANCE_RESPONSE' }
    )
  }
})
