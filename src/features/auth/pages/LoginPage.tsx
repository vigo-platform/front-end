import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import OtpLoginIdentifierStep from '../components/OtpLoginIdentifierStep'
import { authService } from '../services/auth.service'
import { ApiError } from '../../../shared/api/client'
import { useAuthConfig } from '../hooks/useAuthConfig'
import type { OtpChannel } from '../types/auth-config.types'
import PasswordLoginForm from '../components/PasswordLoginForm'
import { useAuth } from '../context/auth-context'

type LoginStep = 'IDENTIFIER' | 'VERIFY' | 'NEW_PASSWORD'

function LoginPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const { config, settings, isLoading: isConfigLoading, error: configError } =
    useAuthConfig()

  const availableChannels = config.login.enabledChannels

  const [selectedChannel, setSelectedChannel] =
    useState<OtpChannel | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [otp, setOtp] = useState('')
  const [mfaToken, setMfaToken] = useState('')
  const [passwordChangeToken, setPasswordChangeToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [step, setStep] = useState<LoginStep>('IDENTIFIER')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [loginMode, setLoginMode] = useState<'OTP' | 'PASSWORD'>('OTP')

  const activeChannel = selectedChannel && availableChannels.includes(selectedChannel)
    ? selectedChannel
    : availableChannels[0] ?? 'EMAIL'

  function handleError(error: unknown) {
    if (error instanceof ApiError) {
      setErrorMessage(error.message)
    } else {
      setErrorMessage('Unable to connect to the server. Please try again.')
    }
  }

  async function handleRequestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    if (!activeChannel) return

    try {
      setIsLoading(true)

      const response =
        activeChannel === 'EMAIL'
          ? await authService.loginWithEmailOtp({
              email: identifier.trim(),
            })
          : await authService.loginWithPhoneOtp({
              phone: identifier.trim(),
            })

      setMfaToken(response.data.challenge?.mfaToken ?? '')
      setStep('VERIFY')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    try {
      setIsLoading(true)

      const response = await authService.verifyOtp({
        mfaToken,
        otp,
      })

      if (response.data.step === 'SUCCESS' && response.data.tokens) {
        await signIn(response.data.tokens)
        navigate('/dashboard')
        return
      }

      if (response.data.step === 'PASSWORD_CHANGE_REQUIRED' && response.data.passwordChange) {
        setPasswordChangeToken(response.data.passwordChange.passwordChangeToken)
        setStep('NEW_PASSWORD')
        return
      }

      setErrorMessage('Verification is not complete. Please try again.')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleExpiredPasswordSubmit(event: FormEvent<HTMLFormElement>) {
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

  function goBack() {
    setErrorMessage('')
    setOtp('')
    setStep('IDENTIFIER')
  }

  const inputClassName = 'field'

  const labelClassName = 'label'

  const isEmail = activeChannel === 'EMAIL'

  return (
    <AuthLayout>
      {loginMode === 'PASSWORD' ? (
        <PasswordLoginForm
          isConfigLoading={isConfigLoading}
          isLoginDisabled={settings?.loginEnabled !== true}
          configError={configError ?? ''}
          onUseOtp={() => setLoginMode('OTP')}
        />
      ) : (
      <div className="w-full">
        {step === 'IDENTIFIER' && (
          <OtpLoginIdentifierStep
            channels={availableChannels}
            activeChannel={activeChannel}
            isConfigLoading={isConfigLoading}
            isLoginDisabled={settings?.loginEnabled !== true}
            configError={configError ?? ''}
            errorMessage={errorMessage}
            isLoading={isLoading}
            identifier={identifier}
            inputClassName={inputClassName}
            labelClassName={labelClassName}
            onIdentifierChange={setIdentifier}
            onChannelChange={setSelectedChannel}
            onSubmit={handleRequestOtp}
            onUsePassword={() => setLoginMode('PASSWORD')}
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
                Enter the verification code sent to your{' '}
                {isEmail ? 'email address' : 'phone number'}.
              </p>
            </div>

            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="otp" className={labelClassName}>
                  Verification code
                </label>

                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value)}
                  minLength={5}
                  maxLength={6}
                  required
                  className={inputClassName + ' tracking-[0.4em]'}
                />
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-[12px] border border-[#ecc9bd] bg-[#fdf1ec] px-3.5 py-3 text-[12px] leading-5 text-[#8f2e17]"
                >
                  {errorMessage}
                </p>
              )}

              <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
                {isLoading ? 'Verifying...' : 'Verify'}
              </button>

              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-muted transition hover:text-ink"
              >
                Back
              </button>
            </form>
          </>
        )}
      {step === 'NEW_PASSWORD' && (
        <>
          <div className="mb-7">
            <p className="eyebrow">Security</p>
            <h1 className="display mt-3 text-[28px] text-ink">Update your password</h1>
            <p className="mt-2 text-[13px] leading-6 text-muted">
              Your current password has expired. Choose a new password to continue.
            </p>
          </div>
          <form onSubmit={handleExpiredPasswordSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="login-new-password" className={labelClassName}>New password</label>
              <input
                id="login-new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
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
            <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
              {isLoading ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </>
      )}
      </div>
      )}
    </AuthLayout>
  )
}

export default LoginPage