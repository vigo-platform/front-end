import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../components/AuthLayout'
import RegisterIdentifierStep from '../components/RegisterIdentifierStep'
import { AuthBack, AuthButton, AuthCodeInput, AuthError, AuthHeading, AuthIdentity, AuthInput, AuthProgress, AuthSuccess, PasswordRequirements } from '../components/AuthControls'
import { authService } from '../services/auth.service'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useAuthConfig } from '../hooks/useAuthConfig'
import { useAuthAction } from '../hooks/useAuthAction'
import type { OtpChannel } from '../types/auth-config.types'
import { purchaseAuthUrl, purchaseReturnPath } from '../utils/purchase-return'
import { useAuth } from '../context/auth-context'
import { passwordErrorKey } from '../utils/password-policy'
import { isCompleteOtp } from '../../../shared/utils/verification-code'

type RegisterStep = 'IDENTIFIER' | 'VERIFY' | 'COMPLETE' | 'SUCCESS'

export default function RegisterPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const returnTo = purchaseReturnPath(useLocation().search)
  const { signIn } = useAuth()
  const { config, settings, isLoading: isConfigLoading, error: configError } = useAuthConfig()
  const availableChannels = config.signup.enabledChannels
  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [step, setStep] = useState<RegisterStep>('IDENTIFIER')
  const [otp, setOtp] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [resent, setResent] = useState(false)
  const { pending, run, retrySeconds, isBlocked } = useAuthAction<'request' | 'resend' | 'verify' | 'complete'>(error => {
    setErrorMessage(getUserErrorMessage(error, t, 'errors.action', false))
  })
  const busy = pending !== null
  const activeChannel = selectedChannel && availableChannels.includes(selectedChannel) ? selectedChannel : availableChannels[0] ?? 'EMAIL'
  const isEmail = activeChannel === 'EMAIL'
  const steps = [t('auth.identifierStep'), t('auth.verifyStep'), t('auth.accountStep')]

  function requestCode(resend = false) {
    if (!settings?.registerEnabled || !identifier.trim()) return
    void run(resend ? 'resend' : 'request', async () => {
      setErrorMessage('')
      setResent(false)
      const response = await authService.initiateSignup({ identifier: identifier.trim() })
      if (!response.data.mfaToken) throw new Error('Invalid verification challenge')
      setMfaToken(response.data.mfaToken)
      setOtp('')
      setStep('VERIFY')
      setResent(resend)
    })
  }

  function verifyCode(code: string) {
    if (!mfaToken || !isCompleteOtp(code)) return
    void run('verify', async () => {
      setErrorMessage('')
      setResent(false)
      const response = await authService.verifySignup({ mfaToken, otp: code })
      if (!response.data.registrationToken) throw new Error('Invalid registration token')
      setTempToken(response.data.registrationToken)
      setOtp('')
      setStep('COMPLETE')
    })
  }

  function completeAccount(domPassword?: string) {
    const latestPassword = domPassword ?? password
    const invalid = passwordErrorKey(latestPassword)
    if (invalid) { setErrorMessage(t(invalid)); return }
    setPassword(latestPassword)
    void run('complete', async () => {
      setErrorMessage('')
      const response = await authService.completeSignup({
        registrationToken: tempToken, firstName: firstName.trim(), lastName: lastName.trim(), password: latestPassword,
      })
      if (response.data.tokens) {
        await signIn(response.data.tokens)
        navigate(returnTo ?? '/dashboard', { replace: true })
      } else {
        setStep('SUCCESS')
      }
    })
  }

  function goBack() {
    if (busy) return
    setErrorMessage('')
    setResent(false)
    setOtp('')
    setMfaToken('')
    setTempToken('')
    setStep('IDENTIFIER')
  }

  return (
    <AuthLayout>
      <div className="auth-step" key={step}>
        {step === 'IDENTIFIER' && <RegisterIdentifierStep
          availableChannels={availableChannels} activeChannel={activeChannel} isConfigLoading={isConfigLoading}
          isRegistrationDisabled={settings?.registerEnabled !== true} configError={configError ?? ''}
          errorMessage={errorMessage} retrySeconds={retrySeconds} requestBlocked={isBlocked('request')} isLoading={busy} identifier={identifier}
          onIdentifierChange={value => { setIdentifier(value); setErrorMessage('') }}
          onChannelChange={channel => { if (channel !== activeChannel) { setSelectedChannel(channel); setIdentifier(''); setErrorMessage('') } }}
          onSubmit={event => { event.preventDefault(); requestCode() }}
        />}
        {step === 'VERIFY' && <>
          <AuthProgress steps={steps} active={1} />
          <AuthHeading title={t('ui.Verify your contact')} description={t('ui.Enter the verification code sent to your {{channel}}.', { channel: t(isEmail ? 'ui.Email address' : 'ui.Phone number') })}>
            <AuthIdentity identifier={identifier.trim()} onEdit={goBack} disabled={busy} />
          </AuthHeading>
          <form onSubmit={event => { event.preventDefault(); verifyCode(otp) }} className="auth-form">
            <AuthCodeInput id="otp" value={otp} onChange={code => { setOtp(code); setErrorMessage(''); setResent(false) }}
              onComplete={verifyCode} disabled={busy} invalid={Boolean(errorMessage)} />
            <div className="auth-resend-row">
              <span>{t("ui.Didn't receive the code?")}</span>
              <AuthButton type="button" variant="ghost" loading={pending === 'resend'} disabled={busy || isBlocked('resend')}
                loadingLabel={t('auth.sendingCode')} onClick={() => requestCode(true)}>
                {t('ui.Resend code')}
              </AuthButton>
            </div>
            {resent && <p className="auth-form-hint text-success-fg" role="status">{t('auth.codeResent')}</p>}
            <AuthError message={errorMessage} retrySeconds={retrySeconds} />
            <AuthButton type="submit" loading={pending === 'verify'} loadingLabel={t('auth.verifying')}
              disabled={!isCompleteOtp(otp) || busy || isBlocked('verify')}>{t('ui.Verify')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy} />
          </form>
        </>}
        {step === 'COMPLETE' && <>
          <AuthProgress steps={steps} active={2} />
          <AuthHeading title={t('ui.Complete your registration')} description={t('ui.Finish setting up your account with your name and password.')} />
          <form onSubmit={event => {
            event.preventDefault()
            const input = event.currentTarget.elements.namedItem('password')
            completeAccount(input instanceof HTMLInputElement ? input.value : undefined)
          }} className="auth-form">
            <div className="auth-name-fields">
              <AuthInput id="firstName" label={t('ui.First name')} type="text" autoComplete="given-name" maxLength={100} value={firstName}
                onChange={event => { setFirstName(event.target.value); setErrorMessage('') }} required disabled={busy} />
              <AuthInput id="lastName" label={t('ui.Last name')} type="text" autoComplete="family-name" maxLength={100} value={lastName}
                onChange={event => { setLastName(event.target.value); setErrorMessage('') }} required disabled={busy} />
            </div>
            <div className="auth-password-field">
              <AuthInput id="password" label={t('ui.Password')} type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                placeholder={t('ui.Create a password')} value={password} onChange={event => { setPassword(event.target.value); setErrorMessage('') }}
                minLength={8} maxLength={72}
                required disabled={busy} className="auth-input--password" />
              <button type="button" onClick={() => setShowPassword(previous => !previous)} disabled={busy}
                aria-label={t(showPassword ? 'ui.Hide password' : 'ui.Show password')} aria-pressed={showPassword} className="auth-password-toggle">
                {t(showPassword ? 'ui.Hide' : 'ui.Show')}
              </button>
            </div>
            <PasswordRequirements value={password} />
            <AuthError message={errorMessage} retrySeconds={retrySeconds} />
            <AuthButton type="submit" loading={pending === 'complete'} loadingLabel={t('auth.creatingAccount')} disabled={isBlocked('complete')}>{t('ui.Create account')}</AuthButton>
            <AuthBack onClick={goBack} disabled={busy}>{t('auth.changeIdentifier')}</AuthBack>
          </form>
        </>}
        {step === 'SUCCESS' && <AuthSuccess title={t('ui.Account created')} description={t('ui.Your account is ready. You can now log in to continue.')}>
          <AuthButton type="button" onClick={() => navigate(purchaseAuthUrl('/login', returnTo))} className="w-full">{t('ui.Log in')}</AuthButton>
        </AuthSuccess>}
      </div>
    </AuthLayout>
  )
}
