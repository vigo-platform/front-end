import type { FormEventHandler } from 'react'
import { Link } from 'react-router-dom'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import Icon from '../../../shared/components/Icon'
import { NoticeBanner } from '../../../shared/components/ui'

interface RegisterIdentifierStepProps {
  availableChannels: OtpChannel[]
  activeChannel: OtpChannel
  isConfigLoading: boolean
  isRegistrationDisabled: boolean
  configError: string
  errorMessage: string
  isLoading: boolean
  identifier: string
  onIdentifierChange: (value: string) => void
  onChannelChange: (channel: OtpChannel) => void
  onSubmit: FormEventHandler<HTMLFormElement>
}

function RegisterIdentifierStep({
  availableChannels,
  activeChannel,
  isConfigLoading,
  isRegistrationDisabled,
  configError,
  errorMessage,
  isLoading,
  identifier,
  onIdentifierChange,
  onChannelChange,
  onSubmit,
}: RegisterIdentifierStepProps) {
  const isEmail = activeChannel === 'EMAIL'
  const inputClassName = 'field'
  const labelClassName = 'label'

  return (
    <>
      <div className="mb-7">
        <p className="eyebrow">New account</p>
        <h1 className="display mt-3 text-[28px] text-ink">Create your account</h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          Join Vigo to bring your training and coaching together.
        </p>
      </div>

      {isConfigLoading ? (
        <p className="text-[12px] text-muted">Loading registration options...</p>
      ) : isRegistrationDisabled ? (
        <NoticeBanner tone="info">
          {configError || 'Registration is currently disabled. Please try again later.'}
        </NoticeBanner>
      ) : availableChannels.length === 0 ? (
        <NoticeBanner tone="info">Registration is currently unavailable. Please try again later.</NoticeBanner>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <OtpChannelSelector
            channels={availableChannels}
            value={activeChannel}
            onChange={onChannelChange}
          />

          <div className="flex flex-col gap-2">
            <label htmlFor="identifier" className={labelClassName}>
              {isEmail ? 'Email address' : 'Phone number'}
            </label>
            <input
              id="identifier"
              type={isEmail ? 'email' : 'tel'}
              inputMode={isEmail ? 'email' : 'tel'}
              autoComplete={isEmail ? 'email' : 'tel'}
              placeholder={isEmail ? 'you@example.com' : 'Enter your phone number'}
              value={identifier}
              onChange={(event) => onIdentifierChange(event.target.value)}
              required
              className={inputClassName}
            />
            <p className="text-[11px] leading-5 text-faint">
              {isEmail
                ? "We'll send a verification code to this email address."
                : "We'll use this phone number for your registration."}
            </p>
          </div>

          {configError && <NoticeBanner tone="danger">{configError}</NoticeBanner>}
          {errorMessage && <NoticeBanner tone="danger">{errorMessage}</NoticeBanner>}

          <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
            {isLoading ? 'Please wait...' : 'Continue'}
            {!isLoading && <Icon name="arrow-right" size={15} className="rtl:-scale-x-100" />}
          </button>
        </form>
      )}

      <p className="mt-8 border-t border-line pt-6 text-center text-[11.5px] text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-ink hover:underline">
          Log in
        </Link>
      </p>
    </>
  )
}

export default RegisterIdentifierStep
