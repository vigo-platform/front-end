import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { MemoryRouter } from 'react-router-dom'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { listenToUploads, sendMultipart } from '../src/shared/api/upload.ts'

// These assertions cover the legacy file-delivery UI. Keep this test process isolated
// from the developer's .env.local flag; enabled-mode behavior is covered by dynamic-program tests.
process.env.VITE_DYNAMIC_PROGRAM_ENABLED = 'false'

const server = await createServer({ server: { middlewareMode:true, hmr:false, ws:false, watch:null }, appType:'custom' })
after(()=>server.close())
const load = name=>server.ssrLoadModule('/src/features/'+name+'.tsx')
const {AuthContext} = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const {default:Actions} = await load('purchases/components/SubscriptionFileActions')
const {default:Editor} = await load('coaches/components/PlanEditor')
const {default:Delivery} = await load('coaches/components/CoachProgramDelivery')
const {default:Coach} = await load('coaches/components/CoachOverview')
const {default:Athlete} = await load('athlete-workouts/components/AthleteOverview')
const {SubscriptionDetails} = await load('purchases/pages/AthleteSubscriptionDetailPage')
const {default:SubscriptionCard} = await load('purchases/components/SubscriptionCard')
const {default: productionI18n} = await server.ssrLoadModule('/src/i18n.ts')
const i18n=createInstance()
await i18n.init({lng:'fa',resources:productionI18n.store.data,fallbackLng:false,interpolation:{escapeValue:false}})
function render(component,props,isPreview=true) {
  return renderToStaticMarkup(h(I18nextProvider,{i18n},h(MemoryRouter,null,h(AuthContext.Provider,{value:{accessToken:'test',isPreview}},h(component,props)))))
}

