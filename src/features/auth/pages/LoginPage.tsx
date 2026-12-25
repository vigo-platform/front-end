import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../components/AuthLayout'
import OtpLoginIdentifierStep from '../components/OtpLoginIdentifierStep'
import PasswordLoginForm from '../components/PasswordLoginForm'
import { AuthBack, AuthButton, AuthCodeInput, AuthError, AuthHeading, AuthIdentity, AuthInput, AuthProgress, PasswordRequirements } from '../components/AuthControls'
import { authService } from '../services/auth.service'
import { getUserErrorKey } from '../../../shared/api/user-error'
import { useAuthConfig } from '../hooks/useAuthConfig'
import { useAuthAction } from '../hooks/useAuthAction'
import type { OtpChannel } from '../types/auth-config.types'
import { purchaseAuthUrl, authReturnPath } from '../utils/purchase-return'
import { useAuth } from '../context/auth-context'
import { passwordErrorKey } from '../utils/password-policy'
import { isCompleteOtp } from '../../../shared/utils/verification-code'

type LoginStep = 'IDENTIFIER' | 'VERIFY' | 'PASSWORD' | 'NEW_PASSWORD'

export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = authReturnPath(location.search, location.state)
  const passwordUpdated = (location.state as { passwordUpdated?: boolean } | null)?.passwordUpdated === true
  const { signIn } = useAuth()
  const { config, settings, isLoading: isConfigLoading, error: configError } = useAuthConfig()
  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [otp, setOtp] = useState('')
  const [resent, setResent] = useState(false)
  const [mfaToken, setMfaToken] = useState('')
  const [passwordChangeToken, setPasswordChangeToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [step, setStep] = useState<LoginStep>('IDENTIFIER')
  const [errorKey, setErrorKey] = useState('')
  const errorMessage = errorKey ? t(errorKey) : ''
  const activeChannel = selectedChannel ?? (config.login.enabledChannels.includes('EMAIL') ? 'EMAIL' : config.login.enabledChannels[0] ?? 'EMAIL')
  const isEmail = activeChannel === 'EMAIL'
  const { pending, run, retrySeconds, isBlocked } = useAuthAction<'request' | 'verify' | 'password'>(error => {
    setErrorKey(getUserErrorKey(error, 'errors.login'))
  })
  const busy = pending !== null

  function goBack() {
    if (busy) return
    setErrorKey('')
    setOtp('')
    setMfaToken('')
    setResent(false)
    setStep('IDENTIFIER')
  }

  function requestOtp(resend = false) {
    if (!settings?.loginEnabled || !config.login.enabledChannels.includes(activeChannel) || !identifier.trim()) return
    void run('request', async () => {
      setErrorKey('')
      setResent(false)
      const response = isEmail
        ? await authService.loginWithEmailOtp({ email: identifier.trim() })
        : await authService.loginWithPhoneOtp({ phone: identifier.trim() })
      if (response.data.step !== 'OTP_REQUIRED' || !response.data.challenge?.mfaToken) {
        setErrorKey('errors.unsupportedLoginResponse')
        return
      }
      setMfaToken(response.data.challenge.mfaToken)
      setOtp('')
      setStep('VERIFY')
      setResent(resend)
    })
  }

  function verifyOtp(code: string) {
    if (!mfaToken || !isCompleteOtp(code)) return
    void run('verify', async () => {
      setErrorKey('')
      const response = await authService.verifyOtp({ mfaToken, otp: code })
      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate(returnTo ?? '/dashboard', { replace: true })
      } else if (response.data.step === 'PASSWORD_CHANGE_REQUIRED' && response.data.passwordChange) {
        setPasswordChangeToken(response.data.passwordChange.passwordChangeToken)
        setStep('NEW_PASSWORD')
      } else {
        setErrorKey('errors.verificationIncomplete')
      }
    })
  }

  function updatePassword(domPassword?: string) {
    const latestPassword = domPassword ?? newPassword
    const invalid = passwordErrorKey(latestPassword)
    if (invalid) { setErrorKey(invalid); return }
    setNewPassword(latestPassword)
    void run('password', async () => {
      setErrorKey('')
      const response = await authService.completeExpiredPassword({ passwordChangeToken, newPassword: latestPassword })
      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate(returnTo ?? '/dashboard', { replace: true })
      } else {
        navigate(purchaseAuthUrl('/login', returnTo), { replace: true, state: { passwordUpdated: true } })
        goBack()
      }
    })
  }

  return (
    <AuthLayout>
      <div className="auth-step" key={step}>
        {step === 'IDENTIFIER' && passwordUpdated && <p className="auth-success-notice" role="status">{t('auth.passwordUpdatedSignIn')}</p>}
        {step === 'IDENTIFIER' && <OtpLoginIdentifierStep
          channels={config.login.enabledChannels} activeChannel={activeChannel} isConfigLoading={isConfigLoading}
          isLoginDisabled={settings?.loginEnabled !== true} configError={configError ?? ''}
          errorMessage={errorMessage} retrySeconds={retrySeconds} requestBlocked={isBlocked('request')} isLoading={busy} identifier={identifier}
          onIdentifierChange={value => { setIdentifier(value); setErrorKey('') }}
          onChannelChange={channel => { if (channel !== activeChannel) { setSelectedChannel(channel); setIdentifier(''); setErrorKey('') } }}
          onSubmit={() => requestOtp()}
          onUsePassword={() => { if (settings?.loginEnabled && identifier.trim()) { setErrorKey(''); setStep('PASSWORD') } }}
        />}

        {step === 'PASSWORD' && <PasswordLoginForm identifier={identifier.trim()} onUseOtp={goBack} />}

        {step === 'VERIFY' && <>
          <AuthProgress steps={[t('auth.identifierStep'), t('auth.loginStep')]} active={1} />
          <AuthHeading title={t('auth.verifyChannel', { channel: t(isEmail ? 'common.email' : 'common.phone') })}
            description={t('auth.codeSentToChannel', { channel: t(isEmail ? 'common.emailAddress' : 'common.phoneNumber') })}>
            <AuthIdentity identifier={identifier.trim()} onEdit={goBack} disabled={busy} />
          </AuthHeading>
          <form onSubmit={event => { event.preventDefault(); verifyOtp(otp) }} className="auth-form">
            <AuthCodeInput id="otp" value={otp} onChange={code => { setOtp(code); setErrorKey(''); setResent(false) }}
              onComplete={verifyOtp} disabled={busy} invalid={Boolean(errorMessage)} />
            <div className="auth-resend-row">
              <span>{t("auth.codeNotReceived")}</span>
              <AuthButton type="button" variant="ghost" loading={pending === 'request'} disabled={busy || isBlocked('request')} onClick={() => requestOtp(true)}>{t('auth.resendCode')}</AuthButton>
            </div>
            {resent && <p className="auth-form-hint text-success-fg" role="status">{t('auth.codeResent')}</p>}
            <AuthError message={errorMessage} retrySeconds={retrySeconds} />
            <AuthButton type="submit" loading={pending === 'verify'} loadingLabel={t('auth.verifying')} disabled={!isCompleteOtp(otp) || isBlocked('verify')}>{t('auth.verify')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy} />
          </form>
        </>}

        {step === 'NEW_PASSWORD' && <>
          <AuthHeading title={t('auth.updatePasswordTitle')} description={t('auth.currentPasswordExpired')} />
          <form className="auth-form" onSubmit={event => {
            event.preventDefault()
            const input = event.currentTarget.elements.namedItem('login-new-password')
            updatePassword(input instanceof HTMLInputElement ? input.value : undefined)
          }}>
            <AuthInput id="login-new-password" label={t('auth.newPassword')} type="password" autoComplete="new-password"
              value={newPassword} onChange={event => { setNewPassword(event.target.value); setErrorKey('') }} minLength={8} maxLength={72} required disabled={busy} />
            <PasswordRequirements value={newPassword} />
            <AuthError message={errorMessage} retrySeconds={retrySeconds} />
            <AuthButton type="submit" loading={busy} disabled={isBlocked('password')}>{t('auth.updatePassword')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy} />
          </form>
        </>}
      </div>
    </AuthLayout>
  )
}
