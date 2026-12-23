import { coachDisplayStatus } from '../utils/subscription-access'
import CoachStatus from './CoachStatus'
import SharedGuide from './SharedGuide'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import { coachService } from '../services/coach.service'
import type { CoachProfile, CoachSubscription, ManagedCoachPlan } from '../types/coach.types'
import { isPersianLanguage } from '../../../shared/utils/language'

export default function CoachFileHub({ initialPlanId, items, plans, profile, token, preview, previewSharedFiles, onSharedFileChange, onSelect, onProfileChange }: {
  initialPlanId: number
  items: CoachSubscription[]
  plans: ManagedCoachPlan[]
  profile: CoachProfile | null
  token: string | null
  preview: boolean
  previewSharedFiles: Record<number, boolean>
  onSharedFileChange: (planId: number, attached: boolean) => void
  onSelect: (id: number) => void
  onProfileChange: (profile: CoachProfile) => void
}) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => fa ? f : e
  const [planId, setPlanId] = useState(initialPlanId)
  const [busy, setBusy] = useState(false)
  const [imageId, setImageId] = useState('')
  const [imageFeedback, setImageFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const plan = planId ? plans.find(p => p.planId === planId) : plans[0]
  const validUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())
  const certificates = (profile?.certifications ?? []).filter(c => c.fileId)
  return <div className="space-y-5">
    <section className="cw-card vg-stack">
      <div><h2>{tr('راهنمای مشترک پلن‌ها','Shared plan guides')}</h2><p>{tr('فایل عمومی هر پلن را اینجا مدیریت کنید؛ تغییر آن برای همه مشترکان فعال همان پلن اعمال می‌شود.','Manage each plan’s common guide here. Changes affect all active subscribers to that plan.')}</p></div>
      {plan ? <>
        <label className="cw-field"><span>{tr('انتخاب پلن برای مدیریت راهنما','Select plan to manage its guide')}</span><select disabled={busy} value={plan.planId} onChange={e=>setPlanId(Number(e.target.value))}>{plans.map(p=><option key={p.planId} value={p.planId}>{p.title}</option>)}</select></label>
        <SharedGuide key={plan.planId} token={token ?? ''} preview={preview} planId={plan.planId} attached={previewSharedFiles[plan.planId] ?? false} onBusy={setBusy} onChange={attached=>onSharedFileChange(plan.planId,attached)}/>
      </> : <p>{planId?tr('پلن پیدا نشد.','Plan not found.'):tr('ابتدا یک پلن ایجاد کنید.','Create a plan first.')}</p>}
    </section>
    <section className="cw-card space-y-4">
      <h2 className="text-xl font-bold">{tr('دسترسی به برنامه‌های اختصاصی ورزشکاران', 'Athlete-specific programs')}</h2>
      <p className="text-sm text-fg-muted">{tr('برای ارسال برنامه تمرینی، تغذیه یا مکمل یک ورزشکار، به صفحه برنامه اختصاصی همان اشتراک بروید.', 'To send a training, nutrition or supplement file to an athlete, open that subscription’s personal program.')}</p>
      {!items.length && <p className="rounded-xl border border-dashed border-border-default p-6 text-center text-sm text-fg-muted">{tr('اشتراک فعالی وجود ندارد.', 'No active subscriptions.')}</p>}
      {items.map(item => <article key={item.subscription_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default p-4">
        <div className="min-w-0"><b className="block break-words">{item.athlete_display_name}</b><p className="mt-1 text-xs text-fg-muted">{item.plan_title} · #{item.subscription_id}</p></div>
        <div className="flex flex-wrap items-center gap-2"><CoachStatus status={coachDisplayStatus(item)} fa={fa}/>{item.program_revision>0&&<small className="text-fg-muted">{tr('نسخه ', 'Revision ')}{item.program_revision.toLocaleString(fa?'fa-IR':'en-US')}</small>}
          <button type="button" className="cw-btn cw-btn-secondary" disabled={busy} onClick={() => onSelect(item.subscription_id)}>{tr('مشاهده برنامه اختصاصی', 'Open personal program')}</button>
        </div>
      </article>)}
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
