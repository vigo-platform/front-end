import type { SubscriptionEndReason } from '../../../shared/utils/subscription-end'
import { useTranslation } from 'react-i18next'
import { programLabel } from '../utils/program'
import RecordStatus from '../../../shared/components/ui/RecordStatus'
import { coachStatusTone } from '../utils/subscription-access'

export default function CoachStatus({ status, label, endReason, appearance }: { status:string; label?:string; endReason?:SubscriptionEndReason | null; appearance?: 'record' | 'secondary' }) {
  const { t } = useTranslation()
  const text = label ?? (status === 'EXPIRED' && endReason === 'COACH_ENDED' ? t('coachUi.subscriptions.coachEnded') : programLabel(status,t))
  const tone = coachStatusTone(status)
  if (appearance) return <RecordStatus label={text} tone={tone} icon={status === 'EXPIRED' ? 'finish' : undefined} secondary={appearance === 'secondary'}/>
  return <span className="vg-status vg-workflow-status" data-status-tone={tone}>{text}</span>
}
