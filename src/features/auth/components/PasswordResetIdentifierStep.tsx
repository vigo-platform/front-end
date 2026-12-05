import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import OtpChannelSelector from './OtpChannelSelector'
import type { OtpChannel } from '../types/auth-config.types'
import Icon from '../../../shared/components/Icon'
import { NoticeBanner } from '../../../shared/components/ui'

interface PasswordResetIdentifierStepProps {
  channels: OtpChannel[]
  channel: OtpChannel
  onChannelChange: (channel: OtpChannel) => void
  identifier: string
  onIdentifierChange: (value: string) => void
  errorMessage: string
  isLoading: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

function PasswordResetIdentifierStep({
  channels,
  channel,
  onChannelChange,
  identifier,
  onIdentifierChange,
  errorMessage,
  isLoading,
  onSubmit,
}: PasswordResetIdentifierStepProps) {
  const isEmail = channel === 'EMAIL'

  return (
    <>
      <div className="mb-7">
        <p className="eyebrow">Account recovery</p>
        <h1 className="display mt-3 text-[28px] text-ink">Reset your password</h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          Enter the email address or phone number linked to your account.
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <OtpChannelSelector channels={channels} value={channel} onChange={onChannelChange} />

        <div className="flex flex-col gap-2">
          <label htmlFor="reset-identifier" className="label">
            {isEmail ? 'Email address' : 'Phone number'}
          </label>
          <input
            id="reset-identifier"
            type={isEmail ? 'email' : 'tel'}
            inputMode={isEmail ? 'email' : 'tel'}
            autoComplete={isEmail ? 'email' : 'tel'}
            placeholder={isEmail ? 'you@example.com' : '09123456789'}
            value={identifier}
            onChange={(event) => onIdentifierChange(event.target.value)}
            required
            className="field"
          />
        </div>

        {errorMessage && <NoticeBanner tone="danger">{errorMessage}</NoticeBanner>}

        <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
          {isLoading ? 'Sending code...' : 'Send verification code'}
          {!isLoading && <Icon name="arrow-right" size={15} className="rtl:-scale-x-100" />}
        </button>
      </form>

      <p className="mt-8 border-t border-line pt-6 text-center text-[11.5px] text-muted">
        Remember your password?{' '}
        <Link to="/login" className="font-bold text-ink hover:underline">
          Log in
        </Link>
      </p>
    </>
  )
}

export default PasswordResetIdentifierStep
