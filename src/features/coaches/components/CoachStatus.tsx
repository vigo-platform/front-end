import { useTranslation } from 'react-i18next'
import { programLabel } from '../utils/program'
import { coachStatusTone } from '../utils/subscription-access'

export default function CoachStatus({ status, label }: { status:string; label?:string }) {
  const { t } = useTranslation()
  return <span className="vg-status vg-workflow-status" data-status-tone={coachStatusTone(status)}>{label??programLabel(status,t)}</span>
}
