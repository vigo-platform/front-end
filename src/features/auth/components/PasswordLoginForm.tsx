import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../context/auth-context'
import { authService } from '../services/auth.service'
import Icon from '../../../shared/components/Icon'
import { NoticeBanner } from '../../../shared/components/ui'

type Step = 'CREDENTIALS' | 'VERIFY' | 'NEW_PASSWORD'

interface PasswordLoginFormProps {
  isConfigLoading: boolean
  isLoginDisabled: boolean
  configError: string
  onUseOtp: () => void
}

function PasswordLoginForm({
  isConfigLoading,
  isLoginDisabled,
  configError,
  onUseOtp,
}: PasswordLoginFormProps) {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [passwordChangeToken, setPasswordChangeToken] = useState('')
  const [step, setStep] = useState<Step>('CREDENTIALS')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  function handleError(error: unknown) {
    setErrorMessage(
      error instanceof ApiError
        ? error.message
        : 'Unable to connect to the server. Please try again.',
    )
  }

  async function handleCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    try {
      setIsLoading(true)
      const response = await authService.loginWithPassword({
        identifier: identifier.trim(),
        password,
      })

      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate('/dashboard')
        return
      }

      if (response.data.step === 'OTP_REQUIRED' && response.data.challenge) {
        setMfaToken(response.data.challenge.mfaToken)
        setStep('VERIFY')
        return
      }

      if (
        response.data.step === 'PASSWORD_CHANGE_REQUIRED' &&
        response.data.passwordChange
      ) {
        setPasswordChangeToken(response.data.passwordChange.passwordChangeToken)
        setStep('NEW_PASSWORD')
        return
      }

      setErrorMessage('The server returned an unsupported login response.')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    try {
      setIsLoading(true)
      const response = await authService.verifyOtp({ mfaToken, otp })

      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate('/dashboard')
        return
      }

      if (
        response.data.step === 'PASSWORD_CHANGE_REQUIRED' &&
        response.data.passwordChange
      ) {
        setPasswordChangeToken(response.data.passwordChange.passwordChangeToken)
        setStep('NEW_PASSWORD')
        return
      }

      setErrorMessage('The server returned an unsupported verification response.')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handlePasswordUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    if (newPassword.trim().length === 0) {
      setErrorMessage('Password cannot contain only whitespace.')
      return
    }

    try {
      setIsLoading(true)
      const response = await authService.completeExpiredPassword({
        passwordChangeToken,
        newPassword,
      })

      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate('/dashboard')
        return
      }

      navigate('/login', {
        replace: true,
        state: { message: 'Your password was updated. Please sign in.' },
      })
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full">
      <div className="mb-7">
        <p className="eyebrow">Sign in</p>
        <h1 className="display mt-3 text-[28px] text-ink">
          {step === 'CREDENTIALS'
            ? 'Log in with your password'
            : step === 'VERIFY'
              ? 'Verify your identity'
              : 'Update your password'}
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          {step === 'CREDENTIALS'
            ? 'Enter your email or phone number and password.'
            : step === 'VERIFY'
              ? 'Enter the six-digit verification code.'
              : 'Your password has expired. Choose a new password to continue.'}
        </p>
      </div>

      {step === 'CREDENTIALS' && (
        isConfigLoading ? (
          <p className="text-[12px] text-muted">Loading login options...</p>
        ) : isLoginDisabled ? (
          <NoticeBanner tone="info">
            {configError || 'Login is currently disabled. Please try again later.'}
          </NoticeBanner>
        ) : (
          <form onSubmit={handleCredentials} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="password-login-identifier" className="label">
                Email or phone number
              </label>
              <input
                id="password-login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
                className="field"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="password-login-password" className="label">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[11px] font-semibold text-muted hover:text-ink hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                id="password-login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                maxLength={72}
                className="field"
              />
            </div>

            {errorMessage && <NoticeBanner tone="danger">{errorMessage}</NoticeBanner>}

            <button type="submit" disabled={isLoading} className="btn btn-primary mt-1 w-full">
              {isLoading ? 'Signing in...' : 'Log in'}
              {!isLoading && <Icon name="arrow-right" size={15} className="rtl:-scale-x-100" />}
            </button>
          </form>
        )
      )}

      {step === 'VERIFY' && (
        <form onSubmit={handleVerify} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="password-login-otp" className="label">
              Verification code
            </label>
            <input
              id="password-login-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
              minLength={6}
              maxLength={6}
              pattern="[0-9]{6}"
              required
              className="field tracking-[0.4em]"
            />
          </div>

          {errorMessage && <NoticeBanner tone="danger">{errorMessage}</NoticeBanner>}

          <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
            {isLoading ? 'Verifying...' : 'Verify'}
          </button>
          <button
            type="button"
            onClick={() => setStep('CREDENTIALS')}
            className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink"
          >
            <Icon name="arrow-left" size={13} className="rtl:-scale-x-100" />
            Back
          </button>
        </form>
      )}

      {step === 'NEW_PASSWORD' && (
        <form onSubmit={handlePasswordUpdate} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="expired-new-password" className="label">
              New password
            </label>
            <input
              id="expired-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={8}
              maxLength={72}
              required
              className="field"
            />
          </div>

          {errorMessage && <NoticeBanner tone="danger">{errorMessage}</NoticeBanner>}

          <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
            {isLoading ? 'Updating...' : 'Update password'}
          </button>
        </form>
      )}

      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        <button type="button" onClick={onUseOtp} className="text-[11.5px] font-semibold text-ink hover:underline">
          Use a verification code instead
        </button>
        <Link to="/forgot-password" className="text-[11.5px] font-medium text-muted hover:text-ink hover:underline">
          Forgot password?
        </Link>
      </div>
    </div>
  )
}

export default PasswordLoginForm
