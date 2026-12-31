import SelectionRail from '../../../shared/components/ui/SelectionRail'
import { basicErrorKey } from '../../basic-info/errors'
import BasicInfoFields from '../../basic-info/BasicInfoFields'
import BasicInfoHistory from '../../basic-info/BasicInfoHistory'
import { basicInput, parseBasicInfo } from '../../basic-info/model'
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import JalaliDatePicker from '../../../shared/components/ui/JalaliDatePicker'
import { FilterSelect } from '../../../shared/components/ui'
import MoneyInput from '../../../shared/components/forms/MoneyInput'
import { parseMoneyInput } from '../../../shared/utils/money'
import { isPersianLanguage } from '../../../shared/utils/language'
import { useAuth } from '../../auth/context/auth-context'
import type { Athlete, AthleteApi } from '../../athlete-management/api'
import { Modal } from '../../athlete-management/ui'
import { dateText } from '../../athlete-management/utils'
import { coachSubscriptionService as service, type Enrollment } from '../services/subscription.service'
import { subscriptionFilesService as files } from '../../storage/services/subscription-files.service'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { programLabel, programErrorKey } from '../utils/program'
import { canEndSubscription, coachProgramAction, coachSubscriptionState, coachDisplayStatus, coachStatusTone, hasAssignmentOverlap, isLiveSubscription, isProgramDelivered } from '../utils/subscription-access'
import type { CoachSubscription, ManagedCoachPlan } from '../types/coach.types'
import { programFileTitle } from '../utils/program-file'
import AnimatedDisclosure from './AnimatedDisclosure'
import CoachStatus from './CoachStatus'
import EndSubscriptionDialog, { SubscriptionEndDates } from './EndSubscriptionDialog'

type Props = {
  rosterId?:number; api:AthleteApi; plans:ManagedCoachPlan[]; items:CoachSubscription[]
  previewSharedFiles?:Record<number,boolean>
  onSelect:(id:number)=>void; onChange:(s:CoachSubscription)=>void; onDelete:(id:number)=>void; go:(page:'athletes'|'subscriptions'|'create-plan',query?:string)=>void
}
type Latest = Awaited<ReturnType<typeof service.latest>>
const previewTime = () => Date.now()
function useCopy() {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  return {fa,t,locale:fa?'fa-IR':'en-US'}
}

function SubscriptionIcon({name}:{name:'back'|'plus'|'chevron'|'calendar'|'file'|'edit'|'search'|'close'|'trash'}) {
  if(name==='trash') return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>
  return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name==='back'?<path d="m14 7-5 5 5 5M9 12h11"/>:name==='plus'?<path d="M12 5v14M5 12h14"/>:name==='chevron'?<path d="m6 9 6 6 6-6"/>:name==='calendar'?<><rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v6m8-6v6M4 11h16"/></>:name==='file'?<path d="M6 3h9l5 5v13H6zM14 3v6h6M9 14h7m-7 3h5"/>:name==='edit'?<><path d="m14 5 5 5M4 20l5-1 12-12-5-5L4 14z"/></>:name==='search'?<><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></>:<path d="m6 6 12 12M18 6 6 18"/>}</svg>
}

