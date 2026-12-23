import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../components/AuthLayout'
import PasswordResetIdentifierStep from '../components/PasswordResetIdentifierStep'
import { AuthBack, AuthButton, AuthCodeInput, AuthError, AuthHeading, AuthInput, AuthProgress, AuthSuccess, PasswordRequirements } from '../components/AuthControls'
import { authService } from '../services/auth.service'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import type { OtpChannel } from '../types/auth-config.types'
import { useAuthAction } from '../hooks/useAuthAction'
import { passwordErrorKey } from '../utils/password-policy'
import { isCompleteOtp } from '../../../shared/utils/verification-code'

type Step = 'IDENTIFIER' | 'VERIFY' | 'NEW_PASSWORD' | 'SUCCESS'
const channels: OtpChannel[] = ['EMAIL', 'PHONE']

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('IDENTIFIER')
  const [channel, setChannel] = useState<OtpChannel>('EMAIL')
  const [verificationChannel, setVerificationChannel] = useState<OtpChannel>('EMAIL')
  const [identifier, setIdentifier] = useState('')
  const [otp, setOtp] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [passwordResetToken, setPasswordResetToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [secondChallenge, setSecondChallenge] = useState(false)
  const { pending, run, retrySeconds, isBlocked } = useAuthAction<'request' | 'verify' | 'reset'>(error => {
    setErrorMessage(getUserErrorMessage(error, t, 'errors.action', false))
  })
  const busy = pending !== null
  const steps = [t('auth.identifierStep'), t('auth.verifyStep'), t('ui.New password')]

  function requestCode() {
    void run('request', async () => {
      setErrorMessage('')
      const response = await authService.initiatePasswordReset({ identifier: identifier.trim() })
      setMfaToken(response.data.challenge.mfaToken)
      setVerificationChannel(response.data.challenge.channel === 'SMS' ? 'PHONE' : 'EMAIL')
      setOtp('')
      setSecondChallenge(false)
      setStep('VERIFY')
    })
  }

  function verifyCode(code: string) {
    if (!mfaToken || !isCompleteOtp(code)) return
    void run('verify', async () => {
      setErrorMessage('')
      const response = await authService.verifyPasswordReset({ mfaToken, otp: code })
      if (response.data.step === 'OTP_REQUIRED') {
        setMfaToken(response.data.challenge.mfaToken)
        setVerificationChannel(response.data.challenge.channel === 'SMS' ? 'PHONE' : 'EMAIL')
        setOtp('')
        setSecondChallenge(true)
        return
      }
      setPasswordResetToken(response.data.passwordReset.passwordResetToken)
      setOtp('')
      setStep('NEW_PASSWORD')
    })
  }

  function resetPassword(domPassword?: string, domConfirm?: string) {
    const latestPassword = domPassword ?? password
    const latestConfirm = domConfirm ?? confirmPassword
    setPassword(latestPassword)
    setConfirmPassword(latestConfirm)
    const invalid = passwordErrorKey(latestPassword)
    if (invalid) { setErrorMessage(t(invalid)); return }
    if (latestPassword !== latestConfirm) {
      setErrorMessage(t('ui.Passwords do not match.'))
      return
    }
    void run('reset', async () => {
      setErrorMessage('')
      await authService.completePasswordReset({ passwordResetToken, newPassword: latestPassword })
      setStep('SUCCESS')
    })
  }

  function goBack() {
    if (busy) return
    setErrorMessage('')
    setOtp('')
    setMfaToken('')
    setPasswordResetToken('')
    setStep('IDENTIFIER')
  }

  return (
    <AuthLayout>
      <div className="auth-step" key={step}>
        {step === 'IDENTIFIER' && <PasswordResetIdentifierStep channels={channels} channel={channel}
          onChannelChange={value => { if (value !== channel) { setChannel(value); setIdentifier(''); setErrorMessage('') } }}
          identifier={identifier} onIdentifierChange={value => { setIdentifier(value); setErrorMessage('') }} errorMessage={errorMessage} retrySeconds={retrySeconds} requestBlocked={isBlocked('request')}
          isLoading={busy} onSubmit={event => { event.preventDefault(); requestCode() }} />}
        {step === 'VERIFY' && <>
          <AuthProgress steps={steps} active={1} />
          <AuthHeading title={t('ui.Verify your {{channel}}', { channel: t(verificationChannel === 'EMAIL' ? 'ui.Email' : 'ui.Phone') })}
            description={secondChallenge ? t('ui.A second verification code is required. Check your other verification channel.') :
              t('ui.Enter the verification code sent to your {{channel}}.', { channel: t(verificationChannel === 'EMAIL' ? 'ui.Email address' : 'ui.Phone number') })} />
          <form onSubmit={event => { event.preventDefault(); verifyCode(otp) }} className="auth-form">
            <AuthCodeInput key={mfaToken} id="reset-otp" value={otp} onChange={code => { setOtp(code); setErrorMessage('') }}
              onComplete={verifyCode} disabled={busy} invalid={Boolean(errorMessage)} />
            <AuthError message={errorMessage} retrySeconds={retrySeconds} />
            <AuthButton type="submit" loading={busy} loadingLabel={t('auth.verifying')} disabled={!isCompleteOtp(otp) || isBlocked('verify')}>{t('ui.Verify code')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy} />
          </form>
        </>}
        {step === 'NEW_PASSWORD' && <>
          <AuthProgress steps={steps} active={2} />
          <AuthHeading title={t('ui.Create a new password')} description={t('ui.Choose a new password for your Vigo account.')} />
          <form onSubmit={event => {
            event.preventDefault()
            const passwordInput = event.currentTarget.elements.namedItem('new-password')
            const confirmInput = event.currentTarget.elements.namedItem('confirm-password')
            resetPassword(
              passwordInput instanceof HTMLInputElement ? passwordInput.value : undefined,
              confirmInput instanceof HTMLInputElement ? confirmInput.value : undefined,
            )
          }} className="auth-form">
            <div className="auth-password-field">
              <AuthInput id="new-password" label={t('ui.New password')} type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                placeholder={t('ui.Create a password')} value={password} onChange={event => { setPassword(event.target.value); setErrorMessage('') }}
                minLength={8} maxLength={72} required disabled={busy} className="auth-input--password" />
              <button type="button" onClick={() => setShowPassword(value => !value)} disabled={busy} aria-label={t(showPassword ? 'ui.Hide password' : 'ui.Show password')}
                aria-pressed={showPassword} className="auth-password-toggle">{t(showPassword ? 'ui.Hide' : 'ui.Show')}</button>
            </div>
            <AuthInput id="confirm-password" label={t('ui.Confirm password')} type="password" autoComplete="new-password" placeholder={t('ui.Enter your password again')}
              value={confirmPassword} onChange={event => { setConfirmPassword(event.target.value); setErrorMessage('') }} minLength={8} maxLength={72} required disabled={busy} />
            <PasswordRequirements value={password} />
            <AuthError message={errorMessage} retrySeconds={retrySeconds} />
            <AuthButton type="submit" loading={busy} disabled={isBlocked('reset')}>{t('ui.Reset password')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy} />
          </form>
        </>}
        {step === 'SUCCESS' && <AuthSuccess title={t('ui.Password updated')} description={t('ui.Your password has been changed. Log in with your new password to continue.')}>
          <AuthButton type="button" onClick={() => navigate('/login')} className="w-full">{t('ui.Log in')}</AuthButton>
        </AuthSuccess>}
      </div>
    </AuthLayout>
  )
}
