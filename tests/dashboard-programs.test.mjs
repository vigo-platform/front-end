import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { MemoryRouter } from 'react-router-dom'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { listenToUploads, sendMultipart } from '../src/shared/api/upload.ts'

const server = await createServer({ server: { middlewareMode:true, hmr:false, ws:false, watch:null }, appType:'custom',
  plugins:[{name:'test-language',enforce:'pre',resolveId(id){if(id.endsWith('/i18n'))return '\0test-i18n'},load(id){if(id==='\0test-i18n')return "export default {resolvedLanguage:'fa'}"}}] })
after(()=>server.close())
const load = name=>server.ssrLoadModule('/src/features/'+name+'.tsx')
const {AuthContext} = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const {default:Actions} = await load('purchases/components/SubscriptionFileActions')
const {default:Editor} = await load('coaches/components/PlanEditor')
const {default:Delivery} = await load('coaches/components/CoachProgramDelivery')
const {default:Coach} = await load('coaches/components/CoachOverview')
const {default:Athlete} = await load('athlete-workouts/components/AthleteOverview')
const i18n=createInstance()
await i18n.init({lng:'fa',resources:{fa:{translation:{}}}})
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
  assert.match(blank,/افزودن فایل مشترک پلن/)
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
test('coach renders required services dynamically and gates delivery on assessment and can_publish',()=>{
  const item={subscription_id:8,plan_id:12,athlete_display_name:'آزمایشی',plan_title:'پلن',starts_at:'2020-01-01',ends_at:'2099-01-01',subscription_status:'ACTIVE',program_revision:0,workflow_status:'WAITING_FOR_PROGRAM',can_send_program:true,can_publish:false,required_services:['WORKOUT','NUTRITION']}
  const active=render(Delivery,{item,preview:true})
  assert.equal((active.match(/type="file"/g)??[]).length,3)
  assert.match(active,/disabled=""[^>]*><span[^>]*>انتشار نسخه/)
  const waiting=render(Delivery,{item:{...item,can_send_program:false,workflow_status:'WAITING_FOR_ASSESSMENT'},preview:true})
  assert.equal((waiting.match(/type="file"/g)??[]).length,1)
  assert.match(waiting,/منتظر ارزیابی/)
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