function RosterTerms({rosterId,api,plans,go,onChange,onSelect,items,previewSharedFiles}:Props & {rosterId:number}) {
  const { accessToken, isPreview } = useAuth()
  const { t,fa,locale } = useCopy()
  const [athlete,setAthlete] = useState<Athlete>()
  const [latestResult,setLatestResult] = useState<{ items:CoachSubscription[]; retry:number; data?:Latest; error?:string }>()
  const [error,setError] = useState('')
  const [enrollmentError,setEnrollmentError] = useState('')
  const [busy,setBusy] = useState(false)
  const [planId,setPlanId] = useState(plans[0]?.planId)
  const plan = plans.find(p=>p.planId===planId)
  const [assessmentRequired,setAssessmentRequired]=useState(false)
  const [basicFields,setBasicFields]=useState(basicInput())
  const [basicAttempted,setBasicAttempted]=useState(false)
  const [start,setStart] = useState('')
  const [amount,setAmount] = useState(String(plans[0]?.price ?? ''))
  const [days,setDays] = useState(String(plans[0]?.durationDays ?? ''))
  const [created,setCreated] = useState<CoachSubscription>()
  const [enrollmentOpen,setEnrollmentOpen] = useState(false)
  const [latestOpen,setLatestOpen] = useState(false)
  const last = useRef<Enrollment | undefined>(undefined)
  const submitting = useRef(false)
  const [retry,reload] = useState(0)
  useEffect(()=>{
    let alive = true
    api.athlete(rosterId).then(a=>{if(alive)setAthlete(a)}).catch(e=>{if(alive)setError(programErrorKey(e))})
    return ()=>{alive=false}
  },[api,rosterId,retry])
  useEffect(()=>{
    if(isPreview || !accessToken) return
    let alive = true
    service.latest(accessToken,rosterId)
      .then(data=>{if(alive)setLatestResult({items,retry,data})})
      .catch(e=>{if(alive)setLatestResult({items,retry,error:programErrorKey(e)})})
    return ()=>{alive=false}
  },[rosterId,accessToken,isPreview,retry,items])
  const scoped=items.filter(s=>s.roster_athlete_id===rosterId)
  const latest = latestResult?.items===items && latestResult.retry===retry ? latestResult.data : undefined
  const historyError = latestResult?.items===items && latestResult.retry===retry ? latestResult.error : undefined
  const previewLatest=scoped.filter(s=>isProgramDelivered(s)&&s.program_revision>0).sort((a,b)=>Date.parse(b.program_assigned_at ?? '')-Date.parse(a.program_assigned_at ?? ''))[0]
  const lastProgram=isPreview ? previewLatest : scoped.some(s=>s.subscription_id===latest?.program.subscription_id) ? latest?.program : undefined
  const lastFiles=isPreview || !lastProgram ? [] : latest?.files ?? []
  async function enroll(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!plan || !athlete || athlete.archived || (!isPreview && !accessToken) || submitting.current) return
    const form=event.currentTarget
    const data=new FormData(form)
    const finalAmount = parseMoneyInput(amount)
    const durationDays = Number(days)
    const date = start ? new Date(start) : undefined
    if (finalAmount === null || !Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365 || (date && !Number.isFinite(date.getTime()))) {
      setEnrollmentError('coachWorkspace.copy.subscriptionsCopy001'); return
    }
    const basicInfo = assessmentRequired ? null : parseBasicInfo(basicFields)
    setBasicAttempted(true)
    if (!assessmentRequired && !basicInfo) {setEnrollmentError('basicInfo.invalid');return}
    const body = {
      planId:plan.planId,assessmentRequired,
      ...(basicInfo ? {basicInfo} : {}),
      startsAt:date?.toISOString(),durationDays,amount:finalAmount,
      description:String(data.get('description') || '').trim() || undefined,
    }
    const previous=last.current
    if (!previous || JSON.stringify({...previous,idempotencyKey:undefined})!==JSON.stringify(body))
      last.current={...body,idempotencyKey:crypto.randomUUID()}
    submitting.current=true;setBusy(true);setEnrollmentError('');setCreated(undefined)
    try {
      let term:CoachSubscription
      if (isPreview) {
        const from = date ?? new Date(), ends = new Date(from.getTime()+durationDays*86400000)
        if (ends.getTime()<=previewTime()) {
          setEnrollmentError('coachUi.program.INVALID_SUBSCRIPTION_PERIOD');return
        }
        if (hasAssignmentOverlap(items,rosterId,athlete.userId,plan.planId,from.getTime(),ends.getTime())) {
          setEnrollmentError('coachUi.program.SUBSCRIPTION_OVERLAP');return
        }
        const required = plan.includes.filter(c=>['WORKOUT','NUTRITION','SUPPLEMENT'].includes(c))
        const scheduled = from.getTime()>previewTime()
        term={subscription_id:previewTime(),roster_athlete_id:rosterId,athlete_id:athlete.userId,athlete_display_name:`${athlete.firstName} ${athlete.lastName}`,account_linked:!!athlete.userId,source:'COACH_ASSIGNED',plan_id:plan.planId,plan_title:plan.title,subscription_status:'ACTIVE',starts_at:from.toISOString(),ends_at:ends.toISOString(),scheduled_ends_at:ends.toISOString(),ended_at:null,end_reason:null,can_end:!scheduled,amount:finalAmount,currency:plan.currency,duration_days:durationDays,description:body.description,required_services:required,missing_services:required,published_services:[],draft_services:[],shared_file_available:previewSharedFiles?.[plan.planId] ?? false,basic_info_status:body.assessmentRequired?'REQUIRED':'COMPLETED',basic_info_responder:body.assessmentRequired?'ATHLETE':'COACH',previewBasicInfo:body.basicInfo,assessment_status:body.assessmentRequired?'REQUIRED':'NOT_REQUIRED',can_send_program:!scheduled&&!body.assessmentRequired,can_publish:false,workflow_status:scheduled?'SCHEDULED':body.assessmentRequired?'WAITING_FOR_BASIC_INFO':'WAITING_FOR_PROGRAM',delivery_status:'WAITING_FOR_PROGRAM',program_revision:0,program_assigned_at:null}
      } else term=await service.enroll(accessToken!,rosterId,last.current!)
      last.current=undefined
      onChange(term);form.reset();setAssessmentRequired(false);setBasicFields(basicInput());setBasicAttempted(false);setStart('');setAmount(String(plan.price));setDays(String(plan.durationDays));setCreated(term);setEnrollmentOpen(false)
    } catch(e){
      const key=basicErrorKey(e,programErrorKey(e))
      // Reusing the key is important after an uncertain network failure, but a
      // definitive conflict must not bind a later, valid assignment to that request.
      if(key==='coachUi.program.SUBSCRIPTION_OVERLAP'||key==='coachUi.program.SUBSCRIPTION_DELETED') last.current=undefined
      setEnrollmentError(key)
    }
    finally{submitting.current=false;setBusy(false)}
  }
  return <section className="vg-roster-terms vg-stack">
    <div className="vg-roster-nav"><button type="button" className="vg-back-link" disabled={busy} onClick={()=>go('athletes')}><SubscriptionIcon name="back"/>{t('coachWorkspace.copy.subscriptionsCopy002')}</button><button type="button" className="vg-text-link" disabled={busy} onClick={()=>go('subscriptions')}>{t('coachWorkspace.copy.subscriptionsCopy003')}</button></div>
    <div className="cw-card vg-roster-overview">
      <div className="vg-roster-identity"><span className="vg-athlete-avatar">{athlete?.firstName?.[0] ?? scoped[0]?.athlete_display_name?.[0] ?? '–'}</span><div><h1>{athlete ? athlete.firstName+' '+athlete.lastName : scoped[0]?.athlete_display_name ?? t('coachWorkspace.copy.subscriptionsCopy004')}</h1><p>{athlete ? (athlete.userId ? t('coachWorkspace.copy.subscriptionsCopy005') : t('coachWorkspace.copy.subscriptionsCopy006')) : !error ? t('coachWorkspace.copy.subscriptionsCopy007') : t('coachWorkspace.copy.subscriptionsCopy008')}</p></div></div>
      <div className="vg-roster-metrics"><div><b>{scoped.filter(isLiveSubscription).length.toLocaleString(locale)}</b><small>{t('coachWorkspace.copy.subscriptionsCopy009')}</small></div><div><b>{scoped.length.toLocaleString(locale)}</b><small>{t('coachWorkspace.copy.subscriptionsCopy010')}</small></div></div>
      {!athlete?.archived && <button type="button" className="cw-btn cw-btn-primary vg-enrollment-trigger" aria-expanded={enrollmentOpen} aria-controls="vg-enrollment-panel" disabled={busy||!athlete} onClick={()=>setEnrollmentOpen(v=>!v)}><SubscriptionIcon name={enrollmentOpen?'close':'plus'}/>{enrollmentOpen?t('coachWorkspace.copy.subscriptionsCopy011'):t('coachWorkspace.copy.subscriptionsCopy012')}</button>}
      {!athlete && !error && <Spinner size="sm"/>}
    </div>
    <AnimatedDisclosure open={enrollmentOpen} id="vg-enrollment-panel">
    {athlete && !athlete.archived && (plan ? <form className="cw-card vg-enrollment-form" onSubmit={enroll}>
      <fieldset className="vg-stack" disabled={busy}>
        <div className="vg-enrollment-form-heading"><h2>{t('coachWorkspace.copy.subscriptionsCopy013')}</h2><p>{t('coachWorkspace.copy.subscriptionsCopy014')}</p></div>
        <div className="cw-field"><span>{t('coachWorkspace.copy.subscriptionsCopy015')}</span><FilterSelect label={t('coachWorkspace.copy.subscriptionsCopy015')} value={String(planId)} disabled={busy} onChange={value=>{const next=plans.find(p=>p.planId===Number(value));if(next){setPlanId(next.planId);setAmount(String(next.price));setDays(String(next.durationDays));setCreated(undefined)}}}
          options={plans.map(p=>({value:String(p.planId),label:p.title+(p.privateOnly?t('coachWorkspace.copy.subscriptionsCopy016'):'')}))}/></div>
        <div className="vg-enrollment-plan"><div><strong>{plan.title}</strong><p>{plan.summary || plan.description}</p></div><div className="vg-service-chips">{plan.includes.map(code=><span key={code}>{programLabel(code,t)}</span>)}</div></div>
        <div className="cw-form-grid three" key={planId}>
          <div className="cw-field-wrap"><div className="cw-field"><span>{t('coachWorkspace.copy.subscriptionsCopy017')}</span><JalaliDatePicker value={start} onChange={setStart} mode="datetime" persian={fa} ariaLabel={t('coachWorkspace.copy.subscriptionsCopy018')} placeholder={t('coachWorkspace.copy.subscriptionsCopy019')}/></div></div>
          <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy020')}<input type="number" name="days" required min={1} max={365} value={days} onChange={e=>setDays(e.target.value)}/></label>
          <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy021')} ({plan.currency==='IRR'?t('coachWorkspace.copy.subscriptionsCopy022'):plan.currency})<MoneyInput required min={0} value={amount} onValueChange={setAmount}/></label>
        </div>
        <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy023')}<textarea name="description" maxLength={2000}/></label>
        <label className="vg-choice"><input type="checkbox" name="assessment" checked={assessmentRequired} onChange={e=>{setAssessmentRequired(e.target.checked);setBasicAttempted(false);setEnrollmentError('')}}/><span>{t('coachWorkspace.copy.subscriptionsCopy024')}<small>{t('coachWorkspace.copy.subscriptionsCopy025')}</small></span></label>
        {assessmentRequired ? <p className="bi-message">{t('basicInfo.assessmentHint')}</p> : <section className="bi-enrollment-fields"><div><h3>{t('basicInfo.title')}</h3><p>{t('basicInfo.intro')}</p></div><BasicInfoFields value={basicFields} onChange={setBasicFields} attempted={basicAttempted}/></section>}
        {enrollmentError&&<p role="alert" className="vg-error">{t(enrollmentError)}</p>}
        <div className="vg-form-actions"><LoadingButton type="submit" className="cw-btn cw-btn-primary" loading={busy}>{t('coachWorkspace.copy.subscriptionsCopy026')}</LoadingButton><button type="button" className="cw-btn cw-btn-secondary" disabled={busy} onClick={()=>setEnrollmentOpen(false)}>{t('coachWorkspace.copy.subscriptionsCopy027')}</button></div>
      </fieldset>
    </form>:<div className="cw-card vg-line"><p>{t('coachWorkspace.copy.subscriptionsCopy028')}</p><button className="cw-btn cw-btn-primary" onClick={()=>go('create-plan')}>{t('coachWorkspace.copy.subscriptionsCopy029')}</button></div>)}
    </AnimatedDisclosure>
    {created && scoped.some(s=>s.subscription_id===created.subscription_id) && !enrollmentOpen && <div role="status" className="vg-enrolled vg-appear"><div><strong>{t('coachWorkspace.copy.subscriptionsCopy030')}</strong><p>{created.plan_title} · {programLabel(created.workflow_status,t)}</p></div><button className="cw-btn cw-btn-primary" onClick={()=>onSelect(created.subscription_id)}>{coachProgramAction(created,t)}</button></div>}
    <div className="cw-card vg-latest-program">
      <div className="vg-latest-main"><span className="vg-latest-icon"><SubscriptionIcon name="file"/></span><div className="min-w-0"><h2>{t('coachWorkspace.copy.subscriptionsCopy031')}</h2>{lastProgram?<p><strong>{lastProgram.plan_title}</strong> · {t('coachWorkspace.copy.subscriptionsCopy032')}{lastProgram.program_revision.toLocaleString(locale)} · {dateText(lastProgram.program_assigned_at ?? '',locale)}</p>:<p>{historyError?t('coachWorkspace.copy.subscriptionsCopy033'):latest===undefined&&!isPreview?t('coachWorkspace.copy.subscriptionsCopy034'):t('coachWorkspace.copy.subscriptionsCopy035')}</p>}</div></div>
      <div className="vg-latest-actions">{lastProgram && <><button type="button" className="cw-btn cw-btn-secondary" onClick={()=>onSelect(lastProgram.subscription_id)}>{t('coachWorkspace.copy.subscriptionsCopy036')}</button>{lastFiles.length>0&&<button type="button" className="vg-disclosure-trigger" aria-expanded={latestOpen} aria-controls="vg-latest-files" aria-label={t('coachWorkspace.copy.subscriptionsCopy037')} onClick={()=>setLatestOpen(v=>!v)}><SubscriptionIcon name="chevron"/></button>}</>}{historyError&&<button type="button" className="vg-text-link" onClick={()=>reload(v=>v+1)}>{t('coachWorkspace.copy.subscriptionsCopy038')}</button>}</div>
      <AnimatedDisclosure open={latestOpen} id="vg-latest-files"><div className="vg-latest-file-list">{lastFiles.map(f=><div className="vg-line" key={f.file_id}><b>{programFileTitle(f.service,t)}</b>{lastProgram&&isLiveSubscription(lastProgram)&&accessToken&&<PrivateFileAction label={t('coachWorkspace.copy.subscriptionsCopy039')} request={()=>files.preview(accessToken,lastProgram.subscription_id,f.file_id)}/>}</div>)}</div></AnimatedDisclosure>
    </div>
    <BasicInfoHistory key={rosterId} rosterId={rosterId} token={accessToken} preview={isPreview} revision={items} previewPoints={scoped.filter(s=>s.basic_info_status==='COMPLETED'&&s.previewBasicInfo&&s.subscription_status!=='PENDING_PAYMENT').map(s=>({subscriptionId:s.subscription_id,planId:s.plan_id,planTitle:s.plan_title,startsAt:s.starts_at,...s.previewBasicInfo!}))}/>
    {error && <div role="alert" className="vg-error vg-line">{t(error)}<button onClick={()=>{setError('');reload(v=>v+1)}}>{t('coachWorkspace.copy.subscriptionsCopy040')}</button></div>}
  </section>
}

