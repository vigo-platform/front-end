import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService as files, type CatalogFile } from '../../storage/services/subscription-files.service'
import { coachSubscriptionService as subscriptions } from '../services/subscription.service'
import type { CoachSubscription } from '../types/coach.types'
import { coachDisplayStatus, isLiveSubscription } from '../utils/subscription-access'
import { programError, programLabel } from '../utils/program'
import { DocumentPicker } from './SharedGuide'
import { serviceDrafts, selectProgramBundle, isPublishableBundle, programServicesState } from '../utils/program-bundle'
import { programFileTitle, programFilename } from '../utils/program-file'
import { isPersianLanguage } from '../../../shared/utils/language'
import type { Transfer } from '../../../shared/api/upload'
import AnimatedDisclosure from './AnimatedDisclosure'
import CoachStatus from './CoachStatus'

async function readDelivery(token:string,id:number) {
  const [detail,catalog] = await Promise.all([subscriptions.detail(token,id),files.catalog(token,id)])
  return {detail,catalog}
}
export default function CoachProgramDelivery({item,token,preview,previewCatalog,onPreviewCatalogChange,onBusyChange,onChange}: {
  item:CoachSubscription; token:string; preview:boolean; previewCatalog?:CatalogFile[]; onPreviewCatalogChange?:(id:number,catalog:CatalogFile[])=>void; onBusyChange:(value:boolean)=>void; onChange:(term:CoachSubscription)=>void
}) {
  const location = useLocation()
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f:string,e:string)=>fa?f:e
  const id = item.subscription_id
  const [model,setModel] = useState<{detail:CoachSubscription;catalog:CatalogFile[]} | null>(preview?{detail:item,catalog:previewCatalog ?? []}:null)
  const [picks,setPicks] = useState<Record<string,string>>({})
  const [local,setLocal] = useState<Record<string,File|null>>({})
  const [busy,setBusy] = useState('')
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [failedService,setFailedService] = useState('')
  const [retry,refresh] = useState(0)
  const [stale,setStale] = useState(false)
  const [transfers,setTransfers] = useState<Record<string,Transfer>>({})
  const [activeUpload,setActiveUpload] = useState('')
  const [historyOpen,setHistoryOpen] = useState(false)
  const lock = useRef(false)
  useEffect(()=>{
    if (preview) return
    let alive = true
    readDelivery(token,id).then(value=>{if(alive){setModel(value);setStale(false);onChange(value.detail)}})
      .catch(e=>{if(alive){setError(programError(e,fa));setStale(true)}})
    return ()=>{alive=false}
  },[token,id,preview,fa,retry,onChange])
  const s = model?.detail ?? item
  const catalog = model?.catalog ?? []
  const services = s.required_services ?? []
  const live = isLiveSubscription(s)
  const blocked = !!busy || stale || !live || !s.can_send_program
  const drafts = (code:string)=>serviceDrafts(catalog,code)
  const bundle = selectProgramBundle(services,catalog,picks)
  const pending = services.filter(code=>!!local[code])
  const ready = s.can_publish && isPublishableBundle(services,bundle) && !pending.length
  const preparedCount = services.filter(code=>bundle.some(b=>b.service===code)||catalog.some(f=>f.service===code&&f.file_status==='CURRENT')).length
  const name = (f:CatalogFile)=>programFilename(f.original_filename,fa)
  const previewButton = (f:CatalogFile)=><PrivateFileAction key={f.file_id} label={tr('مشاهده','Preview')} preview={preview} request={()=>files.preview(token,id,f.file_id)}/>

  async function run(key:string,action:()=>Promise<void>) {
    if(lock.current || blocked) return
    lock.current=true;setBusy(key);onBusyChange(true);setError('');setNotice('');setFailedService('')
    try { await action() }
    catch(e){setError(programError(e,fa));if(services.includes(key))setFailedService(key)}
    finally {
      if (!preview) {
        try {
          const value=await readDelivery(token,id)
          setModel(value);onChange(value.detail);setStale(false)
        } catch(e){setStale(true);setError(programError(e,fa))}
      }
      setActiveUpload('');setBusy('');onBusyChange(false);lock.current=false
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
    setPicks(old=>({...old,[code]:result.file_id}));setLocal(old=>({...old,[code]:null}))
    return draft
  }
  async function uploadSelected(codes:string[]) {
    let next = [...catalog]
    try { for(const code of codes) {const draft=await upload(code);if(draft)next=[draft,...next]} }
    finally {if(preview) simulate(next)}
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
    setPicks({});setNotice(tr('برنامه با موفقیت منتشر شد.','Program published.'))
  }
  const alert = <div role="alert" className="vg-error vg-line">{error}
    {stale && <button type="button" className="cw-btn cw-btn-secondary" onClick={()=>{setError('');refresh(n=>n+1)}}>{tr('تازه‌سازی','Reload')}</button>}
  </div>
  if (!model) return error ? alert : <Spinner/>
  return <div className="vg-stack vg-delivery mt-4">
    <section className="cw-card vg-stack vg-delivery-header">
 <div className="vg-line"><div className="vg-athlete-heading"><span className="vg-athlete-avatar">{s.athlete_display_name?.[0] ?? '–'}</span><div><h2>{s.athlete_display_name}</h2><p>{s.plan_title} · #{id}</p></div></div><CoachStatus status={coachDisplayStatus(s)} fa={fa}/></div>
      <div className="vg-line">
        <p>{s.account_linked ? tr('حساب متصل','Account linked') : tr('هنوز به حساب متصل نشده','Account not linked yet')} · {tr('پایان اشتراک ','Ends ')}{new Date(s.ends_at).toLocaleDateString(fa?'fa-IR-u-ca-persian':'en-US')}</p>
        {s.assessment_status==='SUBMITTED' && live && !preview && <Link className="text-brand font-bold" to={`/coach/subscriptions/${id}/assessment`} state={{ assessmentReturnTo: location.pathname + location.search }}>{tr('مشاهده ارزیابی','View assessment')}</Link>}
      </div>
      <div className="vg-service-chips">{services.map(code=><span key={code} className={s.published_services?.includes(code)||drafts(code).length?'is-ready':''}>{programFileTitle(code,fa)}</span>)}</div>
      <div className="vg-plan-file-status" data-available={stale || typeof s.shared_file_available !== 'boolean' ? 'unknown' : s.shared_file_available ? 'yes' : 'no'}>
        <div className="vg-plan-file-description"><span className="vg-plan-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l5 5v13H6zM14 3v6h6M9 14h7m-7 3h5"/></svg></span><div><b>{tr('راهنمای مشترک پلن','Shared plan guide')}</b><small>{tr('فایل یکسان برای همه مشترکان فعال این پلن','One file for all active subscribers to this plan')}</small></div></div>
        <div className="vg-plan-file-actions"><span className={`vg-status ${!stale && s.shared_file_available?'is-ready':''}`}>{stale || typeof s.shared_file_available !== 'boolean' ? tr('وضعیت نامشخص','Status unavailable') : s.shared_file_available ? tr('فایل دارد','File attached') : tr('فایل ندارد','No file attached')}</span></div>
      </div>
      {!!s.program_revision && <p>{s.delivery_status==='DELIVERED'?tr(`نسخه ${s.program_revision} تحویل داده شده است. برای به‌روزرسانی، فایل جدید هر خدمتی را جداگانه بارگذاری و منتشر کنید.`,`Revision ${s.program_revision} is delivered. To update, upload and publish a new file for any service independently.`):tr(`نسخه ${s.program_revision} منتشر شده است، اما هنوز همه خدمات تحویل داده نشده‌اند.`,`Revision ${s.program_revision} was published, but not all services are delivered yet.`)}</p>}
      {!!s.program_revision && s.program_source && <p>{tr('منبع آخرین انتشار: ', 'Latest publication source: ')}{s.program_source === 'DYNAMIC' ? tr('برنامهٔ درون‌برنامه‌ای', 'In-app dynamic program') : tr('فایل بارگذاری‌شده', 'Uploaded file')}</p>}
      {live && !preview && <p><Link className="text-brand font-bold" to={`/coach/subscriptions/${id}/program`}>{tr('ساخت برنامه درون‌برنامه‌ای (تمرین، تغذیه، مکمل)', 'Build program in the app (workout, nutrition, supplement)')}</Link></p>}
      {(!live || !s.can_send_program) && <p className="vg-inset">{programLabel(s.workflow_status,fa)} · {tr('بارگذاری در وضعیت فعلی فعال نیست.','Uploading is unavailable in the current state.')}</p>}
    </section>
    <div className="cw-create-layout">
      <div className="vg-stack">
        <div className="vg-line"><div><h2>{tr('برنامه اختصاصی ورزشکار','Athlete’s personal program')}</h2><p>{tr('فقط فایل‌های مربوط به این ورزشکار را برای خدمات پلن بارگذاری کنید.','Upload only this athlete’s individual files for the services included in the plan.')}</p></div><span className="vg-status">{services.length.toLocaleString(fa?'fa':'en')} {tr('خدمت','services')}</span></div>
        {!services.length && <div className="vg-inset">{tr('برای این اشتراک هیچ خدمت قابل تحویلی تعریف نشده است.','No deliverable services were defined for this subscription.')}</div>}
        {services.map(code=>{
          const selected = bundle.find(f=>f.service===code)
          const label = programFileTitle(code,fa)
          const transfer = transfers[code]
          const current = catalog.find(f=>f.service===code && f.file_status==='CURRENT')
          return <section className={`cw-card vg-stack vg-service-card ${selected && !local[code]?'is-ready':''}`} key={code}>
            <div className="vg-line"><div className="vg-service-title"><span className="vg-service-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{code==='WORKOUT'?<path d="M6 8v8m12-8v8M3 10v4m18-4v4M6 12h12"/>:code==='NUTRITION'?<><path d="M4 13h16a8 8 0 0 1-16 0ZM9 10V4m3 6V3m3 7V5"/><path d="M8 21h8"/></>:code==='SUPPLEMENT'?<><path d="M7 3h10v4H7zM8 7v3l-2 2v8h12v-8l-2-2V7M6 14h12"/></>:<path d="M6 3h9l5 5v13H6zM14 3v6h6M9 14h7m-7 3h5"/>}</svg></span><div><h2>{label}</h2><small>{tr('فایل شخصی این اشتراک','Private file for this subscription')}</small></div></div>
              <CoachStatus fa={fa} status={activeUpload===code||local[code]?'PROGRAM_DRAFT':selected?'READY_TO_PUBLISH':drafts(code).length?'PROGRAM_DRAFT':current?'DELIVERED':'WAITING_FOR_PROGRAM'} label={activeUpload===code ? tr('در حال آپلود','Uploading') : local[code] ? tr('آماده بارگذاری','Ready to upload') : selected ? tr('آماده انتشار','Ready to publish') : drafts(code).length ? tr('انتخاب پیش‌نویس','Select draft') : current ? tr('نسخه فعال','Current version') : tr('نیاز به فایل','File required')}/>
            </div>
            {current && <div className="vg-current-file"><span><small>{tr('در دسترس ورزشکار','Available to athlete')} · {tr('نسخه ','v')}{current.program_revision}</small><bdi>{name(current)}</bdi></span>{live && previewButton(current)}</div>}
            {drafts(code).map(f=><div key={f.file_id} className={`vg-draft-file ${selected?.file_id===f.file_id?'is-selected':''}`}>
              <label className="vg-choice"><input type="radio" name={code} disabled={blocked} checked={selected?.file_id===f.file_id} onChange={()=>setPicks(old=>({...old,[code]:f.file_id}))}/>
                <span><small>{selected?.file_id===f.file_id ? tr('پیش‌نویس انتخاب‌شده','Selected draft') : tr('پیش‌نویس ذخیره‌شده','Saved draft')}</small><bdi>{name(f)}</bdi><small>{f.size_bytes != null ? `${(f.size_bytes/1048576).toFixed(2)} MB · ` : ''}{f.uploaded_at && new Date(f.uploaded_at).toLocaleString(fa?'fa-IR-u-ca-persian':'en-US')}</small></span>
              </label>
              <div className="vg-line">{live && previewButton(f)}
                <LoadingButton className="text-danger-fg text-xs" loading={busy===f.file_id} disabled={blocked} onAction={async()=>{
                  if (!window.confirm(tr('این پیش‌نویس حذف شود؟','Discard this draft?'))) return
                  await run(f.file_id,async()=>{if(preview) simulate(catalog.filter(x=>x!==f));else await files.discard(token,id,f.file_id)})
                }}>{tr('حذف پیش‌نویس','Discard draft')}</LoadingButton>
              </div>
            </div>)}
            {error && failedService===code && alert}
            {s.can_send_program && live && <>
              <DocumentPicker value={local[code] ?? null} label={tr('انتخاب فایل ','Choose file — ')+label} disabled={blocked} choose={file=>setLocal(old=>({...old,[code]:file}))}/>
              {local[code] && <div className="vg-line">
                <LoadingButton className="cw-btn cw-btn-primary" disabled={blocked} loading={activeUpload===code} onAction={()=>run(code,()=>uploadSelected([code]))}>{tr('بارگذاری فایل','Upload file')}</LoadingButton>
                <button type="button" className="cw-btn cw-btn-secondary" disabled={blocked} onClick={()=>setLocal(old=>({...old,[code]:null}))}>{tr('انصراف','Cancel')}</button>
              </div>}
            </>}
            {transfer && (activeUpload===code || transfer.state==='failed') && <div className="vg-inline-upload" role="status" data-state={transfer.state}><div className="vg-line"><small>{transfer.state==='failed'?tr('بارگذاری ناموفق؛ تلاش دوباره','Upload failed; retry'):transfer.state==='processing'?tr('در حال ثبت فایل','Saving file'):tr('در حال انتقال فایل','Uploading file')}</small><strong>{transfer.percent!==null?`${transfer.percent.toLocaleString(fa?'fa':'en')}%`:'…'}</strong></div><progress aria-label={label} value={transfer.percent ?? undefined} max={100}/></div>}
          </section>
        })}
        {catalog.some(f=>f.file_status==='SUPERSEDED') && <section className="cw-card vg-program-version-history">
          <button type="button" className="vg-version-history-trigger" aria-expanded={historyOpen} aria-controls={`vg-program-history-${id}`} onClick={()=>setHistoryOpen(v=>!v)}><b>{tr('نسخه‌های قبلی برنامه','Previous program versions')}</b><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
          <AnimatedDisclosure open={historyOpen} id={`vg-program-history-${id}`}><div className="vg-latest-file-list">{catalog.filter(f=>f.file_status==='SUPERSEDED').map(f=><div className="vg-line py-2" key={f.file_id}><span>{programFileTitle(f.service,fa)} · {tr('نسخه ','Revision ')}{f.program_revision} · <bdi>{name(f)}</bdi></span>{live && previewButton(f)}</div>)}</div></AnimatedDisclosure>
        </section>}
      </div>
      <div className="vg-stack vg-side">
        <section className="cw-card vg-stack vg-publish-card">
          <div className="vg-line"><h2>{tr('انتشار برنامه برای ورزشکار','Publish to athlete')}</h2><bdi className="vg-progress-count">{preparedCount.toLocaleString(fa?'fa':'en')} / {services.length.toLocaleString(fa?'fa':'en')}</bdi></div>
          <progress aria-label={tr('فایل‌های آماده انتشار','Files ready to publish')} value={preparedCount} max={services.length||1}/>
          <div className="vg-checklist">{services.map(code=>{const pick=bundle.find(f=>f.service===code);const current=catalog.find(f=>f.service===code&&f.file_status==='CURRENT');const done=!!pick||!!current;return <div key={code} className={done&&!local[code]?'is-ready':''}><span aria-hidden="true">{done&&!local[code]?'✓':'○'}</span><div><b>{programFileTitle(code,fa)}</b><small>{local[code] ? tr('در انتظار بارگذاری','Awaiting upload') : pick ? (current ? tr('آماده به‌روزرسانی','Ready to update') : tr('آماده انتشار','Ready to publish')) : current ? tr('نسخه فعال؛ بدون تغییر','Current version; unchanged') : drafts(code).length ? tr('پیش‌نویس را انتخاب کنید','Select a draft') : tr('فایل انتخاب نشده','No file selected')}</small></div></div>})}</div>
          {!!pending.length && <LoadingButton className="cw-btn cw-btn-secondary" disabled={blocked} loading={busy==='batch'} onAction={()=>run('batch',()=>uploadSelected(pending))}>{tr('آپلود فایل‌های انتخاب‌شده','Upload selected files')} ({pending.length})</LoadingButton>}
          <p>{pending.length ? tr('فایل‌های انتخاب‌شده را بارگذاری کنید.','Upload the selected files.') : !live || !s.can_send_program ? programLabel(coachDisplayStatus(s),fa) : bundle.length>0 && !s.can_publish ? tr('فایل‌های اختصاصی آماده‌اند؛ سرور هنوز اجازه انتشار نداده است.','Individual files are ready; the server has not yet allowed publishing.') : bundle.length>0 ? tr('فقط خدمات انتخاب‌شده منتشر می‌شوند؛ فایل‌های فعلی سایر خدمات حفظ می‌شوند.','Only the selected services will be published; current files for other services are kept.') : s.delivery_status==='DELIVERED' ? tr('همه خدمات تحویل داده شده‌اند. برای به‌روزرسانی، فایل جدید یک خدمت را بارگذاری کنید.','All services are delivered. Upload a new file for a service to update it.') : tr('برای انتشار، دست‌کم یک فایل خدمت را بارگذاری و انتخاب کنید.','Upload and select a file for at least one service to publish.')}</p>
          {error && !failedService && alert}
          {notice && <strong role="status" className="text-success-fg">{notice}</strong>}
          <LoadingButton className="cw-btn cw-btn-primary" disabled={blocked||!ready} loading={busy==='publish'} onAction={()=>run('publish',publish)}>{tr('انتشار نسخه ','Publish revision ')}{s.program_revision+1}</LoadingButton>
        </section>
      </div>
    </div>
  </div>
}
