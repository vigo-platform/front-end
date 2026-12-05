import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import PasswordResetIdentifierStep from '../components/PasswordResetIdentifierStep'
import { authService } from '../services/auth.service'
import { ApiError } from '../../../shared/api/client'
import type { OtpChannel } from '../types/auth-config.types'
import Icon from '../../../shared/components/Icon'

type ResetStep = 'IDENTIFIER' | 'VERIFY' | 'NEW_PASSWORD' | 'SUCCESS'
const channels: OtpChannel[] = ['EMAIL', 'PHONE']
const inputClassName = 'field'
const labelClassName = 'label'

function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<ResetStep>('IDENTIFIER')
  const [channel, setChannel] = useState<OtpChannel>('EMAIL')
  const [identifier, setIdentifier] = useState('')
  const [otp, setOtp] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [passwordResetToken, setPasswordResetToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const isEmail = channel === 'EMAIL'

  function handleError(error: unknown) {
    setErrorMessage(error instanceof ApiError ? error.message : 'Unable to connect to the server. Please try again.')
  }

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    try {
      setIsLoading(true)
      const response = await authService.initiatePasswordReset({ identifier: identifier.trim() })
      setMfaToken(response.data.challenge.mfaToken)
      setStep('VERIFY')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    try {
      setIsLoading(true)
      const response = await authService.verifyPasswordReset({ mfaToken, otp })
      if (response.data.step === 'OTP_REQUIRED') {
        setMfaToken(response.data.challenge.mfaToken)
        setChannel(response.data.challenge.channel === 'SMS' ? 'PHONE' : 'EMAIL')
        setOtp('')
        setErrorMessage('A second verification code is required. Check your other verification channel.')
        return
      }
      setPasswordResetToken(response.data.passwordReset.passwordResetToken)
      setStep('NEW_PASSWORD')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }
    try {
      setIsLoading(true)
      await authService.completePasswordReset({ passwordResetToken, newPassword: password })
      setStep('SUCCESS')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  function goBack() {
    setErrorMessage('')
    if (step === 'VERIFY') {
      setOtp('')
      setStep('IDENTIFIER')
    } else if (step === 'NEW_PASSWORD') {
      setStep('VERIFY')
    }
  }

  return (
    <AuthLayout>
      <div className="w-full">
        {step === 'IDENTIFIER' && (
          <PasswordResetIdentifierStep
            channels={channels}
            channel={channel}
            onChannelChange={setChannel}
            identifier={identifier}
            onIdentifierChange={setIdentifier}
            errorMessage={errorMessage}
            isLoading={isLoading}
            onSubmit={requestCode}
          />
        )}

        {step === 'VERIFY' && (
          <>
            <div className="mb-7">
              <p className="eyebrow">Verification</p>
              <h1 className="display mt-3 text-[28px] text-ink">
                Verify your {isEmail ? 'email' : 'phone'}
              </h1>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Enter the verification code sent to {identifier}.
              </p>
            </div>
            <form onSubmit={verifyCode} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="reset-otp" className={labelClassName}>Verification code</label>
                <input
                  id="reset-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value)}
                  minLength={6}
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                  className={inputClassName + ' tracking-[0.4em]'}
                />
              </div>
              {errorMessage && (
                <p role="alert" className="rounded-[12px] border border-[#ecc9bd] bg-[#fdf1ec] px-3.5 py-3 text-[12px] text-[#8f2e17]">
                  {errorMessage}
                </p>
              )}
              <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
                {isLoading ? 'Verifying...' : 'Verify code'}
              </button>
              <button type="button" onClick={goBack} className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink">
                Back
              </button>
            </form>
          </>
        )}

        {step === 'NEW_PASSWORD' && (
          <>
            <div className="mb-7">
              <p className="eyebrow">Security</p>
              <h1 className="display mt-3 text-[28px] text-ink">Create a new password</h1>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Choose a new password for your Vigo account.
              </p>
            </div>
            <form onSubmit={resetPassword} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor="new-password" className={labelClassName}>New password</label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={8}
                    maxLength={72}
                    required
                    className={`${inputClassName} pe-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted transition hover:text-ink"
                  >
                    <Icon name={showPassword ? 'eye-off' : 'eye'} size={16} />
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="confirm-password" className={labelClassName}>Confirm password</label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Enter your password again"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                  className={inputClassName}
                />
              </div>
              {errorMessage && (
                <p role="alert" className="rounded-[12px] border border-[#ecc9bd] bg-[#fdf1ec] px-3.5 py-3 text-[12px] text-[#8f2e17]">
                  {errorMessage}
                </p>
              )}
              <button type="submit" disabled={isLoading} className="btn btn-primary mt-1 w-full">
                {isLoading ? 'Updating password...' : 'Reset password'}
              </button>
              <button type="button" onClick={goBack} className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink">
                Back
              </button>
            </form>
          </>
        )}

        {step === 'SUCCESS' && (
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-ink">
              <Icon name="check" size={22} strokeWidth={2.4} />
            </span>
            <h1 className="display mt-5 text-[28px] text-ink">Password updated</h1>
            <p className="mt-2 mb-6 text-[13px] leading-6 text-muted">
              Your password has been changed. Log in with your new password to continue.
            </p>
            <button type="button" onClick={() => navigate('/login')} className="btn btn-primary w-full">
              Log in
              <Icon name="arrow-right" size={15} className="rtl:-scale-x-100" />
            </button>
          </div>
        )}
      </div>
    </AuthLayout>
  )
}
export default ForgotPasswordPage
