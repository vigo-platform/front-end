import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { Input } from '../../../shared/components/ui'
import { Icon } from '../../athlete-management/ui'
import { passwordRequirements } from '../utils/password-policy'
import SegmentedCodeInput from '../../../shared/components/forms/SegmentedCodeInput'

export function AuthButton({ loading = false, loadingLabel, children, className = '', variant = 'primary', disabled, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingLabel?: string; variant?: 'primary' | 'outline' | 'ghost' }) {
  const { t } = useTranslation()
  return (
    <LoadingButton {...props} disabled={disabled} loading={loading} loadingLabel={loadingLabel ?? t('auth.working')}
      loadingSize={variant === 'primary' ? 'wide' : variant === 'ghost' ? 'compact' : 'regular'}
      className={`auth-action auth-action--${variant} ${loading ? 'auth-action--busy' : ''} ${className}`}>
      {children}
    </LoadingButton>
  )
}

export function AuthInput({ className = '', labelClassName = '', onInvalid, onInput, ...props }: ComponentProps<typeof Input>) {
  const { t } = useTranslation()
  return <Input {...props} className={`auth-input ${className}`} labelClassName={`auth-label ${labelClassName}`}
    onInvalid={event => {
      const input = event.currentTarget
      const validity = input.validity
      const key = validity.valueMissing ? 'errors.fieldRequired'
        : input.type === 'email' && validity.typeMismatch ? 'errors.invalidIdentifier'
        : validity.tooShort && input.autocomplete === 'new-password' ? 'errors.passwordTooShort'
        : 'errors.fieldInvalid'
      input.setCustomValidity(t(key))
      onInvalid?.(event)
    }}
    onInput={event => { event.currentTarget.setCustomValidity(''); onInput?.(event) }} />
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

export function AuthSuccess({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="auth-success">
    <span className="auth-success__icon" aria-hidden="true"><Icon name="check" size={29} /></span>
    <AuthHeading title={title} description={description} />
    {children}
  </div>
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

export function AuthError({ message, retrySeconds = 0 }: { message?: string | null; retrySeconds?: number }) {
  const { t, i18n } = useTranslation()
  if (!message && retrySeconds <= 0) return null
  const digits = new Intl.NumberFormat(i18n.language, { minimumIntegerDigits: 2, useGrouping: false })
  const wait = `${digits.format(Math.floor(retrySeconds / 60))}:${digits.format(retrySeconds % 60)}`
  return <div className="auth-error" data-kind={retrySeconds > 0 ? 'wait' : 'error'}>
    <span className="auth-error__icon" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {retrySeconds > 0 ? <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> : <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.4h.01" /></>}
      </svg>
    </span>
    <div className="auth-error__body">
      {message && <p role="alert">{message}</p>}
      {retrySeconds > 0 && <p className="auth-error__retry">{t('errors.retryCountdown', { time: wait })}</p>}
    </div>
  </div>
}

export function PasswordRequirements({ value }: { value: string }) {
  const { t } = useTranslation()
  const requirements = passwordRequirements(value)
  return <ul className="auth-password-rules">
    {(['min', 'max'] as const).map(rule => <li key={rule} data-met={value.length > 0 && requirements[rule]}>
      <span aria-hidden="true">{value.length > 0 && requirements[rule] ? <Icon name="check" size={13} /> : <span />}</span>
      {t(rule === 'min' ? 'errors.passwordMin' : 'errors.passwordMax')}
    </li>)}
  </ul>
}

export function AuthCodeInput(props: Omit<ComponentProps<typeof SegmentedCodeInput>, 'label' | 'hint' | 'alphanumeric' | 'length'>) {
  const { t } = useTranslation()
  return <SegmentedCodeInput {...props} label={t('auth.verificationCode')} hint={t('auth.codeHint')} />
}

export function AuthBack({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children?: ReactNode }) {
  const { t } = useTranslation()
  return <button type="button" onClick={onClick} disabled={disabled} className="auth-back-step">
    <Icon name="arrow" size={16} className="ltr:rotate-180" />{children ?? t('common.back')}
  </button>
}
