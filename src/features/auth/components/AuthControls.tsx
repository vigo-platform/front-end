import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { Input } from '../../../shared/components/ui'
import { Icon } from '../../athlete-management/ui'
import SegmentedCodeInput from '../../../shared/components/forms/SegmentedCodeInput'

export function AuthButton({ loading = false, loadingLabel, children, className = '', variant = 'primary', disabled, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingLabel?: string; variant?: 'primary' | 'outline' | 'ghost' }) {
  const { t } = useTranslation()
  return (
    <LoadingButton {...props} disabled={disabled} loading={loading} loadingLabel={loadingLabel ?? t('auth.working')}
      className={`auth-action auth-action--${variant} ${loading ? 'auth-action--busy' : ''} ${className}`}>
      {children}
    </LoadingButton>
  )
}

export function AuthInput({ className = '', labelClassName = '', ...props }: ComponentProps<typeof Input>) {
  return <Input {...props} className={`auth-input ${className}`} labelClassName={`auth-label ${labelClassName}`} />
}

export function AuthHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="auth-heading">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {children}
    </div>
  )
}

export function AuthProgress({ steps, active }: { steps: string[]; active: number }) {
  return (
    <ol className="auth-progress">
      {steps.map((step, index) => (
        <li key={step} data-state={index === active ? 'current' : index < active ? 'done' : 'upcoming'}
          aria-current={index === active ? 'step' : undefined}>
          <span className="auth-progress__bar" aria-hidden="true" />
          <span>{index < active && <Icon name="check" size={13} />}{step}</span>
        </li>
      ))}
    </ol>
  )
}

export function AuthIdentity({ identifier, onEdit, disabled }: { identifier: string; onEdit?: () => void; disabled?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="auth-identity">
      <span className="auth-identity__icon"><Icon name="user" size={17} /></span>
      <bdi dir="ltr">{identifier}</bdi>
      {onEdit && <button type="button" disabled={disabled} onClick={onEdit} className="auth-text-button">{t('auth.edit')}</button>}
    </div>
  )
}

export function AuthError({ message }: { message?: string | null }) {
  return message ? <p className="auth-error" role="alert">{message}</p> : null
}

export function AuthCodeInput(props: Omit<ComponentProps<typeof SegmentedCodeInput>, 'label' | 'hint' | 'alphanumeric' | 'length'>) {
  const { t } = useTranslation()
  return <SegmentedCodeInput {...props} label={t('ui.Verification code')} hint={t('auth.codeHint')} />
}

export function AuthBack({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children?: ReactNode }) {
  const { t } = useTranslation()
  return <button type="button" onClick={onClick} disabled={disabled} className="auth-back-step">
    <Icon name="arrow" size={16} className="ltr:rotate-180" />{children ?? t('ui.Back')}
  </button>
}