test('athlete dashboard and coach dashboard render localized actions',()=>{
  assert.match(render(Coach,{name:'مربی',items:[]}),/صف تحویل برنامه/)
  const athlete=render(Athlete,{name:'آزمایشی',notifications:[],unread:2})
  assert.match(athlete,/آخرین برنامه‌ها/)
  assert.match(athlete,/فایل مشترک پلن/)
})
test('new plan starts without mandatory upload and an existing locked plan keeps its file manager',()=>{
  const blank=render(Editor,{preview:true,initial:null})
  assert.match(blank,/افزودن راهنمای مشترک پلن/)
  assert.doesNotMatch(blank,/type="file"/)
  const existing=render(Editor,{preview:true,initial:{planId:42,structureLocked:true,includes:['WORKOUT'],price:12000}})
  assert.match(existing,/type="file"/)
  assert.match(existing,/ساختار پلن ثابت/)
})
test('manual assessment links bypass orders and inactive terms never expose file actions',()=>{
  const sub={status:'ACTIVE',subscriptionId:22,endsAt:'2099-01-01',workflowStatus:'WAITING_FOR_ASSESSMENT',orderId:null}
  const actions=render(Actions,{subscription:sub},false)
  assert.match(actions,/athlete\/subscriptions\/22\/assessment/)
  assert.doesNotMatch(actions,/فایل مشترک پلن/)
  const delivered={...sub,workflowStatus:'DELIVERED',publishedServices:['WORKOUT','NUTRITION'],sharedFileAvailable:true}
  assert.equal((render(Actions,{subscription:delivered}).match(/<button/g)??[]).length,3)
  assert.doesNotMatch(render(Actions,{subscription:{...delivered,endsAt:'2020-12-01'}}),/<button/)
})
test('athlete subscription opens a full detail route and shows only its specific services',()=>{
  const sub = {subscriptionId:22, orderId:null, planId:5, coachId:2, planTitle:'تغذیه اختصاصی', status:'ACTIVE', source:'COACH_ASSIGNED', startsAt:'2020-01-01', endsAt:'2099-01-01', createdAt:'2020-01-01', durationDays:30, assessmentStatus:'NOT_REQUIRED', workflowStatus:'WAITING_FOR_PROGRAM', requiredServices:['NUTRITION'], publishedServices:[], programRevision:0}
  assert.match(render(SubscriptionCard,{subscription:sub},false),/href="\/athlete\/subscriptions\/22"/)
  const preparation=render(SubscriptionDetails,{subscription:sub},false)
  assert.match(preparation,/در حال آماده‌سازی/)
  assert.match(preparation,/برنامه تغذیه/)
  assert.match(preparation,/نیازی به ارزیابی ندارد/)
  assert.doesNotMatch(preparation,/برنامه تمرینی|برنامه مکمل|دریافت فایل|\/athlete\/orders\/|\/assessment/)
  const delivered={...sub,workflowStatus:'DELIVERED',programRevision:2,publishedServices:['NUTRITION'],sharedFileAvailable:true,orderId:4,source:'SITE_PURCHASE'}
  const detail=render(SubscriptionDetails,{subscription:delivered},false)
  assert.match(detail,/دریافت فایل/)
  assert.match(detail,/فایل مشترک پلن/)
  assert.match(detail,/href="\/athlete\/orders\/4"/)
  assert.doesNotMatch(detail,/برنامه تمرینی|برنامه مکمل/)
  const expired=render(SubscriptionDetails,{subscription:{...delivered,status:'EXPIRED'}},false)
  assert.match(expired,/اشتراک پایان یافته/)
  assert.doesNotMatch(expired,/دریافت فایل|دریافت سند/)
})
test('partial delivery keeps preparing status but exposes already published files for download',()=>{
  const sub={subscriptionId:23,orderId:null,planId:5,coachId:2,planTitle:'پلن ترکیبی',status:'ACTIVE',source:'COACH_ASSIGNED',startsAt:'2020-01-01',endsAt:'2099-01-01',createdAt:'2020-01-01',durationDays:30,assessmentStatus:'NOT_REQUIRED',deliveryStatus:'WAITING_FOR_PROGRAM',workflowStatus:'READY_TO_PUBLISH',programRevision:1,publishedServices:['WORKOUT'],requiredServices:['WORKOUT','NUTRITION']}
  const html=render(SubscriptionDetails,{subscription:sub},false)
  assert.match(html,/در حال آماده‌سازی/)
  assert.doesNotMatch(html,/برنامه تحویل شده/)
  assert.equal((html.match(/دریافت فایل/g)??[]).length,1)
  assert.match(html,/برنامه تمرینی/)
  assert.match(html,/برنامه تغذیه/)
})
test('coach renders required services dynamically and gates delivery on assessment and can_publish',()=>{
  const item={subscription_id:8,plan_id:12,athlete_display_name:'آزمایشی',plan_title:'پلن',starts_at:'2020-01-01',ends_at:'2099-01-01',subscription_status:'ACTIVE',program_revision:0,workflow_status:'WAITING_FOR_PROGRAM',can_send_program:true,can_publish:false,shared_file_available:false,required_services:['WORKOUT','NUTRITION']}
  const active=render(Delivery,{item,preview:true})
  assert.equal((active.match(/type="file"/g)??[]).length,2)
  assert.match(active,/class="vg-status ">فایل ندارد/)
  assert.doesNotMatch(active,/مدیریت در بخش فایل‌های مشترک|نیاز به فایل مشترک|برای انتشار، راهنمای مشترک/)
  assert.match(active,/disabled=""[^>]*><span[^>]*>انتشار نسخه/)
  const waiting=render(Delivery,{item:{...item,can_send_program:false,workflow_status:'WAITING_FOR_ASSESSMENT'},preview:true})
  assert.equal((waiting.match(/type="file"/g)??[]).length,0)
  assert.match(waiting,/منتظر ارزیابی/)
  const previewCatalog=['WORKOUT','NUTRITION'].map(service=>({service,file_id:service,file_status:'DRAFT'}))
  const ready=render(Delivery,{item:{...item,can_publish:true,workflow_status:'READY_TO_PUBLISH'},preview:true,previewCatalog})
  assert.match(ready,/آماده انتشار/)
  assert.doesNotMatch(ready,/disabled=""[^>]*><span[^>]*>انتشار نسخه/)
  const legacy=render(Delivery,{item:{...item,workflow_status:'WAITING_FOR_PLAN_FILE'},preview:true,previewCatalog})
  assert.match(legacy,/data-status-tone="draft">پیش‌نویس/)
  assert.doesNotMatch(legacy,/نیاز به فایل مشترک|WAITING_FOR_PLAN_FILE/)
  assert.match(legacy,/سرور هنوز اجازه انتشار نداده است/)
})
test('multipart shows actual percentages, waits for server acknowledgement, and separates failures',async t=>{
  let xhr
  const previous=globalThis.window
  globalThis.window=new EventTarget()
  globalThis.XMLHttpRequest=class {
    upload={}
    headers={}
    open(method,path){Object.assign(this,{method,path})}
    setRequestHeader(k,v){this.headers[k]=v}
    send(body){this.body=body;xhr=this}
    getResponseHeader(){return null}
  }
  const events=[]
  const stop=listenToUploads(row=>events.push([row.state,row.percent]))
  t.after(()=>{stop();globalThis.window=previous;delete globalThis.XMLHttpRequest})
  const body=new FormData()
  body.append('file',new File(['test'],'test.txt'))
  for (const status of [201,413]) {
    const promise=sendMultipart('/upload',body,new Headers({'X-Program-Service':'WORKOUT'}),{method:'POST'})
    assert.deepEqual(xhr.headers,{'x-program-service':'WORKOUT'})
    xhr.upload.onprogress({lengthComputable:true,loaded:73,total:200})
    xhr.upload.onload()
    assert.deepEqual(events.slice(-3),[['sending',0],['sending',36],['processing',100]])
    xhr.status=status;xhr.response={success:status===201};xhr.onload();xhr.onloadend()
    assert.equal((await promise).status,status)
    assert.equal(events.at(-1)[0],status===201?'done':'failed')
  }
})