function EditTerm({term,onChange,close,onBusyChange}:{term:CoachSubscription;onChange:Props['onChange'];close:()=>void;onBusyChange:(value:boolean)=>void}) {
  const {accessToken,isPreview}=useAuth()
  const {t}=useCopy()
  const [current,setCurrent]=useState<CoachSubscription | undefined>(isPreview?term:undefined)
  const [amount,setAmount]=useState(String(term.amount ?? 0))
  const [error,setError]=useState('')
  const [busy,setBusy]=useState('')
  const lock=useRef(false)
  useEffect(()=>{
    if (isPreview || !accessToken) return
    let alive=true
    service.detail(accessToken,term.subscription_id).then(s=>{if(alive){setCurrent(s);setAmount(String(s.amount ?? 0))}}).catch(e=>{if(alive)setError(programErrorKey(e))})
    return ()=>{alive=false}
  },[accessToken,term.subscription_id,isPreview])
  async function save(data:FormData|null) {
    if (!current || (!isPreview && !accessToken) || lock.current) return
    const finalAmount = parseMoneyInput(amount)
    if (data && finalAmount === null) {setError('coachWorkspace.copy.subscriptionsCopy041');return}
    if (!data && !window.confirm(t('coachWorkspace.copy.subscriptionsCopy042'))) return
    lock.current=true;setBusy(data?'save':'cancel');onBusyChange(true)
    try {
      const patch = data ? {amount:finalAmount!,description:String(data.get('note')??'')} : null
      onChange(isPreview ? (patch ? {...current,...patch} : {...current,subscription_status:'CANCELLED',workflow_status:'CANCELLED',can_end:false,can_send_program:false,can_publish:false}) : await service.update(accessToken!,current.subscription_id,patch))
      close()
    } catch(e){setError(programErrorKey(e))}
    finally{lock.current=false;setBusy('');onBusyChange(false)}
  }
  return <form className="vg-stack vg-inset" onSubmit={e=>{e.preventDefault();void save(new FormData(e.currentTarget))}}>
    {!current && !error && <Spinner/>}
    {current && <fieldset className="vg-stack" disabled={!!busy}>
      <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy043')} ({current.currency && current.currency!=='IRR'?current.currency:t('coachWorkspace.copy.subscriptionsCopy044')})<MoneyInput min={0} required value={amount} onValueChange={setAmount}/></label>
      <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy045')}<textarea name="note" maxLength={2000} defaultValue={current.description ?? ''}/></label>
      <div className="vg-line">
        <LoadingButton type="submit" className="cw-btn cw-btn-primary" loading={busy==='save'}>{t('coachWorkspace.copy.subscriptionsCopy046')}</LoadingButton>
        <LoadingButton className="text-danger-fg" loading={busy==='cancel'} onAction={()=>save(null)}>{t('coachWorkspace.copy.subscriptionsCopy047')}</LoadingButton>
      </div>
    </fieldset>}
    {error && <p role="alert" className="vg-error">{t(error)}</p>}
    <button type="button" disabled={!!busy} onClick={close}>{t('coachWorkspace.copy.subscriptionsCopy048')}</button>
  </form>
}


