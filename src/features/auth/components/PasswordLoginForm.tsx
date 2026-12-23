import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { passwordErrorKey } from '../utils/password-policy'
import { isCompleteOtp } from '../../../shared/utils/verification-code'
import { purchaseAuthUrl, authReturnPath } from '../utils/purchase-return'
import { useAuth } from '../context/auth-context'
import { authService } from '../services/auth.service'
import type { LoginResponseData } from '../types/auth.types'
import { useAuthAction } from '../hooks/useAuthAction'
import { AuthBack, AuthButton, AuthCodeInput, AuthError, AuthHeading, AuthIdentity, AuthInput, AuthProgress, PasswordRequirements } from './AuthControls'

type Step = 'CREDENTIALS' | 'VERIFY' | 'NEW_PASSWORD'

export default function PasswordLoginForm({ identifier, onUseOtp }: { identifier: string; onUseOtp: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = authReturnPath(location.search, location.state)
  const { signIn } = useAuth()
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [passwordChangeToken, setPasswordChangeToken] = useState('')
  const [step, setStep] = useState<Step>('CREDENTIALS')
  const [errorMessage, setErrorMessage] = useState('')
  const { pending, run, retrySeconds, isBlocked } = useAuthAction<'login' | 'verify' | 'password'>(error => {
    setErrorMessage(getUserErrorMessage(error, t, 'errors.login', false))
  })
  const busy = pending !== null

  async function handleResponse(data: LoginResponseData) {
    if (data.step === 'SUCCESS' && data.tokens) {
      await signIn(data.tokens)
      navigate(returnTo ?? '/dashboard', { replace: true })
    } else if (data.step === 'OTP_REQUIRED' && data.challenge?.mfaToken) {
      setMfaToken(data.challenge.mfaToken)
      setOtp('')
      setStep('VERIFY')
    } else if (data.step === 'PASSWORD_CHANGE_REQUIRED' && data.passwordChange) {
      setPasswordChangeToken(data.passwordChange.passwordChangeToken)
      setStep('NEW_PASSWORD')
    } else {
      setErrorMessage(t('ui.The server returned an unsupported login response.'))
    }
  }

  function login(domPassword?: string) {
    const latestPassword = domPassword ?? password
    if (!identifier || !latestPassword) return
    setPassword(latestPassword)
    void run('login', async () => {
      setErrorMessage('')
      const response = await authService.loginWithPassword({ identifier, password: latestPassword })
      await handleResponse(response.data)
    })
  }

  function verify(code: string) {
    if (!mfaToken || !isCompleteOtp(code)) return
    void run('verify', async () => {
      setErrorMessage('')
      const response = await authService.verifyOtp({ mfaToken, otp: code })
      await handleResponse(response.data)
    })
  }

  function updatePassword(domPassword?: string) {
    const latestPassword = domPassword ?? newPassword
    const invalid = passwordErrorKey(latestPassword)
    if (invalid) { setErrorMessage(t(invalid)); return }
    setNewPassword(latestPassword)
    void run('password', async () => {
      setErrorMessage('')
      const response = await authService.completeExpiredPassword({ passwordChangeToken, newPassword: latestPassword })
      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate(returnTo ?? '/dashboard', { replace: true })
      } else {
        navigate(purchaseAuthUrl('/login', returnTo), { replace: true, state: { passwordUpdated: true } })
        onUseOtp()
      }
    })
  }

  return (
    <div className="auth-step" key={step}>
      <AuthProgress steps={[t('auth.identifierStep'), t('auth.loginStep')]} active={1} />
      <AuthHeading
        title={t(step === 'CREDENTIALS' ? 'ui.Log in with your password' : step === 'VERIFY' ? 'ui.Verify your identity' : 'ui.Update your password')}
        description={t(step === 'CREDENTIALS' ? 'auth.passwordOnly' : step === 'VERIFY' ? 'ui.Enter the six-digit verification code.' : 'ui.Your password has expired. Choose a new password to continue.')}
      >
        <AuthIdentity identifier={identifier} onEdit={onUseOtp} disabled={busy} />
      </AuthHeading>

      {step === 'CREDENTIALS' && <>
        <form onSubmit={event => {
          event.preventDefault()
          const input = event.currentTarget.elements.namedItem('password')
          login(input instanceof HTMLInputElement ? input.value : undefined)
        }} className="auth-form">
          {/* Preserve the username association for password managers without asking for it twice. */}
          <input type="text" name="username" autoComplete="username" value={identifier} readOnly hidden />
          <div className="auth-password-field">
            <AuthInput id="password-login-password" name="password" label={t('ui.Password')} type={visible ? 'text' : 'password'}
              autoComplete="current-password" value={password} autoFocus onChange={event => { setPassword(event.target.value); setErrorMessage('') }}
              required maxLength={72} disabled={busy} className="auth-input--password" />
            <button type="button" className="auth-password-toggle" disabled={busy} onClick={() => setVisible(value => !value)}
              aria-label={t(visible ? 'ui.Hide password' : 'ui.Show password')} aria-pressed={visible}>{t(visible ? 'ui.Hide' : 'ui.Show')}</button>
          </div>
          <div className="auth-password-links"><Link to="/forgot-password">{t('ui.Forgot password?')}</Link></div>
          <AuthError message={errorMessage} retrySeconds={retrySeconds} />
          <AuthButton type="submit" loading={pending === 'login'} loadingLabel={t('auth.signingIn')} disabled={isBlocked('login')}>{t('ui.Log in')}</AuthButton>
          <AuthBack onClick={onUseOtp} disabled={busy}>{t('auth.backToMethods')}</AuthBack>
        </form>
      </>}

      {step === 'VERIFY' && <form onSubmit={event => { event.preventDefault(); verify(otp) }} className="auth-form">
        <AuthCodeInput id="password-login-otp" value={otp} onChange={code => { setOtp(code); setErrorMessage('') }}
          onComplete={verify} disabled={busy} invalid={Boolean(errorMessage)} />
        <AuthError message={errorMessage} retrySeconds={retrySeconds} />
        <AuthButton type="submit" loading={pending === 'verify'} loadingLabel={t('auth.verifying')} disabled={!isCompleteOtp(otp) || isBlocked('verify')}>{t('ui.Verify')}</AuthButton>
        <AuthBack disabled={busy} onClick={() => { setOtp(''); setMfaToken(''); setErrorMessage(''); setStep('CREDENTIALS') }} />
      </form>}

      {step === 'NEW_PASSWORD' && <form className="auth-form" onSubmit={event => {
        event.preventDefault()
        const input = event.currentTarget.elements.namedItem('expired-new-password')
        updatePassword(input instanceof HTMLInputElement ? input.value : undefined)
      }}>
        <AuthInput id="expired-new-password" label={t('ui.New password')} type="password" autoComplete="new-password"
          value={newPassword} onChange={event => { setNewPassword(event.target.value); setErrorMessage('') }} minLength={8} maxLength={72} required disabled={busy} />
        <PasswordRequirements value={newPassword} />
        <AuthError message={errorMessage} retrySeconds={retrySeconds} />
        <AuthButton type="submit" loading={busy} disabled={isBlocked('password')}>{t('ui.Update password')}</AuthButton>
        <AuthBack onClick={onUseOtp} disabled={busy} />
      </form>}
    </div>
  )
}
