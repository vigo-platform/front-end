import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import JalaliDatePicker from '../../../shared/components/ui/JalaliDatePicker'
import MoneyInput from '../../../shared/components/forms/MoneyInput'
import { parseMoneyInput } from '../../../shared/utils/money'
import { isPersianLanguage } from '../../../shared/utils/language'
import { useAuth } from '../../auth/context/auth-context'
import type { Athlete, AthleteApi } from '../../athlete-management/api'
import { dateText } from '../../athlete-management/utils'
import { coachSubscriptionService as service, type Enrollment } from '../services/subscription.service'
import { subscriptionFilesService as files } from '../../storage/services/subscription-files.service'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { programLabel, programError } from '../utils/program'
import { coachProgramAction, coachSubscriptionState, coachDisplayStatus, coachStatusTone, isLiveSubscription, isProgramDelivered } from '../utils/subscription-access'
import type { CoachSubscription, ManagedCoachPlan } from '../types/coach.types'
import { programFileTitle } from '../utils/program-file'
import AnimatedDisclosure from './AnimatedDisclosure'
import CoachStatus from './CoachStatus'

type Props = {
  rosterId?:number; api:AthleteApi; plans:ManagedCoachPlan[]; items:CoachSubscription[]
  previewSharedFiles?:Record<number,boolean>
  onSelect:(id:number)=>void; onChange:(s:CoachSubscription)=>void; go:(page:'athletes'|'subscriptions'|'create-plan',query?:string)=>void
}
type Latest = Awaited<ReturnType<typeof service.latest>>
const previewTime = () => Date.now()
function useCopy() {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  return {fa,t,locale:fa?'fa-IR':'en-US'}
}

function SubscriptionIcon({name}:{name:'back'|'plus'|'chevron'|'calendar'|'file'|'edit'|'search'|'close'}) {
  return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name==='back'?<path d="m14 7-5 5 5 5M9 12h11"/>:name==='plus'?<path d="M12 5v14M5 12h14"/>:name==='chevron'?<path d="m6 9 6 6 6-6"/>:name==='calendar'?<><rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v6m8-6v6M4 11h16"/></>:name==='file'?<path d="M6 3h9l5 5v13H6zM14 3v6h6M9 14h7m-7 3h5"/>:name==='edit'?<><path d="m14 5 5 5M4 20l5-1 12-12-5-5L4 14z"/></>:name==='search'?<><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></>:<path d="m6 6 12 12M18 6 6 18"/>}</svg>
}

