import PlanIcon from './plans/PlanIcon'

/** Identical compact document shortcut in subscriptions and athlete rows. */
export default function RecordActionButton({ label, tooltip = label, disabled, onClick }: {
  label: string; tooltip?: string; disabled?: boolean; onClick: () => void
}) {
  return <button type="button" className="vg-sub-action is-primary" aria-label={label} data-tooltip={tooltip} disabled={disabled} onClick={onClick}><PlanIcon name="details" size={19}/></button>
}