function SubscriptionMenu({ id, label, disabled, children }: { id:number; label:string; disabled:boolean; children:ReactNode }) {
  const trigger=useRef<HTMLButtonElement>(null)
  const menu=useRef<HTMLDivElement>(null)
  const [popup,setPopup]=useState<{style:CSSProperties;dir:'rtl'|'ltr';placement:'above'|'below'}>()
  const open=!!popup&&!disabled
  function close(restore=false) {
    setPopup(undefined)
    if(restore) trigger.current?.focus({preventScroll:true})
  }
  function show() {
    const element=trigger.current
    if(!element||disabled)return
    const rect=element.getBoundingClientRect()
    const dir=getComputedStyle(element).direction==='rtl'?'rtl':'ltr'
    const width=Math.min(192,window.innerWidth-16)
    const left=Math.max(8,Math.min(dir==='rtl'?rect.left:rect.right-width,window.innerWidth-width-8))
    const below=window.innerHeight-rect.bottom-14, above=rect.top-14
    const upward=below<160&&above>below
    setPopup({dir,placement:upward?'above':'below',style:{width,left,maxHeight:Math.max(40,upward?above:below),transformOrigin:upward?'bottom center':'top center',...(upward?{bottom:window.innerHeight-rect.top+6}:{top:rect.bottom+6})}})
  }
  useEffect(()=>{
    if(!open)return
    menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true})
    const outside=(event:PointerEvent)=>{const target=event.target as Node;if(!menu.current?.contains(target)&&!trigger.current?.contains(target))setPopup(undefined)}
    const dismiss=()=>setPopup(undefined)
    const scroll=(event:Event)=>{if(!(event.target instanceof Node)||!menu.current?.contains(event.target))dismiss()}
    document.addEventListener('pointerdown',outside)
    window.addEventListener('resize',dismiss)
    window.addEventListener('scroll',scroll,true)
    return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',dismiss);window.removeEventListener('scroll',scroll,true)}
  },[open])
  const content=<div ref={menu} id={'vg-sub-menu-'+id} hidden={!open} className="vg-sub-more-menu" data-placement={popup?.placement} role="group" aria-label={label} dir={popup?.dir} style={popup?.style}
    onKeyDown={event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true)}
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){
        event.preventDefault()
        const buttons=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[])
        if(buttons.length)buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement)+(event.key==='ArrowDown'?1:buttons.length-1)+buttons.length)%buttons.length]?.focus()
      }
    }} onBlur={event=>{if(!menu.current?.contains(event.relatedTarget)&&event.relatedTarget!==trigger.current)close()}}
    onClick={event=>{if((event.target as HTMLElement).closest('button:not(:disabled)'))close(true)}}>{children}</div>
  return <div className="vg-sub-more-anchor">
    <button ref={trigger} type="button" className="vg-sub-action vg-sub-more" aria-label={label} aria-expanded={open} aria-controls={'vg-sub-menu-'+id} disabled={disabled}
      onClick={()=>open?close():show()} onKeyDown={event=>{if(event.key==='ArrowDown'&&!open){event.preventDefault();show()}else if(event.key==='Escape'&&open){event.preventDefault();close(true)}}}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
    </button>
    {open?createPortal(content,document.body):content}
  </div>
}

