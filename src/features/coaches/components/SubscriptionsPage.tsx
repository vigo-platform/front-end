import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import { useAuth } from '../../auth/context/auth-context'
import type { Athlete, AthleteApi } from '../../athlete-management/api'
import { dateText } from '../../athlete-management/utils'
import { coachSubscriptionService as service, type Enrollment } from '../services/subscription.service'
import { subscriptionFilesService as files } from '../../storage/services/subscription-files.service'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { programLabel, programError } from '../utils/program'
import { isLiveSubscription } from '../utils/subscription-access'
import type { CoachSubscription, ManagedCoachPlan } from '../types/coach.types'

type Props = {
  rosterId?:number; api:AthleteApi; plans:ManagedCoachPlan[]; items:CoachSubscription[]
  onSelect:(id:number)=>void; onChange:(s:CoachSubscription)=>void; go:(page:'athletes'|'subscriptions'|'create-plan',query?:string)=>void
}
type Latest = Awaited<ReturnType<typeof service.latest>>
function useCopy() {
  const { i18n } = useTranslation()
  const fa = i18n.dir()==='rtl'
  return {fa,tr:(f:string,e:string)=>fa?f:e,locale:fa?'fa-IR':'en-US'}
}

function RosterTerms({rosterId,api,plans,go,onChange}:Props & {rosterId:number}) {
  const { accessToken, isPreview } = useAuth()
  const { tr,fa,locale } = useCopy()
  const [athlete,setAthlete] = useState<Athlete>()
  const [latest,setLatest] = useState<Latest>()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [planId,setPlanId] = useState(plans[0]?.planId)
  const plan = plans.find(p=>p.planId===planId)
  const [notice,setNotice] = useState('')
  const last = useRef<Enrollment | undefined>(undefined)
  const [retry,reload] = useState(0)
  useEffect(()=>{
    let alive = true
    api.athlete(rosterId).then(a=>{if(alive)setAthlete(a)}).catch(e=>{if(alive)setError(programError(e,fa))})
    if (!isPreview && accessToken) service.latest(accessToken,rosterId).then(v=>{if(alive)setLatest(v)})
      .catch(e=>{if(alive)setError(programError(e,fa))})
    return ()=>{alive=false}
  },[api,rosterId,accessToken,isPreview,fa,retry])
  async function enroll(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!plan || !athlete || !accessToken || busy) return
    const form=event.currentTarget
    const data=new FormData(form)
    const start=String(data.get('start') || '')
    const body = {
      planId:plan.planId,assessmentRequired:data.has('assessment'),
      startsAt:start?new Date(start).toISOString():undefined,
      durationDays:Number(data.get('days')),amount:Number(data.get('amount')),
      description:String(data.get('description') || '').trim() || undefined,
    }
    const previous=last.current
    if (!previous || JSON.stringify({...previous,idempotencyKey:undefined})!==JSON.stringify(body))
      last.current={...body,idempotencyKey:crypto.randomUUID()}
    setBusy(true);setError('');setNotice('')
    try {
      const term=await service.enroll(accessToken,rosterId,last.current!)
      last.current=undefined
      onChange(term);form.reset()
      setNotice(tr('اشتراک ثبت شد. ادامه کار از کارت اشتراک در پایین صفحه.','Enrolled. Continue from the subscription below.'))
    } catch(e){setError(programError(e,fa))}
    finally{setBusy(false)}
  }
  return <section className="cw-card vg-stack">
    <div className="vg-line">
      <h2>{athlete ? athlete.firstName+' '+athlete.lastName : tr('اشتراک‌های شاگرد','Athlete subscriptions')}</h2>
      <button className="cw-btn cw-btn-secondary" onClick={()=>go('subscriptions')}>{tr('همه اشتراک‌ها','All subscriptions')}</button>
    </div>
    {latest && <details className="vg-inset">
      <summary>{tr('آخرین برنامه منتشرشده','Latest publication')} · {latest.program.plan_title}</summary>
      <div className="vg-stack">
        <p>{tr('نسخه ','Revision ')}{latest.program.program_revision} · {dateText(latest.program.program_assigned_at ?? '',locale)} · {latest.program.duration_days} {tr('روز','days')}</p>
        {latest.files.map(f=><div className="vg-line" key={f.file_id}>
          <b>{programLabel(f.service,fa)}</b>
          {isLiveSubscription(latest.program) && accessToken && <PrivateFileAction label={tr('مشاهده','Preview')} request={()=>files.preview(accessToken,latest.program.subscription_id,f.file_id)}/>}
        </div>)}
      </div>
    </details>}
    {latest===null && <p>{tr('هنوز برنامه‌ای برای این شاگرد منتشر نشده است.','No published programs yet.')}</p>}
    {athlete && !athlete.archived && (plan ? <form onSubmit={enroll}>
      <fieldset className="vg-stack" disabled={busy}>
        <label className="cw-field">{tr('تخصیص پلن بدون سفارش','Enroll without an order')}<select value={planId} onChange={e=>setPlanId(Number(e.target.value))}>
          {plans.map(p=><option key={p.planId} value={p.planId}>{p.title}{p.privateOnly?tr(' · خصوصی',' · Private'):''}</option>)}
        </select></label>
        <div className="cw-form-grid three" key={planId}>
          <label className="cw-field">{tr('شروع (پیش‌فرض اکنون)','Start (defaults to now)')}<input type="datetime-local" name="start"/></label>
          <label className="cw-field">{tr('مدت (روز)','Days')}<input type="number" name="days" required min={1} max={365} defaultValue={plan.durationDays}/></label>
          <label className="cw-field">{tr('مبلغ (ریال)','Amount (IRR)')}<input type="number" name="amount" required min={0} defaultValue={plan.price}/></label>
        </div>
        <label className="cw-field">{tr('یادداشت خصوصی مربی','Private coach note')}<textarea name="description" maxLength={2000}/></label>
        <label className="vg-choice"><input type="checkbox" name="assessment"/><span>{tr('ارزیابی الزامی باشد','Require assessment')}<small>{tr('ارسال برنامه پس از ثبت نهایی ارزیابی توسط ورزشکار فعال می‌شود.','Delivery unlocks after the athlete submits the assessment.')}</small></span></label>
        <LoadingButton type="submit" className="cw-btn cw-btn-primary" disabled={isPreview} loading={busy}>{tr('ثبت اشتراک','Enroll athlete')}</LoadingButton>
      </fieldset>
    </form>:<button className="cw-btn cw-btn-primary" onClick={()=>go('create-plan')}>{tr('ابتدا یک پلن بسازید','Create a plan first')}</button>)}
    {notice && <b role="status" className="text-success-fg">{notice}</b>}
    {error && <div role="alert" className="vg-error vg-line">{error}<button onClick={()=>{setError('');reload(v=>v+1)}}>{tr('تازه‌سازی','Refresh')}</button></div>}
  </section>
}

