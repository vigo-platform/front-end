import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import type { PrivateDownload } from '../services/subscription-files.service'

export default function PrivateFileAction({ label, request, preview = false }: {
  label: string
  request: () => Promise<PrivateDownload>
  preview?: boolean
}) {
  const { t, i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa')
  const tr = (f: string, e: string) => fa ? f : e
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [link, setLink] = useState<PrivateDownload | null>(null)
  const open = async () => {
    setMessage('')
    setLink(null)
    setIsError(false)
    if (preview) { setMessage(tr('در نسخه نمایشی فایل واقعی وجود ندارد.', 'No real file in preview.')); return }
    try {
      const result = await request()
      setLink(result)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : ''
      if (code === 'PROGRAM_SOURCE_NOT_FILE') setMessage(tr('برنامهٔ فعلی درون برنامه ارائه می‌شود و فایل ندارد؛ آن را از بخش برنامه ببینید.', 'This program is delivered in the app and has no file; open it from the program section.'))
      else if (code === 'PROGRAM_NOT_ASSIGNED') setMessage(tr('مربی هنوز برنامه‌ای تحویل نداده است.', 'Your coach has not delivered a program yet.'))
      else if (code === 'PLAN_FILE_MISSING') setMessage(tr('سندی برای این پلن ثبت نشده است.', 'No document is attached to this plan.'))
      else {
        setIsError(true)
        setMessage(code === 'SUBSCRIPTION_NOT_ACTIVE' ? tr('اشتراک شما دیگر فعال نیست.', 'Your subscription is no longer active.') : getUserErrorMessage(error, t, 'errors.action'))
      }
    }
  }
  return <div className="min-w-0 space-y-2">
    <LoadingButton onAction={open} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg hover:bg-surface-muted">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" /></svg>
      {label}
    </LoadingButton>
    {message && <p role={isError ? 'alert' : 'status'} className={`max-w-64 text-xs leading-5 ${isError ? 'text-danger-fg' : 'text-fg-secondary'}`}>{message}</p>}
    {link && <div className="space-y-1">
      <a href={link.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={event => {
        if (Date.parse(link.expires_at) <= Date.now()) {
          event.preventDefault()
          setLink(null)
          setMessage(tr('لینک منقضی شد؛ دوباره دریافت کنید.', 'Link expired. Request a new one.'))
        } else {
          // Keep the capability in memory only, and allow a fresh request after use.
          setTimeout(() => setLink(null), 0)
        }
      }} className="inline-flex rounded-lg bg-brand px-3 py-2 text-xs font-bold text-on-brand">{tr('باز کردن فایل', 'Open file')} ↗</a>
      <p className="text-[11px] text-fg-muted">{tr('لینک موقت و خصوصی', 'Temporary private link')}</p>
    </div>}
  </div>
}
