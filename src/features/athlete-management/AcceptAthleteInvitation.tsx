import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Spinner from '../../shared/components/feedback/Spinner'
import { Input } from '../../shared/components/ui'
import { AuthButton } from '../auth/components/AuthControls'
import type { AthleteApi } from './api'
import { Icon } from './ui'
import InvitationCodeInput from './InvitationCodeInput'
import { useInvitationAcceptance } from './useInvitationAcceptance'

function PasswordFields({ creating }: { creating: boolean }) {
  const { t } = useTranslation('athleteManagement')
  const [visible, setVisible] = useState(false)
  const type = visible ? 'text' : 'password'
  return (
    <>
      <div className="relative">
        <Input name="password" dir="ltr" type={type} required label={t('password')}
          autoComplete={creating ? 'new-password' : 'current-password'}
          className="pr-20" />
        <button type="button" className="absolute right-0 bottom-0 h-12 px-3 text-xs font-bold text-fg-secondary"
          onClick={() => setVisible(!visible)} aria-pressed={visible}
          aria-label={t(visible ? 'translation:ui.Hide password' : 'translation:ui.Show password')}>
          {t(visible ? 'translation:ui.Hide' : 'translation:ui.Show')}
        </button>
      </div>
      {creating && <Input name="confirm" dir="ltr" type={type} required autoComplete="new-password" label={t('confirmPassword')} />}
    </>
  )
}

interface Props {
  api: AthleteApi
  linkCode?: string | null
  loginHref?: string
  demo?: boolean
}

