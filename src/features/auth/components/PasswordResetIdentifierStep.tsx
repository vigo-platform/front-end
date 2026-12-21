import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import { useTranslation } from 'react-i18next'
import { AuthButton, AuthError, AuthHeading, AuthInput, AuthProgress } from './AuthControls'
import { toAsciiDigits } from '../../../shared/utils/verification-code'

interface Props {
  channels: OtpChannel[]
  channel: OtpChannel
  onChannelChange: (channel: OtpChannel) => void
  identifier: string
  onIdentifierChange: (value: string) => void
  errorMessage: string
  retrySeconds: number
  requestBlocked: boolean
  isLoading: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export default function PasswordResetIdentifierStep({ channels, channel, onChannelChange, identifier, onIdentifierChange, errorMessage, retrySeconds, requestBlocked, isLoading, onSubmit }: Props) {
  const { t } = useTranslation()
  const isEmail = channel === 'EMAIL'
  return (
    <>
      <AuthProgress steps={[t('auth.identifierStep'), t('auth.verifyStep'), t('ui.New password')]} active={0} />
      <AuthHeading title={t('ui.Reset your password')} description={t('ui.Enter the email address or phone number linked to your account.')} />
      <form className="auth-form" onSubmit={onSubmit}>
        <OtpChannelSelector channels={channels} value={channel} onChange={onChannelChange} disabled={isLoading} />
        <AuthInput id="reset-identifier" label={t(isEmail ? 'ui.Email address' : 'ui.Phone number')}
          type={isEmail ? 'email' : 'tel'} inputMode={isEmail ? 'email' : 'tel'} autoComplete={isEmail ? 'email' : 'tel'}
          dir="ltr" placeholder={isEmail ? 'you@example.com' : '09123456789'} value={identifier}
          onChange={event => onIdentifierChange(isEmail ? event.target.value : toAsciiDigits(event.target.value))}
          required disabled={isLoading} />
        <AuthError message={errorMessage} retrySeconds={retrySeconds} />
        <AuthButton type="submit" disabled={requestBlocked} loading={isLoading} loadingLabel={t('auth.sendingCode')}>{t('ui.Send verification code')}</AuthButton>
      </form>
      <div className="auth-links-row auth-links-row--center"><span>{t('ui.Remember your password?')} <Link to="/login">{t('ui.Log in')}</Link></span></div>
    </>
  )
}
