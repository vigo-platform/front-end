import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { MAX_PROGRAM_BYTES, subscriptionFilesService, type ProgramAssignment } from '../../storage/services/subscription-files.service'
import { isLiveSubscription } from '../utils/subscription-access'
import type { CoachSubscription } from '../types/coach.types'

export default function CoachProgramDelivery({ item, token, preview, onAssigned, onRefresh, onBusyChange, operationInProgress }: {
  item: CoachSubscription
  token: string | null
  preview: boolean
  onAssigned: (assignment: ProgramAssignment) => void
  onRefresh: () => Promise<void>
  onBusyChange: (busy: boolean) => void
  operationInProgress: boolean
}) {
  const { t, i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa')
  const tr = (f: string, e: string) => fa ? f : e
  const [file, setFile] = useState<File | null>(null)
  const [uploaded, setUploaded] = useState<{ fileId: string; expectedRevision: number } | null>(null)
  const [stage, setStage] = useState<'upload' | 'assign' | null>(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState(false)
  const [conflict, setConflict] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const lock = useRef(false)
  const live = isLiveSubscription(item)
  const busy = stage !== null
  const blocked = operationInProgress && !busy
  const date = (value: string | null) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'

  const select = (next: File | null) => {
    if (lock.current || blocked) return
    setUploaded(null); setFile(null); setFeedback(''); setError(false); setConflict(false)
    if (!next) return
    if (!next.size || next.size > MAX_PROGRAM_BYTES) {
      setError(true); setFeedback(tr('فایل باید غیرخالی و حداکثر ۲۰ مگابایت باشد.', 'Choose a non-empty file up to 20 MiB.'))
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    setFile(next)
  }

  const deliver = async () => {
    if (!file || lock.current || blocked || !live || conflict || (!token && !preview)) return
    lock.current = true
    onBusyChange(true)
    setFeedback(''); setError(false)
    let pending = uploaded
    try {
      if (!pending) {
        setStage('upload')
        const expectedRevision = item.program_revision
        const result = preview ? { file_id: 'preview-file' } : await subscriptionFilesService.uploadProgram(token!, item.subscription_id, file)
        pending = { fileId: result.file_id, expectedRevision }
        setUploaded(pending)
      }
      setStage('assign')
      const result = preview ? {
        subscription_id: item.subscription_id, file_id: pending.fileId, delivery_status: 'DELIVERED' as const,
        program_revision: pending.expectedRevision + 1, program_assigned_at: new Date().toISOString(),
      } : await subscriptionFilesService.assignProgram(token!, item.subscription_id, pending.fileId, pending.expectedRevision)
      onAssigned(result)
      setFile(null); setUploaded(null)
      if (inputRef.current) inputRef.current.value = ''
      setFeedback(tr('برنامه با موفقیت تحویل شد.', 'Program delivered successfully.'))
    } catch (cause) {
      setError(true)
      const code = cause instanceof ApiError ? cause.code : ''
      if (code === 'PROGRAM_REVISION_CONFLICT') {
        setConflict(true)
        setFeedback(tr('نسخه برنامه تغییر کرده است. وضعیت اشتراک را تازه‌سازی کنید و دوباره فایل را انتخاب کنید.', 'The program revision changed. Refresh the subscription and choose a file again.'))
      } else if (cause instanceof ApiError && cause.status === 429) setFeedback(tr('سرور در حال پردازش فایل‌های دیگر است؛ دوباره تلاش کنید.', 'The upload service is busy. Please retry.'))
      else if (code === 'SUBSCRIPTION_NOT_ACTIVE') setFeedback(tr('این اشتراک دیگر فعال نیست.', 'This subscription is no longer active.'))
      else if (cause instanceof ApiError && cause.status === 415) setFeedback(tr('فرمت یا محتوای فایل پشتیبانی نمی‌شود.', 'The file format or contents are unsupported.'))
      else setFeedback(getUserErrorMessage(cause, t, 'errors.action'))
    } finally { setStage(null); lock.current = false; onBusyChange(false) }
  }

  return <div className="cw-delivery-layout">
    <section className="cw-card space-y-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{tr('تحویل برنامه اختصاصی', 'Deliver personal program')}</h2><p className="mt-1 text-sm text-fg-muted">{tr('فایل به همین اشتراک متصل می‌شود، نه به کل پلن.', 'The file is linked to this subscription, not the entire plan.')}</p></div><span className="rounded-full bg-success-surface px-3 py-1 text-xs font-bold text-success-fg">{tr('خصوصی', 'Private')}</span></div>
      <div className="grid grid-cols-2 gap-3 text-xs font-bold">
        <div className={`rounded-xl border p-3 ${stage === 'upload' || uploaded ? 'border-brand bg-success-surface text-success-fg' : 'border-border-default text-fg-muted'}`}>{tr('۱. بارگذاری فایل', '1. Upload file')} {uploaded && '✓'}</div>
        <div className={`rounded-xl border p-3 ${stage === 'assign' ? 'border-brand bg-success-surface text-success-fg' : 'border-border-default text-fg-muted'}`}>{tr('۲. اتصال و تحویل', '2. Assign & deliver')}</div>
      </div>
      <label className={`cw-upload-zone cw-program-picker relative ${!live || busy || blocked || conflict ? 'is-disabled' : ''}`}>
        <span className="cw-program-picker-icon"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4" /></svg></span>
        <b className="max-w-full break-all">{file?.name ?? tr('فایل برنامه را انتخاب کنید', 'Choose your program file')}</b>
        <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MiB` : tr('PDF, DOCX, XLSX, PNG, JPG, TXT · حداکثر ۲۰ مگابایت', 'PDF, DOCX, XLSX, PNG, JPG, TXT · Up to 20 MiB')}</span>
        <span className="cw-program-picker-cta">{file ? tr('تغییر فایل', 'Change file') : tr('انتخاب فایل', 'Choose file')}</span>
        <input ref={inputRef} className="sr-only" type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt" disabled={!live || busy || blocked || conflict} onChange={event => select(event.target.files?.[0] ?? null)} />
      </label>
      {uploaded && !busy && <p className="text-xs text-success-fg">{tr('فایل بارگذاری شده است؛ برای تلاش مجدد فقط مرحله تحویل انجام می‌شود.', 'File uploaded; retry will only repeat the assignment.')}</p>}
      {feedback && <p role={error ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm ${error ? 'bg-danger-surface text-danger-fg' : 'bg-success-surface text-success-fg'}`}>{feedback}</p>}
      {conflict && <LoadingButton className="cw-btn cw-btn-secondary" onAction={async () => {
        try {
          await onRefresh()
          setUploaded(null); setFile(null); setConflict(false); setFeedback(''); setError(false)
          if (inputRef.current) inputRef.current.value = ''
        } catch (cause) { setFeedback(getUserErrorMessage(cause, t, 'errors.action')) }
      }}>{tr('تازه‌سازی اطلاعات اشتراک', 'Refresh subscription')}</LoadingButton>}
      {!live && <p className="text-sm text-warning-fg">{tr('فقط برای اشتراک فعال امکان تحویل برنامه وجود دارد.', 'Only active subscriptions can receive programs.')}</p>}
      <LoadingButton className="cw-btn cw-btn-primary w-full" onAction={deliver} loading={busy} disabled={!file || !live || blocked || conflict}
        loadingLabel={stage === 'assign' ? tr('در حال تحویل', 'Delivering') : tr('در حال بارگذاری', 'Uploading')}>
        {uploaded ? tr('تلاش مجدد برای تحویل', 'Retry delivery') : item.delivery_status === 'DELIVERED' ? tr('تحویل نسخه جدید', 'Deliver new revision') : tr('بارگذاری و تحویل برنامه', 'Upload & deliver')}
      </LoadingButton>
    </section>
    <section className="cw-card cw-subscription-summary">
      <span className="cw-large-avatar">{item.athlete_display_name?.slice(0, 1) || '?'}</span>
      <small>{tr('برنامه برای', 'Program for')}</small><h2>{item.athlete_display_name}</h2><p>{item.plan_title} · <bdi>#{item.subscription_id}</bdi></p>
      <span className={`cw-badge ${item.delivery_status === 'DELIVERED' ? 'cw-success' : 'cw-warning'}`}>{item.delivery_status === 'DELIVERED' ? tr('تحویل داده شده', 'Delivered') : tr('در انتظار برنامه', 'Awaiting program')}</span>
      <div className="cw-meta"><span><small>{tr('نسخه فعلی', 'Current revision')}</small><b>{item.program_revision || '—'}</b></span><span><small>{tr('تاریخ تحویل', 'Delivered on')}</small><b>{date(item.program_assigned_at)}</b></span><span><small>{tr('پایان اشتراک', 'Subscription ends')}</small><b>{date(item.ends_at)}</b></span></div>
    </section>
  </div>
}
