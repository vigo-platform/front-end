import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { parseBasicInfo, validBasicInfo, historicalPoints } from '../src/features/basic-info/model.ts'
import { subscriptionPhase, publishedProgramServices } from '../src/features/purchases/utils/subscription-workflow.ts'
import { coachDisplayStatus, coachProgramAction } from '../src/features/coaches/utils/subscription-access.ts'

const info={ageYears:28,heightCm:178.5,weightKg:75.2}
test('basic information validates Persian/Arabic digits, decimal measurements and integer ages',()=>{
  assert.deepEqual(parseBasicInfo({ageYears:'۲۸',heightCm:'۱۷۸٫۵',weightKg:'٧٥.٢'}),info)
  assert.equal(parseBasicInfo({ageYears:'28.5',heightCm:'178.5',weightKg:'75.2'}),null)
  for(const field of Object.keys(info)){
    for(const bad of ['','0','NaN','Infinity','1e2','-1','abc','9999']){
      const input=Object.fromEntries(Object.entries(info).map(([k,v])=>[k,String(v)]))
      assert.equal(parseBasicInfo({...input,[field]:bad}),null,field+' '+bad)
    }
  }
  assert.ok(validBasicInfo({ageYears:1,heightCm:30,weightKg:1}))
  assert.ok(validBasicInfo({ageYears:120,heightCm:300,weightKg:700}))
  assert.equal(validBasicInfo({...info,weightKg:'75.2'}),false)
})
test('basic information takes precedence over delivery/assessment, not expiry or scheduling',()=>{
  const now=Date.parse('2026-12-29')
  const athlete={status:'ACTIVE',startsAt:'2026-12-01',endsAt:'2027-01-30',basicInfoStatus:'REQUIRED',assessmentStatus:'REQUIRED',programRevision:2,publishedServices:['WORKOUT']}
  assert.equal(subscriptionPhase(athlete,now),'basicInfo')
  assert.deepEqual(publishedProgramServices(athlete,now),[])
  assert.equal(subscriptionPhase({...athlete,endsAt:'2026-12-28'},now),'expired')
  assert.equal(subscriptionPhase({...athlete,startsAt:'2027-01-01'},now),'scheduled')
  assert.equal(subscriptionPhase({...athlete,basicInfoStatus:'COMPLETED',programRevision:0},now),'assessment')
  const coach={subscription_status:'ACTIVE',starts_at:'2020-01-01',ends_at:'2099-01-01',workflow_status:'WAITING_FOR_PROGRAM',basic_info_status:'REQUIRED',can_send_program:true,draft_services:[]}
  assert.equal(coachDisplayStatus(coach),'WAITING_FOR_BASIC_INFO')
  assert.equal(coachProgramAction(coach,key=>key),'basicInfo.open')
})
test('historical chart excludes future starts and preserves each same-day subscription',()=>{
  const points=[{...info,subscriptionId:4,startsAt:'2027-01-01'},{...info,subscriptionId:3,startsAt:'2026-12-01'},{...info,subscriptionId:2,startsAt:'2026-12-01'},{...info,subscriptionId:1,startsAt:'2026-11-01'}]
  assert.deepEqual(historicalPoints(points,Date.parse('2026-12-29')).map(p=>p.subscriptionId),[1,2,3])
  assert.equal(points[0].subscriptionId,4)
})

let answer
const calls=[]
globalThis.__basicInfoRequest=(url,options)=>{calls.push({url,options});return Promise.resolve(answer)}
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(context.parentURL?.endsWith('/basic-info/service.ts')){
      if(specifier==='../../shared/api/client')return {url:'test:basic-http',shortCircuit:true}
      if(specifier==='./model')return next('./model.ts',context)
    }
    return next(specifier,context)
  },
  load(url,context,next){
    if(url==='test:basic-http')return {format:'module',shortCircuit:true,source:`export class ApiError extends Error {constructor(message,code,status,data){super(message??code);Object.assign(this,{code,status,data})}};export function apiRequest(url,options){return globalThis.__basicInfoRequest(url,options)}`}
    return next(url,context)
  }
})
const {basicInfoService}=await import('../src/features/basic-info/service.ts')
hooks.deregister()
const success=data=>({success:true,data})
test('basic information endpoints scope token, subscription and responder; PUT body is flat',async()=>{
  for(const [role,base] of [['ATHLETE','users'],['COACH','coaches']]){
    answer=success({subscriptionId:301,status:'REQUIRED',responder:role,basicInfo:null})
    const signal=new AbortController().signal
    assert.deepEqual(await basicInfoService.get('abc',role,301,signal),answer.data)
    assert.equal(calls.at(-1).url,`/api/v1/${base}/me/subscriptions/301/basic-info`)
    assert.equal(calls.at(-1).options.signal,signal)
    assert.equal(calls.at(-1).options.headers.Authorization,'Bearer abc')
    answer=success({subscriptionId:301,status:'COMPLETED',responder:role,basicInfo:info})
    assert.deepEqual(await basicInfoService.save('abc',role,301,info),answer.data)
    assert.equal(calls.at(-1).options.method,'PUT')
    assert.deepEqual(calls.at(-1).options.body,info)
  }
  answer=success({subscriptionId:302,status:'COMPLETED',responder:'COACH',basicInfo:info})
  await assert.rejects(basicInfoService.get('abc','COACH',301),{code:'INVALID_BASIC_INFO_RESPONSE'})
  answer=success({subscriptionId:301,status:'COMPLETED',responder:'ATHLETE',basicInfo:info})
  await assert.rejects(basicInfoService.save('abc','COACH',301,info),{code:'INVALID_BASIC_INFO_RESPONSE'})
})
test('history uses roster ID, no query parameters and rejects mismatched or invalid response',async()=>{
  const point={...info,subscriptionId:301,planId:12,planTitle:'Plan',startsAt:'2026-12-01T08:00:00Z'}
  answer=success({rosterAthleteId:10,points:[point]})
  assert.deepEqual(await basicInfoService.history('abc',10),answer.data)
  assert.equal(calls.at(-1).url,'/api/v1/coaches/me/athletes/10/basic-info/history')
  assert.equal(calls.at(-1).options.method,undefined)
  assert.equal(calls.at(-1).options.body,undefined)
  answer=success({rosterAthleteId:11,points:[point]})
  await assert.rejects(basicInfoService.history('abc',10),{code:'INVALID_BASIC_INFO_RESPONSE'})
  answer=success({rosterAthleteId:10,points:[{...point,weightKg:0}]})
  await assert.rejects(basicInfoService.history('abc',10),{code:'INVALID_BASIC_INFO_RESPONSE'})
})
