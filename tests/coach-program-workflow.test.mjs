import { test } from 'node:test'
import assert from 'node:assert/strict'
import i18next from 'i18next'
import { coachUiResources } from '../src/locales/coach-ui.ts'

const translator = i18next.createInstance()
await translator.init({ lng: 'fa', fallbackLng: 'fa', resources: { fa: { translation: { coachUi: coachUiResources.fa } }, en: { translation: { coachUi: coachUiResources.en } } } })
const fa = translator.getFixedT('fa')
const en = translator.getFixedT('en')
import { formatMoneyInput, editMoneyInput, moneyDigits, parseMoneyInput, planDiscount, planPricePatch } from '../src/shared/utils/money.ts'
import { isCompleteBundle, selectProgramBundle, isPublishableBundle, programServicesState } from '../src/features/coaches/utils/program-bundle.ts'
import { programFileTitle, programFilename } from '../src/features/coaches/utils/program-file.ts'
import { mergePlanRecommendations, applyPlanRecommendation, canRecommendPlan, removePlanRecommendation } from '../src/features/coaches/utils/plan-recommendation.ts'
import { isPendingProgram, coachSubscriptionState, coachProgramAction, coachStatusTone, coachDisplayStatus, isProgramDelivered, hasAssignmentOverlap } from '../src/features/coaches/utils/subscription-access.ts'
import { gregorianToJalali, jalaliToGregorian, jalaliMonthLength, addCalendarMonths, calendarParts } from '../src/shared/utils/calendar.ts'

test('money input groups immediately, accepts Persian digits, and preserves integer API values', () => {
  assert.equal(formatMoneyInput('۱۲۳۴۵۶۷'), '1,234,567')
  assert.equal(moneyDigits('١٬٢٣٤٬٥٦٧'), '1234567')
  assert.equal(formatMoneyInput(''), '')
  assert.equal(parseMoneyInput('1234567', 10000), 1234567)
  assert.equal(parseMoneyInput('', 0), null)
  assert.equal(parseMoneyInput('9999', 10000), null)
  assert.equal(parseMoneyInput('100001', 0, 100000), null)
  assert.equal(parseMoneyInput('9007199254740992'), null)
})

test('deleting either side of a separator changes the actual number and restores the caret', () => {
  assert.deepEqual(editMoneyInput('1234', '1234', 1, 'deleteContentBackward'), {raw:'234',formatted:'234',caret:0})
  assert.deepEqual(editMoneyInput('1234', '1234', 1, 'deleteContentForward'), {raw:'134',formatted:'134',caret:1})
  assert.deepEqual(editMoneyInput('1234', '1,2934', 4, 'insertText'), {raw:'12934',formatted:'12,934',caret:4})
  assert.deepEqual(editMoneyInput('1234', '', 0, 'deleteContentBackward'), {raw:'',formatted:'',caret:0})
})

test('discount is calculated from the unchanged comparison price', () => {
  assert.deepEqual(planDiscount(200000, 150000), {amount:50000,percent:25})
  assert.deepEqual(planDiscount(200000, 200000), {amount:0,percent:0})
})

test('both original and final prices are independently editable and price-only changes preserve the discount', () => {
  const plan = {price:150000,compareAtPrice:200000}
  assert.deepEqual(planPricePatch(plan,150000,250000),{compareAtPrice:250000})
  assert.deepEqual(planPricePatch(plan,120000,200000),{price:120000,compareAtPrice:200000})
  assert.deepEqual(planPricePatch(plan,250000,300000),{price:250000,compareAtPrice:300000})
  assert.deepEqual(planPricePatch(plan,150000,200000),{})
  assert.deepEqual(planPricePatch({price:100000,compareAtPrice:null},80000,100000),{price:80000,compareAtPrice:100000})
  assert.deepEqual(planDiscount(250000,150000),{amount:100000,percent:40})
})

const file = (service,file_id,file_status='DRAFT') => ({service,file_id,file_status,uploaded_at:'2026-12-23T12:00:00Z'})

