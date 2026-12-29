import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { MemoryRouter } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import { canEndSubscription, coachSubscriptionState, isLiveSubscription, isPendingProgram, hasAssignmentOverlap, previewEndSubscription } from '../src/features/coaches/utils/subscription-access.ts'
import { subscriptionPhase, isPastSubscription, publishedProgramServices } from '../src/features/purchases/utils/subscription-workflow.ts'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const load = name => server.ssrLoadModule('/src/features/'+name+'.tsx')
const { coachSubscriptionService: service } = await server.ssrLoadModule('/src/features/coaches/services/subscription.service.ts')
const { purchaseService } = await server.ssrLoadModule('/src/features/purchases/services/purchase.service.ts')
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { default: i18n } = await server.ssrLoadModule('/src/i18n.ts')
const { default: SubscriptionsPage } = await load('coaches/components/SubscriptionsPage')
const { default: Delivery } = await load('coaches/components/CoachProgramDelivery')
const { default: Queue } = await load('coaches/components/DeliveryQueue')
const { default: SubscriptionCard } = await load('purchases/components/SubscriptionCard')
const { SubscriptionDetails } = await load('purchases/pages/AthleteSubscriptionDetailPage')
await i18n.changeLanguage('en')

const active = {
  subscription_id:301, athlete_id:22, roster_athlete_id:19, athlete_display_name:'Athlete', account_linked:true,
  plan_id:3, plan_title:'Program', source:'SITE_PURCHASE', subscription_status:'ACTIVE', workflow_status:'DELIVERED',
  starts_at:'2020-01-01T10:00:00Z', ends_at:'2099-01-01T10:00:00Z', scheduled_ends_at:'2099-01-01T10:00:00Z',
  end_reason:null, ended_at:null, can_end:true, can_publish:true, can_send_program:true,
  assessment_status:'SUBMITTED', delivery_status:'DELIVERED', amount:123000, currency:'IRR',
  program_revision:2, program_assigned_at:'2026-12-01', shared_file_available:true,
  required_services:['WORKOUT'], missing_services:[], draft_services:[], published_services:['WORKOUT'],
}
const finished = previewEndSubscription(active, Date.parse('2026-12-29T18:00:00Z'))
const natural = {...finished, end_reason:'NATURAL_EXPIRY'}
const athlete = {
  subscriptionId:301, orderId:12, planId:3, coachId:1, planTitle:'Program', source:'SITE_PURCHASE',
  status:'EXPIRED', workflowStatus:'EXPIRED', startsAt:active.starts_at, endsAt:finished.ends_at,
  scheduledEndsAt:finished.scheduled_ends_at, endedAt:finished.ended_at, endReason:'COACH_ENDED',
  createdAt:active.starts_at, durationDays:30, assessmentStatus:'SUBMITTED', programRevision:2,
  publishedServices:['WORKOUT'], requiredServices:['WORKOUT'], sharedFileAvailable:true,
}
const render = (component, props, preview = true) => renderToStaticMarkup(h(I18nextProvider,{i18n},
  h(AuthContext.Provider,{value:{accessToken:'token',isPreview:preview}},h(MemoryRouter,null,h(component,props)))))

test('end is a bodyless PATCH by subscription ID and validates the returned lifecycle', async t=>{
  const fetchMock=t.mock.method(globalThis,'fetch',async()=>Response.json({success:true,data:finished}))
  assert.deepEqual(await service.end('coach-token',301),finished)
  const [url,options]=fetchMock.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/v1/coaches/me/subscriptions/301/end'))
  assert.equal(options.method,'PATCH')
  assert.equal(options.body,undefined)
  assert.equal(options.cache,'no-store')
  assert.equal(options.headers.get('Authorization'),'Bearer coach-token')
  assert.equal(options.headers.has('Content-Type'),false)
  fetchMock.mock.mockImplementation(async()=>Response.json({success:true,data:natural}))
  assert.deepEqual(await service.end('coach-token',301),natural)
  fetchMock.mock.mockImplementation(async()=>Response.json({success:true,data:{...finished,subscription_id:999}}))
  await assert.rejects(service.end('coach-token',301),{code:'INVALID_SUBSCRIPTION_RESPONSE'})
  fetchMock.mock.mockImplementation(async()=>Response.json({code:'SUBSCRIPTION_NOT_ACTIVE'},{status:409}))
  await assert.rejects(service.end('coach-token',301),{status:409})
})

