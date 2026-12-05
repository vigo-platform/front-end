import type { FormEventHandler } from 'react'
import { Link } from 'react-router-dom'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import Icon from '../../../shared/components/Icon'
import { NoticeBanner } from '../../../shared/components/ui'

interface OtpLoginIdentifierStepProps {
  channels: OtpChannel[]
  activeChannel: OtpChannel
  isConfigLoading: boolean
  isLoginDisabled: boolean
  configError: string
  errorMessage: string
  isLoading: boolean
  identifier: string
  inputClassName: string
  labelClassName: string
  onIdentifierChange: (value: string) => void
  onChannelChange: (channel: OtpChannel) => void
  onSubmit: FormEventHandler<HTMLFormElement>
  onUsePassword: () => void
}

function OtpLoginIdentifierStep({
  channels,
  activeChannel,
  isConfigLoading,
  isLoginDisabled,
  configError,
  errorMessage,
  isLoading,
  identifier,
  inputClassName,
  labelClassName,
  onIdentifierChange,
  onChannelChange,
  onSubmit,
  onUsePassword,
}: OtpLoginIdentifierStepProps) {
  const isEmail = activeChannel === 'EMAIL'

  return (
    <>
      <div className="mb-7">
        <p className="eyebrow">Sign in</p>
        <h1 className="display mt-3 text-[28px] text-ink">Welcome back</h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          Log in to your Vigo workspace and pick up where you left off.
        </p>
      </div>

      {isConfigLoading ? (
        <p className="text-[12px] text-muted">Loading login options...</p>
      ) : isLoginDisabled ? (
        <NoticeBanner tone="info">
          {configError || 'Login is currently disabled. Please try again later.'}
        </NoticeBanner>
      ) : channels.length === 0 ? (
        <NoticeBanner tone="info">Login is currently unavailable. Please try again later.</NoticeBanner>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <OtpChannelSelector channels={channels} value={activeChannel} onChange={onChannelChange} />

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
              We'll send a verification code to your {isEmail ? 'email address' : 'phone number'}.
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

      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        <button type="button" onClick={onUsePassword} className="text-[11.5px] font-semibold text-ink hover:underline">
          Log in with password instead
        </button>
        <Link to="/forgot-password" className="text-[11.5px] font-medium text-muted hover:text-ink hover:underline">
          Forgot password?
        </Link>
      </div>

      <p className="mt-8 border-t border-line pt-6 text-center text-[11.5px] text-muted">
        New to Vigo?{' '}
        <Link to="/register" className="font-bold text-ink hover:underline">
          Create an account
        </Link>
      </p>
    </>
  )
}

export default OtpLoginIdentifierStep
