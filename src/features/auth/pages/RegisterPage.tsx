import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import RegisterIdentifierStep from '../components/RegisterIdentifierStep'
import { authService } from '../services/auth.service'
import { ApiError } from '../../../shared/api/client'
import { useAuthConfig } from '../hooks/useAuthConfig'
import type { OtpChannel } from '../types/auth-config.types'
import { useAuth } from '../context/auth-context'
import Icon from '../../../shared/components/Icon'

type RegisterStep = 'IDENTIFIER' | 'VERIFY' | 'COMPLETE' | 'SUCCESS'

function RegisterPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const { config, settings, isLoading: isConfigLoading, error: configError } =
    useAuthConfig()

  const availableChannels = config.signup.enabledChannels

  const [selectedChannel, setSelectedChannel] =
    useState<OtpChannel | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [step, setStep] = useState<RegisterStep>('IDENTIFIER')

  const [otp, setOtp] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')

  const [mfaToken, setMfaToken] = useState('')
  const [tempToken, setTempToken] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const activeChannel = selectedChannel && availableChannels.includes(selectedChannel)
    ? selectedChannel
    : availableChannels[0] ?? 'EMAIL'

  const isEmail = activeChannel === 'EMAIL'

  function handleError(error: unknown) {
    if (error instanceof ApiError) {
      setErrorMessage(error.message)
    } else {
      setErrorMessage('Unable to connect to the server. Please try again.')
    }
  }

  async function handleIdentifierSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    setErrorMessage('')

    if (!activeChannel) return

    try {
      setIsLoading(true)

      const response = await authService.initiateSignup({
        identifier: identifier.trim(),
      })

      setMfaToken(response.data.mfaToken)
      setStep('VERIFY')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleVerifySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    try {
      setIsLoading(true)

      const response = await authService.verifySignup({
        mfaToken,
        otp,
      })

      setTempToken(response.data.registrationToken)
      setStep('COMPLETE')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleResendCode() {
    setErrorMessage('')

    try {
      setIsLoading(true)

      const response = await authService.initiateSignup({
        identifier: identifier.trim(),
      })

      setMfaToken(response.data.mfaToken)
      setOtp('')
    } catch (error) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleCompleteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    try {
      setIsLoading(true)

      const response = await authService.completeSignup({
        registrationToken: tempToken,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
      })

      if (response.data.tokens) {
        await signIn(response.data.tokens)
        navigate('/dashboard')
        return
      }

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
      setStep('IDENTIFIER')
      setOtp('')
    } else if (step === 'COMPLETE') {
      setStep('VERIFY')
    }
  }

  const inputClassName = 'field'

  const labelClassName = 'label'

  return (
    <AuthLayout>
      <div className="w-full">
        {step === 'IDENTIFIER' && (
          <RegisterIdentifierStep
            availableChannels={availableChannels}
            activeChannel={activeChannel}
            isConfigLoading={isConfigLoading}
            isRegistrationDisabled={settings?.registerEnabled !== true}
            configError={configError ?? ''}
            errorMessage={errorMessage}
            isLoading={isLoading}
            identifier={identifier}
            onIdentifierChange={setIdentifier}
            onChannelChange={setSelectedChannel}
            onSubmit={handleIdentifierSubmit}
          />
        )}

        {step === 'VERIFY' && (
          <>
            <div className="mb-7">
              <p className="eyebrow">Verification</p>
              <h1 className="display mt-3 text-[28px] text-ink">Verify your contact</h1>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Enter the verification code sent to your {isEmail ? 'email address' : 'phone number'}.
              </p>
            </div>

            <form onSubmit={handleVerifySubmit} className="flex flex-col gap-4">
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

              <p className="text-[11.5px] text-muted">
                Didn't receive the code?{' '}
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={isLoading}
                  className="font-bold text-ink hover:underline disabled:opacity-50"
                >
                  Resend code
                </button>
              </p>

              {errorMessage && (
                <p role="alert" className="rounded-[12px] border border-[#ecc9bd] bg-[#fdf1ec] px-3.5 py-3 text-[12px] text-[#8f2e17]">
                  {errorMessage}
                </p>
              )}

              <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
                {isLoading ? 'Verifying...' : 'Verify'}
              </button>

              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink"
              >
                Back
              </button>
            </form>
          </>
        )}

        {step === 'COMPLETE' && (
          <>
            <div className="mb-7">
              <p className="eyebrow">Almost there</p>
              <h1 className="display mt-3 text-[28px] text-ink">Complete your registration</h1>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                Finish setting up your account with your name and password.
              </p>
            </div>

            <form onSubmit={handleCompleteSubmit} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="firstName" className={labelClassName}>
                    First name
                  </label>

                  <input
                    id="firstName"
                    type="text"
                    autoComplete="given-name"
                    placeholder="First name"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    required
                    className={inputClassName}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="lastName" className={labelClassName}>
                    Last name
                  </label>

                  <input
                    id="lastName"
                    type="text"
                    autoComplete="family-name"
                    placeholder="Last name"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    required
                    className={inputClassName}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="password" className={labelClassName}>
                  Password
                </label>

                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={8}
                    maxLength={72}
                    pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}"
                    required
                    className={`${inputClassName} pe-12`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted transition hover:text-ink"
                  >
                    <Icon name={showPassword ? 'eye-off' : 'eye'} size={16} />
                  </button>
                </div>
                <p className="text-[11px] leading-5 text-faint">
                  At least 8 characters, with upper and lower case letters and a number.
                </p>
              </div>

              {errorMessage && (
                <p role="alert" className="rounded-[12px] border border-[#ecc9bd] bg-[#fdf1ec] px-3.5 py-3 text-[12px] text-[#8f2e17]">
                  {errorMessage}
                </p>
              )}

              <button type="submit" disabled={isLoading} className="btn btn-primary mt-1 w-full">
                {isLoading ? 'Creating account...' : 'Create account'}
              </button>

              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-muted hover:text-ink"
              >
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
            <h1 className="display mt-5 text-[28px] text-ink">Account created</h1>
            <p className="mt-2 mb-6 text-[13px] leading-6 text-muted">
              Your account is ready. You can now log in to continue.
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

export default RegisterPage