test('coach workflow states have distinct semantic tones, with closed subscriptions taking precedence',()=>{
  const states=['WAITING_FOR_PROGRAM','WAITING_FOR_ASSESSMENT','PROGRAM_DRAFT','READY_TO_PUBLISH','DELIVERED','ACTIVE','SCHEDULED','PENDING_PAYMENT','CANCELLED','EXPIRED']
  assert.equal(new Set(states.map(coachStatusTone)).size,states.length)
  assert.equal(coachStatusTone('WAITING_FOR_PROGRAM'),'pending')
  assert.equal(coachStatusTone('DELIVERED'),'delivered')
  assert.equal(coachStatusTone('WAITING_FOR_PLAN_FILE'),'draft')
  assert.equal(coachStatusTone('UNKNOWN'),'neutral')
  const term={subscription_status:'ACTIVE',starts_at:new Date(Date.now()-86400000).toISOString(),ends_at:new Date(Date.now()+86400000).toISOString(),workflow_status:'WAITING_FOR_PROGRAM'}
  assert.equal(coachDisplayStatus(term),'WAITING_FOR_PROGRAM')
  assert.equal(coachDisplayStatus({...term,workflow_status:'WAITING_FOR_PLAN_FILE',can_publish:false}),'PROGRAM_DRAFT')
  assert.equal(coachDisplayStatus({...term,workflow_status:'WAITING_FOR_PLAN_FILE',can_publish:true}),'READY_TO_PUBLISH')
  assert.equal(coachDisplayStatus({...term,workflow_status:'DELIVERED'}),'DELIVERED')
  assert.equal(coachDisplayStatus({...term,subscription_status:'CANCELLED'}),'CANCELLED')
  assert.equal(coachDisplayStatus({...term,ends_at:new Date(Date.now()-1000).toISOString()}),'EXPIRED')
})
test('nutrition-only plan needs exactly one nutrition draft; three-service plan needs all distinct drafts', () => {
  const catalog=[file('WORKOUT','w'),file('NUTRITION','n'),file('SUPPLEMENT','s','CURRENT')]
  const one=selectProgramBundle(['NUTRITION'],catalog,{})
  assert.deepEqual(one,[{service:'NUTRITION',file_id:'n'}])
  assert.ok(isCompleteBundle(['NUTRITION'],one))
  const services=['WORKOUT','NUTRITION','SUPPLEMENT']
  assert.equal(isCompleteBundle(services,selectProgramBundle(services,catalog,{})),false)
  assert.ok(isCompleteBundle(services,selectProgramBundle(services,[...catalog,file('SUPPLEMENT','draft-s')],{})))
  assert.equal(isCompleteBundle(['WORKOUT','NUTRITION'],[{service:'WORKOUT',file_id:'same'},{service:'NUTRITION',file_id:'same'}]),false)
})

test('multiple drafts require an explicit choice and published files are never silently reused', () => {
  const catalog=[file('NUTRITION','old'),file('NUTRITION','new'),file('NUTRITION','published','CURRENT')]
  assert.deepEqual(selectProgramBundle(['NUTRITION'],catalog,{}),[])
  assert.deepEqual(selectProgramBundle(['NUTRITION'],catalog,{NUTRITION:'new'}),[{service:'NUTRITION',file_id:'new'}])
  assert.deepEqual(selectProgramBundle(['NUTRITION'],catalog,{NUTRITION:'published'}),[])
})

test('a single changed service can be published while other current files stay delivered', () => {
  const catalog=[file('WORKOUT','w','CURRENT'),file('NUTRITION','n'),file('SUPPLEMENT','s','CURRENT')]
  const state=programServicesState(['WORKOUT','NUTRITION','SUPPLEMENT'],catalog)
  assert.deepEqual(state.published_services,['WORKOUT','SUPPLEMENT'])
  assert.deepEqual(state.draft_services,['NUTRITION'])
  assert.deepEqual(state.missing_services,[])
  assert.equal(state.delivery_status,'WAITING_FOR_PROGRAM')
  assert.equal(state.can_publish,true)
  assert.ok(isPublishableBundle(['WORKOUT','NUTRITION','SUPPLEMENT'],[{service:'NUTRITION',file_id:'n'}]))
  assert.equal(isPublishableBundle(['WORKOUT'],[{service:'NUTRITION',file_id:'n'}]),false)
  assert.equal(isPublishableBundle(['WORKOUT','NUTRITION'],[]),false)
  const complete=programServicesState(['WORKOUT','NUTRITION'],[file('WORKOUT','w','CURRENT'),file('NUTRITION','n','CURRENT')])
  assert.equal(complete.delivery_status,'DELIVERED')
  assert.deepEqual(complete.missing_services,[])
  assert.deepEqual(programServicesState(['WORKOUT','NUTRITION'],[file('WORKOUT','w','CURRENT')]).missing_services,['NUTRITION'])
})

