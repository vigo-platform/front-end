import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import { coachService } from '../services/coach.service'
import type { CoachProfile, CoachSubscription, ManagedCoachPlan } from '../types/coach.types'

export default function CoachFileHub({ items, plans, profile, token, preview, onSelect, onProfileChange }: {
  items: CoachSubscription[]
  plans: ManagedCoachPlan[]
  profile: CoachProfile | null
  token: string | null
  preview: boolean
  onSelect: (id: number) => void
  onProfileChange: (profile: CoachProfile) => void
}) {
  const { t, i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa')
  const tr = (f: string, e: string) => fa ? f : e
  const [planId, setPlanId] = useState<number | null>(null)
  const [fileId, setFileId] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [imageId, setImageId] = useState('')
  const [imageFeedback, setImageFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const plan = plans.find(p => p.planId === planId) ?? plans[0]
  const validUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())
  const validId = validUuid(fileId)
  const certificates = (profile?.certifications ?? []).filter(c => c.fileId)
  return <div className="space-y-5">
    <section className="cw-card space-y-4">
      <h2 className="text-xl font-bold">{tr('برنامه‌های اختصاصی شاگردان', 'Athlete program files')}</h2>
      <p className="text-sm text-fg-muted">{tr('فایل‌های برنامه را برای اشتراک خریداری‌شده بارگذاری یا جایگزین کنید.', 'Upload or replace a program for a purchased subscription.')}</p>
      {!items.length && <p className="rounded-xl border border-dashed border-border-default p-6 text-center text-sm text-fg-muted">{tr('اشتراک فعالی وجود ندارد.', 'No active subscriptions.')}</p>}
      {items.map(item => <article key={item.subscription_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default p-4">
        <div className="min-w-0"><b className="block break-words">{item.athlete_display_name}</b><p className="mt-1 text-xs text-fg-muted">{item.plan_title} · #{item.subscription_id}</p></div>
        <div className="flex flex-wrap items-center gap-2"><span className={`cw-badge ${item.delivery_status === 'DELIVERED' ? 'cw-success' : 'cw-warning'}`}>{item.delivery_status === 'DELIVERED' ? tr('نسخه ', 'Revision ') + item.program_revision : tr('در انتظار برنامه', 'Awaiting program')}</span>
          <button type="button" className="cw-btn cw-btn-primary" onClick={() => onSelect(item.subscription_id)}>{item.delivery_status === 'DELIVERED' ? tr('نسخه جدید', 'New revision') : tr('تحویل برنامه', 'Deliver program')}</button>
        </div>
      </article>)}
    </section>
    <section className="cw-card space-y-4">
      <h2 className="text-xl font-bold">{tr('اسناد مشترک پلن‌ها', 'Shared plan documents')}</h2>
      <p className="text-sm text-fg-muted">{tr('در صورت داشتن شناسه یک فایل خصوصی موجود، آن را به پلن متصل کنید. این سند با برنامه اختصاصی هر شاگرد متفاوت است.', 'Attach an existing private file by ID. This is separate from individual athlete programs.')}</p>
      {plan ? <>
        <label className="cw-field"><span>{tr('پلن', 'Plan')}</span><select disabled={busy} value={plan.planId} onChange={e => { setPlanId(Number(e.target.value)); setFileId(''); setFeedback(null) }}>{plans.map(p => <option key={p.planId} value={p.planId}>{p.title}</option>)}</select></label>
        <label className="cw-field"><span>{tr('شناسه فایل خصوصی', 'Private file ID')}</span><input dir="ltr" disabled={busy} value={fileId} onChange={e => setFileId(e.target.value)} placeholder="UUID"/></label>
        <div className="flex flex-wrap items-start gap-3">
          <LoadingButton className="cw-btn cw-btn-primary" disabled={!validId || !token || preview} loading={busy} onAction={async () => {
            if (!token || preview) return
            setBusy(true); setFeedback(null)
            try { await subscriptionFilesService.attachPlanFile(token, plan.planId, fileId.trim()); setFileId(''); setFeedback({ text: tr('سند به پلن متصل شد.', 'Document attached.'), error: false }) }
            catch (e) { setFeedback({ text: getUserErrorMessage(e, t, 'errors.action'), error: true }) }
            finally { setBusy(false) }
          }}>{tr('اتصال سند', 'Attach document')}</LoadingButton>
          {token && <PrivateFileAction key={plan.planId} label={tr('دریافت سند فعلی', 'Get current document')} request={() => subscriptionFilesService.getPlanDownload(token, plan.planId)} preview={preview}/>}
        </div>
        {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-sm text-danger-fg' : 'text-sm text-success-fg'}>{feedback.text}</p>}
      </> : <p className="text-sm text-fg-muted">{tr('ابتدا یک پلن ایجاد کنید.', 'Create a plan first.')}</p>}
    </section>
    <details className="cw-card">
      <summary className="cursor-pointer font-bold">{tr('اتصال تصویر پروفایل موجود', 'Link existing profile image')}</summary>
      <p className="my-3 text-sm text-fg-muted">{tr('اگر از قبل شناسه یک تصویر عمومی متعلق به خودتان را دارید، می‌توانید آن را به پروفایل متصل کنید. برای بارگذاری تصویر جدید از بخش پروفایل استفاده کنید.', 'If you already own a public image file, link it by ID. Upload new images from your profile.')}</p>
      <label className="cw-field"><span>{tr('شناسه فایل تصویر عمومی', 'Public image file ID')}</span><input dir="ltr" value={imageId} onChange={event => setImageId(event.target.value)} placeholder="UUID"/></label>
      <LoadingButton className="cw-btn cw-btn-secondary mt-3" disabled={!validUuid(imageId) || !token || preview} onAction={async () => {
        if (!token || preview) return
        setImageFeedback(null)
        try {
          await coachService.linkMyProfileImage(token, imageId.trim())
          setImageId('')
          setImageFeedback({ error: false, text: tr('تصویر به پروفایل متصل شد.', 'Profile image linked.') })
          try { onProfileChange(await coachService.getMyProfile(token)) } catch { /* The assignment already succeeded. */ }
        } catch (error) { setImageFeedback({ error: true, text: getUserErrorMessage(error, t, 'errors.action') }) }
      }}>{tr('اتصال تصویر', 'Link image')}</LoadingButton>
      {imageFeedback && <p role={imageFeedback.error ? 'alert' : 'status'} className={`mt-3 text-sm ${imageFeedback.error ? 'text-danger-fg' : 'text-success-fg'}`}>{imageFeedback.text}</p>}
    </details>
    {!!certificates.length && token && <section className="cw-card space-y-3"><h2 className="text-xl font-bold">{tr('مدارک مربی', 'Coach certificates')}</h2>
      {certificates.map(c => <div key={c.fileId} className="flex flex-wrap items-start justify-between gap-3 border-b border-border-default py-3 last:border-0"><b>{c.title}</b><PrivateFileAction label={tr('دریافت مدرک', 'Get certificate')} preview={preview} request={() => subscriptionFilesService.getCertificateDownload(token, c.fileId!)}/></div>)}
    </section>}
  </div>
}
