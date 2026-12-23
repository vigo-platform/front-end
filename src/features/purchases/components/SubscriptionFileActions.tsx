import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context/auth-context'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import { programLabel } from '../../coaches/utils/program'
import type { Subscription } from '../types/purchase.types'
import { isCurrentSubscription, phaseDescription, publishedProgramServices, subscriptionPath, subscriptionPhase } from '../utils/subscription-workflow'

type FileAccess = Pick<Subscription,'status'|'planId'|'subscriptionId'|'endsAt'> & Partial<Subscription>
const serviceLabel = (service: string, fa: boolean) => service === 'WORKOUT' ? (fa ? 'برنامه تمرینی' : 'Workout program') : service === 'NUTRITION' ? (fa ? 'برنامه تغذیه' : 'Nutrition program') : service === 'SUPPLEMENT' ? (fa ? 'برنامه مکمل' : 'Supplement program') : programLabel(service, fa)

export default function SubscriptionFileActions({ subscription: sub, detailed = false, showAssessment = true }: { subscription: FileAccess; detailed?: boolean; showAssessment?: boolean }) {
  const { accessToken, isPreview } = useAuth()
  const { i18n } = useTranslation()
  const fa = i18n.dir() === 'rtl'
  const tr = (f: string, e: string) => fa ? f : e
  const phase = subscriptionPhase(sub)
  const current = isCurrentSubscription(phase)
  const services = publishedProgramServices(sub)
  const shared = current && !!sub.sharedFileAvailable
  const requiredServices = [...new Set([...(sub.requiredServices ?? []), ...services.map(service => service ?? 'PROGRAM')])]
  const assessment = phase === 'assessment' && showAssessment && !isPreview
  if (!accessToken && !isPreview) return null
  const download = (service?: string) => <PrivateFileAction label={detailed ? tr('دریافت فایل', 'Get file') : serviceLabel(service ?? 'PROGRAM', fa)} preview={isPreview}
    request={() => subscriptionFilesService.getProgramDownload(accessToken!, sub.subscriptionId, service)} />
  const sharedDownload = <PrivateFileAction label={detailed ? tr('دریافت سند', 'Get document') : tr('فایل مشترک پلن', 'Shared guide')} preview={isPreview}
    request={() => subscriptionFilesService.getPlanDownload(accessToken!, sub.planId)} />
  const assessmentLink = assessment && <Link to={subscriptionPath(sub.subscriptionId) + '/assessment'} className="inline-flex rounded-xl bg-brand px-4 py-3 text-xs font-bold text-on-brand">{tr('تکمیل ارزیابی', 'Complete assessment')}</Link>
  if (detailed) return <div className="space-y-4">
    {!services.length && <div className="rounded-2xl bg-surface-muted p-4 text-sm leading-6 text-fg-secondary">{phaseDescription(phase, fa)} {assessmentLink}</div>}
    <div className="grid gap-3 sm:grid-cols-2">
      {requiredServices.map(service => {
        const available = services.includes(service) || (service === 'PROGRAM' && services.includes(undefined))
        return <article key={service} className="flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-border-default bg-surface-subtle p-4">
          <div className="flex w-full items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-muted text-fg-secondary"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H5v20h14V7ZM14 2v5h5M8 13h8M8 17h6"/></svg></span><div className="min-w-0 flex-1"><h3 className="font-bold text-fg">{serviceLabel(service, fa)}</h3><span className={available ? 'text-xs text-success-fg' : 'text-xs text-fg-muted'}>{available ? tr('منتشر شده', 'Published') : !current ? tr('دسترسی غیرفعال', 'Access unavailable') : tr('هنوز منتشر نشده', 'Not published yet')}</span></div></div>
          {available && download(service === 'PROGRAM' && services.includes(undefined) ? undefined : service)}
        </article>
      })}
    </div>
    {shared && <article className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-default p-4"><div><h3 className="font-bold text-fg">{tr('فایل مشترک پلن', 'Shared guide')}</h3><p className="mt-1 text-xs text-fg-muted">{tr('سند عمومی این پلن، جدا از برنامه اختصاصی شما', 'Plan-wide document, separate from your individual program')}</p></div>{sharedDownload}</article>}
  </div>
  return <div className="flex flex-wrap items-center gap-2">
    {assessmentLink}
    {!services.length && !assessment && <span className="text-xs leading-5 text-fg-muted">{phaseDescription(phase, fa)}</span>}
    {services.map(service => <div key={service ?? 'single'}>{download(service)}</div>)}
    {shared && sharedDownload}
  </div>
}