test('coach file labels describe the program type and missing original names never expose a UUID', () => {
  assert.equal(programFileTitle('WORKOUT',fa),'برنامه تمرینی')
  assert.equal(programFileTitle('NUTRITION',fa),'برنامه تغذیه')
  assert.equal(programFileTitle('SUPPLEMENT',fa),'برنامه مصرف مکمل‌ها')
  assert.equal(programFileTitle('NUTRITION',en),'Nutrition plan')
  assert.equal(programFilename('plan.pdf',fa),'plan.pdf')
  assert.equal(programFilename(null,fa),'نام اصلی فایل ثبت نشده')
  assert.equal(programFilename('  ',en),'Original filename unavailable')
})

test('owned plan summaries provide real recommendation flags; confirmed replacement clears the previous flag',()=>{
  const plans=[{planId:1,isActive:true,isArchived:false},{planId:2,isActive:true,isArchived:false},{planId:3,isActive:true,isArchived:true}]
  const owned=[{id:1,is_recommended:true},{id:2,is_recommended:false},{id:3,is_recommended:false}]
  const merged=mergePlanRecommendations(plans,owned)
  assert.deepEqual(merged.map(p=>p.isRecommended),[true,false,false])
  assert.deepEqual(applyPlanRecommendation(merged,2).map(p=>p.isRecommended),[false,true,false])
  assert.equal(mergePlanRecommendations(plans,null)[0].isRecommended,undefined)
  assert.ok(canRecommendPlan(plans[0]))
  assert.equal(canRecommendPlan(plans[2]),false)
  assert.equal(canRecommendPlan({...plans[0],privateOnly:true}),false)
  assert.equal(canRecommendPlan({...plans[0],isActive:false}),false)
})

test('removing a recommendation only clears the selected plan, even when repeated',()=>{
  const plans=[{planId:1,isRecommended:true},{planId:2,isRecommended:false},{planId:3}]
  const removed=removePlanRecommendation(plans,1)
  assert.deepEqual(removed.map(p=>p.isRecommended),[false,false,undefined])
  assert.equal(removed[1],plans[1])
  assert.equal(removed[2],plans[2])
  assert.equal(plans[0].isRecommended,true)
  assert.deepEqual(removePlanRecommendation(removed,1),removed)
})

test('draft, assessment and scheduled manual terms stay in the delivery queue; closed and delivered do not', () => {
  const term={subscription_status:'ACTIVE',ends_at:new Date(Date.now()+86400000).toISOString(),program_revision:0}
  for (const workflow_status of ['WAITING_FOR_PROGRAM','PROGRAM_DRAFT','READY_TO_PUBLISH','WAITING_FOR_ASSESSMENT','SCHEDULED','WAITING_FOR_PLAN_FILE'])
    assert.ok(isPendingProgram({...term,workflow_status}))
  assert.equal(isPendingProgram({...term,workflow_status:'CANCELLED'}),false)
  assert.equal(isPendingProgram({...term,program_revision:1}),false)
  assert.ok(isPendingProgram({...term,program_revision:2,workflow_status:'READY_TO_PUBLISH',delivery_status:'WAITING_FOR_PROGRAM'}))
  assert.equal(isPendingProgram({...term,program_revision:2,workflow_status:'DELIVERED',delivery_status:'DELIVERED'}),false)
  assert.equal(isPendingProgram({...term,ends_at:'2000-01-01'}),false)
})

