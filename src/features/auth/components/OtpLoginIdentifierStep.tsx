import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { purchaseAuthUrl, purchaseReturnPath } from '../utils/purchase-return'
import { AuthOptionsSkeleton } from '../../../shared/components/feedback/LoadingStates'
import { Icon } from '../../athlete-management/ui'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import { AuthButton, AuthError, AuthHeading, AuthInput, AuthProgress } from './AuthControls'
import { toAsciiDigits, toLatinKeyboard } from '../../../shared/utils/verification-code'

interface Props {
  channels: OtpChannel[]
  activeChannel: OtpChannel
  isConfigLoading: boolean
  isLoginDisabled: boolean
  configError: string
  errorMessage: string
  retrySeconds: number
  requestBlocked: boolean
  isLoading: boolean
  identifier: string
  onIdentifierChange: (value: string) => void
  onChannelChange: (channel: OtpChannel) => void
  onSubmit: () => void
  onUsePassword: () => void
}

export default function OtpLoginIdentifierStep({
  channels, activeChannel, isConfigLoading, isLoginDisabled, configError, errorMessage, retrySeconds, requestBlocked,
  isLoading, identifier, onIdentifierChange, onChannelChange, onSubmit, onUsePassword,
}: Props) {
  const { t } = useTranslation()
  const returnTo = purchaseReturnPath(useLocation().search)
  const isEmail = activeChannel === 'EMAIL'
  const otpAvailable = channels.includes(activeChannel)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoading || isLoginDisabled || !identifier.trim()) return
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    if (submitter?.getAttribute('value') === 'password' || !otpAvailable) onUsePassword()
    else onSubmit()
  }

  return (
    <>
      <AuthProgress steps={[t('auth.identifierStep'), t('auth.loginStep')]} active={0} />
      <AuthHeading title={t('auth.welcomeBack')} description={t('auth.loginChoice')} />
      {isConfigLoading ? <AuthOptionsSkeleton /> : isLoginDisabled ? (
        <AuthError message={configError || t('auth.loginUnavailable')} />
      ) : (
        <form onSubmit={handleSubmit} className="auth-form">
          <OtpChannelSelector channels={['EMAIL', 'PHONE']} value={activeChannel} onChange={onChannelChange} disabled={isLoading} />
          <AuthInput id="identifier" name="username" label={t(isEmail ? 'common.emailAddress' : 'common.phoneNumber')}
            type={isEmail ? 'email' : 'tel'} inputMode={isEmail ? 'email' : 'tel'} autoComplete="username"
            dir="ltr" placeholder={isEmail ? 'you@example.com' : '09123456789'}
            value={identifier} onChange={event => onIdentifierChange(isEmail ? toLatinKeyboard(event.target.value) : toAsciiDigits(event.target.value))}
            required disabled={isLoading} />
          <AuthError message={configError || errorMessage} retrySeconds={retrySeconds} />
          <div className="auth-login-actions">
            <AuthButton type={otpAvailable ? "submit" : "button"} name="method" value="otp" disabled={!otpAvailable || requestBlocked} loading={isLoading}
              loadingLabel={t('auth.sendingCode')}>
              <span>{t('auth.continueOtp')}</span><Icon name="arrow" size={18} className="rtl:rotate-180 shrink-0" />
            </AuthButton>
            <AuthButton type="submit" name="method" value="password" variant="outline" disabled={isLoading}>
              {t('auth.withPassword')}
            </AuthButton>
          </div>
          <p className="auth-form-hint">{otpAvailable ? t('auth.otpChoiceHint') : t('auth.otpUnavailable')}</p>
        </form>
      )}
      <div className="auth-links-row">
        <span>{t('auth.newToVigo')} <Link to={purchaseAuthUrl('/register', returnTo)}>{t('auth.createAnAccount')}</Link></span>
        <Link to="/forgot-password">{t('auth.forgotPassword')}</Link>
      </div>
    </>
  )
}
