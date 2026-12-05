import Button from '../ui/Button'
import Skeleton from './Skeleton'

interface SectionStateProps {
  kind: 'loading' | 'empty' | 'error'
  title: string
  description?: string
  retryLabel?: string
  onRetry?: () => void
}

/** Localized, service-independent feedback for an individual section. */
export default function SectionState({ kind, title, description, retryLabel, onRetry }: SectionStateProps) {
  const isError = kind === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-busy={kind === 'loading' || undefined}
      className={'rounded-xl border p-4 text-start ' + (isError ? 'border-danger-border bg-danger-surface text-danger-fg' : 'border-border-default bg-surface-subtle text-fg')}
    >
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="mt-2 text-sm leading-relaxed">{description}</p>}
      {kind === 'loading' && <div className="mt-4 space-y-3"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>}
      {onRetry && retryLabel && <Button type="button" variant="outline" size="lg" className="mt-3" onClick={onRetry}>{retryLabel}</Button>}
    </div>
  )
}
