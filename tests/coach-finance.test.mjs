import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { tomanToRial, formatToman, formatTomanInput, editTomanInput, dateRange, currentMonth, tehranInstant, exactRial, chartPercent } = await server.ssrLoadModule('/src/features/coach-finance/format.ts')
const { createFinanceApi, normalizeFinancePage, normalizeFinanceReport, normalizeFinanceSeries } = await server.ssrLoadModule('/src/features/coach-finance/service.ts')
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
test('receipt amount groups full toman on typing, deleting, editing and localized paste', () => {
  assert.equal(formatTomanInput('1000000'),'1,000,000')
  assert.deepEqual(editTomanInput('100','1000',4,'insertText'),{raw:'1000',formatted:'1,000',caret:5})
  assert.deepEqual(editTomanInput('1000000','1,000,00',8,'deleteContentBackward'),{raw:'100000',formatted:'100,000',caret:7})
  assert.deepEqual(editTomanInput('1234','1234',1,'deleteContentBackward'),{raw:'234',formatted:'234',caret:0})
  assert.deepEqual(editTomanInput('1234','1234',1,'deleteContentForward'),{raw:'134',formatted:'134',caret:1})
  assert.deepEqual(editTomanInput('1234','1,2934',4,'insertText'),{raw:'12934',formatted:'12,934',caret:4})
  for(const text of ['۱٬۰۰۰٬۰۰۰','١٬٠٠٠٬٠٠٠','1,000,000']) {
    const result=editTomanInput('',text,text.length,'insertFromPaste')
    assert.deepEqual(result,{raw:'1000000',formatted:'1,000,000',caret:9})
    assert.equal(tomanToRial(result.raw),10_000_000)
  }
  assert.deepEqual(editTomanInput('1000','',0,'deleteContentBackward'),{raw:'',formatted:'',caret:0})
})
test('fractional toman remains exact and invalid pasted amounts are not silently changed', () => {
  const decimal=editTomanInput('','۱٬۵۰۰٫۵',7,'insertFromPaste')
  assert.deepEqual(decimal,{raw:'1500.5',formatted:'1,500.5',caret:7})
  assert.equal(tomanToRial(decimal.raw),15005)
  assert.deepEqual(editTomanInput('1234.5','1234.5',1,'deleteContentBackward'),{raw:'234.5',formatted:'234.5',caret:0})
  assert.equal(tomanToRial(editTomanInput('','.1',2,'insertText').raw),1)
  assert.equal(tomanToRial(editTomanInput('','1.25',4,'insertFromPaste').raw),null)
  assert.equal(editTomanInput('1000','-2000',5,'insertFromPaste').raw,'1000')
  assert.equal(tomanToRial(editTomanInput('','900,719,925,474,099.1',21,'insertFromPaste').raw),Number.MAX_SAFE_INTEGER)
})
test('Gregorian reporting period is half-open and independent of browser timezone', () => {
  assert.deepEqual(currentMonth(new Date('2026-12-31T21:00:00Z')), {fromDate:'2027-01-01',throughDate:'2027-01-31'})
  assert.deepEqual(dateRange('2026-12-01','2026-12-31'),{from:'2026-11-30T20:30:00.000Z',to:'2026-12-31T20:30:00.000Z'})
  assert.equal(tehranInstant('2026-02-30T09:00'),null)
  assert.equal(dateRange('2024-01-01','2025-01-01'),null)
  assert.equal(dateRange('2026-12-31','2026-12-01'),null)
})
test('normalizes independent report pages', () => {
  assert.equal(normalizeFinancePage({items:[1],page:0,size:20,totalElements:41}).totalPages,3)
  assert.deepEqual(normalizeFinancePage({content:[1],page:0,size:1,totalElements:1,totalPages:1}).items,[1])
  assert.throws(()=>normalizeFinancePage({items:[],page:0,size:0,totalElements:0}))
  assert.throws(()=>normalizeFinancePage({items:[1,2],page:0,size:1,totalElements:2}))
  assert.throws(()=>normalizeFinancePage({items:[],page:0,size:20,totalElements:41,totalPages:1}))
})
const contract=readFileSync(new URL('../docs/coach-accounting-integration.md', import.meta.url),'utf8')
const examples=[...contract.matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g)].map(match=>JSON.parse(match[1]))
const example=examples.find(value=>value.summary&&value.payments)
const vigoExample=examples.find(value=>value.source==='VIGO')
const manual=example.payments.items.find(row=>row.manualType==='MANUAL_ENTRY')
const assignment=example.payments.items.find(row=>row.manualType==='PLAN_ASSIGNMENT')
const query={...dateRange('2026-12-28','2026-12-28'),source:'ALL',granularity:'DAY',page:0,size:20,athletePage:0,athleteSize:20}
function filtered(rows,amounts,request=query) {
  const summary={totalReceivedAmount:'0',manualGrossAmount:'0',manualReversedAmount:'0',manualNetAmount:'0',vigoRealAmount:'0',vigoTestAmount:'0',vigoUnknownAmount:'0',planAssignmentAmount:'0',manualAccountingAmount:'0',planAssignmentCount:rows.filter(row=>row.manualType==='PLAN_ASSIGNMENT').length,manualEntryCount:rows.filter(row=>row.manualType==='MANUAL_ENTRY').length,count:rows.length,...amounts}
  const group={coachAthleteId:rows[0]?.coachAthleteId??null,athleteId:rows[0]?.athleteId??null,athleteName:rows[0]?.athleteName??null,...summary}
  const page=(items,size)=>({items,page:0,size,totalElements:items.length,totalPages:items.length?1:0})
  return {currency:'IRR',summary,series:{timezone:request.timezone??'Asia/Tehran',granularity:request.granularity??'DAY',weekStartsOn:request.weekStartsOn??'SATURDAY',includeEmpty:request.includeEmpty??true,buckets:rows.length||request.includeEmpty!==false?[{start:request.from,end:request.to,...summary}]:[]},payments:page(rows,request.size),byAthlete:page(rows.length?[group]:[],request.athleteSize)}
}
test('new backend example handles duplicate numeric IDs, assignment date and real receipts separately',()=>{
  const report=normalizeFinanceReport(example,query)
  assert.equal(report.summary.totalReceivedAmount,'2000000')
  assert.equal(report.summary.planAssignmentAmount,'3000000')
  assert.equal(report.summary.manualAccountingAmount,'5000000')
  assert.equal(report.summary.planAssignmentCount,1)
  assert.equal(report.summary.manualEntryCount,1)
  assert.equal(report.payments.totalElements,2)
  assert.equal(report.payments.items[0].id,report.payments.items[1].id)
  assert.notEqual(report.payments.items[0].recordKey,report.payments.items[1].recordKey)
  assert.equal(report.payments.items[1].paidAt,null)
})
test('free assignments and anonymous Vigo purchases are valid, neither fabricates real receipts',()=>{
  const row={...assignment,amount:'0'}
  const free=normalizeFinanceReport(filtered([row],{}),{...query,manualType:'PLAN_ASSIGNMENT'})
  assert.equal(free.summary.count,1)
  assert.equal(free.summary.totalReceivedAmount,'0')
  const vigo={...vigoExample,coachAthleteId:null,athleteId:null,athleteName:null,settlementKind:'TEST'}
  const test=normalizeFinanceReport(filtered([vigo],{vigoTestAmount:vigo.amount}),{...query,source:'VIGO',settlementKind:'TEST'})
  assert.equal(test.summary.totalReceivedAmount,'0')
})
test('report and independent series accept new shared filters, sorting and sparse buckets',async t=>{
  let response=example
  const fetchMock=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({success:true,data:response}),{status:200}))
  const api=createFinanceApi('coach-token')
  const controller=new AbortController()
  await api.report(query,controller.signal)
  const assignmentQuery={...query,source:'MANUAL',manualType:'PLAN_ASSIGNMENT',coachAthleteId:81,planId:42,method:'ASSIGNMENT',status:'ASSIGNED',paymentSort:'AMOUNT_DESC',athleteSort:'MANUAL_ACCOUNTING_DESC'}
  response=filtered([assignment],{planAssignmentAmount:assignment.amount,manualAccountingAmount:assignment.amount})
  await api.report(assignmentQuery)
  response=example
  await api.report({...query,page:5,athletePage:3})
  const seriesQuery={from:query.from,to:query.to,source:'MANUAL',manualType:'PLAN_ASSIGNMENT',granularity:'QUARTER',timezone:'UTC',weekStartsOn:'MONDAY',includeEmpty:false}
  response={currency:'IRR',series:{timezone:'UTC',granularity:'QUARTER',weekStartsOn:'MONDAY',includeEmpty:false,buckets:[]}}
  assert.deepEqual((await api.series(seriesQuery)).series.buckets,[])
  const body={coachAthleteId:81,amount:2000000,currency:'IRR',method:'CARD_TRANSFER',paidAt:manual.paidAt,idempotencyKey:'07c4cf5d-49ff-45d2-8e02-bb4d04e3df9e'}
  response=manual
  await api.create(body)
  const reversal={reason:'Duplicate entry',idempotencyKey:'01fcbc0c-398a-412d-8fe7-7adbaed965ac'}
  response={...manual,status:'REVERSED',reversedAt:'2026-12-28T13:10:00Z',reversalReason:reversal.reason}
  await api.reverse(manual.id,reversal)
  response=assignment
  await assert.rejects(api.reverse(assignment.id,reversal),{code:'INVALID_FINANCE_RESPONSE'})
  const calls=fetchMock.mock.calls.map(call=>call.arguments)
  const base='/api/v1/coaches/me/finance/payments'
  const url=i=>new URL(calls[i][0],'https://example.test')
  for(const [,options] of calls.slice(0,4)) {
    assert.equal(options.method,'GET');assert.equal(options.body,undefined);assert.equal(options.headers.get('Authorization'),'Bearer coach-token');assert.equal(options.cache,'no-store')
  }
  // The HTTP client composes caller cancellation with its own deadline.
  assert.ok(calls[0][1].signal instanceof AbortSignal)
  for(const key of ['manualType','coachAthleteId','planId','method','status','paymentSort','athleteSort']) assert.equal(url(1).searchParams.get(key),String(assignmentQuery[key]))
  assert.equal(url(1).searchParams.has('athleteId'),false)
  assert.equal(url(2).searchParams.get('page'),'5')
  assert.equal(url(2).searchParams.get('athletePage'),'3')
  assert.equal(url(3).pathname,base+'/series')
  assert.equal(url(3).searchParams.get('includeEmpty'),'false')
  assert.equal(url(3).searchParams.has('page'),false)
  assert.equal(url(3).searchParams.get('timezone'),'UTC')
  assert.equal(url(4).pathname,base+'/manual')
  assert.equal(url(5).pathname,base+'/manual/140/reverse')
  assert.deepEqual(JSON.parse(calls[4][1].body),body)
  assert.deepEqual(JSON.parse(calls[5][1].body),reversal)
})
test('report rejects missing, inconsistent, cross-source and duplicate data rather than displaying zeroes',()=>{
  const rejects=(mutate,request=query)=>{
    const data=structuredClone(example);mutate(data)
    assert.throws(()=>normalizeFinanceReport(data,request),{code:'INVALID_FINANCE_RESPONSE'})
  }
  rejects(data=>delete data.summary)
  rejects(data=>{data.summary.totalReceivedAmount='5000000'})
  rejects(data=>{data.summary.manualAccountingAmount='2000000'})
  rejects(data=>{data.series.buckets[0].count=3})
  rejects(data=>{data.payments.totalPages=2})
  rejects(data=>{data.payments.items[1]=data.payments.items[0]})
  rejects(data=>{data.payments.items[0].occurredAt='2020-01-01T00:00:00Z'})
  rejects(()=>{},{...query,source:'VIGO'})
  rejects(()=>{},{...query,manualType:'MANUAL_ENTRY'})
  rejects(data=>{data.payments.items[0].amount=123})
  rejects(data=>{data.payments.items[1].paidAt=data.payments.items[1].assignedAt})
  assert.throws(()=>normalizeFinanceSeries({currency:'IRR',series:{...example.series,buckets:[]} },query),{code:'INVALID_FINANCE_RESPONSE'})
})
test('finance starts on an accessible source dropdown and displays exact thousands of toman',async()=>{
  const {FinanceWorkspace}=await server.ssrLoadModule('/src/features/coach-finance/CoachFinancePage.tsx')
  const {default:i18n}=await server.ssrLoadModule('/src/i18n.ts')
  await i18n.changeLanguage('fa')
  const markup=renderToStaticMarkup(h(I18nextProvider,{i18n},h(FinanceWorkspace,{api:{},roster:{}})))
  assert.match(markup,/aria-haspopup="listbox"/)
  assert.match(markup,/همه پرداخت‌ها/)
  assert.match(markup,/ثبت پرداخت/)
  assert.doesNotMatch(markup,/cf-tabs/)
  const {Money,Totals}=await server.ssrLoadModule('/src/features/coach-finance/FinanceUi.tsx')
  const price=renderToStaticMarkup(h(I18nextProvider,{i18n},h(Money,{value:'35040000'})))
  assert.match(price,/۳٬۵۰۴/)
  assert.match(price,/هزار/)
  assert.doesNotMatch(price,/۳٬۵۰۴٬۰۰۰/)
  const million=renderToStaticMarkup(h(I18nextProvider,{i18n},h(Money,{value:'10000000'})))
  assert.match(million,/۱٬۰۰۰/)
  assert.match(million,/هزار/)
  const totals=renderToStaticMarkup(h(I18nextProvider,{i18n},h(Totals,{values:example.summary})))
  assert.match(totals,/>۲۰۰</)
  assert.match(totals,/>۳۰۰</)
  assert.match(totals,/ارزش قراردادی/)
  const {FinanceChartPanel}=await server.ssrLoadModule('/src/features/coach-finance/FinanceChartPanel.tsx')
  const {defaultChartSettings}=await server.ssrLoadModule('/src/features/coach-finance/types.ts')
  const chart=renderToStaticMarkup(h(I18nextProvider,{i18n},h(FinanceChartPanel,{api:{},filters:query,series:example.series,settings:defaultChartSettings,onSettings:()=>{}})))
  assert.match(chart,/هزار تومان/)
  assert.match(chart,/۲۰۰ هزار تومان/)
  const {AddReceiptDialog}=await server.ssrLoadModule('/src/features/coach-finance/ReceiptDialogs.tsx')
  const form=renderToStaticMarkup(h(I18nextProvider,{i18n},h(AddReceiptDialog,{api:{},roster:{},initial:null,close:()=>{},saved:()=>{}})))
  assert.match(form,/cf-amount-control/)
  assert.match(form,/نمایش در سوابق/)
})
test('finance translations remain symmetrical',()=>assert.deepEqual(Object.keys(financeCopy.fa).sort(),Object.keys(financeCopy.en).sort()))