test('preview ending preserves history, original dates, payment and published revision; repeated ending does not mutate',()=>{
  assert.equal(finished.subscription_status,'EXPIRED')
  assert.equal(finished.workflow_status,'EXPIRED')
  assert.equal(finished.scheduled_ends_at,active.ends_at)
  assert.equal(finished.ended_at,finished.ends_at)
  assert.equal(finished.end_reason,'COACH_ENDED')
  assert.equal(finished.can_end,false)
  assert.equal(finished.can_publish,false)
  assert.equal(finished.can_send_program,false)
  assert.equal(finished.program_revision,active.program_revision)
  assert.equal(finished.amount,active.amount)
  assert.deepEqual(finished.published_services,active.published_services)
  assert.deepEqual(previewEndSubscription(finished),finished)
  assert.equal(isLiveSubscription(finished),false)
  assert.equal(isPendingProgram({...finished,delivery_status:'WAITING_FOR_PROGRAM'}),false)
  assert.equal(coachSubscriptionState(finished),'EXPIRED')
  assert.equal(hasAssignmentOverlap([finished],19,22,3,Date.now(),Date.now()+86400000),false)
  assert.equal(canEndSubscription(active),true)
  assert.equal(canEndSubscription({...active,can_end:undefined}),false)
  assert.equal(canEndSubscription({...active,can_end:false}),false)
  assert.equal(canEndSubscription({...finished,can_end:true}),false)
})

test('both purchased and assigned subscriptions expose end only with permission; history distinguishes natural and early expiry',()=>{
  const items = [active,{...active,subscription_id:302,source:'COACH_ASSIGNED'},
    {...active,subscription_id:303,can_end:false}, {...active,subscription_id:304,can_end:undefined},
    {...finished,subscription_id:305}, {...natural,subscription_id:306}]
  const markup=render(SubscriptionsPage,{items,plans:[],api:{},onSelect(){},onChange(){},onDelete(){},go(){}})
  assert.equal((markup.match(/class="vg-sub-menu-action is-end"/g)??[]).length,2)
  assert.equal((markup.match(/class="vg-sub-menu-action is-delete"/g)??[]).length,6)
  assert.match(markup,/Ended early by coach/)
  assert.match(markup,/Expired/)
  assert.match(markup,/Original end date/)
  assert.match(markup,/Actual end date/)
  const list=render(Queue,{items:[active,finished],onSelect(){},disabled:false})
  assert.match(list,/Ended early by coach/)
  assert.match(list,/data-status-tone="delivered"><span>[^<]+<\/span><strong>1<\/strong>/)
  const detail=render(Delivery,{item:finished,preview:true})
  assert.match(detail,/Ended early by coach/)
  assert.doesNotMatch(detail,/type="file"|>End program<|>Publish revision/)
})

test('athlete history reads camelCase ending fields and blocks all program and assessment access', async t=>{
  const fetchMock=t.mock.method(globalThis,'fetch',async()=>Response.json({success:true,data:{content:[athlete],page:0,totalPages:1}}))
  assert.deepEqual((await purchaseService.listSubscriptions('athlete-token',false)).content,[athlete])
  assert.match(fetchMock.mock.calls[0].arguments[0],/\/api\/v1\/users\/me\/subscriptions\?active=false/)
  assert.equal(subscriptionPhase(athlete),'expired')
  assert.equal(isPastSubscription(subscriptionPhase(athlete)),true)
  assert.deepEqual(publishedProgramServices(athlete),[])
  const card=render(SubscriptionCard,{subscription:athlete},false)
  const detail=render(SubscriptionDetails,{subscription:athlete},false)
  assert.match(card,/Ended early by coach/)
  assert.match(detail,/Ended early by coach/)
  assert.match(detail,/Original end date/)
  assert.match(detail,/Actual end date/)
  assert.match(detail,/\/athlete\/orders\/12/)
  assert.doesNotMatch(detail,/Get file|Get document|Complete &amp; submit assessment|View submitted assessment/)
  assert.match(render(SubscriptionCard,{subscription:{...athlete,endReason:'NATURAL_EXPIRY'}},false),/Subscription ended/)
  assert.doesNotMatch(render(SubscriptionCard,{subscription:{...athlete,endReason:'NATURAL_EXPIRY'}},false),/Ended early by coach/)
  await i18n.changeLanguage('fa')
  try { assert.match(render(SubscriptionCard,{subscription:athlete},false),/پایان‌یافته پیش از موعد توسط مربی/) }
  finally { await i18n.changeLanguage('en') }
})

test('validity is shown only during a live subscription and never implies program completion', async () => {
  const { subscriptionValidity } = await server.ssrLoadModule('/src/features/purchases/utils/subscription-workflow.ts')
  const now=Date.parse('2026-12-29T00:00:00Z')
  const term={...athlete,status:'ACTIVE',workflowStatus:'DELIVERED',endReason:null,endedAt:null,startsAt:'2026-12-25T00:00:00Z',endsAt:'2027-01-02T00:00:00Z'}
  assert.deepEqual(subscriptionValidity(term,now),{elapsed:50,remainingDays:4})
  assert.equal(subscriptionValidity({...term,endReason:'COACH_ENDED'},now),null)
  assert.equal(subscriptionValidity({...term,endedAt:'2026-12-28T00:00:00Z'},now),null)
  assert.equal(subscriptionValidity({...term,startsAt:'2026-12-30T00:00:00Z'},now),null)
  assert.equal(subscriptionValidity({...term,status:'CANCELLED'},now),null)
  assert.equal(canEndSubscription({...active,starts_at:'2098-01-01'}),false)
  assert.doesNotMatch(render(SubscriptionCard,{subscription:athlete},false),/<progress/)
})