export default function AcceptAthleteInvitation({ api, linkCode = null, loginHref = '/login', demo = false }: Props) {
  const { t, i18n } = useTranslation('athleteManagement')
  const { stage, code, setCode, otp, setOtp, pending, error, setError, seconds, retrySeconds, submitBlocked, resent, submit, resend, restart } =
    useInvitationAcceptance(api, linkCode)
  const { step } = stage
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (step !== 'otp') heading.current?.focus({ preventScroll: true }) }, [step])

  const digits = new Intl.NumberFormat(i18n.language, { minimumIntegerDigits: 2, useGrouping: false })
  const clock = (s: number) => `${digits.format(Math.floor(s / 60))}:${digits.format(s % 60)}`
  const busy = pending !== null
  const creating = step === 'password' && stage.verified.nextStep === 'SET_PASSWORD'
  const expired = step !== 'code' && seconds === 0
  const title = step === 'otp' ? 'verify' : step === 'password' ? (creating ? 'newPassword' : 'existingPassword') : 'accept'
  const action = step === 'otp' ? 'verify' : step === 'password' ? 'complete' : 'sendOtp'
  const incomplete = step === 'otp' ? otp.length !== 6 : step === 'code' && code.length !== 5
  const steps = ['code', 'emailStep', 'password']
  const active = step === 'otp' ? 1 : step === 'password' ? 2 : 0

  if (step === 'checking') {
    return <div role="status" className="flex min-h-56 flex-col items-center justify-center gap-5">
      <Spinner size="lg" decorative className="text-success-fg"/>
      <h1 className="text-center">{t('checking')}</h1>
    </div>
  }

  if (step === 'accepted') {
    return <section className="flex flex-col items-center gap-5 py-3 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-success-surface text-success-fg">
        <Icon name="check" size={34} />
      </span>
      <h1 ref={heading} tabIndex={-1} className="outline-none">{t('success')}</h1>
      <p className="text-sm leading-7 text-fg-secondary">{t('successHint')}</p>
      {!demo && <Link to={loginHref} replace className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-on-brand hover:bg-brand-hover">
        {t('login')}<Icon name="arrow" className="rtl:rotate-180" size={18} />
      </Link>}
    </section>
  }

  return (
    <section className="auth-step space-y-6 text-fg">
      <ol className="flex gap-2">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === active ? 'step' : undefined}
            className={`flex flex-1 flex-col gap-2 text-xs ${index === active ? 'font-bold' : 'text-fg-muted'}`}>
            <span className={`h-1 rounded-full ${index <= active ? 'bg-brand' : 'bg-surface-muted'}`} />
            <span className="flex items-center gap-1">
              {index < active && <Icon name="check" size={15} className="text-success-fg" />}{t(label)}
            </span>
          </li>
        ))}
      </ol>
      <div className="space-y-2">
        <h1 ref={heading} tabIndex={-1} className="leading-snug outline-none">{t(title)}</h1>
        <p className="text-sm leading-7 text-fg-secondary">
          {step === 'code' ? t('acceptHint') : step === 'otp' ? t('otpSent') : t(creating ? 'passwordHint' : 'currentHint')}
          {step === 'otp' && <bdi dir="ltr" className="mt-1 block break-all font-semibold text-fg">{stage.session.maskedEmail}</bdi>}
        </p>
      </div>
      <form key={step} className="space-y-5" onChange={() => setError('')}
        onSubmit={event => {
          event.preventDefault()
          void submit(new FormData(event.currentTarget))
        }}>
        {demo && step !== 'password' && <p className="text-sm">{t(step === 'code' ? 'demoCode' : 'demoOtp')}</p>}
        {step === 'password' ? (
          !expired && <fieldset disabled={busy} className="min-w-0 space-y-4"><PasswordFields creating={creating} /></fieldset>
        ) : (
          <InvitationCodeInput otp={step === 'otp'} value={step === 'otp' ? otp : code}
            onChange={value => {
              setError('')
              if (step === 'otp') setOtp(value)
              else setCode(value)
            }} onComplete={value => { if (step === 'otp' && !submitBlocked) void submit(new FormData(), value) }}
            disabled={busy || expired || (step === 'otp' && submitBlocked)} invalid={Boolean(error)} />
        )}
        {step !== 'code' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {expired ? <span role="alert" className="text-danger-fg">{t(step === 'otp' ? 'expired' : 'expiredSession')}</span>
              : <span className="flex items-center gap-1.5 text-fg-secondary tabular-nums">
                  <Icon name="clock" size={16} />{t('timeLeft', { time: clock(seconds) })}
                </span>}
            {step === 'otp' && <AuthButton type="button" variant="ghost" onClick={resend}
              loading={pending === 'resend'} loadingLabel={t('translation:auth.sendingCode')} disabled={busy || retrySeconds > 0}>
              {t('resendOtp')}
            </AuthButton>}
          </div>
        )}
        {resent && !otp && !expired && !error && <p role="status" className="text-sm text-success-fg">{t('resent')}</p>}
        {error && <p role="alert" className="rounded-xl bg-danger-surface px-3 py-2 text-sm leading-6 text-danger-fg">
          {t(error)}
        </p>}
        {retrySeconds > 0 && <p className="text-sm text-fg-secondary">{t(submitBlocked ? 'wait' : 'resendWait', { time: clock(retrySeconds) })}</p>}
        {!expired && <AuthButton type="submit" className="w-full" loading={pending === 'submit'}
          loadingLabel={t(step === 'otp' ? 'translation:auth.verifying' : step === 'code' ? 'translation:auth.sendingCode' : 'translation:auth.working')}
          disabled={busy || incomplete || submitBlocked}>
          {t(action)}<Icon name="arrow" size={18} className="rtl:rotate-180" />
        </AuthButton>}
        <div className="text-center text-xs font-medium text-fg-secondary">
          {step === 'code' ? (
            <Link to="/register" className="inline-flex min-h-9 items-center gap-1 hover:text-fg">
              <Icon name="chevron" size={16} className="ltr:rotate-180" />{t('backToSignup')}
            </Link>
          ) : (
            <AuthButton type="button" variant={expired && step === 'password' ? 'primary' : 'ghost'} disabled={busy} onClick={restart}>
              {t(step === 'otp' ? 'changeCode' : 'restart')}
            </AuthButton>
          )}
        </div>
      </form>
    </section>
  )
}