test('every summary metric has an accessible localized explanation, including collapsed metrics', async()=>{
  const {Totals}=await server.ssrLoadModule('/src/features/coach-finance/FinanceUi.tsx')
  const {moneyKeys,countKeys}=await server.ssrLoadModule('/src/features/coach-finance/types.ts')
  const {default:i18n}=await server.ssrLoadModule('/src/i18n.ts')
  for (const language of ['fa','en']) {
    await i18n.changeLanguage(language)
    const markup=renderToStaticMarkup(h(I18nextProvider,{i18n},h(Totals,{values:example.summary})))
    const keys=[...moneyKeys,...countKeys]
    assert.equal((markup.match(/class="cf-metric-help"/g)??[]).length,keys.length)
    for (const key of keys) {
      const help=financeCopy[language]['help_'+key]
      assert.ok(help,`Missing explanation: ${language}/${key}`)
      assert.ok(markup.includes(help),`Unrendered explanation: ${language}/${key}`)
    }
    const descriptions=[...markup.matchAll(/aria-describedby="([^"]+)"/g)].map(match=>match[1])
    assert.equal(new Set(descriptions).size,keys.length)
    for (const description of descriptions) assert.ok(markup.includes(`id="${description}" hidden`))
    assert.match(markup,/class="cf-summary-toggle" aria-expanded="false" aria-controls=/)
    assert.match(markup,/class="cf-extra-metrics" hidden/)
  }
})
