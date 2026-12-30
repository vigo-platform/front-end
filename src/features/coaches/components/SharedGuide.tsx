import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import { MAX_PROGRAM_BYTES, subscriptionFilesService as files } from '../../storage/services/subscription-files.service'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { planService } from '../services/plan.service'
import { programErrorKey } from '../utils/program'
import './programs.css'

export function DocumentPicker({value, choose, disabled, label, variant}: {
  value: File | null; choose: (file: File | null) => void; disabled?: boolean; label: string; variant?: 'delivery'
}) {
  const { t } = useTranslation()
  const [invalid, setInvalid] = useState(false)
  const [drag, setDrag] = useState(false)
  function pick(file?: File) {
    if (disabled || !file) return
    const valid = file.size > 0 && file.size <= MAX_PROGRAM_BYTES && /\.(pdf|png|jpe?g|docx|xlsx|txt)$/i.test(file.name)
    setInvalid(!valid)
    if (valid || variant !== 'delivery') choose(valid ? file : null)
  }
  return <div className="min-w-0">
    <label className={`vg-picker${variant === 'delivery' ? ' dp-delivery-picker' : ''}`} data-selected={!!value} data-drag={drag} aria-disabled={disabled}
      onDragOver={e => { e.preventDefault(); if (!disabled) setDrag(true) }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]) }}>
      <input type="file" className="sr-only" aria-label={label} disabled={disabled} accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt"
        onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }}/>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 19H6a5 5 0 0 1-1-10 7 7 0 0 1 13.6-1A5.5 5.5 0 0 1 18 19h-1M12 21V10m-4 4 4-4 4 4"/>
      </svg>
      <span className="min-w-0"><bdi>{value?.name || label}</bdi>
        {variant === 'delivery' && !value && <small>{t('dynamicProgram.dropFileHint')}</small>}
        <small dir="ltr">{value ? (value.size/1048576).toFixed(2)+' MB' : 'PDF · PNG · JPG · DOCX · XLSX · TXT  /  20 MB'}</small>
      </span>
      <strong>{value ? t('coachUi.sharedGuide.change') : t('coachUi.sharedGuide.chooseFile')}</strong>
    </label>
    {invalid && <p className="vg-error" role="alert">{t('coachUi.sharedGuide.invalidFile')}{variant === 'delivery' && value && <> {t('dynamicProgram.previousFileKept')}</>}</p>}
  </div>
}

export default function SharedGuide({token, planId, preview, onChange, onBusy, onPending, initialFile, attached = false}: {
  token: string; planId: number; preview: boolean; onChange?: (attached:boolean) => void; onBusy?: (busy:boolean)=>void; onPending?: (pending:boolean)=>void; initialFile?: File; attached?: boolean
}) {
  const { t } = useTranslation()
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
    }).catch(e => { if (alive) setError(programErrorKey(e)) })
    return () => { alive = false }
  },[token,planId,preview,retry])

  async function change(action:'upload'|'detach'|'attach') {
    if (busy || current === undefined) return
    if (action === 'detach' && !window.confirm(t('coachUi.sharedGuide.detachTheGuideForAllSubscribers'))) return
    setBusy(action); onBusy?.(true); setError(''); setSuccess('')
    try {
      let next = null
      if (preview) next = action === 'detach' ? null : 'preview'
      else if (action === 'detach' && current) await files.detachPlan(token,planId,current)
      else if (action === 'attach') next = (await files.attachPlanFile(token,planId,existing.trim())).file_id
      else if (file) next = (await files.uploadPlan(token,planId,file)).file_id
      setCurrent(next); choose(null); onPending?.(false); setExisting('')
      setSuccess(next ? 'coachUi.sharedGuide.guideSaved' : 'coachUi.sharedGuide.guideDetached')
      onChange?.(!!next)
    } catch (e) {
      setError(programErrorKey(e)); setCurrent(undefined); refresh(x=>x+1); onChange?.(!!current)
    } finally { setBusy(''); onBusy?.(false) }
  }
  return <div className="vg-guide">
    <div className="vg-line">
      <b>{t('coachUi.sharedGuide.sharedPlanGuide')}</b>
      {current === undefined ? !error && <Spinner size="sm"/> : <span className={`vg-status ${current ? 'is-ready' : ''}`}>{current ? t('coachUi.sharedGuide.fileAttached') : t('coachUi.sharedGuide.noFileAttached')}</span>}
    </div>
    <p>{t('coachUi.sharedGuide.allActiveMembersSeeTheLatestFile')}</p>
    {current && <div className="vg-line">
      <PrivateFileAction key={current} label={t('coachUi.sharedGuide.downloadSharedGuide')} preview={preview} request={() => files.getPlanDownload(token,planId)}/>
      <LoadingButton className="text-xs text-danger-fg" disabled={!!busy} loading={busy==='detach'} onAction={() => change('detach')}>{t('coachUi.sharedGuide.detach')}</LoadingButton>
    </div>}
    {current !== undefined && <>
      <DocumentPicker value={file} choose={f=>{choose(f);onPending?.(!!f);setSuccess('')}} disabled={!!busy} label={t('coachUi.sharedGuide.chooseSharedGuideFile')}/>
      {file && <div className="vg-line">
        <LoadingButton className="cw-btn cw-btn-primary" loading={busy==='upload'} disabled={!!busy} onAction={()=>change('upload')}>{current ? t('coachUi.sharedGuide.replaceForAllMembers') : t('coachUi.sharedGuide.uploadGuide')}</LoadingButton>
        <button type="button" className="cw-btn cw-btn-secondary" disabled={!!busy} onClick={()=>{choose(null);onPending?.(false);setError('')}}>{t('coachUi.sharedGuide.clearSelection')}</button>
      </div>}
      {!file && !preview && <details><summary>{t('coachUi.sharedGuide.useAnExistingFileId')}</summary>
        <div className="vg-line"><label className="cw-field grow"><input aria-label={t('coachUi.sharedGuide.fileId')} dir="ltr" disabled={!!busy} placeholder="UUID" value={existing} onChange={e=>setExisting(e.target.value)}/></label>
          <LoadingButton className="cw-btn cw-btn-secondary" disabled={!!busy || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(existing.trim())} loading={busy==='attach'} onAction={()=>change('attach')}>{t('coachUi.sharedGuide.attach')}</LoadingButton>
        </div></details>}
    </>}
    {error && <p role="alert" className="vg-error">{t(error)} {current === undefined && <button type="button" onClick={()=>{setError('');refresh(x=>x+1)}}>{t('coachUi.sharedGuide.retry')}</button>}</p>}
    {success && <strong role="status" className="text-success-fg">{t(success)}</strong>}
  </div>
}
