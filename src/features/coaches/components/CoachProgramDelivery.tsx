import { AthleteShortcut } from './CoachRecord'
import BasicInfoPanel from '../../basic-info/BasicInfoPanel'
import { requiresBasicInfo, type BasicInfoResponse } from '../../basic-info/model'
import { useEffect, useRef, useState } from 'react'
import ActionMenu from './ActionMenu'
import PlanIcon from './plans/PlanIcon'
import { ServiceTabs, type ServiceTab } from '../../dynamic-program/ProgramNavigation'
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
import { deliveryMethodFor, draftMatchesOverview, initialDeliveryMethods, kinds, overviewMatchesDelivery, sameProgramOverview, sectionKey, structuredReplacements, type DeliveryMethod } from '../../dynamic-program/model'
import { recoveryMatches, type DraftRecoveryStore } from '../../dynamic-program/draft-recovery'
import type { DraftView, ProgramKind, ProgramOverview } from '../../dynamic-program/types'
import CoachDynamicProgram from '../../dynamic-program/CoachDynamicProgram'
import RevisionHistory, { CurrentStructuredProgram } from '../../dynamic-program/RevisionHistory'
import DeliveryIssues from '../../dynamic-program/DeliveryIssues'
import { deliveryIssue, type DeliveryIssue } from '../../dynamic-program/errors'
import './delivery.css'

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
export default function CoachProgramDelivery({onOpenAthlete,item,token,preview,previewCatalog,onPreviewCatalogChange,onBusyChange,onChange,onDirtyChange,draftRecovery}: {
  onOpenAthlete?:(id:number)=>void; item:CoachSubscription; token:string; preview:boolean; previewCatalog?:CatalogFile[]; onPreviewCatalogChange?:(id:number,catalog:CatalogFile[])=>void; onBusyChange:(value:boolean)=>void; onChange:(term:CoachSubscription)=>void; onDirtyChange?:(value:boolean)=>void; draftRecovery?:DraftRecoveryStore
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
  const [selection, setSelection] = useState<string>()
  const [views, setViews] = useState<Record<string, 'current' | 'work'>>({})
  const [manageDraft, setManageDraft] = useState(false)
  const [edits, setEdits] = useState<Record<string, 'dirty' | 'error' | 'saved'>>({})
  const [initialProgram, setInitialProgram] = useState<{overview:ProgramOverview; draft:DraftView}>()
  const workspace = useRef<HTMLElement>(null)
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
    setMethods(old=>({...old,[kind]:'dynamic'}));setSelection(kind)
    setViews(old=>({...old,[kind]:'work'}));setManageDraft(false)
  }
  function chooseMethod(kind:ProgramKind,method:DeliveryMethod) {
    if (lock.current || busy || endBusy || basicBusy || basicPending || dynamicBusy || refreshing || closed || (method==='dynamic'&&(!structuredReady||stale))) return
    if (method==='dynamic') openStructuredKind(kind)
    else {
      setMethods(old=>({...old,[kind]:method}))
      setViews(old=>({...old,[kind]:'work'}));setManageDraft(false)
    }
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
      if(!initialMethods.current && validDraft && value.overview && value.draft && !requiresBasicInfo(value.detail.basic_info_status,value.detail.workflow_status)){
        initialMethods.current=true
        const candidate=draftRecovery?.get(id)
        const content=candidate && recoveryMatches(candidate,value.draft.draft_version,value.overview.allowed_kinds) ? candidate.content : value.draft.content
        const {overview,draft}=value
        setInitialProgram({overview,draft})
        const defaults=initialDeliveryMethods(overview,content)
        const initialViews: Record<string,'current'|'work'>={}
        for (const kind of value.overview.allowed_kinds) {
          const hasUpload = localRef.current[kind] || value.catalog.some(file => file.service === kind && file.file_status !== 'SUPERSEDED')
          const current = overview.delivery.services.find(row => row.service === kind)
          const changes = overview.draft.unpublished_kinds?.includes(kind) ??
            (overview.draft.has_unpublished_changes && content?.[sectionKey[kind]] != null)
          initialViews[kind] = current?.source==='DYNAMIC' && !candidate && !changes && !hasUpload ? 'current' : 'work'
          if (localRef.current[kind]) defaults[kind] = 'file'
          // Start blank services in the editor. Existing files, drafts and published sources take precedence.
          else if (!hasUpload && value.detail.can_send_program && !current) defaults[kind] = 'dynamic'
        }
        // Do not change any explicit method choices made in the file fallback.
        setMethods(old=>({...defaults,...old}))
        setViews(old=>({...initialViews,...old}))
        const ordered = value.detail.required_services ?? []
        const pending = ordered.find(code => localRef.current[code] || value.overview?.draft.unpublished_kinds?.some(kind=>kind===code) || value.catalog.some(file=>file.service===code && file.file_status==='DRAFT'))
        const incomplete = ordered.find(code => !value.overview?.delivery.services.some(row => row.service === code) && !value.detail.published_services?.includes(code))
        setSelection(old => old ?? pending ?? incomplete ?? ordered[0])
        if (candidate) setManageDraft(true)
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
  const published = (code:string) => s.published_services?.includes(code) ||
    catalog.some(f=>f.service===code && f.file_status==='CURRENT') ||
    overviewCurrent && model?.overview?.delivery.services.some(row=>row.service===code)
  const sentCount = services.filter(published).length
  const active = selection && services.includes(selection) ? selection : services[0]
  const hasDraft = (code:string) => model?.overview?.draft.unpublished_kinds?.some(kind => kind === code) ??
    (model?.overview?.draft.has_unpublished_changes && edits[code]==='saved')
  const hasCurrent = !!active && delivered(active)
  const currentView = hasCurrent && (closed || views[active] !== 'work')
  const building = !!active && !currentView && canBuildService(active) && methodFor(active)==='dynamic'
  const canManageDraft = !!initialProgram && !closed && !currentView && !building &&
    (dynamicDirty || !!model?.overview?.draft.exists || !!draftRecovery?.get(id))
  const managing = canManageDraft && manageDraft
  const showBuilder = building || managing
  const disabled = !!busy || dynamicBusy || refreshing || basicBusy || endBusy
  const number = (value:number) => value.toLocaleString(fa ? 'fa-IR' : 'en-US')
  function selectService(code:string) {
    const panel = workspace.current
    const tabs = panel?.querySelector('.dp-service-tabs')
    if (panel && tabs && tabs.getBoundingClientRect().top > panel.getBoundingClientRect().top + 2) {
      panel.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    setSelection(code)
    setManageDraft(false)
  }
  function serviceTab(service:string): ServiceTab {
    const file = !canBuildService(service) || methodFor(service)==='file'
    const tab = (key:string, tone:ServiceTab['tone']) => ({service,detail:t('dynamicProgram.'+key),tone})
    if (failedService===service && error || edits[service]==='error') return tab('needsReview','error')
    if (activeUpload===service) return {service,detail:t('coachWorkspace.copy.deliveryCopy021'),tone:'draft'}
    if (file && local[service]) return tab('filePending','draft')
    if (file && bundle.some(f=>f.service===service)) return tab('readyFile','draft')
    if (file && drafts(service).length) return tab('savedFile','draft')
    if (!file && edits[service]==='dirty') return tab('localEdits','draft')
    if (!file && hasDraft(service)) return tab('newDraft','draft')
    return published(service) ? tab('sentService','done') : tab('pendingService','pending')
  }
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
    setSelection(code)
    setViews(old=>({...old,[code]:'work'}))
    setTransfers(old=>{const next={...old};delete next[code];return next})
    let result
    try { result = preview ? {file_id:crypto.randomUUID()} : await files.uploadProgram(token,id,file,code,transfer=>setTransfers(old=>({...old,[code]:transfer}))) }
    catch(e){setFailedService(code);setSelection(code);throw e}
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
  const revision = model.overview?.delivery.services.find(row => row.service === active)?.program_revision
  const revisionText = s.delivery_status==='DELIVERED'
    ? (showDynamic ? t('dynamicProgram.revisionDelivered',{number:number(s.program_revision)}) : t('coachWorkspace.copy.deliveryCopy013', { program_revision: s.program_revision }))
    : t('coachWorkspace.copy.deliveryCopy014', { program_revision: s.program_revision })
  const fileNames = bundle.map(row=>programFileTitle(row.service,t)).join(fa?'، ':', ')
  const progress = t('dynamicProgram.progress',{sent:number(sentCount),total:number(services.length)})
  return <div className="vg-stack vg-delivery">
    <section className="cw-card vg-delivery-header">
      <div className="vg-line">
        <div className="vg-athlete-heading">
          <span className="vg-athlete-avatar">{s.athlete_display_name?.[0] ?? '–'}</span>
          <div><h2>{s.athlete_display_name}</h2><p>{s.plan_title} · <bdi>#{id}</bdi></p></div>
        </div>
        <div className="dp-identity-actions">
          <CoachStatus status={coachDisplayStatus(s)} endReason={s.end_reason}/>
          {s.assessment_status==='SUBMITTED' && live && !preview && <Link className="vg-text-link" to={`/coach/subscriptions/${id}/assessment`} state={{ assessmentReturnTo: location.pathname + location.search }} onClick={event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;if(dynamicBusy||busy||refreshing||deliveryDirty&&!window.confirm(t('dynamicProgram.leave')))event.preventDefault();else{if(deliveryDirty)draftRecovery?.discardDelivery(id);onDirtyChange?.(false)}}}>{t('coachWorkspace.copy.deliveryCopy007')}</Link>}
          {(canEndSubscription(s) || (onOpenAthlete && !!(s.roster_athlete_id ?? item.roster_athlete_id))) && <ActionMenu label={t('coachUi.subscriptions.actions',{name:s.athlete_display_name})} disabled={disabled}>
            <AthleteShortcut athleteId={s.roster_athlete_id ?? item.roster_athlete_id} onOpen={onOpenAthlete}/>
            {canEndSubscription(s) && <button type="button" className="vg-sub-menu-action is-end" disabled={deliveryDirty} onClick={()=>setEndOpen(true)}><PlanIcon name="clock"/><span>{t('coachUi.subscriptions.end')}</span></button>}
            {canEndSubscription(s) && deliveryDirty && <small className="vg-glass-note">{t('coachUi.subscriptions.endDirty')}</small>}
          </ActionMenu>}
        </div>
      </div>
      <div className="dp-delivery-meta">
        <span>{t('coachWorkspace.copy.deliveryCopy006')}{new Date(s.ends_at).toLocaleDateString(fa?'fa-IR-u-ca-persian':'en-US')}</span>
        <details className="dp-subscription-facts">
          <summary>{t('athleteManagement:details')}</summary>
          <span>{s.account_linked ? t('coachWorkspace.copy.deliveryCopy004') : t('coachWorkspace.copy.deliveryCopy005')}</span>
          <span title={t('coachWorkspace.copy.deliveryCopy009')}>{t('coachWorkspace.copy.deliveryCopy008')} <span className={`vg-status ${!stale && s.shared_file_available?'is-ready':''}`}>{stale || typeof s.shared_file_available !== 'boolean' ? t('coachWorkspace.copy.deliveryCopy010') : s.shared_file_available ? t('coachWorkspace.copy.deliveryCopy011') : t('coachWorkspace.copy.deliveryCopy012')}</span></span>
        </details>
        {!!services.length && <span className="dp-sent-count">
          <progress aria-label={progress} value={sentCount} max={services.length}/>
          {progress}
        </span>}
      </div>
      <SubscriptionEndDates term={s}/>
      {notice==='coachUi.subscriptions.endSuccess' && <p role="status" className="vg-delete-notice">{t(notice)}</p>}
      {(!live || !s.can_send_program) && !basicPending && <p className="vg-inset">{programLabel(s.workflow_status,t)} · {t('coachWorkspace.copy.deliveryCopy015')}</p>}
    </section>
    {(s.basic_info_status==='COMPLETED'||basicPending)&&<BasicInfoPanel key={id} id={id} role="COACH" token={token} preview={preview} status={s.basic_info_status??'REQUIRED'} responder={s.basic_info_responder} previewInfo={s.previewBasicInfo} closed={closed||s.subscription_status==='PENDING_PAYMENT'} disabled={!!busy||endBusy||dynamicBusy||refreshing||deliveryDirty} onSaved={basicSaved} onBusyChange={value=>{setBasicBusy(value);onBusyChange(value)}}/>}
    {basicPending&&<div className="bi-message" role="status">{t('basicInfo.blocked')}<button className="cw-btn cw-btn-secondary" type="button" disabled={basicBusy||refreshing||!!busy} onClick={retryDelivery}>{t('athleteSubscriptions.refreshStatus')}</button></div>}
    {showDynamic && !basicPending && live && !overviewCurrent && <div className="cw-card vg-stack vg-inset" role="alert"><p>{t('dynamicProgram.structuredUnavailable')}</p>{readIssues.length>0&&<DeliveryIssues issues={readIssues}/>}<button type="button" className="cw-btn cw-btn-secondary" disabled={!!busy||dynamicBusy||refreshing} onClick={retryDelivery}>{t('dynamicProgram.retry')}</button></div>}
    {error && alert}
    {!basicPending && <section ref={workspace} className="cw-card dp-delivery-workspace">
      {!services.length && <p className="vg-inset">{t('coachWorkspace.copy.deliveryCopy019')}</p>}
      <ServiceTabs items={services.map(serviceTab)} value={active} select={selectService} disabled={disabled}/>
      <div className="dp-workspace-body">
        {active && <div className="dp-method-bar">
          {(canBuildService(active) || hasCurrent) && <div className="dp-methods" role="group" aria-label={programFileTitle(active,t)+' · '+t('dynamicProgram.deliveryMethod')}>
            {hasCurrent && <button type="button" aria-pressed={currentView} disabled={disabled}
              onClick={()=>{setManageDraft(false);setViews(old=>({...old,[active]:'current'}))}}>{t('dynamicProgram.currentTab')}</button>}
            {canBuildService(active) && <MethodButtons service={active} disabled={disabled} ready={overviewCurrent}
              value={currentView || managing ? undefined : methodFor(active)} onSelect={chooseMethod}/>}
          </div>}
          {currentView && revision != null && <span className="vg-status is-ready">{t('dynamicProgram.revision',{number:number(revision)})}</span>}
          {canManageDraft && <button type="button" className="vg-text-link" aria-expanded={manageDraft} disabled={disabled} onClick={()=>setManageDraft(value=>!value)}>
            {t(manageDraft?'dynamicProgram.returnToFile':'dynamicProgram.draftTools')}
          </button>}
        </div>}
        {currentView && model.overview && <CurrentStructuredProgram key={active} token={token} subscriptionId={id} deliveries={model.overview.delivery.services} service={active}/>}
        {building && (local[active] || drafts(active).length>0) && <p className="dp-unknown">{t('dynamicProgram.fileDraftRetained')}</p>}
        {!showBuilder && dynamicDirty && <p role="status" className="dp-unknown">{t('dynamicProgram.pendingDraft')}</p>}
        {services.map(code=>{
          const selected = bundle.find(f=>f.service===code)
          const label = programFileTitle(code,t)
          const transfer = transfers[code]
          const current = catalog.find(f=>f.service===code && f.file_status==='CURRENT')
          if (!fileServices.includes(code)) return null
          return <div key={code} className="dp-file-panel vg-stack" hidden={code!==active || currentView || showBuilder}>
            {current && !delivered(code) && <div className="vg-current-file"><span><small>{t('coachWorkspace.copy.deliveryCopy027')} · {t('coachWorkspace.copy.deliveryCopy028')}{current.program_revision}</small><bdi>{name(current)}</bdi></span>{live && previewButton(current)}</div>}
            {drafts(code).map(f=><div key={f.file_id} className={`vg-draft-file ${selected?.file_id===f.file_id?'is-selected':''}`}>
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
            {s.can_send_program && live && <>
              <DocumentPicker variant="delivery" value={local[code] ?? null} label={t('coachWorkspace.copy.deliveryCopy033')+label} disabled={blocked} choose={file=>updateLocal(code,file)}/>
              {local[code] && <div className="vg-line">
                <LoadingButton className="cw-btn cw-btn-primary" disabled={blocked} loading={activeUpload===code} onAction={()=>run(code,()=>uploadSelected([code]))}>{t('coachWorkspace.copy.deliveryCopy034')}</LoadingButton>
                <button type="button" className="cw-btn cw-btn-secondary" disabled={blocked} onClick={()=>updateLocal(code,null)}>{t('coachWorkspace.copy.deliveryCopy035')}</button>
              </div>}
            </>}
            {transfer && (activeUpload===code || transfer.state==='failed') && <div className="vg-inline-upload" role="status" data-state={transfer.state}><div className="vg-line"><small>{transfer.state==='failed'?t('coachWorkspace.copy.deliveryCopy036'):transfer.state==='processing'?t('coachWorkspace.copy.deliveryCopy037'):t('coachWorkspace.copy.deliveryCopy038')}</small><strong>{transfer.percent!==null?`${transfer.percent.toLocaleString(fa?'fa':'en')}%`:'…'}</strong></div><progress aria-label={label} value={transfer.percent ?? undefined} max={100}/></div>}
          </div>
        })}
        {!showBuilder && !currentView && fileServices.length>0 && <div className="dp-file-actions">
          <div>
            {bundle.length>0 && <b>{t('dynamicProgram.fileSelection',{services:fileNames})}</b>}
            <p>{pending.length ? t('dynamicProgram.uploadFirst') : !live || !s.can_send_program ? programLabel(coachDisplayStatus(s),t) : bundle.length>0 && !s.can_publish ? t('coachWorkspace.copy.deliveryCopy051') : bundle.length>0 ? t('coachWorkspace.copy.deliveryCopy052') : s.delivery_status==='DELIVERED' ? t('coachWorkspace.copy.deliveryCopy053') : t('coachWorkspace.copy.deliveryCopy054')}</p>
            {notice && notice!=='coachUi.subscriptions.endSuccess' && <strong role="status" className="text-success-fg">{t(notice)}</strong>}
          </div>
          {pending.length>0 && (pending.length>1 || !pending.includes(active)) && <LoadingButton className="cw-btn cw-btn-secondary" disabled={blocked} loading={busy==='batch'} onAction={()=>run('batch',()=>uploadSelected(pending))}>{t('coachWorkspace.copy.deliveryCopy049')} ({number(pending.length)})</LoadingButton>}
          {!closed&&<LoadingButton className="cw-btn cw-btn-primary" disabled={blocked||!ready} loading={busy==='publish'} onAction={confirmFilePublish}>{t('coachWorkspace.copy.deliveryCopy055')}{number(s.program_revision+1)}</LoadingButton>}
        </div>}
        {initialProgram && !closed && <div className="dp-builder-anchor" hidden={!showBuilder}>
          <CoachDynamicProgram initial={initialProgram} athlete={s.athlete_display_name} recovery={draftRecovery} token={token} subscriptionId={id} deliveryRevision={s.program_revision}
            editable={live&&s.can_send_program&&!basicPending} deliveryReady={overviewCurrent} deliveryOverview={model.overview}
            externalBusy={!!busy||basicBusy||endBusy||refreshing} methods={Object.fromEntries(allowed.map(kind=>[kind,methodFor(kind)]))}
            selectedKinds={dynamicKinds} activeKind={building ? active as ProgramKind : undefined}
            onEditsChange={setEdits} onRequestKind={openStructuredKind} onBegin={beginStructured} onEnd={endStructured}
            onDirtyChange={changeDirty} onRefresh={refreshFromDynamic}/>
        </div>}
      </div>
    </section>}
    {!!s.program_revision && <p className="dp-revision-note">{revisionText}</p>}
        {!showDynamic && catalog.some(f=>f.file_status==='SUPERSEDED') && <section className="cw-card vg-program-version-history">
          <button type="button" className="vg-version-history-trigger" aria-expanded={historyOpen} aria-controls={`vg-program-history-${id}`} onClick={()=>setHistoryOpen(v=>!v)}><b>{t('coachWorkspace.copy.deliveryCopy039')}</b><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
          <AnimatedDisclosure open={historyOpen} id={`vg-program-history-${id}`}><div className="vg-latest-file-list">{catalog.filter(f=>f.file_status==='SUPERSEDED').map(f=><div className="vg-line py-2" key={f.file_id}><span>{programFileTitle(f.service,t)} · {t('coachWorkspace.copy.deliveryCopy040')}{f.program_revision} · <bdi>{name(f)}</bdi></span>{live && previewButton(f)}</div>)}</div></AnimatedDisclosure>
        </section>}
    {endOpen&&<EndSubscriptionDialog term={s} token={token} preview={preview} close={()=>setEndOpen(false)} onBusyChange={value=>{setEndBusy(value);onBusyChange(value)}} onEnded={term=>{setModel(old=>old?{...old,detail:term}:old);onChange(term);setNotice('coachUi.subscriptions.endSuccess')}}/>}
    {showDynamic && !basicPending && <RevisionHistory token={token} subscriptionId={id} revision={s.program_revision} canDownload={live}/>}
  </div>
}


function MethodButtons({ service, disabled, ready, value, onSelect }: {
  service: ProgramKind; disabled: boolean; ready: boolean; value?: DeliveryMethod
  onSelect: (service:ProgramKind, method:DeliveryMethod) => void
}) {
  const { t } = useTranslation()
  return (['dynamic','file'] as const).map(method => (
    <button key={method} type="button" aria-pressed={value === method}
      disabled={disabled || method === 'dynamic' && !ready}
      title={t(method==='dynamic'?'dynamicProgram.dynamicModeHint':'dynamicProgram.fileModeHint')}
      onClick={()=>onSelect(service,method)}>
      <PlanIcon name={method==='dynamic'?'edit':'details'} size={16}/>
      {t(method==='dynamic'?'dynamicProgram.dynamicMode':'dynamicProgram.fileMode')}
    </button>
  ))
}