function EditTerm({term,onChange,close}:{term:CoachSubscription;onChange:Props['onChange'];close:()=>void}) {
  const {accessToken,isPreview}=useAuth()
  const {tr,fa}=useCopy()
  const [current,setCurrent]=useState<CoachSubscription | undefined>(isPreview?term:undefined)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState('')
  useEffect(()=>{
    if (isPreview || !accessToken) return
    let alive=true
    service.detail(accessToken,term.subscription_id).then(s=>{if(alive)setCurrent(s)}).catch(e=>{if(alive)setError(programError(e,fa))})
    return ()=>{alive=false}
  },[accessToken,term.subscription_id,fa,isPreview])
  async function save(data:FormData|null) {
    if (!current || !accessToken || busy || isPreview) return
    if (!data && !window.confirm(tr('اشتراک لغو و دسترسی شاگرد قطع شود؟','Cancel this subscription and end access?'))) return
    setBusy(data?'save':'cancel')
    try {
      onChange(await service.update(accessToken,current.subscription_id,data?{amount:Number(data.get('amount')),description:String(data.get('note')??'')}:null))
      close()
    } catch(e){setError(programError(e,fa))}
    finally{setBusy('')}
  }
  return <form className="vg-stack vg-inset" onSubmit={e=>{e.preventDefault();void save(new FormData(e.currentTarget))}}>
    {!current && !error && <Spinner/>}
    {current && <fieldset className="vg-stack" disabled={!!busy||isPreview}>
      <label className="cw-field">{tr('مبلغ (ریال)','Amount (IRR)')}<input type="number" name="amount" min={0} required defaultValue={current.amount ?? 0}/></label>
      <label className="cw-field">{tr('یادداشت خصوصی','Private note')}<textarea name="note" maxLength={2000} defaultValue={current.description ?? ''}/></label>
      <div className="vg-line">
        <LoadingButton type="submit" className="cw-btn cw-btn-primary" loading={busy==='save'}>{tr('ذخیره تغییرات','Save changes')}</LoadingButton>
        <LoadingButton className="text-danger-fg" loading={busy==='cancel'} onAction={()=>save(null)}>{tr('لغو اشتراک','Cancel subscription')}</LoadingButton>
      </div>
    </fieldset>}
    {error && <p role="alert" className="vg-error">{error}</p>}
    <button type="button" disabled={!!busy} onClick={close}>{tr('بستن','Close')}</button>
  </form>
}