function RosterTerms({rosterId,api,plans,go,onChange,onSelect,items,previewSharedFiles}:Props & {rosterId:number}) {
  const { accessToken, isPreview } = useAuth()
  const { t,fa,locale } = useCopy()
  const [athlete,setAthlete] = useState<Athlete>()
  const [latest,setLatest] = useState<Latest>()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [planId,setPlanId] = useState(plans[0]?.planId)
  const plan = plans.find(p=>p.planId===planId)
  const [start,setStart] = useState('')
  const [amount,setAmount] = useState(String(plans[0]?.price ?? ''))
  const [days,setDays] = useState(String(plans[0]?.durationDays ?? ''))
  const [created,setCreated] = useState<CoachSubscription>()
  const [enrollmentOpen,setEnrollmentOpen] = useState(false)
  const [latestOpen,setLatestOpen] = useState(false)
  const [historyError,setHistoryError] = useState('')
  const last = useRef<Enrollment | undefined>(undefined)
  const submitting = useRef(false)
  const [retry,reload] = useState(0)
  useEffect(()=>{
    let alive = true
    api.athlete(rosterId).then(a=>{if(alive)setAthlete(a)}).catch(e=>{if(alive)setError(programError(e,fa))})
    if (!isPreview && accessToken) service.latest(accessToken,rosterId).then(v=>{if(alive){setLatest(v);setHistoryError('')}})
      .catch(e=>{if(alive)setHistoryError(programError(e,fa))})
    return ()=>{alive=false}
  },[api,rosterId,accessToken,isPreview,fa,retry])
  const scoped=items.filter(s=>s.roster_athlete_id===rosterId)
  const previewLatest=scoped.filter(s=>isProgramDelivered(s)&&s.program_revision>0).sort((a,b)=>Date.parse(b.program_assigned_at ?? '')-Date.parse(a.program_assigned_at ?? ''))[0]
  const lastProgram=isPreview ? previewLatest : latest?.program
  const lastFiles=isPreview ? [] : latest?.files ?? []
  async function enroll(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!plan || !athlete || athlete.archived || (!isPreview && !accessToken) || submitting.current) return
    const form=event.currentTarget
    const data=new FormData(form)
    const finalAmount = parseMoneyInput(amount)
    const durationDays = Number(days)
    const date = start ? new Date(start) : undefined
    if (finalAmount === null || !Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365 || (date && !Number.isFinite(date.getTime()))) {
      setError(t('coachWorkspace.copy.subscriptionsCopy001')); return
    }
    const body = {
      planId:plan.planId,assessmentRequired:data.has('assessment'),
      startsAt:date?.toISOString(),durationDays,amount:finalAmount,
      description:String(data.get('description') || '').trim() || undefined,
    }
    const previous=last.current
    if (!previous || JSON.stringify({...previous,idempotencyKey:undefined})!==JSON.stringify(body))
      last.current={...body,idempotencyKey:crypto.randomUUID()}
    submitting.current=true;setBusy(true);setError('');setCreated(undefined)
    try {
      let term:CoachSubscription
      if (isPreview) {
        const from = date ?? new Date(), ends = new Date(from.getTime()+durationDays*86400000)
        if (items.some(s=>s.roster_athlete_id===rosterId && s.plan_id===plan.planId && s.subscription_status==='ACTIVE' && Date.parse(s.starts_at)<ends.getTime() && Date.parse(s.ends_at)>from.getTime())) {
          setError(programLabel('SUBSCRIPTION_OVERLAP',fa));return
        }
        const required = plan.includes.filter(c=>['WORKOUT','NUTRITION','SUPPLEMENT'].includes(c))
        const scheduled = from.getTime()>previewTime()
        term={subscription_id:previewTime(),roster_athlete_id:rosterId,athlete_id:athlete.userId,athlete_display_name:`${athlete.firstName} ${athlete.lastName}`,account_linked:!!athlete.userId,source:'COACH_ASSIGNED',plan_id:plan.planId,plan_title:plan.title,subscription_status:'ACTIVE',starts_at:from.toISOString(),ends_at:ends.toISOString(),amount:finalAmount,currency:plan.currency,duration_days:durationDays,description:body.description,required_services:required,missing_services:required,published_services:[],draft_services:[],shared_file_available:previewSharedFiles?.[plan.planId] ?? false,assessment_status:body.assessmentRequired?'REQUIRED':'NOT_REQUIRED',can_send_program:!scheduled&&!body.assessmentRequired,can_publish:false,workflow_status:scheduled?'SCHEDULED':body.assessmentRequired?'WAITING_FOR_ASSESSMENT':'WAITING_FOR_PROGRAM',delivery_status:'WAITING_FOR_PROGRAM',program_revision:0,program_assigned_at:null}
      } else term=await service.enroll(accessToken!,rosterId,last.current!)
      last.current=undefined
      onChange(term);form.reset();setStart('');setAmount(String(plan.price));setDays(String(plan.durationDays));setCreated(term);setEnrollmentOpen(false)
    } catch(e){setError(programError(e,fa))}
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
        <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy015')}<select value={planId} onChange={e=>{const next=plans.find(p=>p.planId===Number(e.target.value));if(next){setPlanId(next.planId);setAmount(String(next.price));setDays(String(next.durationDays));setCreated(undefined)}}}>
          {plans.map(p=><option key={p.planId} value={p.planId}>{p.title}{p.privateOnly?t('coachWorkspace.copy.subscriptionsCopy016'):''}</option>)}
        </select></label>
        <div className="vg-enrollment-plan"><div><strong>{plan.title}</strong><p>{plan.summary || plan.description}</p></div><div className="vg-service-chips">{plan.includes.map(code=><span key={code}>{programLabel(code,fa)}</span>)}</div></div>
        <div className="cw-form-grid three" key={planId}>
          <div className="cw-field-wrap"><div className="cw-field"><span>{t('coachWorkspace.copy.subscriptionsCopy017')}</span><JalaliDatePicker value={start} onChange={setStart} mode="datetime" persian={fa} ariaLabel={t('coachWorkspace.copy.subscriptionsCopy018')} placeholder={t('coachWorkspace.copy.subscriptionsCopy019')}/></div></div>
          <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy020')}<input type="number" name="days" required min={1} max={365} value={days} onChange={e=>setDays(e.target.value)}/></label>
          <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy021')} ({plan.currency==='IRR'?t('coachWorkspace.copy.subscriptionsCopy022'):plan.currency})<MoneyInput required min={0} value={amount} onValueChange={setAmount}/></label>
        </div>
        <label className="cw-field">{t('coachWorkspace.copy.subscriptionsCopy023')}<textarea name="description" maxLength={2000}/></label>
        <label className="vg-choice"><input type="checkbox" name="assessment"/><span>{t('coachWorkspace.copy.subscriptionsCopy024')}<small>{t('coachWorkspace.copy.subscriptionsCopy025')}</small></span></label>
        <div className="vg-form-actions"><LoadingButton type="submit" className="cw-btn cw-btn-primary" loading={busy}>{t('coachWorkspace.copy.subscriptionsCopy026')}</LoadingButton><button type="button" className="cw-btn cw-btn-secondary" disabled={busy} onClick={()=>setEnrollmentOpen(false)}>{t('coachWorkspace.copy.subscriptionsCopy027')}</button></div>
      </fieldset>
    </form>:<div className="cw-card vg-line"><p>{t('coachWorkspace.copy.subscriptionsCopy028')}</p><button className="cw-btn cw-btn-primary" onClick={()=>go('create-plan')}>{t('coachWorkspace.copy.subscriptionsCopy029')}</button></div>)}
    </AnimatedDisclosure>
    {created && !enrollmentOpen && <div role="status" className="vg-enrolled vg-appear"><div><strong>{t('coachWorkspace.copy.subscriptionsCopy030')}</strong><p>{created.plan_title} · {programLabel(created.workflow_status,fa)}</p></div><button className="cw-btn cw-btn-primary" onClick={()=>onSelect(created.subscription_id)}>{coachProgramAction(created,fa)}</button></div>}
    <div className="cw-card vg-latest-program">
      <div className="vg-latest-main"><span className="vg-latest-icon"><SubscriptionIcon name="file"/></span><div className="min-w-0"><h2>{t('coachWorkspace.copy.subscriptionsCopy031')}</h2>{lastProgram?<p><strong>{lastProgram.plan_title}</strong> · {t('coachWorkspace.copy.subscriptionsCopy032')}{lastProgram.program_revision.toLocaleString(locale)} · {dateText(lastProgram.program_assigned_at ?? '',locale)}</p>:<p>{historyError?t('coachWorkspace.copy.subscriptionsCopy033'):latest===undefined&&!isPreview?t('coachWorkspace.copy.subscriptionsCopy034'):t('coachWorkspace.copy.subscriptionsCopy035')}</p>}</div></div>
      <div className="vg-latest-actions">{lastProgram && <><button type="button" className="cw-btn cw-btn-secondary" onClick={()=>onSelect(lastProgram.subscription_id)}>{t('coachWorkspace.copy.subscriptionsCopy036')}</button>{lastFiles.length>0&&<button type="button" className="vg-disclosure-trigger" aria-expanded={latestOpen} aria-controls="vg-latest-files" aria-label={t('coachWorkspace.copy.subscriptionsCopy037')} onClick={()=>setLatestOpen(v=>!v)}><SubscriptionIcon name="chevron"/></button>}</>}{historyError&&<button type="button" className="vg-text-link" onClick={()=>reload(v=>v+1)}>{t('coachWorkspace.copy.subscriptionsCopy038')}</button>}</div>
      <AnimatedDisclosure open={latestOpen} id="vg-latest-files"><div className="vg-latest-file-list">{lastFiles.map(f=><div className="vg-line" key={f.file_id}><b>{programFileTitle(f.service,fa)}</b>{lastProgram&&isLiveSubscription(lastProgram)&&accessToken&&<PrivateFileAction label={t('coachWorkspace.copy.subscriptionsCopy039')} request={()=>files.preview(accessToken,lastProgram.subscription_id,f.file_id)}/>}</div>)}</div></AnimatedDisclosure>
    </div>
    {error && <div role="alert" className="vg-error vg-line">{error}<button onClick={()=>{setError('');reload(v=>v+1)}}>{t('coachWorkspace.copy.subscriptionsCopy040')}</button></div>}
  </section>
}