test('athlete dashboard uses the same semantic translations in both languages', async () => {
  const {phaseLabel,phaseDescription,subscriptionSource} = await server.ssrLoadModule('/src/features/purchases/utils/subscription-workflow.ts')
  const {previewSubscriptions} = await server.ssrLoadModule('/src/features/purchases/utils/preview-subscriptions.ts')
  const phases = ['scheduled','assessment','assessmentUnavailable','preparing','delivered','expired','cancelled']
  try {
    for (const lang of ['en','fa']) {
      await i18n.changeLanguage(lang)
      const t = i18n.getFixedT(lang)
      const html = render(Athlete,{name:'Sarina',notifications:[],unread:2})
      assert.match(html,lang==='en'?/Welcome, Sarina/:/سلام، Sarina/)
      assert.match(html,lang==='en'?/Latest programs/:/آخرین برنامه‌ها/)
      assert.match(html,lang==='en'?/Shared guide/:/فایل مشترک پلن/)
      assert.doesNotMatch(html,/athleteDashboard\.|athleteSubscriptions\.|privateFile\./)
      for (const phase of phases) {
        assert.ok(i18n.exists('athleteSubscriptions.phase.'+phase+'.label',{lng:lang}))
        assert.ok(i18n.exists('athleteSubscriptions.phase.'+phase+'.description',{lng:lang}))
        assert.ok(phaseLabel(phase,t))
        assert.ok(phaseDescription(phase,t))
      }
      assert.equal(subscriptionSource({source:'COACH_ASSIGNED'},t),lang==='en'?'Coach assigned':'تخصیص مربی')
      assert.equal(previewSubscriptions(t)[0].planTitle,lang==='en'?'Strength & conditioning':'برنامه استقامت و قدرت')
    }
  } finally { await i18n.changeLanguage('fa') }
})
