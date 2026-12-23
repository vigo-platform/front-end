import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import { MAX_PROGRAM_BYTES, subscriptionFilesService as files } from '../../storage/services/subscription-files.service'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { planService } from '../services/plan.service'
import { programError } from '../utils/program'
import { isPersianLanguage } from '../../../shared/utils/language'
import './programs.css'

export function DocumentPicker({value, choose, disabled, label}: {
  value: File | null; choose: (file: File | null) => void; disabled?: boolean; label: string
}) {
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [invalid, setInvalid] = useState(false)
  const [drag, setDrag] = useState(false)
  function pick(file?: File) {
    if (disabled || !file) return
    const valid = file.size > 0 && file.size <= MAX_PROGRAM_BYTES && /\.(pdf|png|jpe?g|docx|xlsx|txt)$/i.test(file.name)
    setInvalid(!valid)
    choose(valid ? file : null)
  }
  return <div className="min-w-0">
    <label className="vg-picker" data-drag={drag} aria-disabled={disabled}
      onDragOver={e => { e.preventDefault(); if (!disabled) setDrag(true) }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]) }}>
      <input type="file" className="sr-only" aria-label={label} disabled={disabled} accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt"
        onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }}/>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 19H6a5 5 0 0 1-1-10 7 7 0 0 1 13.6-1A5.5 5.5 0 0 1 18 19h-1M12 21V10m-4 4 4-4 4 4"/>
      </svg>
      <span className="min-w-0"><bdi>{value?.name || label}</bdi>
        <small dir="ltr">{value ? (value.size/1048576).toFixed(2)+' MB' : 'PDF · PNG · JPG · DOCX · XLSX · TXT  /  20 MB'}</small>
      </span>
      <strong>{value ? (fa?'تغییر':'Change') : (fa?'انتخاب فایل':'Choose file')}</strong>
    </label>
    {invalid && <p className="vg-error" role="alert">{fa?'فایل غیرخالی با یکی از فرمت‌های بالا و حداکثر حجم ۲۰ مگابایت انتخاب کنید.':'Choose a supported, non-empty file up to 20 MiB.'}</p>}
  </div>
}

export default function SharedGuide({token, planId, preview, onChange, onBusy, onPending, initialFile, attached = false}: {
  token: string; planId: number; preview: boolean; onChange?: (attached:boolean) => void; onBusy?: (busy:boolean)=>void; onPending?: (pending:boolean)=>void; initialFile?: File; attached?: boolean
}) {
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f:string,e:string) => fa ? f : e
  const [file, choose] = useState<File | null>(initialFile ?? null)
  const [current, setCurrent] = useState<string | null | undefined>(preview ? (attached ? 'preview' : null) : undefined)
  const [existing, setExisting] = useState('')
  const [busy, setBusy] = useState('')
  const [error,setError] = useState('')
  const [success,setSuccess] = useState('')
  const [retry, refresh] = useState(0)
  useEffect(() => {
    if (preview) return
    let alive = true
    planService.getMyPlan(token,planId).then(p => {
      if (alive) setCurrent(p.shared_file_id ?? null)
    }).catch(e => { if (alive) setError(programError(e,fa)) })
    return () => { alive = false }
  },[token,planId,preview,retry,fa])

  async function change(action:'upload'|'detach'|'attach') {
    if (busy || current === undefined) return
    if (action === 'detach' && !window.confirm(tr('فایل مشترک از دسترس مشترکان این پلن خارج شود؟','Detach the guide for all subscribers?'))) return
    setBusy(action); onBusy?.(true); setError(''); setSuccess('')
    try {
      let next = null
      if (preview) next = action === 'detach' ? null : 'preview'
      else if (action === 'detach' && current) await files.detachPlan(token,planId,current)
      else if (action === 'attach') next = (await files.attachPlanFile(token,planId,existing.trim())).file_id
      else if (file) next = (await files.uploadPlan(token,planId,file)).file_id
      setCurrent(next); choose(null); onPending?.(false); setExisting('')
      setSuccess(next ? tr('فایل مشترک ثبت شد.','Guide saved.') : tr('فایل از پلن جدا شد.','Guide detached.'))
      onChange?.(!!next)
    } catch (e) {
      setError(programError(e,fa)); setCurrent(undefined); refresh(x=>x+1); onChange?.(!!current)
    } finally { setBusy(''); onBusy?.(false) }
  }
  return <div className="vg-guide">
    <div className="vg-line">
      <b>{tr('راهنمای مشترک پلن','Shared plan guide')}</b>
      {current === undefined ? !error && <Spinner size="sm"/> : <span className={`vg-status ${current ? 'is-ready' : ''}`}>{current ? tr('فایل دارد','File attached') : tr('فایل ندارد','No file attached')}</span>}
    </div>
    <p>{tr('همه مشترکان فعال این پلن به آخرین فایل دسترسی دارند. اطلاعات شخصی شاگرد را اینجا قرار ندهید.','All active members see the latest file. Keep personal details out of this guide.')}</p>
    {current && <div className="vg-line">
      <PrivateFileAction key={current} label={tr('دریافت راهنمای مشترک','Download shared guide')} preview={preview} request={() => files.getPlanDownload(token,planId)}/>
      <LoadingButton className="text-xs text-danger-fg" disabled={!!busy} loading={busy==='detach'} onAction={() => change('detach')}>{tr('جدا کردن فایل','Detach')}</LoadingButton>
    </div>}
    {current !== undefined && <>
      <DocumentPicker value={file} choose={f=>{choose(f);onPending?.(!!f);setSuccess('')}} disabled={!!busy} label={tr('انتخاب فایل راهنمای مشترک','Choose shared guide file')}/>
      {file && <div className="vg-line">
        <LoadingButton className="cw-btn cw-btn-primary" loading={busy==='upload'} disabled={!!busy} onAction={()=>change('upload')}>{current ? tr('جایگزینی برای همه مشترکان','Replace for all members') : tr('بارگذاری فایل مشترک','Upload guide')}</LoadingButton>
        <button type="button" className="cw-btn cw-btn-secondary" disabled={!!busy} onClick={()=>{choose(null);onPending?.(false);setError('')}}>{tr('انصراف از انتخاب','Clear selection')}</button>
      </div>}
      {!file && !preview && <details><summary>{tr('اتصال با شناسه فایل موجود','Use an existing file ID')}</summary>
        <div className="vg-line"><label className="cw-field grow"><input aria-label="File UUID" dir="ltr" disabled={!!busy} placeholder="UUID" value={existing} onChange={e=>setExisting(e.target.value)}/></label>
          <LoadingButton className="cw-btn cw-btn-secondary" disabled={!!busy || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(existing.trim())} loading={busy==='attach'} onAction={()=>change('attach')}>{tr('اتصال','Attach')}</LoadingButton>
        </div></details>}
    </>}
    {error && <p role="alert" className="vg-error">{error} {current === undefined && <button type="button" onClick={()=>{setError('');refresh(x=>x+1)}}>{tr('تلاش دوباره','Retry')}</button>}</p>}
    {success && <strong role="status" className="text-success-fg">{success}</strong>}
  </div>
}
