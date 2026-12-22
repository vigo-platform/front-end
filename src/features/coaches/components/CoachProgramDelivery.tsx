import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService as files, type CatalogFile } from '../../storage/services/subscription-files.service'
import { coachSubscriptionService as subscriptions } from '../services/subscription.service'
import type { CoachSubscription } from '../types/coach.types'
import { isLiveSubscription } from '../utils/subscription-access'
import { programError, programLabel } from '../utils/program'
import SharedGuide, { DocumentPicker } from './SharedGuide'

async function readDelivery(token:string,id:number) {
  const [detail,catalog] = await Promise.all([subscriptions.detail(token,id),files.catalog(token,id)])
  return {detail,catalog}
}
export default function CoachProgramDelivery({item,token,preview,onBusyChange,onChange}: {
  item:CoachSubscription; token:string; preview:boolean; onBusyChange:(value:boolean)=>void; onChange:(term:CoachSubscription)=>void
}) {
  const location = useLocation()
  const { i18n } = useTranslation()
  const fa = i18n.dir() === 'rtl'
  const tr = (f:string,e:string)=>fa?f:e
  const id = item.subscription_id
  const [model,setModel] = useState<{detail:CoachSubscription;catalog:CatalogFile[]} | null>(preview?{detail:item,catalog:[]}:null)
  const [picks,setPicks] = useState<Record<string,string>>({})
  const [local,setLocal] = useState<Record<string,File|null>>({})
  const [busy,setBusy] = useState('')
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [failedService,setFailedService] = useState('')
  const [retry,refresh] = useState(0)
  const [stale,setStale] = useState(false)
  const lock = useRef(false)
  useEffect(()=>{
    if (preview) return
    let alive = true
    readDelivery(token,id).then(value=>{if(alive){setModel(value);setStale(false)}})
      .catch(e=>{if(alive){setError(programError(e,fa));setStale(true)}})
    return ()=>{alive=false}
  },[token,id,preview,fa,retry])
  const s = model?.detail ?? item
  const catalog = model?.catalog ?? []
  const services = s.required_services
  const live = isLiveSubscription(s)
  const blocked = !!busy || stale || !live || !s.can_send_program
  const drafts = (code:string)=>catalog.filter(f=>f.service===code && f.file_status==='DRAFT')
  const bundle = services.flatMap(service=>{
    const candidates = drafts(service)
    const pick = candidates.find(f=>f.file_id===picks[service]) ?? (candidates.length===1 ? candidates[0] : null)
    return pick ? [{service,file_id:pick.file_id}] : []
  })
  const ready = s.can_publish && bundle.length===services.length && services.length>0 && !Object.values(local).some(Boolean)
  const name = (f:CatalogFile)=>f.original_filename || f.file_id.slice(0,8)
  const previewButton = (f:CatalogFile)=><PrivateFileAction key={f.file_id} label={tr('مشاهده','Preview')} preview={preview} request={()=>files.preview(token,id,f.file_id)}/>

  async function run(key:string,action:()=>Promise<void>) {
    if(lock.current) return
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
      setBusy('');onBusyChange(false);lock.current=false
    }
  }
  function simulate(next:CatalogFile[],shared=s.shared_file_available) {
    const missing_services=services.filter(code=>!next.some(f=>f.service===code && f.file_status==='DRAFT'))
    setModel({catalog:next,detail:{...s,shared_file_available:shared,missing_services,can_publish:shared && !missing_services.length}})
  }
  async function upload(code:string) {
    const file = local[code]
    if (!file) return
    const result = preview ? {file_id:crypto.randomUUID()} : await files.uploadProgram(token,id,file,code)
    if (preview) simulate([...catalog,{file_id:result.file_id,file_status:'DRAFT',service:code,original_filename:file.name,size_bytes:file.size,program_revision:null,uploaded_at:new Date().toISOString()}])
    setPicks(old=>({...old,[code]:result.file_id}));setLocal(old=>({...old,[code]:null}))
  }
  async function publish() {
    if (!ready || blocked) return
    if (preview) {
      const term:CoachSubscription={...s,delivery_status:'DELIVERED',workflow_status:'DELIVERED',program_revision:s.program_revision+1,can_publish:false,published_services:services,program_assigned_at:new Date().toISOString()}
      setModel({detail:term,catalog:catalog.map(f=>bundle.some(b=>b.file_id===f.file_id)?{...f,file_status:'CURRENT',program_revision:term.program_revision}:f.file_status==='CURRENT'?{...f,file_status:'SUPERSEDED'}:f)})
      onChange(term)
    } else await files.assignProgram(token,id,bundle,s.program_revision)
    setPicks({});setNotice(tr('برنامه با موفقیت منتشر شد.','Program published.'))
  }
  const alert = <div role="alert" className="vg-error vg-line">{error}
    {stale && <button type="button" className="cw-btn cw-btn-secondary" onClick={()=>{setError('');refresh(n=>n+1)}}>{tr('تازه‌سازی','Reload')}</button>}
  </div>
  if (!model) return error ? alert : <Spinner/>
  return <div className="vg-stack mt-4">
    <section className="cw-card vg-stack">
      <div className="vg-line"><h2>{s.athlete_display_name} · {s.plan_title}</h2><span className="cw-badge cw-success">{programLabel(s.workflow_status,fa)}</span></div>
      <div className="vg-line">
        <p>{s.account_linked ? tr('حساب متصل','Account linked') : tr('هنوز به حساب متصل نشده','Account not linked yet')} · {tr('پایان اشتراک ','Ends ')}{new Date(s.ends_at).toLocaleDateString(fa?'fa-IR':'en-US')}</p>
        {s.assessment_status==='SUBMITTED' && live && !preview && <Link className="text-brand font-bold" to={`/coach/subscriptions/${id}/assessment`} state={{ assessmentReturnTo: location.pathname + location.search }}>{tr('مشاهده ارزیابی','View assessment')}</Link>}
      </div>
      {!!s.program_revision && <p>{tr(`نسخه ${s.program_revision} در دسترس ورزشکار است. برای جایگزینی، فایل‌های جدید همه خدمات را آماده کنید.`,`Revision ${s.program_revision} remains available until you publish a fresh set.`)}</p>}
      {(!live || !s.can_send_program) && <p className="vg-inset">{programLabel(s.workflow_status,fa)}</p>}
    </section>
    <div className="cw-create-layout">
      <div className="vg-stack">
        {services.map((code,index)=>{
          const selected = bundle.find(f=>f.service===code)
          const label = programLabel(code,fa)
          return <section className="cw-card vg-stack" key={code}>
            <div className="vg-line"><h2><span className="vg-step">{index+1}</span>{label}</h2>
              <small>{local[code] ? tr('در انتظار بارگذاری','Not uploaded') : selected ? tr('✓ آماده انتشار','✓ Selected') : tr('انتخاب فایل','Choose file')}</small>
            </div>
            {drafts(code).map(f=><div key={f.file_id} className="vg-inset vg-stack">
              <label className="vg-choice"><input type="radio" name={code} disabled={blocked} checked={selected?.file_id===f.file_id} onChange={()=>setPicks(old=>({...old,[code]:f.file_id}))}/>
                <span><bdi>{name(f)}</bdi><small>{f.uploaded_at && new Date(f.uploaded_at).toLocaleString(fa?'fa-IR':'en-US')}</small></span>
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
              <DocumentPicker value={local[code] ?? null} label={tr('فایل اختصاصی ','Personal file — ')+label} disabled={blocked} choose={file=>setLocal(old=>({...old,[code]:file}))}/>
              {local[code] && <div className="vg-line">
                <LoadingButton className="cw-btn cw-btn-primary" disabled={blocked} loading={busy===code} onAction={()=>run(code,()=>upload(code))}>{tr('بارگذاری پیش‌نویس','Upload draft')}</LoadingButton>
                <button disabled={blocked} onClick={()=>setLocal(old=>({...old,[code]:null}))}>{tr('انصراف','Cancel')}</button>
              </div>}
            </>}
          </section>
        })}
        {catalog.some(f=>f.file_status==='CURRENT'||f.file_status==='SUPERSEDED') && <details className="cw-card">
          <summary>{tr('نسخه‌های منتشرشده','Published revisions')}</summary>
          {catalog.filter(f=>f.file_status==='CURRENT'||f.file_status==='SUPERSEDED').map(f=><div className="vg-line py-2" key={f.file_id}>
            <span>{programLabel(f.service,fa)} · {tr('نسخه ','Revision ')}{f.program_revision} · <bdi>{name(f)}</bdi></span>{live && previewButton(f)}
          </div>)}
        </details>}
      </div>
      <div className="vg-stack vg-side">
        <fieldset disabled={!!busy && busy!=='guide'} className="cw-card min-w-0">
          <SharedGuide token={token} preview={preview} planId={s.plan_id} attached={s.shared_file_available}
            onBusy={v=>{setBusy(v?'guide':'');onBusyChange(v)}} onChange={attached=>{if(preview) simulate(catalog,attached);else {setStale(true);refresh(n=>n+1)}}}/>
        </fieldset>
        <section className="cw-card vg-stack">
          <div className="vg-line"><b>{tr('انتشار برنامه','Publish program')}</b><bdi>{bundle.length} / {services.length}</bdi></div>
          <progress value={bundle.length} max={services.length||1}/>
          {bundle.map(b=><small key={b.service}>{programLabel(b.service,fa)} · <bdi>{name(catalog.find(f=>f.file_id===b.file_id)!)}</bdi></small>)}
          <p>{Object.values(local).some(Boolean) ? tr('فایل‌های انتخاب‌شده را بارگذاری کنید.','Upload the selected files.') : !s.shared_file_available && !s.can_publish && s.source!=='LEGACY' ? programLabel('PLAN_FILE_REQUIRED',fa) : tr('فقط فایل‌های انتخاب‌شده با هم منتشر می‌شوند.','Selected files will be published together.')}</p>
          {error && !failedService && alert}
          {notice && <strong role="status" className="text-success-fg">{notice}</strong>}
          <LoadingButton className="cw-btn cw-btn-primary" disabled={blocked||!ready} loading={busy==='publish'} onAction={()=>run('publish',publish)}>{tr('انتشار نسخه ','Publish revision ')}{s.program_revision+1}</LoadingButton>
        </section>
      </div>
    </div>
  </div>
}
