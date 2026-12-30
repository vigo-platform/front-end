import BasicInfoPanel from '../../basic-info/BasicInfoPanel'
import { requiresBasicInfo, type BasicInfoResponse } from '../../basic-info/model'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService as files, type CatalogFile } from '../../storage/services/subscription-files.service'
import { coachSubscriptionService as subscriptions } from '../services/subscription.service'
import type { CoachSubscription } from '../types/coach.types'
import { canEndSubscription, coachDisplayStatus, isLiveSubscription } from '../utils/subscription-access'
import { programErrorKey, programLabel } from '../utils/program'
import { DocumentPicker } from './SharedGuide'
import { serviceDrafts, selectProgramBundle, isPublishableBundle, programServicesState } from '../utils/program-bundle'
import { programFileTitle, programFilename } from '../utils/program-file'
import { isPersianLanguage } from '../../../shared/utils/language'
import type { Transfer } from '../../../shared/api/upload'
import AnimatedDisclosure from './AnimatedDisclosure'
import CoachStatus from './CoachStatus'
import EndSubscriptionDialog, { SubscriptionEndDates } from './EndSubscriptionDialog'
import { dynamicProgramService } from '../../dynamic-program/service'
import { deliveryMethodFor, draftMatchesOverview, initialDeliveryMethods, kinds, overviewMatchesDelivery, sameProgramOverview, structuredReplacements, type DeliveryMethod } from '../../dynamic-program/model'
import { recoveryMatches, type DraftRecoveryStore } from '../../dynamic-program/draft-recovery'
import type { ProgramKind, ProgramOverview } from '../../dynamic-program/types'
import CoachDynamicProgram from '../../dynamic-program/CoachDynamicProgram'
import RevisionHistory, { CurrentStructuredProgram } from '../../dynamic-program/RevisionHistory'
import DeliveryIssues from '../../dynamic-program/DeliveryIssues'
import { deliveryIssue, type DeliveryIssue } from '../../dynamic-program/errors'

