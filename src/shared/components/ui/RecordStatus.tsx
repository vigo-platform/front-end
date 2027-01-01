import './record-status.css'

const icons = {
  check: 'm5 12 4 4L19 6',
  clock: 'M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  link: 'M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-5.7-5.7l-2 2M14 11a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 5.7 5.7l2-2',
  user: 'M20 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  calendar: 'M5 5h14v15H5zM5 10h14M8 3v4M16 3v4',
  finish: 'M5 21V4m0 1c5-5 9 5 14 0v11c-5 5-9-5-14 0',
  file: 'M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5',
  card: 'M4 6h16v12H4zM4 10h16M7 15h4',
  close: 'M7 7l10 10M17 7 7 17',
  active: 'M5 12h4l2-5 3 10 2-5h3',
} as const

export type RecordStatusIcon = keyof typeof icons
const toneIcons: Record<string, RecordStatusIcon> = {
  delivered: 'check', pending: 'clock', assessment: 'file', draft: 'file',
  ready: 'check', active: 'active', scheduled: 'calendar', payment: 'card',
  danger: 'close', neutral: 'clock',
}

/** Compact, non-interactive status for a table row. The visible label is
 * always retained; color and the icon supplement rather than replace it. */
export default function RecordStatus({ label, tone, icon, secondary = false }: {
  label: string; tone: string; icon?: RecordStatusIcon; secondary?: boolean
}) {
  return <span className="vg-record-status" data-variant={secondary ? 'secondary' : 'primary'} data-status-tone={tone}>
    <span className="vg-record-status-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"><path d={icons[icon ?? toneIcons[tone] ?? 'clock']}/></svg>
    </span>
    <span className="vg-record-status-label">{label}</span>
  </span>
}
