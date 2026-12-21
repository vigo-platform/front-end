import type { FormEventHandler } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { purchaseAuthUrl, purchaseReturnPath } from '../utils/purchase-return'
import { Icon } from '../../athlete-management/ui'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import { AuthOptionsSkeleton } from '../../../shared/components/feedback/LoadingStates'
import { AuthButton, AuthError, AuthHeading, AuthInput, AuthProgress } from './AuthControls'
import { toAsciiDigits } from '../../../shared/utils/verification-code'

interface Props {
  availableChannels: OtpChannel[]
  activeChannel: OtpChannel
  isConfigLoading: boolean
  isRegistrationDisabled: boolean
  configError: string
  errorMessage: string
  retrySeconds: number
  requestBlocked: boolean
  isLoading: boolean
  identifier: string
  onIdentifierChange: (value: string) => void
  onChannelChange: (channel: OtpChannel) => void
  onSubmit: FormEventHandler<HTMLFormElement>
}

export default function RegisterIdentifierStep({
  availableChannels, activeChannel, isConfigLoading, isRegistrationDisabled,
  configError, errorMessage, retrySeconds, requestBlocked, isLoading, identifier, onIdentifierChange, onChannelChange, onSubmit,
}: Props) {
  const { t } = useTranslation()
  const returnTo = purchaseReturnPath(useLocation().search)
  const isEmail = activeChannel === 'EMAIL'

  return (
    <>
      <AuthProgress steps={[t('auth.identifierStep'), t('auth.verifyStep'), t('auth.accountStep')]} active={0} />
      <AuthHeading title={t('ui.Create your account')} description={t('ui.Join Vigo to bring your training and coaching together.')} />
      {isConfigLoading ? <AuthOptionsSkeleton /> : isRegistrationDisabled || availableChannels.length === 0 ? (
        <AuthError message={configError || t('ui.Registration is currently unavailable. Please try again later.')} />
      ) : (
        <form onSubmit={onSubmit} className="auth-form">
          <OtpChannelSelector channels={availableChannels} value={activeChannel} onChange={onChannelChange} disabled={isLoading} />
          <AuthInput id="identifier" label={t(isEmail ? 'ui.Email address' : 'ui.Phone number')}
            type={isEmail ? 'email' : 'tel'} inputMode={isEmail ? 'email' : 'tel'}
            autoComplete={isEmail ? 'email' : 'tel'} dir="ltr" placeholder={isEmail ? 'you@example.com' : '09123456789'}
            value={identifier} onChange={event => onIdentifierChange(isEmail ? event.target.value : toAsciiDigits(event.target.value))}
            required disabled={isLoading} />
          <p className="auth-form-hint">{t('auth.otpChoiceHint')}</p>
          <AuthError message={configError || errorMessage} retrySeconds={retrySeconds} />
          <AuthButton type="submit" disabled={requestBlocked} loading={isLoading} loadingLabel={t('auth.sendingCode')}>
            {t('ui.Continue')}<Icon name="arrow" size={18} className="rtl:rotate-180" />
          </AuthButton>
        </form>
      )}

      <div className="auth-alternative">
        <Link to="/register/invitation" className="auth-invitation-link" aria-disabled={isLoading || undefined}
          tabIndex={isLoading ? -1 : undefined} onClick={event => { if (isLoading) event.preventDefault() }}>
          <span className="auth-invitation-link__icon"><Icon name="link" size={20} /></span>
          <span>{t('athleteManagement:useCoachCode')}</span>
          <Icon name="chevron" size={18} className="rtl:rotate-180 ms-auto shrink-0" />
        </Link>
      </div>
      <div className="auth-links-row auth-links-row--center">
        <span>{t('auth.alreadyHaveAccount')} <Link to={purchaseAuthUrl('/login', returnTo)}>{t('ui.Log in')}</Link></span>
      </div>
    </>
  )
}
