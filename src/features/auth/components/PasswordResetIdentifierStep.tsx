import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import { useTranslation } from 'react-i18next'
import { AuthButton, AuthError, AuthHeading, AuthInput, AuthProgress } from './AuthControls'
import { toAsciiDigits, toLatinKeyboard } from '../../../shared/utils/verification-code'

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
      <AuthProgress steps={[t('auth.identifierStep'), t('auth.verifyStep'), t('auth.newPassword')]} active={0} />
      <AuthHeading title={t('auth.resetPasswordTitle')} description={t('auth.resetIdentifierDescription')} />
      <form className="auth-form" onSubmit={onSubmit}>
        <OtpChannelSelector channels={channels} value={channel} onChange={onChannelChange} disabled={isLoading} />
        <AuthInput id="reset-identifier" label={t(isEmail ? 'common.emailAddress' : 'common.phoneNumber')}
          type={isEmail ? 'email' : 'tel'} inputMode={isEmail ? 'email' : 'tel'} autoComplete={isEmail ? 'email' : 'tel'}
          dir="ltr" placeholder={isEmail ? 'you@example.com' : '09123456789'} value={identifier}
          onChange={event => onIdentifierChange(isEmail ? toLatinKeyboard(event.target.value) : toAsciiDigits(event.target.value))}
          required disabled={isLoading} />
        <AuthError message={errorMessage} retrySeconds={retrySeconds} />
        <AuthButton type="submit" disabled={requestBlocked} loading={isLoading} loadingLabel={t('auth.sendingCode')}>{t('auth.sendVerificationCode')}</AuthButton>
      </form>
      <div className="auth-links-row auth-links-row--center"><span>{t('auth.rememberPassword')} <Link to="/login">{t('common.signIn')}</Link></span></div>
    </>
  )
}
