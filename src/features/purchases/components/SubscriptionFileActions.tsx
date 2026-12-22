import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context/auth-context'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import { programLabel } from '../../coaches/utils/program'
import type { Subscription } from '../types/purchase.types'

type FileAccess = Pick<Subscription,'status'|'planId'|'subscriptionId'|'endsAt'> & Partial<Subscription>
export default function SubscriptionFileActions({ subscription: sub }: { subscription: FileAccess }) {
  const { accessToken, isPreview } = useAuth()
  const { i18n } = useTranslation()
  const fa = i18n.dir() === 'rtl'
  const [now] = useState(Date.now)
  if (!accessToken || sub.status !== 'ACTIVE') return null
  const workflow = sub.workflowStatus
  if (!sub.endsAt || Date.parse(sub.endsAt) <= now || workflow === 'EXPIRED' || workflow === 'CANCELLED')
    return <small>{fa ? 'اشتراک پایان یافته' : 'Subscription ended'}</small>
  if (workflow === 'SCHEDULED' || (sub.startsAt && Date.parse(sub.startsAt) > now))
    return <small>{programLabel('SCHEDULED',fa)}</small>
  const required = workflow === 'WAITING_FOR_ASSESSMENT' || sub.assessmentStatus === 'REQUIRED'
  const services = sub.publishedServices?.length ? sub.publishedServices : sub.programRevision ? [undefined] : []
  return <div className="flex flex-wrap items-center gap-2">
    {required && !isPreview ? <Link to={`/athlete/subscriptions/${sub.subscriptionId}/assessment`} className="rounded-xl bg-brand px-4 py-3 text-xs font-bold text-on-brand">{fa ? 'تکمیل ارزیابی' : 'Complete assessment'}</Link>
      : !services.length && workflow && <span className="text-xs text-fg-muted">{programLabel(workflow, fa)}</span>}
    {services.map(service => <PrivateFileAction key={service ?? 'single'} label={programLabel(service ?? 'PROGRAM',fa)} preview={isPreview}
      request={() => subscriptionFilesService.getProgramDownload(accessToken, sub.subscriptionId, service)} />)}
    {sub.sharedFileAvailable && <PrivateFileAction label={fa ? 'فایل مشترک پلن' : 'Shared guide'} preview={isPreview}
      request={() => subscriptionFilesService.getPlanDownload(accessToken, sub.planId)} />}
  </div>
}
