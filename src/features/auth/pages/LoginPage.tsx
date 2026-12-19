import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../components/AuthLayout'
import OtpLoginIdentifierStep from '../components/OtpLoginIdentifierStep'
import PasswordLoginForm from '../components/PasswordLoginForm'
import { AuthBack, AuthButton, AuthCodeInput, AuthError, AuthHeading, AuthIdentity, AuthInput, AuthProgress } from '../components/AuthControls'
import { authService } from '../services/auth.service'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useAuthConfig } from '../hooks/useAuthConfig'
import { useAuthAction } from '../hooks/useAuthAction'
import type { OtpChannel } from '../types/auth-config.types'
import { purchaseAuthUrl, authReturnPath } from '../utils/purchase-return'
import { useAuth } from '../context/auth-context'
import { isCompleteOtp } from '../../../shared/utils/verification-code'

type LoginStep = 'IDENTIFIER' | 'VERIFY' | 'PASSWORD' | 'NEW_PASSWORD'

export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = authReturnPath(location.search, location.state)
  const { signIn } = useAuth()
  const { config, settings, isLoading: isConfigLoading, error: configError } = useAuthConfig()
  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [otp, setOtp] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [passwordChangeToken, setPasswordChangeToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [step, setStep] = useState<LoginStep>('IDENTIFIER')
  const [errorMessage, setErrorMessage] = useState('')
  const activeChannel = selectedChannel ?? (config.login.enabledChannels.includes('EMAIL') ? 'EMAIL' : config.login.enabledChannels[0] ?? 'EMAIL')
  const isEmail = activeChannel === 'EMAIL'
  const { pending, run } = useAuthAction<'request' | 'verify' | 'password'>(error => {
    setErrorMessage(getUserErrorMessage(error, t, 'errors.login'))
  })
  const busy = pending !== null

  function goBack() {
    if (busy) return
    setErrorMessage('')
    setOtp('')
    setMfaToken('')
    setStep('IDENTIFIER')
  }

  function requestOtp() {
    if (!settings?.loginEnabled || !config.login.enabledChannels.includes(activeChannel) || !identifier.trim()) return
    void run('request', async () => {
      setErrorMessage('')
      const response = isEmail
        ? await authService.loginWithEmailOtp({ email: identifier.trim() })
        : await authService.loginWithPhoneOtp({ phone: identifier.trim() })
      if (response.data.step !== 'OTP_REQUIRED' || !response.data.challenge?.mfaToken) {
        setErrorMessage(t('ui.The server returned an unsupported login response.'))
        return
      }
      setMfaToken(response.data.challenge.mfaToken)
      setOtp('')
      setStep('VERIFY')
    })
  }

  function verifyOtp(code: string) {
    if (!mfaToken || !isCompleteOtp(code)) return
    void run('verify', async () => {
      setErrorMessage('')
      const response = await authService.verifyOtp({ mfaToken, otp: code })
      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate(returnTo ?? '/dashboard', { replace: true })
      } else if (response.data.step === 'PASSWORD_CHANGE_REQUIRED' && response.data.passwordChange) {
        setPasswordChangeToken(response.data.passwordChange.passwordChangeToken)
        setStep('NEW_PASSWORD')
      } else {
        setErrorMessage(t('ui.Verification is not complete. Please try again.'))
      }
    })
  }

  function updatePassword() {
    if (!newPassword.trim()) {
      setErrorMessage(t('ui.Password cannot contain only whitespace.'))
      return
    }
    void run('password', async () => {
      setErrorMessage('')
      const response = await authService.completeExpiredPassword({ passwordChangeToken, newPassword })
      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate(returnTo ?? '/dashboard', { replace: true })
      } else {
        navigate(purchaseAuthUrl('/login', returnTo), { replace: true, state: { message: t('ui.Your password was updated. Please sign in.') } })
        goBack()
      }
    })
  }

  return (
    <AuthLayout>
      <div className="auth-step" key={step}>
        {step === 'IDENTIFIER' && <OtpLoginIdentifierStep
          channels={config.login.enabledChannels} activeChannel={activeChannel} isConfigLoading={isConfigLoading}
          isLoginDisabled={settings?.loginEnabled !== true} configError={configError ?? ''}
          errorMessage={errorMessage} isLoading={busy} identifier={identifier}
          onIdentifierChange={value => { setIdentifier(value); setErrorMessage('') }}
          onChannelChange={channel => { if (channel !== activeChannel) { setSelectedChannel(channel); setIdentifier(''); setErrorMessage('') } }}
          onSubmit={requestOtp}
          onUsePassword={() => { if (settings?.loginEnabled && identifier.trim()) { setErrorMessage(''); setStep('PASSWORD') } }}
        />}

        {step === 'PASSWORD' && <PasswordLoginForm identifier={identifier.trim()} onUseOtp={goBack} />}

        {step === 'VERIFY' && <>
          <AuthProgress steps={[t('auth.identifierStep'), t('auth.loginStep')]} active={1} />
          <AuthHeading title={t('ui.Verify your {{channel}}', { channel: t(isEmail ? 'ui.Email' : 'ui.Phone') })}
            description={t('ui.Enter the verification code sent to your {{channel}}.', { channel: t(isEmail ? 'ui.Email address' : 'ui.Phone number') })}>
            <AuthIdentity identifier={identifier.trim()} onEdit={goBack} disabled={busy} />
          </AuthHeading>
          <form onSubmit={event => { event.preventDefault(); verifyOtp(otp) }} className="auth-form">
            <AuthCodeInput id="otp" value={otp} onChange={code => { setOtp(code); setErrorMessage('') }}
              onComplete={verifyOtp} disabled={busy} invalid={Boolean(errorMessage)} />
            <AuthError message={errorMessage} />
            <AuthButton type="submit" loading={pending === 'verify'} loadingLabel={t('auth.verifying')} disabled={!isCompleteOtp(otp)}>{t('ui.Verify')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy} />
          </form>
        </>}

        {step === 'NEW_PASSWORD' && <>
          <AuthHeading title={t('ui.Update your password')} description={t('ui.Your current password has expired. Choose a new password to continue.')} />
          <form className="auth-form" onSubmit={event => { event.preventDefault(); updatePassword() }}>
            <AuthInput id="login-new-password" label={t('ui.New password')} type="password" autoComplete="new-password"
              value={newPassword} onChange={event => setNewPassword(event.target.value)} minLength={8} maxLength={72} required disabled={busy} />
            <AuthError message={errorMessage} />
            <AuthButton type="submit" loading={busy}>{t('ui.Update password')}</AuthButton>
          </form>
        </>}
      </div>
    </AuthLayout>
  )
}
