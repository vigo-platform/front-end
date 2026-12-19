import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import PrivateFileAction from '../../storage/components/PrivateFileAction'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import type { Subscription } from '../types/purchase.types'

export default function SubscriptionFileActions({ subscription }: { subscription: Subscription }) {
  const { accessToken, isPreview } = useAuth()
  const { i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa')
  if (!accessToken || subscription.status !== 'ACTIVE') return null
  return <div className="flex flex-wrap items-start gap-2">
    <PrivateFileAction label={fa ? 'دریافت برنامه اختصاصی' : 'Get personal program'} preview={isPreview}
      request={() => subscriptionFilesService.getProgramDownload(accessToken, subscription.subscriptionId)} />
    <PrivateFileAction label={fa ? 'سند پلن' : 'Plan document'} preview={isPreview}
      request={() => subscriptionFilesService.getPlanDownload(accessToken, subscription.planId)} />
  </div>
}
