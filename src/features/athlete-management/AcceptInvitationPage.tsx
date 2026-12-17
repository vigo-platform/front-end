import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import AuthLayout from '../../auth/components/AuthLayout'
import { apiRequest } from '../../../shared/api/client'
import { createAthleteApi, type AcceptanceSession, type VerifiedAcceptance } from './api'

const api = createAthleteApi(apiRequest)
const input = 'w-full rounded-xl border border-border-default bg-page px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'
const primary = 'w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-on-brand disabled:opacity-50'

export default function AcceptInvitationPage() {
  const { t } = useTranslation('athleteManagement')
  const [step, setStep] = useState<'invite'|'otp'|'password'|'done'>('invite')
  const [code, setCode] = useState('')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [session, setSession] = useState<AcceptanceSession>()
  const [verified, setVerified] = useState<VerifiedAcceptance>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch { setError(t('error')) } finally { setBusy(false) }
  }
  const start = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => { const result = await api.start(code.trim().toUpperCase(), email.trim()); setSession(result); setStep('otp') })
  }
  const verify = (event: FormEvent) => {
    event.preventDefault()
    if (!session) return
    void run(async () => { const result = await api.verify(session.sessionId, otp.trim()); setVerified(result); setStep('password') })
  }
  const complete = (event: FormEvent) => {
    event.preventDefault()
    if (!session || !verified) return
    void run(async () => { await api.complete(session.sessionId, verified.registrationToken, password); setStep('done') })
  }
  return <AuthLayout>
    <div className="space-y-5">
      <div><p className="text-sm font-semibold text-brand">{t('athletes')}</p><h1 className="mt-1 text-2xl font-bold text-fg">{step === 'done' ? '✓' : t('acceptTitle', 'Accept invitation')}</h1><p className="mt-2 text-sm leading-6 text-fg-secondary">{t('acceptDescription', 'Verify your invitation to connect with your coach.')}</p></div>
      {error && <p role="alert" className="rounded-xl bg-danger-surface p-3 text-sm text-danger-fg">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-surface-muted p-3 text-sm text-fg">{notice}</p>}
      {step === 'invite' && <form className="space-y-4" onSubmit={start}>
        <label className="grid gap-1.5 text-sm text-fg-secondary">{t('code')}<input className={input} dir="ltr" autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value.toUpperCase())} maxLength={5} required/></label>
        <label className="grid gap-1.5 text-sm text-fg-secondary">{t('email')}<input className={input} dir="ltr" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required/></label>
        <button className={primary} disabled={busy}>{t('continue', 'Continue')}</button>
      </form>}
      {step === 'otp' && <form className="space-y-4" onSubmit={verify}>
        <p className="text-sm text-fg-secondary">{t('otpSent', 'Enter the verification code sent to the email address associated with this invitation.')}</p>
        <label className="grid gap-1.5 text-sm text-fg-secondary">OTP<input className={input} dir="ltr" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={event => setOtp(event.target.value.replace(/[^0-9]/g,''))} required/></label>
        <button className={primary} disabled={busy}>{t('verify', 'Verify')}</button>
        <button type="button" className="w-full text-sm text-fg-secondary underline" disabled={busy} onClick={() => void run(async () => { await api.resendOtp(session!.sessionId); setNotice(t('otpResent', 'A new code has been sent.')) })}>{t('resendOtp', 'Resend code')}</button>
      </form>}
      {step === 'password' && <form className="space-y-4" onSubmit={complete}>
        <p className="text-sm text-fg-secondary">{t(verified?.nextStep === 'ENTER_PASSWORD' ? 'existingPasswordHint' : 'newPasswordHint', 'Choose a password to finish connecting your account.')}</p>
        <label className="grid gap-1.5 text-sm text-fg-secondary">{t('password', 'Password')}<input className={input} dir="ltr" type="password" autoComplete="new-password" minLength={8} maxLength={32} value={password} onChange={event => setPassword(event.target.value)} required/></label>
        <button className={primary} disabled={busy || password.length < 8}>{t('finish', 'Finish')}</button>
      </form>}
      {step === 'done' && <div className="space-y-3"><p className="text-sm leading-6 text-fg-secondary">{t('accepted', 'Your invitation has been accepted. Your coach connection is now active.')}</p><a className={primary + ' block text-center'} href="/login">{t('login', 'Go to sign in')}</a></div>}
    </div>
  </AuthLayout>
}