async function readDelivery(token:string,id:number,includeDraft=false) {
  const issues: DeliveryIssue[] = []
  const detailRequest = subscriptions.detail(token,id)
  const [detail,catalog,overview,draft] = await Promise.all([detailRequest,files.catalog(token,id).catch(async e=>{
    // A closed subscription may reject catalog access; its lifecycle detail is still viewable.
    const detail = await detailRequest
    if ((coachDisplayStatus(detail)==='EXPIRED' && e instanceof ApiError && [403,404,409,410].includes(e.status)) || (requiresBasicInfo(detail.basic_info_status,detail.workflow_status) && e instanceof ApiError && e.code==='BASIC_INFO_REQUIRED')) return [] as CatalogFile[]
    throw e
  }),
    dynamicProgramService.overview(token,id).catch(e=>{issues.push(deliveryIssue('overview',e));return undefined}),
    includeDraft ? dynamicProgramService.draft(token,id).catch(e=>{issues.push(deliveryIssue('draft',e));return undefined}) : undefined])
  return {detail,catalog,overview,draft,issues}
}
export default function CoachProgramDelivery({item,token,preview,previewCatalog,onPreviewCatalogChange,onBusyChange,onChange,onDirtyChange,draftRecovery}: {
  item:CoachSubscription; token:string; preview:boolean; previewCatalog?:CatalogFile[]; onPreviewCatalogChange?:(id:number,catalog:CatalogFile[])=>void; onBusyChange:(value:boolean)=>void; onChange:(term:CoachSubscription)=>void; onDirtyChange?:(value:boolean)=>void; draftRecovery?:DraftRecoveryStore
}) {
  const location = useLocation()
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const id = item.subscription_id
  const [model,setModel] = useState<{detail:CoachSubscription;catalog:CatalogFile[];overview?:ProgramOverview} | null>(preview?{detail:item,catalog:previewCatalog ?? []}:null)
  const [picks,setPicks] = useState<Record<string,string>>({})
  const [local,setLocal] = useState<Record<string,File|null>>(()=>draftRecovery?.getFiles(id) ?? {})
  const localRef=useRef(local)
  const [busy,setBusy] = useState('')
  const [endOpen,setEndOpen] = useState(false)
  const [basicBusy,setBasicBusy]=useState(false)
  const [endBusy,setEndBusy] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [failedService,setFailedService] = useState('')
  const [retry,refresh] = useState(0)
  const [stale,setStale] = useState(false)
  const [structuredReady,setStructuredReady] = useState(false)
  const [readIssues,setReadIssues] = useState<DeliveryIssue[]>([])
  const [refreshing,setRefreshing] = useState(!preview)
  const [transfers,setTransfers] = useState<Record<string,Transfer>>({})
  const [activeUpload,setActiveUpload] = useState('')
  const [historyOpen,setHistoryOpen] = useState(false)
  const [methods,setMethods] = useState<Partial<Record<ProgramKind,DeliveryMethod>>>({})
  const [activeKind,setActiveKind] = useState<ProgramKind>()
  const [editorStarted,setEditorStarted] = useState(false)
  const [dynamicBusy,setDynamicBusy] = useState(false)
  const [dynamicDirty,setDynamicDirty] = useState(false)
  const showDynamic = !preview
  const dynamicDirtyRef=useRef(false)
  const changeDirty = (value:boolean) => {dynamicDirtyRef.current=value;setDynamicDirty(value);onDirtyChange?.(value||Object.values(localRef.current).some(Boolean))}
  function updateLocal(code:string,file:File|null) {
    const next={...localRef.current,[code]:file}
    localRef.current=next;draftRecovery?.keepFiles(id,next)
    if(mounted.current){
      setLocal(next)
      if(file && kinds.includes(code as ProgramKind))setMethods(old=>({...old,[code]:'file'}))
      onDirtyChange?.(dynamicDirtyRef.current||Object.values(next).some(Boolean))
    }
  }
  const hasLocalFiles=Object.values(local).some(Boolean)
  const deliveryDirty=dynamicDirty||hasLocalFiles
  function openStructuredKind(kind:ProgramKind) {
    setMethods(old=>({...old,[kind]:'dynamic'}));setEditorStarted(true);setActiveKind(kind)
  }
  function chooseMethod(kind:ProgramKind,method:DeliveryMethod) {
    if (lock.current || busy || endBusy || basicBusy || basicPending || dynamicBusy || refreshing || closed || (method==='dynamic'&&(!structuredReady||stale))) return
    if (method==='dynamic') openStructuredKind(kind)
    else {setMethods(old=>({...old,[kind]:method}));if(activeKind===kind)setActiveKind(dynamicKinds.find(value=>value!==kind))}
  }
  const mounted = useRef(true)
  const lock = useRef(false)
  const initialMethods = useRef(false)
  // Never erase a known overview when the independent structured API is down.
  // Detail/catalog remain usable for the existing file flow.
  function applyDelivery(value: Awaited<ReturnType<typeof readDelivery>>, expected?:ProgramOverview) {
    const overview=value.overview
    const consistent=!!overview && overviewMatchesDelivery(overview,id,value.detail.program_revision) &&
      (!expected || sameProgramOverview(overview,expected))
    const issues = [...value.issues]
    if (overview && !consistent) issues.push({source:'overview',key:'dynamicProgram.deliveryMismatch',code:'PROGRAM_OVERVIEW_MISMATCH'})
    if (overview && value.draft && !draftMatchesOverview(value.draft,overview)) issues.push({source:'draft',key:'dynamicProgram.draftMismatch',code:'PROGRAM_DRAFT_MISMATCH'})
    setReadIssues(issues)
    setModel(old=>({detail:value.detail,catalog:value.catalog,overview:consistent?overview:old?.overview}))
    onChange(value.detail);setStale(false)
    return consistent
  }
  async function refreshFromDynamic(expected?:ProgramOverview):Promise<ProgramOverview> {
    let updated:Awaited<ReturnType<typeof readDelivery>>
    try { updated=await readDelivery(token,id) }
    catch (e) {
      if(mounted.current){setStructuredReady(false);setStale(true);setError(programErrorKey(e))}
      throw e
    }
    if(!mounted.current)throw new Error('STRUCTURED_DELIVERY_UNVERIFIED')
    const consistent=applyDelivery(updated,expected)
    setStructuredReady(consistent && initialMethods.current)
    if(!consistent || !updated.overview)throw new Error('STRUCTURED_DELIVERY_UNVERIFIED')
    return updated.overview
  }
  function beginStructured() {
    if(lock.current || endBusy || basicBusy || basicPending || closed || refreshing || draftRecovery && !draftRecovery.begin(id))return false
    lock.current=true;setDynamicBusy(true);onBusyChange(true);return true
  }
  function endStructured() {
    draftRecovery?.end(id);lock.current=false
    if(mounted.current){setDynamicBusy(false);onBusyChange(false)}
  }
  useEffect(()=>{
    mounted.current=true
    onDirtyChange?.(Object.values(localRef.current).some(Boolean))
    return ()=>{mounted.current=false;onDirtyChange?.(false);onBusyChange(false)}
  },[onDirtyChange,onBusyChange])
  function retryDelivery(){
    if(lock.current||refreshing)return
    setRefreshing(true);setError('');refresh(n=>n+1)
  }
  useEffect(()=>{
    if (preview) return
    let alive = true
    ;(draftRecovery?.whenIdle(id) ?? Promise.resolve()).then(()=>{
      if(!alive)return
      const recovered=draftRecovery?.getFiles(id)
      // A file upload could have completed while this component was unmounted.
      // Re-read recovered selections only after the previous operation settles.
      if(draftRecovery && recovered!==localRef.current){
        const next=recovered??{}
        localRef.current=next;setLocal(next)
        onDirtyChange?.(dynamicDirtyRef.current||Object.values(next).some(Boolean))
      }
      return readDelivery(token,id,true)
    }).then(value=>{if(alive&&value){
      const consistent=applyDelivery(value)
      const validDraft=consistent && !!value.overview && !!value.draft && draftMatchesOverview(value.draft,value.overview)
      setStructuredReady(validDraft)
      setError('')
      if(!initialMethods.current && validDraft && value.overview && value.draft){
        initialMethods.current=true
        const candidate=draftRecovery?.get(id)
        const content=candidate && recoveryMatches(candidate,value.draft.draft_version,value.overview.allowed_kinds) ? candidate.content : value.draft.content
        const defaults=initialDeliveryMethods(value.overview,content)
        for(const kind of value.overview.allowed_kinds)if(localRef.current[kind])defaults[kind]='file'
        // Do not change any explicit method choices made in the file fallback.
        setMethods(old=>({...defaults,...old}))
        const first=value.overview.allowed_kinds.find(kind=>defaults[kind]==='dynamic')
        if(first){setEditorStarted(true);setActiveKind(first)}
        else if(value.overview.draft.exists||candidate)setEditorStarted(true)
      }
    }}).catch(e=>{if(alive){setError(programErrorKey(e));setStale(true);setStructuredReady(false)}}).finally(()=>{
      if(alive)setRefreshing(false)
    })
    return ()=>{alive=false}
  // The callbacks are stable in the workspace; applyDelivery only uses this request's values.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[token,id,preview,retry,onChange,onDirtyChange,draftRecovery])
  const s = model?.detail ?? item
  const catalog = model?.catalog ?? []
  const closed = ['EXPIRED','CANCELLED'].includes(coachDisplayStatus(s))
  const basicPending=requiresBasicInfo(s.basic_info_status,s.workflow_status)
  const services = s.required_services ?? []
  const allowed = model?.overview?.allowed_kinds ?? []
  const methodFor = (code:string):DeliveryMethod => methods[code as ProgramKind] ?? deliveryMethodFor(model?.overview,code)
  const canBuildService = (code:string):code is ProgramKind => !closed && !basicPending && showDynamic && allowed.includes(code as ProgramKind)
  const dynamicKinds = allowed.filter(kind=>methodFor(kind)==='dynamic')
  const fileServices = services.filter(code=>!canBuildService(code)||methodFor(code)==='file')
  const live = isLiveSubscription(s)
  const blocked = basicPending || basicBusy || !!busy || endBusy || dynamicBusy || refreshing || stale || !live || !s.can_send_program
  const drafts = (code:string)=>serviceDrafts(catalog,code)
  const bundle = selectProgramBundle(fileServices,catalog,picks)
  const pending = fileServices.filter(code=>!!local[code])
  const ready = !basicPending && s.can_publish && isPublishableBundle(fileServices,bundle) && !pending.length
  const overviewCurrent=structuredReady && !stale && !refreshing && overviewMatchesDelivery(model?.overview,id,s.program_revision)
  const delivered = (code:string) => showDynamic && overviewCurrent && !!model?.overview?.delivery.services.some(row=>row.service===code&&row.source==='DYNAMIC')
  const deliveryRecorded = (code:string) => showDynamic && !!s.published_services?.includes(code)
  const preparedCount = services.filter(code=>bundle.some(b=>b.service===code)||catalog.some(f=>f.service===code&&f.file_status==='CURRENT')||delivered(code)||deliveryRecorded(code)).length
  const name = (f:CatalogFile)=>programFilename(f.original_filename,t)
  const previewButton = (f:CatalogFile)=><PrivateFileAction key={f.file_id} label={t('coachWorkspace.copy.deliveryCopy001')} preview={preview} request={()=>files.preview(token,id,f.file_id)}/>

  async function run(key:string,action:()=>Promise<void>) {
    if(lock.current || blocked || draftRecovery && !draftRecovery.begin(id)) return
    lock.current=true;setBusy(key);onBusyChange(true);setError('');setNotice('');setFailedService('')
    try { await action() }
    catch(e){setError(programErrorKey(e));if(services.includes(key))setFailedService(key)}
    finally {
      if (!preview && mounted.current) {
        try {
          const value=await readDelivery(token,id)
          if(mounted.current){const consistent=applyDelivery(value);setStructuredReady(consistent && initialMethods.current)}
        } catch(e){if(mounted.current){setStale(true);setStructuredReady(false);setError(programErrorKey(e))}}
      }
      if(mounted.current){setActiveUpload('');setBusy('');onBusyChange(false)}draftRecovery?.end(id);lock.current=false
    }
  }
  function simulate(next:CatalogFile[],detail=s) {
    const state=programServicesState(services,next)
    const can_publish=detail.can_send_program&&state.can_publish
    const workflow_status=state.delivery_status==='DELIVERED'?'DELIVERED':!detail.can_send_program?coachDisplayStatus(detail):can_publish?'READY_TO_PUBLISH':state.draft_services.length?'PROGRAM_DRAFT':'WAITING_FOR_PROGRAM'
    const term:CoachSubscription={...detail,published_services:state.published_services,draft_services:state.draft_services,missing_services:state.missing_services,delivery_status:state.delivery_status,can_publish,workflow_status}
    setModel({catalog:next,detail:term});onPreviewCatalogChange?.(id,next);onChange(term)
  }
  async function upload(code:string) {
    const file = local[code]
    if (!file) return
    setActiveUpload(code)
    setTransfers(old=>{const next={...old};delete next[code];return next})
    let result
    try { result = preview ? {file_id:crypto.randomUUID()} : await files.uploadProgram(token,id,file,code,transfer=>setTransfers(old=>({...old,[code]:transfer}))) }
    catch(e){setFailedService(code);throw e}
    const draft:CatalogFile={file_id:result.file_id,file_status:'DRAFT',service:code,original_filename:file.name,size_bytes:file.size,program_revision:null,uploaded_at:new Date().toISOString()}
    if (!preview) setModel(old=>old?{...old,catalog:[draft,...old.catalog.filter(f=>f.file_id!==draft.file_id)]}:old)
    setActiveUpload('')
    if(mounted.current)setPicks(old=>({...old,[code]:result.file_id}));updateLocal(code,null)
    return draft
  }
  async function uploadSelected(codes:string[]) {
    let next = [...catalog]
    try { for(const code of codes) {const draft=await upload(code);if(draft)next=[draft,...next]} }
    finally {if(preview) simulate(next)}
  }
  async function confirmFilePublish() {
    if (!ready || blocked) return
    if (showDynamic) {
      const overview = overviewCurrent ? model?.overview : undefined
      const replacements = structuredReplacements(overview, bundle.map(f => f.service))
      const names = replacements.map(code=>programFileTitle(code,t)).join(fa?'، ':', ')
      if ((!overview && !window.confirm(t('dynamicProgram.confirmFileUnknown'))) ||
          (replacements.length > 0 && !window.confirm(t('dynamicProgram.confirmReplaceStructured', {services:names})))) return
    }
    await run('publish',publish)
  }
  async function publish() {
    if (!ready || blocked) return
    if (preview) {
      const revision=s.program_revision+1
      const changed=new Set(bundle.map(b=>b.service))
      const next:CatalogFile[]=catalog.map(f=>bundle.some(b=>b.file_id===f.file_id)?{...f,file_status:'CURRENT',program_revision:revision}:f.file_status==='CURRENT'&&changed.has(f.service)?{...f,file_status:'SUPERSEDED'}:f)
      const state=programServicesState(services,next)
      const can_publish=s.can_send_program&&state.can_publish
      const workflow_status=state.delivery_status==='DELIVERED'?'DELIVERED':can_publish?'READY_TO_PUBLISH':state.draft_services.length?'PROGRAM_DRAFT':'WAITING_FOR_PROGRAM'
      const term:CoachSubscription={...s,delivery_status:state.delivery_status,workflow_status,program_revision:revision,program_assigned_at:new Date().toISOString(),can_publish,published_services:state.published_services,missing_services:state.missing_services,draft_services:state.draft_services}
      setModel({detail:term,catalog:next});onPreviewCatalogChange?.(id,next)
      onChange(term)
    } else await files.assignProgram(token,id,bundle,s.program_revision)
    setPicks({});setNotice('coachWorkspace.copy.deliveryCopy002')
  }
  function basicSaved(value:BasicInfoResponse) {
    if(preview){
      const updated:CoachSubscription={...s,basic_info_status:value.status,basic_info_responder:value.responder,previewBasicInfo:value.basicInfo??undefined,workflow_status:s.workflow_status==='WAITING_FOR_BASIC_INFO'?(s.assessment_status==='REQUIRED'?'WAITING_FOR_ASSESSMENT':'WAITING_FOR_PROGRAM'):s.workflow_status,can_send_program:live&&s.assessment_status!=='REQUIRED'}
      setModel(old=>old?{...old,detail:updated}:old);onChange(updated)
    }else{
      // Do not infer publication permissions from PUT; refresh the authoritative detail.
      retryDelivery()
    }
  }
  const alert = <div role="alert" className="vg-error vg-line">{t(error)}
    {stale && <button type="button" className="cw-btn cw-btn-secondary" disabled={!!busy||dynamicBusy||refreshing} onClick={retryDelivery}>{t('coachWorkspace.copy.deliveryCopy003')}</button>}
  </div>
  if (!model) return error ? alert : <Spinner/>
  return <div className="vg-stack vg-delivery mt-4">
    <section className="cw-card vg-stack vg-delivery-header">
 <div className="vg-line"><div className="vg-athlete-heading"><span className="vg-athlete-avatar">{s.athlete_display_name?.[0] ?? '–'}</span><div><h2>{s.athlete_display_name}</h2><p>{s.plan_title} · #{id}</p></div></div><CoachStatus status={coachDisplayStatus(s)} endReason={s.end_reason}/></div>
      <div className="vg-line">
        <p>{s.account_linked ? t('coachWorkspace.copy.deliveryCopy004') : t('coachWorkspace.copy.deliveryCopy005')} · {t('coachWorkspace.copy.deliveryCopy006')}{new Date(s.ends_at).toLocaleDateString(fa?'fa-IR-u-ca-persian':'en-US')}</p>
        {s.assessment_status==='SUBMITTED' && live && !preview && <Link className="text-brand font-bold" to={`/coach/subscriptions/${id}/assessment`} state={{ assessmentReturnTo: location.pathname + location.search }} onClick={event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;if(dynamicBusy||busy||refreshing||deliveryDirty&&!window.confirm(t('dynamicProgram.leave')))event.preventDefault();else{if(deliveryDirty)draftRecovery?.discardDelivery(id);onDirtyChange?.(false)}}}>{t('coachWorkspace.copy.deliveryCopy007')}</Link>}
      </div>
      <SubscriptionEndDates term={s}/>
      {canEndSubscription(s)&&<div className="vg-line">
        <button type="button" className="cw-btn vg-end-confirm" disabled={!!busy||basicBusy||endBusy||dynamicBusy||refreshing||stale||deliveryDirty} onClick={()=>setEndOpen(true)}>{t('coachUi.subscriptions.end')}</button>
        {deliveryDirty&&<small>{t('coachUi.subscriptions.endDirty')}</small>}
      </div>}
      {notice==='coachUi.subscriptions.endSuccess'&&<p role="status" className="vg-delete-notice">{t(notice)}</p>}
      <div className="vg-service-chips">{services.map(code=><span key={code} className={s.published_services?.includes(code)||drafts(code).length?'is-ready':''}>{programFileTitle(code,t)}</span>)}</div>
      <div className="vg-plan-file-status" data-available={stale || typeof s.shared_file_available !== 'boolean' ? 'unknown' : s.shared_file_available ? 'yes' : 'no'}>
        <div className="vg-plan-file-description"><span className="vg-plan-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l5 5v13H6zM14 3v6h6M9 14h7m-7 3h5"/></svg></span><div><b>{t('coachWorkspace.copy.deliveryCopy008')}</b><small>{t('coachWorkspace.copy.deliveryCopy009')}</small></div></div>
        <div className="vg-plan-file-actions"><span className={`vg-status ${!stale && s.shared_file_available?'is-ready':''}`}>{stale || typeof s.shared_file_available !== 'boolean' ? t('coachWorkspace.copy.deliveryCopy010') : s.shared_file_available ? t('coachWorkspace.copy.deliveryCopy011') : t('coachWorkspace.copy.deliveryCopy012')}</span></div>
      </div>
      {!!s.program_revision && <p>{s.delivery_status==='DELIVERED'?(showDynamic?t('dynamicProgram.revisionDelivered',{number:s.program_revision.toLocaleString(fa?'fa-IR':'en-US')}):t('coachWorkspace.copy.deliveryCopy013', { program_revision: s.program_revision })):t('coachWorkspace.copy.deliveryCopy014', { program_revision: s.program_revision })}</p>}
      {(!live || !s.can_send_program) && !basicPending && <p className="vg-inset">{programLabel(s.workflow_status,t)} · {t('coachWorkspace.copy.deliveryCopy015')}</p>}
    </section>
    {(s.basic_info_status==='COMPLETED'||basicPending)&&<BasicInfoPanel key={id} id={id} role="COACH" token={token} preview={preview} status={s.basic_info_status??'REQUIRED'} responder={s.basic_info_responder} previewInfo={s.previewBasicInfo} closed={closed||s.subscription_status==='PENDING_PAYMENT'} disabled={!!busy||endBusy||dynamicBusy||refreshing||deliveryDirty} onSaved={basicSaved} onBusyChange={value=>{setBasicBusy(value);onBusyChange(value)}}/>}
    {basicPending&&<div className="bi-message" role="status">{t('basicInfo.blocked')}<button className="cw-btn cw-btn-secondary" type="button" disabled={basicBusy||refreshing||!!busy} onClick={retryDelivery}>{t('athleteSubscriptions.refreshStatus')}</button></div>}
    {showDynamic && !basicPending && live && !overviewCurrent && <div className="cw-card vg-stack vg-inset" role="alert"><p>{t('dynamicProgram.structuredUnavailable')}</p>{readIssues.length>0&&<DeliveryIssues issues={readIssues}/>}<button type="button" className="cw-btn cw-btn-secondary" disabled={!!busy||dynamicBusy||refreshing} onClick={retryDelivery}>{t('dynamicProgram.retry')}</button></div>}
    {basicPending&&error&&alert}
    {!basicPending&&showDynamic&&overviewCurrent&&model.overview&&<CurrentStructuredProgram token={token} subscriptionId={id} deliveries={model.overview.delivery.services}/>}
    {!basicPending&&<><div className="cw-create-layout vg-page-enter">
      <div className="vg-stack">
        <div className="vg-line"><div><h2>{t('coachWorkspace.copy.deliveryCopy016')}</h2><p>{t(showDynamic?'dynamicProgram.deliveryIntro':'coachWorkspace.copy.deliveryCopy017')}</p></div><span className="vg-status">{services.length.toLocaleString(fa?'fa':'en')} {t('coachWorkspace.copy.deliveryCopy018')}</span></div>
        {!services.length && <div className="vg-inset">{t('coachWorkspace.copy.deliveryCopy019')}</div>}
        {services.map(code=>{
          const selected = bundle.find(f=>f.service===code)
          const label = programFileTitle(code,t)
          const transfer = transfers[code]
          const current = catalog.find(f=>f.service===code && f.file_status==='CURRENT')
          const building=canBuildService(code)&&methodFor(code)==='dynamic'
          return <section className={`cw-card vg-stack vg-service-card ${selected && !local[code]?'is-ready':''}`} key={code}>
            <div className="vg-line"><div className="vg-service-title"><span className="vg-service-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{code==='WORKOUT'?<path d="M6 8v8m12-8v8M3 10v4m18-4v4M6 12h12"/>:code==='NUTRITION'?<><path d="M4 13h16a8 8 0 0 1-16 0ZM9 10V4m3 6V3m3 7V5"/><path d="M8 21h8"/></>:code==='SUPPLEMENT'?<><path d="M7 3h10v4H7zM8 7v3l-2 2v8h12v-8l-2-2V7M6 14h12"/></>:<path d="M6 3h9l5 5v13H6zM14 3v6h6M9 14h7m-7 3h5"/>}</svg></span><div><h2>{label}</h2><small>{t(building?'dynamicProgram.structuredService':'coachWorkspace.copy.deliveryCopy020')}</small></div></div>
              {building ? <CoachStatus status={current||delivered(code)||deliveryRecorded(code)?'DELIVERED':'WAITING_FOR_PROGRAM'} label={t(current||delivered(code)||deliveryRecorded(code)?'coachWorkspace.copy.deliveryCopy025':'dynamicProgram.editorPending')}/> : <CoachStatus status={activeUpload===code||local[code]?'PROGRAM_DRAFT':selected?'READY_TO_PUBLISH':drafts(code).length?'PROGRAM_DRAFT':(current||delivered(code)||deliveryRecorded(code))?'DELIVERED':'WAITING_FOR_PROGRAM'} label={activeUpload===code ? t('coachWorkspace.copy.deliveryCopy021') : local[code] ? t('coachWorkspace.copy.deliveryCopy022') : selected ? t('coachWorkspace.copy.deliveryCopy023') : drafts(code).length ? t('coachWorkspace.copy.deliveryCopy024') : (current||delivered(code)||deliveryRecorded(code)) ? t('coachWorkspace.copy.deliveryCopy025') : t('coachWorkspace.copy.deliveryCopy026')}/>}
            </div>
            {canBuildService(code) && <div className="dp-method-picker">
              <h3>{t('dynamicProgram.deliveryMethod')}</h3>
              <div className="dp-methods" role="group" aria-label={label + ' · ' + t('dynamicProgram.deliveryMethod')}>
                {(['dynamic','file'] as const).map(method => {
                  const structured = method === 'dynamic'
                  const chosen = methodFor(code) === method
                  const title = t(structured ? 'dynamicProgram.dynamicMode' : 'dynamicProgram.fileMode')
                  const description = t(structured ? 'dynamicProgram.dynamicModeHint' : 'dynamicProgram.fileModeHint')
                  return <button key={method} type="button" className="dp-method-card" aria-label={title} aria-describedby={`method-${id}-${code}-${method}-description`} aria-pressed={chosen}
                    aria-controls={structured && editorStarted ? 'structured-program-editor-'+id : undefined}
                    disabled={!!busy || dynamicBusy || refreshing || basicBusy || endBusy || structured && !overviewCurrent} onClick={()=>chooseMethod(code,method)}>
                    <span className="dp-method-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{structured?<><path d="M12 20H4V4h12v5M7 8h6M7 12h3M14 17l-1 4 4-1 6-6-3-3-6 6Z"/></>:<><path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M12 17V10m-3 3 3-3 3 3"/></>}</svg></span>
                    <span className="dp-method-copy"><b>{title}</b><small id={`method-${id}-${code}-${method}-description`}>{description}</small></span>
                    <span className="dp-method-check" aria-hidden="true">{chosen ? '✓' : ''}</span>
                  </button>
                })}
              </div>
            </div>}
            {delivered(code) && <div className="vg-inset vg-line"><b>{t('dynamicProgram.current')} · {t('dynamicProgram.DYNAMIC')}</b>{model?.overview?.delivery.services.find(row=>row.service===code)?.program_revision && <small>{t('dynamicProgram.revision',{number:model.overview.delivery.services.find(row=>row.service===code)?.program_revision})}</small>}{canBuildService(code) && <button type="button" className="vg-text-link" disabled={!!busy||dynamicBusy||refreshing||!overviewCurrent} onClick={()=>chooseMethod(code,'dynamic')}>{t('dynamicProgram.dynamicMode')}</button>}</div>}
            {current && !delivered(code) && <div className="vg-current-file"><span><small>{t('coachWorkspace.copy.deliveryCopy027')} · {t('coachWorkspace.copy.deliveryCopy028')}{current.program_revision}</small><bdi>{name(current)}</bdi></span>{live && previewButton(current)}</div>}
            {(!canBuildService(code)||methodFor(code)==='file') && <>{drafts(code).map(f=><div key={f.file_id} className={`vg-draft-file ${selected?.file_id===f.file_id?'is-selected':''}`}>
              <label className="vg-choice"><input type="radio" name={code} hidden={closed} disabled={blocked} checked={selected?.file_id===f.file_id} onChange={()=>setPicks(old=>({...old,[code]:f.file_id}))}/>
                <span><small>{selected?.file_id===f.file_id ? t('coachWorkspace.copy.deliveryCopy029') : t('coachWorkspace.copy.deliveryCopy030')}</small><bdi>{name(f)}</bdi><small>{f.size_bytes != null ? `${(f.size_bytes/1048576).toFixed(2)} MB · ` : ''}{f.uploaded_at && new Date(f.uploaded_at).toLocaleString(fa?'fa-IR-u-ca-persian':'en-US')}</small></span>
              </label>
              <div className="vg-line">{live && previewButton(f)}
                {!closed&&<LoadingButton className="text-danger-fg text-xs" loading={busy===f.file_id} disabled={blocked} onAction={async()=>{
                  if (!window.confirm(t('coachWorkspace.copy.deliveryCopy031'))) return
                  await run(f.file_id,async()=>{if(preview) simulate(catalog.filter(x=>x!==f));else await files.discard(token,id,f.file_id)})
                }}>{t('coachWorkspace.copy.deliveryCopy032')}</LoadingButton>}
              </div>
            </div>)}
            {error && failedService===code && alert}
            {!basicPending && s.can_send_program && live && <>
              <DocumentPicker variant="delivery" value={local[code] ?? null} label={t('coachWorkspace.copy.deliveryCopy033')+label} disabled={blocked} choose={file=>updateLocal(code,file)}/>
              {local[code] && <div className="vg-line">
                <LoadingButton className="cw-btn cw-btn-primary" disabled={blocked} loading={activeUpload===code} onAction={()=>run(code,()=>uploadSelected([code]))}>{t('coachWorkspace.copy.deliveryCopy034')}</LoadingButton>
                <button type="button" className="cw-btn cw-btn-secondary" disabled={blocked} onClick={()=>updateLocal(code,null)}>{t('coachWorkspace.copy.deliveryCopy035')}</button>
              </div>}
            </>}
            {transfer && (activeUpload===code || transfer.state==='failed') && <div className="vg-inline-upload" role="status" data-state={transfer.state}><div className="vg-line"><small>{transfer.state==='failed'?t('coachWorkspace.copy.deliveryCopy036'):transfer.state==='processing'?t('coachWorkspace.copy.deliveryCopy037'):t('coachWorkspace.copy.deliveryCopy038')}</small><strong>{transfer.percent!==null?`${transfer.percent.toLocaleString(fa?'fa':'en')}%`:'…'}</strong></div><progress aria-label={label} value={transfer.percent ?? undefined} max={100}/></div>}</>}
            {canBuildService(code) && methodFor(code)==='dynamic' && <div className="dp-open-builder">
              <div><p>{t('dynamicProgram.structuredSelected')}</p>{(!!local[code]||drafts(code).length>0) && <small>{t('dynamicProgram.fileDraftRetained')}</small>}</div>
              <button type="button" className="cw-btn cw-btn-primary" disabled={blocked||!overviewCurrent} onClick={()=>{
                chooseMethod(code,'dynamic')
                requestAnimationFrame(()=>{
                  const target=document.getElementById('structured-program-editor-'+id)
                  target?.focus({preventScroll:true})
                  target?.scrollIntoView({block:'start',behavior:'instant'})
                })
              }}>{t('dynamicProgram.openBuilder')} <span aria-hidden="true" className="dp-method-arrow">→</span></button>
            </div>}
          </section>
        })}
        {!showDynamic && catalog.some(f=>f.file_status==='SUPERSEDED') && <section className="cw-card vg-program-version-history">
          <button type="button" className="vg-version-history-trigger" aria-expanded={historyOpen} aria-controls={`vg-program-history-${id}`} onClick={()=>setHistoryOpen(v=>!v)}><b>{t('coachWorkspace.copy.deliveryCopy039')}</b><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
          <AnimatedDisclosure open={historyOpen} id={`vg-program-history-${id}`}><div className="vg-latest-file-list">{catalog.filter(f=>f.file_status==='SUPERSEDED').map(f=><div className="vg-line py-2" key={f.file_id}><span>{programFileTitle(f.service,t)} · {t('coachWorkspace.copy.deliveryCopy040')}{f.program_revision} · <bdi>{name(f)}</bdi></span>{live && previewButton(f)}</div>)}</div></AnimatedDisclosure>
        </section>}
      </div>
      <div className="vg-stack vg-side">
        <section className="cw-card vg-stack vg-publish-card">
          <div className="vg-line"><h2>{t('coachWorkspace.copy.deliveryCopy041')}</h2><bdi className="vg-progress-count">{preparedCount.toLocaleString(fa?'fa':'en')} / {services.length.toLocaleString(fa?'fa':'en')}</bdi></div>
          <progress aria-label={t('coachWorkspace.copy.deliveryCopy042')} value={preparedCount} max={services.length||1}/>
          <div className="vg-checklist">{services.map(code=>{const pick=bundle.find(f=>f.service===code);const current=catalog.find(f=>f.service===code&&f.file_status==='CURRENT');const done=!!pick||!!current||delivered(code)||deliveryRecorded(code);const method=canBuildService(code)?t('dynamicProgram.selectedMethod',{method:t('dynamicProgram.'+(methodFor(code)==='dynamic'?'DYNAMIC':'FILE'))})+' · ':'';return <div key={code} className={done&&!local[code]?'is-ready':''}><span aria-hidden="true">{done&&!local[code]?'✓':'○'}</span><div><b>{programFileTitle(code,t)}</b><small>{method}{local[code]&&methodFor(code)==='file' ? t('coachWorkspace.copy.deliveryCopy043') : pick ? (current ? t('coachWorkspace.copy.deliveryCopy044') : t('coachWorkspace.copy.deliveryCopy045')) : (current||delivered(code)||deliveryRecorded(code)) ? t('coachWorkspace.copy.deliveryCopy046') : canBuildService(code)&&methodFor(code)==='dynamic' ? t('dynamicProgram.editorPending') : drafts(code).length ? t('coachWorkspace.copy.deliveryCopy047') : t('coachWorkspace.copy.deliveryCopy048')}</small></div></div>})}</div>
          {showDynamic && !dynamicKinds.length && (dynamicDirty || model?.overview?.draft.exists) && <p className="dp-unknown">{t(dynamicDirty?'dynamicProgram.hiddenDraftNotice':'dynamicProgram.draftRetained')}</p>}
          {showDynamic && <small>{t('dynamicProgram.progressScope')}</small>}
          {error && !failedService && alert}
          {fileServices.length>0 && <>{!!pending.length && <LoadingButton className="cw-btn cw-btn-secondary" disabled={blocked} loading={busy==='batch'} onAction={()=>run('batch',()=>uploadSelected(pending))}>{t('coachWorkspace.copy.deliveryCopy049')} ({pending.length})</LoadingButton>}
          <p>{pending.length ? t('coachWorkspace.copy.deliveryCopy050') : !live || !s.can_send_program ? programLabel(coachDisplayStatus(s),t) : bundle.length>0 && !s.can_publish ? t('coachWorkspace.copy.deliveryCopy051') : bundle.length>0 ? t('coachWorkspace.copy.deliveryCopy052') : s.delivery_status==='DELIVERED' ? t('coachWorkspace.copy.deliveryCopy053') : t('coachWorkspace.copy.deliveryCopy054')}</p>
          {notice && notice!=='coachUi.subscriptions.endSuccess' && <strong role="status" className="text-success-fg">{t(notice)}</strong>}
          {!closed&&<LoadingButton className="cw-btn cw-btn-primary" disabled={blocked||!ready} loading={busy==='publish'} onAction={confirmFilePublish}>{t('coachWorkspace.copy.deliveryCopy055')}{s.program_revision+1}</LoadingButton>}</>}
        </section>
      </div>
    </div>
    {showDynamic && !closed && editorStarted && <div id={'structured-program-editor-'+id} className="dp-builder-anchor" tabIndex={-1} hidden={!dynamicKinds.length&&overviewCurrent&&!model?.overview?.draft.exists&&!dynamicDirty&&!draftRecovery?.get(id)}><CoachDynamicProgram recovery={draftRecovery} token={token} subscriptionId={id} deliveryRevision={s.program_revision} editable={live&&s.can_send_program&&!basicPending} deliveryReady={overviewCurrent} deliveryOverview={model.overview} externalBusy={!!busy||basicBusy||endBusy||refreshing} methods={Object.fromEntries(allowed.map(kind=>[kind,methodFor(kind)]))} selectedKinds={dynamicKinds} activeKind={activeKind} onSelectKind={setActiveKind} onRequestKind={openStructuredKind} onBegin={beginStructured} onEnd={endStructured} onDirtyChange={changeDirty} onRefresh={refreshFromDynamic}/></div>}
    </>}
    {endOpen&&<EndSubscriptionDialog term={s} token={token} preview={preview} close={()=>setEndOpen(false)} onBusyChange={value=>{setEndBusy(value);onBusyChange(value)}} onEnded={term=>{setModel(old=>old?{...old,detail:term}:old);onChange(term);setNotice('coachUi.subscriptions.endSuccess')}}/>}
    {showDynamic && !basicPending && <RevisionHistory token={token} subscriptionId={id} revision={s.program_revision} canDownload={live}/>}
  </div>
}