function EditTerm({term,onChange,close,onBusyChange}:{term:CoachSubscription;onChange:Props['onChange'];close:()=>void;onBusyChange:(value:boolean)=>void}) {
  const {accessToken,isPreview}=useAuth()
  const {t,fa}=useCopy()
  const [current,setCurrent]=useState<CoachSubscription | undefined>(isPreview?term:undefined)
  const [amount,setAmount]=useState(String(term.amount ?? 0))
  const [error,setError]=useState('')
  const [busy,setBusy]=useState('')
  const lock=useRef(false)
  useEffect(()=>{
    if (isPreview || !accessToken) return
    let alive=true
    service.detail(accessToken,term.subscription_id).then(s=>{if(alive){setCurrent(s);setAmount(String(s.amount ?? 0))}}).catch(e=>{if(alive)setError(programError(e,fa))})
    return ()=>{alive=false}
  },[accessToken,term.subscription_id,fa,isPreview])
  async function save(data:FormData|null) {
    if (!current || (!isPreview && !accessToken) || lock.current) return
    const finalAmount = parseMoneyInput(amount)
    if (data && finalAmount === null) {setError(t('coachWorkspace.copy.subscriptionsCopy041'));return}
    if (!data && !window.confirm(t('coachWorkspace.copy.subscriptionsCopy042'))) return
    lock.current=true;setBusy(data?'save':'cancel');onBusyChange(true)
    try {
      const patch = data ? {amount:finalAmount!,description:String(data.get('note')??'')} : null
      onChange(isPreview ? (patch ? {...current,...patch} : {...current,subscription_status:'CANCELLED',workflow_status:'CANCELLED',can_send_program:false,can_publish:false}) : await service.update(accessToken!,current.subscription_id,patch))
      close()
    } catch(e){setError(programError(e,fa))}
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
    {error && <p role="alert" className="vg-error">{error}</p>}
    <button type="button" disabled={!!busy} onClick={close}>{t('coachWorkspace.copy.subscriptionsCopy048')}</button>
  </form>
}

export default function SubscriptionsPage(props:Props) {
  const location = useLocation()
  const {rosterId,items,onChange,onSelect,go}=props
  const {t,fa,locale}=useCopy()
  const {isPreview}=useAuth()
  const [editing,setEditing]=useState<number>()
  const [editBusy,setEditBusy]=useState(false)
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
    {rosterId && <RosterTerms {...props} rosterId={rosterId}/>}
    <section className="cw-card vg-subscription-history">
      <div className="vg-history-heading"><div><h2>{rosterId?t('coachWorkspace.copy.subscriptionsCopy054'):t('coachWorkspace.copy.subscriptionsCopy055')}</h2><p>{scoped.length.toLocaleString(locale)} {t('coachWorkspace.copy.subscriptionsCopy056')}</p></div>{!rosterId&&<button type="button" className="cw-btn cw-btn-primary" onClick={()=>go('athletes')}><SubscriptionIcon name="plus"/>{t('coachWorkspace.copy.subscriptionsCopy057')}</button>}</div>
      <div className="vg-history-toolbar"><div className="vg-pills vg-filter-tabs">{filters.map(([key,label])=><button type="button" key={key} aria-pressed={key===filter} disabled={editBusy} onClick={()=>{setEditing(undefined);setParam('status',key)}}>{label} <small>{scoped.filter(s=>matches(s,key)).length.toLocaleString(locale)}</small></button>)}</div><label className="vg-history-search"><SubscriptionIcon name="search"/><input type="search" value={query} disabled={editBusy} aria-label={t('coachWorkspace.copy.subscriptionsCopy058')} placeholder={rosterId?t('coachWorkspace.copy.subscriptionsCopy059'):t('coachWorkspace.copy.subscriptionsCopy060')} onChange={e=>{setEditing(undefined);setParam('q',e.target.value)}}/></label></div>
      <div className="vg-subscription-list" key={filter}>
      {visible.map(s=>{
        const state=coachSubscriptionState(s)
        const live=isLiveSubscription(s)
        const opened=editing===s.subscription_id
        const canEdit=s.source==='COACH_ASSIGNED'&&!['EXPIRED','CANCELLED'].includes(state)
        const hasRosterHistory=!rosterId&&!!s.roster_athlete_id
        return <article key={s.subscription_id} className="vg-subscription-card" data-state={state} data-status-tone={coachStatusTone(coachDisplayStatus(s))} data-history-link={hasRosterHistory&&!editBusy?true:undefined}>
          <div className="vg-sub-card-main"><div className="vg-sub-card-person">{!rosterId&&<span className="vg-athlete-avatar">{s.athlete_display_name?.[0]??'–'}</span>}<div><h3>{rosterId?s.plan_title:s.athlete_display_name}</h3><p>{!rosterId&&<>{s.plan_title} · </>}<bdi>#{s.subscription_id}</bdi>{s.source==='COACH_ASSIGNED'&&<> · {t('coachWorkspace.copy.subscriptionsCopy061')}</>}{s.source==='SITE_PURCHASE'&&<> · {t('coachWorkspace.copy.subscriptionsCopy062')}</>}</p></div></div><div className="vg-sub-card-badges"><CoachStatus status={state} fa={fa} label={state==='ACTIVE'?t('coachWorkspace.copy.subscriptionsCopy063'):undefined}/>{state==='ACTIVE'&&s.workflow_status!==state&&<CoachStatus status={coachDisplayStatus(s)} fa={fa}/>}</div></div>
          <div className="vg-sub-card-facts"><div><SubscriptionIcon name="calendar"/><span>{dateText(s.starts_at,locale)} <span className="vg-date-separator">{t('coachWorkspace.copy.subscriptionsCopy064')}</span> {dateText(s.ends_at,locale)}</span></div>{s.amount!=null&&<div className="vg-sub-amount">{s.amount.toLocaleString(locale)} {s.currency==='IRR'||!s.currency?t('coachWorkspace.copy.subscriptionsCopy065'):s.currency}</div>}</div>
          <div className="vg-sub-card-bottom"><div className="vg-service-chips">{(s.required_services??[]).map(code=><span className={s.published_services?.includes(code)?'is-ready':''} key={code}>{programLabel(code,fa)}</span>)}{s.program_revision>0&&<small className="vg-sub-version">{t('coachWorkspace.copy.subscriptionsCopy066')}{s.program_revision.toLocaleString(locale)}</small>}</div><div className="vg-sub-card-actions">
            <button type="button" className="vg-sub-action is-primary" disabled={editBusy} onClick={()=>onSelect(s.subscription_id)}><SubscriptionIcon name="file"/>{coachProgramAction(s,fa)}</button>
            {s.assessment_status==='SUBMITTED'&&live&&!isPreview&&<Link className="vg-sub-action" to={`/coach/subscriptions/${s.subscription_id}/assessment`} state={{assessmentReturnTo:location.pathname+location.search}}>{t('coachWorkspace.copy.subscriptionsCopy067')}</Link>}
            {hasRosterHistory&&<button type="button" className="vg-sub-action vg-sub-history-trigger" disabled={editBusy} aria-label={`${t('coachWorkspace.copy.subscriptionsCopy068')}: ${s.athlete_display_name}`} onClick={()=>{setEditing(undefined);go('subscriptions','?athleteId='+s.roster_athlete_id)}}>{t('coachWorkspace.copy.subscriptionsCopy069')}</button>}
            {canEdit&&<button type="button" className="vg-sub-action" aria-expanded={opened} aria-controls={`vg-edit-${s.subscription_id}`} disabled={editBusy} onClick={()=>setEditing(opened?undefined:s.subscription_id)}><SubscriptionIcon name="edit"/>{opened?t('coachWorkspace.copy.subscriptionsCopy070'):t('coachWorkspace.copy.subscriptionsCopy071')}<span className="vg-action-chevron"><SubscriptionIcon name="chevron"/></span></button>}
          </div></div>
          <AnimatedDisclosure open={opened} id={`vg-edit-${s.subscription_id}`}><EditTerm term={s} onChange={onChange} close={()=>setEditing(undefined)} onBusyChange={setEditBusy}/></AnimatedDisclosure>
        </article>
      })}
      {!visible.length&&<div className="vg-empty vg-history-empty"><SubscriptionIcon name="file"/><p>{t('coachWorkspace.copy.subscriptionsCopy072')}</p>{query&&<button className="vg-text-link" type="button" onClick={()=>setParam('q','')}>{t('coachWorkspace.copy.subscriptionsCopy073')}</button>}</div>}
      </div>
    </section>
  </div>
}
