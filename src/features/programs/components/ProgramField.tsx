import type { ReactNode } from 'react'
import { issueText } from '../utils/program-draft'

export function ProgramField({ label, hint, issue, children, className = '' }: {
  label: string
  hint?: string
  issue?: string
  children: ReactNode
  className?: string
}) {
  return <label className={`block min-w-0 space-y-1 ${className}`}>
    <span className="block text-[11px] font-bold text-fg-secondary">{label}</span>
    {children}
    {issue && <span role="alert" className="block text-[11px] leading-4 text-danger-fg">{issueText(issue, false)}</span>}
    {!issue && hint && <span className="block text-[11px] leading-4 text-fg-muted">{hint}</span>}
  </label>
}
