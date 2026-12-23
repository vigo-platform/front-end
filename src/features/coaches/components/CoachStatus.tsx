import { programLabel } from '../utils/program'
import { coachStatusTone } from '../utils/subscription-access'

export default function CoachStatus({ status, fa, label }: { status:string; fa:boolean; label?:string }) {
  return <span className="vg-status vg-workflow-status" data-status-tone={coachStatusTone(status)}>{label??programLabel(status,fa)}</span>
}