export default function SubscriptionsPage(props:Props) {
  const location = useLocation()
  const {rosterId,items,onChange,onSelect,go}=props
  const {tr,fa,locale}=useCopy()
  const {isPreview}=useAuth()
  const [editing,setEditing]=useState<number>()
  const [filter,setFilter]=useState('all')
  const [query,setQuery]=useState('')
  const visible=items.filter(s=>(!rosterId || s.roster_athlete_id===rosterId) &&
    (filter==='all' || (filter==='waiting' ? s.can_send_program && !s.program_revision : s.program_revision>0)) &&
    (s.athlete_display_name+' '+s.plan_title+' '+s.subscription_id).toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="vg-stack">
    {rosterId ? <RosterTerms {...props} rosterId={rosterId}/> :
      <div className="vg-line">
        <label className="cw-field grow"><input type="search" value={query} placeholder={tr('جست‌وجوی شاگرد یا پلن','Search athletes or plans')} onChange={e=>setQuery(e.target.value)}/></label>
        <button className="cw-btn cw-btn-primary" onClick={()=>go('athletes')}>{tr('انتخاب شاگرد برای تخصیص پلن','Select athlete to enroll')}</button>
      </div>}
    <div className="vg-pills">{[['all',tr('همه','All')],['waiting',tr('در صف تحویل','Delivery queue')],['sent',tr('تحویل شده','Delivered')]].map(([key,label])=><button key={key} aria-pressed={key===filter} onClick={()=>setFilter(key)}>{label}</button>)}</div>
    {visible.map(s=><article key={s.subscription_id} className="cw-card vg-stack">
      <div className="vg-line">
        <div><h2>{s.athlete_display_name}</h2><p>{s.plan_title} · <bdi>#{s.subscription_id}</bdi> · {dateText(s.starts_at,locale)} – {dateText(s.ends_at,locale)}</p></div>
        <span className="vg-inset">{programLabel(s.workflow_status,fa)}{s.program_revision>0 && ' · '+tr('نسخه ','v')+s.program_revision}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {isLiveSubscription(s) && <button className="cw-btn cw-btn-primary" onClick={()=>onSelect(s.subscription_id)}>{s.can_send_program?tr('مدیریت برنامه','Manage program'):tr('مشاهده وضعیت','Details')}</button>}
        {s.assessment_status==='SUBMITTED' && isLiveSubscription(s) && !isPreview && <Link className="cw-btn cw-btn-secondary" to={`/coach/subscriptions/${s.subscription_id}/assessment`} state={{ assessmentReturnTo: location.pathname + location.search }}>{tr('ارزیابی','Assessment')}</Link>}
        {!rosterId && s.roster_athlete_id && <button className="cw-btn cw-btn-secondary" onClick={()=>go('subscriptions','?athleteId='+s.roster_athlete_id)}>{tr('سوابق و تخصیص','History & enrollment')}</button>}
        {s.source==='COACH_ASSIGNED' && !['EXPIRED','CANCELLED'].includes(s.workflow_status) && <button className="cw-btn cw-btn-secondary" onClick={()=>setEditing(s.subscription_id)}>{tr('ویرایش اشتراک','Edit enrollment')}</button>}
      </div>
      {editing===s.subscription_id && <EditTerm term={s} onChange={onChange} close={()=>setEditing(undefined)}/>}
    </article>)}
    {!visible.length && <div className="vg-empty">{tr('اشتراکی در این فهرست نیست.','No matching subscriptions.')}</div>}
  </div>
}
