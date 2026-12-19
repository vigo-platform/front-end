import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import Spinner from './Spinner'

interface LoadingButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean
  children?: ReactNode
  spinnerClassName?: string
  loadingLabel?: string
  /** For standalone click actions; forms and grouped mutations use controlled loading. */
  onAction?: () => Promise<unknown>
}

function LoadingButton({
  loading = false,
  disabled,
  children,
  className = '',
  spinnerClassName = '',
  loadingLabel,
  onAction,
  onClick,
  ...props
}: LoadingButtonProps) {
  const inFlight = useRef(false)
  const [actionPending, setActionPending] = useState(false)
  const busy = loading || actionPending

  async function runAction() {
    if (!onAction || disabled || loading || inFlight.current) return
    inFlight.current = true
    setActionPending(true)
    try { await onAction() } finally {
      inFlight.current = false
      setActionPending(false)
    }
  }

  return (
    <button
      type="button"
      {...props}
      onClick={onAction ? () => void runAction() : onClick}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`vigo-loading-button ${className}`.trim()}
    >
      <span className="vigo-button-label">{children}</span>
      {busy && <>
        <span className="vigo-button-indicator" aria-hidden="true">
          <Spinner size="sm" decorative inheritColor className={spinnerClassName} />
          {loadingLabel && <span className="vigo-button-indicator-label">{loadingLabel}</span>}
        </span>
        <span className="vigo-button-rail" aria-hidden="true" />
      </>}
    </button>
  )
}

export default LoadingButton
