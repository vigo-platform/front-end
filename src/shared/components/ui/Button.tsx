import type { ButtonHTMLAttributes } from 'react'
import LoadingButton from '../feedback/LoadingButton'

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  onAction?: () => Promise<unknown>
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'bg-surface-muted text-fg hover:bg-border-default',
  outline: 'border border-border-strong bg-surface text-fg hover:bg-surface-subtle',
  ghost: 'bg-transparent text-fg-secondary hover:bg-surface-muted hover:text-fg',
  danger: 'bg-danger-surface text-danger-fg hover:brightness-95',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 text-xs',
  md: 'min-h-10 px-4 text-sm',
  lg: 'min-h-12 px-5 text-sm',
}

function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <LoadingButton
      {...props}
      disabled={disabled}
      loading={loading}
      loadingSize={size === 'sm' ? 'compact' : size === 'lg' ? 'wide' : undefined}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold',
        'transition-[color,background-color,border-color,box-shadow,transform,filter] duration-150 ease-out',
        'active:scale-[0.98] active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring',
        'disabled:cursor-not-allowed disabled:opacity-60',
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].filter(Boolean).join(' ')}
    >
      {children}
    </LoadingButton>
  )
}

export default Button