test('partial publication never reports the program as delivered', () => {
  const term={subscription_status:'ACTIVE',starts_at:new Date(Date.now()-86400000).toISOString(),ends_at:new Date(Date.now()+86400000).toISOString(),workflow_status:'READY_TO_PUBLISH',program_revision:2,delivery_status:'WAITING_FOR_PROGRAM',can_send_program:true}
  assert.equal(isProgramDelivered(term),false)
  assert.equal(coachProgramAction(term,fa),'تکمیل انتشار')
  assert.equal(coachDisplayStatus(term),'READY_TO_PUBLISH')
  assert.equal(coachDisplayStatus({...term,workflow_status:'DELIVERED'}),'WAITING_FOR_PROGRAM')
  const delivered={...term,workflow_status:'DELIVERED',delivery_status:'DELIVERED'}
  assert.equal(isProgramDelivered(delivered),true)
  assert.equal(coachProgramAction(delivered,fa),'مشاهده برنامه')
  assert.equal(coachDisplayStatus(delivered),'DELIVERED')
})

test('subscription lifecycle remains distinct from the latest program and preparation actions',()=>{
  const now=Date.now()
  const active={subscription_status:'ACTIVE',starts_at:new Date(now-86400000).toISOString(),ends_at:new Date(now+86400000).toISOString(),workflow_status:'WAITING_FOR_PROGRAM',program_revision:0,can_send_program:true}
  assert.equal(coachSubscriptionState(active,now),'ACTIVE')
  assert.equal(coachSubscriptionState({...active,starts_at:new Date(now+10000).toISOString()},now),'SCHEDULED')
  assert.equal(coachSubscriptionState({...active,ends_at:new Date(now-1).toISOString()},now),'EXPIRED')
  assert.equal(coachSubscriptionState({...active,workflow_status:'CANCELLED'},now),'CANCELLED')
  assert.equal(coachProgramAction(active,fa),'آماده‌سازی برنامه')
  assert.equal(coachProgramAction({...active,program_revision:2},fa),'مشاهده برنامه')
  assert.equal(coachProgramAction({...active,program_revision:2},en),'View program')
  assert.equal(coachProgramAction({...active,can_send_program:false},fa),'وضعیت برنامه')
})

test('preview assignment mirrors same-plan active and overlapping subscription rules',()=>{
  const day=86400000
  const now=Date.parse('2026-12-29T12:00:00Z')
  const dates=(start,end)=>({starts_at:new Date(now+start*day).toISOString(),ends_at:new Date(now+end*day).toISOString()})
  const current={subscription_id:7,roster_athlete_id:2,athlete_id:4,plan_id:12,subscription_status:'ACTIVE',...dates(-2,3)}
  const conflicts=(items,start=0,end=30)=>hasAssignmentOverlap(items,2,4,12,now+start*day,now+end*day,now)
  for(const source of ['SITE_PURCHASE','COACH_ASSIGNED']){
    assert.ok(conflicts([{...current,source}]))
    assert.ok(conflicts([{...current,source}],5,35),'active subscription blocks even a future non-overlapping assignment')
  }
  assert.ok(conflicts([{...current,roster_athlete_id:null}]),'linked account purchases also count')
  assert.ok(conflicts([{...current,...dates(5,15)}]))
  assert.equal(conflicts([{...current,...dates(30,40)}]),false,'adjacent periods are not overlapping')
  assert.equal(conflicts([{...current,...dates(-30,-1)}]),false)
  for(const subscription_status of ['EXPIRED','CANCELLED','PENDING_PAYMENT'])
    assert.equal(conflicts([{...current,subscription_status}]),false)
  assert.equal(conflicts([{...current,plan_id:13}]),false)
  assert.equal(conflicts([{...current,roster_athlete_id:3,athlete_id:5}]),false)
  assert.equal(hasAssignmentOverlap([{...current,roster_athlete_id:3,athlete_id:null}],2,null,12,now,now+day,now),false)
  assert.equal(conflicts([]),false,'a deleted term is absent from the list')
})

test('Jalali date conversion and month transitions preserve the correct day', () => {
  const nowruz=jalaliToGregorian(1405,1,1)
  assert.equal(nowruz.getFullYear(),2026)
  assert.equal(nowruz.getMonth(),2)
  assert.equal(nowruz.getDate(),21)
  assert.deepEqual(gregorianToJalali(nowruz),{year:1405,month:1,day:1})
  assert.deepEqual(calendarParts(addCalendarMonths(nowruz,-1,'jalali'),'jalali'),{year:1404,month:12,day:1})
  assert.equal(jalaliMonthLength(1403,12),30)
  assert.equal(jalaliMonthLength(1404,12),29)
})
