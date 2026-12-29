import type { SubscriptionEndReason } from '../../../shared/utils/subscription-end'
import { useTranslation } from 'react-i18next'
import { programLabel } from '../utils/program'
import { coachStatusTone } from '../utils/subscription-access'

export default function CoachStatus({ status, label, endReason }: { status:string; label?:string; endReason?:SubscriptionEndReason | null }) {
  const { t } = useTranslation()
  return <span className="vg-status vg-workflow-status" data-status-tone={coachStatusTone(status)}>{label ?? (status === 'EXPIRED' && endReason === 'COACH_ENDED' ? t('coachUi.subscriptions.coachEnded') : programLabel(status,t))}</span>
}
