import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import type { PrivateDownload } from '../services/subscription-files.service'

export default function PrivateFileAction({ label, request, preview = false, descriptionId }: {
  label: string
  request: () => Promise<PrivateDownload>
  preview?: boolean
  descriptionId?: string
}) {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [link, setLink] = useState<PrivateDownload | null>(null)
  const open = async () => {
    setMessage('')
    setLink(null)
    setIsError(false)
    if (preview) { setMessage(t('privateFile.previewNoFile')); return }
    try {
      const result = await request()
      setLink(result)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : ''
      if (code === 'PROGRAM_NOT_ASSIGNED') setMessage(t('privateFile.noProgram'))
      else if (code === 'PLAN_FILE_MISSING') setMessage(t('privateFile.missingDocument'))
      else {
        setIsError(true)
        setMessage(code === 'SUBSCRIPTION_NOT_ACTIVE' ? t('privateFile.inactive') : getUserErrorMessage(error, t, 'errors.action'))
      }
    }
  }
  return <div className="min-w-0 space-y-2">
    <LoadingButton onAction={open} aria-describedby={descriptionId} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg hover:bg-surface-muted">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" /></svg>
      {label}
    </LoadingButton>
    {message && <p role={isError ? 'alert' : 'status'} className={`max-w-64 text-xs leading-5 ${isError ? 'text-danger-fg' : 'text-fg-secondary'}`}>{message}</p>}
    {link && <div className="space-y-1">
      <a aria-describedby={descriptionId} href={link.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={event => {
        if (Date.parse(link.expires_at) <= Date.now()) {
          event.preventDefault()
          setLink(null)
          setMessage(t('privateFile.expired'))
        } else {
          // Keep the capability in memory only, and allow a fresh request after use.
          setTimeout(() => setLink(null), 0)
        }
      }} className="inline-flex rounded-lg bg-brand px-3 py-2 text-xs font-bold text-on-brand">{t('privateFile.openFile')} ↗</a>
      <p className="text-[11px] text-fg-muted">{t('privateFile.privateLink')}</p>
    </div>}
  </div>
}