export default function SubscriptionsPage(props:Props) {
  const location = useLocation()
  const {rosterId,items,onChange,onDelete,onSelect,go}=props
  const {t,locale}=useCopy()
  const {isPreview,accessToken}=useAuth()
  const [editing,setEditing]=useState<number>()
  const [editBusy,setEditBusy]=useState(false)
  const [endTarget,setEndTarget]=useState<CoachSubscription>()
  const [endBusy,setEndBusy]=useState(false)
  const [endNotice,setEndNotice]=useState(false)
  const [deleteTarget,setDeleteTarget]=useState<CoachSubscription>()
  const [deleteBusy,setDeleteBusy]=useState(false)
  const [deleteError,setDeleteError]=useState('')
  const [deleteNotice,setDeleteNotice]=useState(false)
  const deleting=useRef(false)
  function closeDelete() {
    if(deleting.current) return
    setDeleteTarget(undefined);setDeleteError('')
  }
  async function removeSubscription() {
    if(!deleteTarget || deleting.current || editBusy || endBusy || (!isPreview&&!accessToken) || coachSubscriptionState(deleteTarget)==='PENDING_PAYMENT') return
    deleting.current=true;setDeleteBusy(true);setDeleteError('')
    try {
      if(!isPreview) await service.remove(accessToken!,deleteTarget.subscription_id)
      onDelete(deleteTarget.subscription_id)
      setDeleteTarget(undefined);setDeleteNotice(true)
    } catch(e) {setDeleteError(programErrorKey(e))}
    finally {deleting.current=false;setDeleteBusy(false)}
  }
  const [params,setParams]=useSearchParams()
  const rawFilter=params.get('status') ?? 'all'
  const filter=['active','scheduled','closed','payment'].includes(rawFilter)?rawFilter:'all'
  const query=params.get('q') ?? ''
  const setParam=(key:string,value:string)=>setParams(old=>{const next=new URLSearchParams(old);if(value&&(key!=='status'||value!=='all'))next.set(key,value);else next.delete(key);return next},{replace:true,preventScrollReset:true})
  const scoped=items.filter(s=>!rosterId || s.roster_athlete_id===rosterId)
  const matches=(s:CoachSubscription,key:string)=>{
    const state=coachSubscriptionState(s)
    return key==='all'||(key==='active'&&state==='ACTIVE')||(key==='scheduled'&&state==='SCHEDULED')||(key==='payment'&&state==='PENDING_PAYMENT')||(key==='closed'&&!['ACTIVE','SCHEDULED','PENDING_PAYMENT'].includes(state))
  }
  const filters=[['all',t('coachWorkspace.copy.subscriptionsCopy049')],['active',t('coachWorkspace.copy.subscriptionsCopy050')],['scheduled',t('coachWorkspace.copy.subscriptionsCopy051')],['closed',t('coachWorkspace.copy.subscriptionsCopy052')],['payment',t('coachWorkspace.copy.subscriptionsCopy053')]].filter(([key])=>key!=='payment'||filter==='payment'||scoped.some(s=>matches(s,key)))
  const visible=scoped.filter(s=>matches(s,filter)&&(s.athlete_display_name+' '+s.plan_title+' '+s.subscription_id).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(isLiveSubscription(b))-Number(isLiveSubscription(a))||Date.parse(b.starts_at)-Date.parse(a.starts_at))
  return <div className="vg-stack vg-subscriptions-page">
    {rosterId && <RosterTerms key={rosterId} {...props} rosterId={rosterId}/>}
    <section className="cw-card vg-subscription-history">
      <div className="vg-history-heading"><div><h2>{rosterId?t('coachWorkspace.copy.subscriptionsCopy054'):t('coachWorkspace.copy.subscriptionsCopy055')}</h2><p>{scoped.length.toLocaleString(locale)} {t('coachWorkspace.copy.subscriptionsCopy056')}</p></div>{!rosterId&&<button type="button" className="cw-btn cw-btn-primary" onClick={()=>go('athletes')}><SubscriptionIcon name="plus"/>{t('coachWorkspace.copy.subscriptionsCopy057')}</button>}</div>
      <div className="vg-history-toolbar"><div className="vg-pills vg-filter-tabs" role="group" aria-label={t('coachWorkspace.pageNames.subscriptions')}><SelectionRail value={filter}/>{filters.map(([key,label])=><button type="button" key={key} aria-pressed={key===filter} disabled={editBusy} onClick={()=>{setEditing(undefined);setParam('status',key)}}>{label} <small>{scoped.filter(s=>matches(s,key)).length.toLocaleString(locale)}</small></button>)}</div><label className="vg-history-search"><SubscriptionIcon name="search"/><input type="search" value={query} disabled={editBusy} aria-label={t('coachWorkspace.copy.subscriptionsCopy058')} placeholder={rosterId?t('coachWorkspace.copy.subscriptionsCopy059'):t('coachWorkspace.copy.subscriptionsCopy060')} onChange={e=>{setEditing(undefined);setParam('q',e.target.value)}}/></label></div>
      {endNotice&&<p className="vg-delete-notice" role="status">{t('coachUi.subscriptions.endSuccess')} {filter!=='all'&&filter!=='closed'&&<button type="button" className="vg-text-link" onClick={()=>setParam('status','closed')}>{t('coachWorkspace.copy.subscriptionsCopy052')}</button>}</p>}
      {deleteNotice&&<p className="vg-delete-notice" role="status">{t('coachUi.subscriptions.deleted')}</p>}
      <div className="vg-subscription-list" key={filter}>
      {visible.map(s=>{
        const state=coachSubscriptionState(s)
        const live=isLiveSubscription(s)
        const opened=editing===s.subscription_id
        const canEdit=s.source==='COACH_ASSIGNED'&&!['EXPIRED','CANCELLED'].includes(state)
        const hasRosterHistory=!rosterId&&!!s.roster_athlete_id
        return <article key={s.subscription_id} className="vg-subscription-card" data-state={state} data-status-tone={coachStatusTone(coachDisplayStatus(s))}>
          <div className="vg-sub-card-main"><div className="vg-sub-card-person">{!rosterId&&<span className="vg-athlete-avatar">{s.athlete_display_name?.[0]??'–'}</span>}<div><h3>{rosterId?s.plan_title:s.athlete_display_name}</h3><p>{!rosterId&&<>{s.plan_title} · </>}<bdi>#{s.subscription_id}</bdi>{s.source==='COACH_ASSIGNED'&&<> · {t('coachWorkspace.copy.subscriptionsCopy061')}</>}{s.source==='SITE_PURCHASE'&&<> · {t('coachWorkspace.copy.subscriptionsCopy062')}</>}</p></div></div><div className="vg-sub-card-badges"><CoachStatus status={state} endReason={s.end_reason} label={state==='ACTIVE'?t('coachWorkspace.copy.subscriptionsCopy063'):undefined}/>{state==='ACTIVE'&&s.workflow_status!==state&&<CoachStatus status={coachDisplayStatus(s)}/>}</div></div>
          <div className="vg-sub-card-facts"><div><SubscriptionIcon name="calendar"/><span>{dateText(s.starts_at,locale)} <span className="vg-date-separator">{t('coachWorkspace.copy.subscriptionsCopy064')}</span> {dateText(s.ends_at,locale)}</span></div>{s.amount!=null&&<div className="vg-sub-amount">{s.amount.toLocaleString(locale)} {s.currency==='IRR'||!s.currency?t('coachWorkspace.copy.subscriptionsCopy065'):s.currency}</div>}</div>
          <SubscriptionEndDates term={s}/>
          <div className="vg-sub-card-bottom"><div className="vg-service-chips">{(s.required_services??[]).map(code=><span className={s.published_services?.includes(code)?'is-ready':''} key={code}>{programLabel(code,t)}</span>)}{s.program_revision>0&&<small className="vg-sub-version">{t('coachWorkspace.copy.subscriptionsCopy066')}{s.program_revision.toLocaleString(locale)}</small>}</div><div className="vg-sub-card-actions">
            <button type="button" className="vg-sub-action is-primary" disabled={editBusy} onClick={()=>onSelect(s.subscription_id)}><SubscriptionIcon name="file"/>{coachProgramAction(s,t)}</button>
            {s.assessment_status==='SUBMITTED'&&live&&!isPreview&&<Link className="vg-sub-action" to={`/coach/subscriptions/${s.subscription_id}/assessment`} state={{assessmentReturnTo:location.pathname+location.search}}>{t('coachWorkspace.copy.subscriptionsCopy067')}</Link>}
            {canEdit&&<button type="button" className="vg-sub-action" aria-expanded={opened} aria-controls={`vg-edit-${s.subscription_id}`} disabled={editBusy} onClick={()=>setEditing(opened?undefined:s.subscription_id)}><SubscriptionIcon name="edit"/>{opened?t('coachWorkspace.copy.subscriptionsCopy070'):t('coachWorkspace.copy.subscriptionsCopy071')}<span className="vg-action-chevron"><SubscriptionIcon name="chevron"/></span></button>}
            <SubscriptionMenu id={s.subscription_id} label={t('coachUi.subscriptions.actions',{name:s.athlete_display_name})} disabled={editBusy||deleteBusy||endBusy}>
              {hasRosterHistory&&<button type="button" className="vg-sub-menu-action vg-sub-history-trigger" aria-label={`${t('coachWorkspace.copy.subscriptionsCopy068')}: ${s.athlete_display_name}`} onClick={()=>{setEditing(undefined);go('subscriptions','?athleteId='+s.roster_athlete_id)}}><SubscriptionIcon name="file"/>{t('coachWorkspace.copy.subscriptionsCopy069')}</button>}
            {canEndSubscription(s)&&<button type="button" className="vg-sub-menu-action is-end" disabled={editBusy||deleteBusy||endBusy} onClick={()=>{setEditing(undefined);setDeleteNotice(false);setEndNotice(false);setEndTarget(s)}}><SubscriptionIcon name="calendar"/>{t('coachUi.subscriptions.end')}</button>}
            <button type="button" className="vg-sub-menu-action is-delete" disabled={editBusy||deleteBusy||endBusy||state==='PENDING_PAYMENT'} title={state==='PENDING_PAYMENT'?t('coachUi.subscriptions.deletePaymentPending'):undefined} aria-label={state==='PENDING_PAYMENT'?t('coachUi.subscriptions.deletePaymentPending'):undefined} onClick={()=>{setEditing(undefined);setDeleteNotice(false);setEndNotice(false);setDeleteError('');setDeleteTarget(s)}}><SubscriptionIcon name="trash"/>{t('coachUi.subscriptions.delete')}</button>
            </SubscriptionMenu>
          </div></div>
          <AnimatedDisclosure open={opened} id={`vg-edit-${s.subscription_id}`}><EditTerm term={s} onChange={onChange} close={()=>setEditing(undefined)} onBusyChange={setEditBusy}/></AnimatedDisclosure>
        </article>
      })}
      {!visible.length&&<div className="vg-empty vg-history-empty"><SubscriptionIcon name="file"/><p>{t('coachWorkspace.copy.subscriptionsCopy072')}</p>{query&&<button className="vg-text-link" type="button" onClick={()=>setParam('q','')}>{t('coachWorkspace.copy.subscriptionsCopy073')}</button>}</div>}
      </div>
    </section>
    {endTarget&&<EndSubscriptionDialog term={items.find(s=>s.subscription_id===endTarget.subscription_id) ?? endTarget} token={accessToken} preview={!!isPreview} close={()=>setEndTarget(undefined)} onBusyChange={setEndBusy} onEnded={term=>{onChange(term);setEndNotice(true)}}/>}
    {deleteTarget&&<Modal title={t('coachUi.subscriptions.delete')} close={closeDelete} closeDisabled={deleteBusy}>
      <div className="vg-delete-summary"><strong>{deleteTarget.athlete_display_name}</strong><p>{deleteTarget.plan_title} · <bdi>#{deleteTarget.subscription_id}</bdi></p></div>
      <p className="vg-delete-description">{t('coachUi.subscriptions.deleteConfirm')}</p>
      {deleteError&&<p role="alert" className="vg-error">{t(deleteError)}</p>}
      <div className="vg-form-actions">
        <LoadingButton className="cw-btn vg-delete-confirm" loading={deleteBusy} onClick={()=>void removeSubscription()}>{t('coachUi.subscriptions.delete')}</LoadingButton>
        <button type="button" className="cw-btn cw-btn-secondary" disabled={deleteBusy} onClick={closeDelete}>{t('coachWorkspace.copy.subscriptionsCopy027')}</button>
      </div>
    </Modal>}
  </div>
}
