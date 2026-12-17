import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKey, type AthleteApi, type Session, type Verified } from './api'
import { Button, Field, Icon } from './ui'
import { asciiDigits } from './utils'

export default function AcceptAthleteInvitation({ api, loginHref = '/login', demo = false }: { api: AthleteApi; loginHref?: string; demo?: boolean }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [session, setSession] = useState<Session>()
  const [verified, setVerified] = useState<Verified & { expiresAt: number }>()
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)
  const heading = useRef<HTMLHeadingElement>(null)
  const stage = accepted ? 3 : verified ? 2 : session ? 1 : 0
  useEffect(() => {
    if (!session || accepted) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [session, accepted])
  useEffect(() => { if (stage > 0) heading.current?.focus() }, [stage])
  const expires = verified?.expiresAt ?? (session ? Date.parse(session.otpExpiresAt) : NaN)
  const seconds = Math.max(0, Math.ceil((expires - now) / 1000))
  const digits = new Intl.NumberFormat(i18n.language, { minimumIntegerDigits: 2, useGrouping: false })
  const time = `${digits.format(Math.floor(seconds / 60))}:${digits.format(seconds % 60)}`
  const run = async (callback: () => Promise<void>) => {
    if (busy) return
    setBusy(true); setError('')
    try { await callback(); setNow(Date.now()) } catch (failure) { setError(errorKey(failure)) } finally { setBusy(false) }
  }
  const restart = () => { setSession(undefined); setVerified(undefined); setError(''); heading.current?.focus() }
  return <section className="mx-auto w-full max-w-md space-y-5 text-fg">
    <span className="grid size-12 place-items-center rounded-xl bg-brand text-on-brand"><Icon name={accepted ? 'check' : 'mail'}/></span>
    <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold">{t(accepted ? 'success' : verified ? verified.nextStep === 'SET_PASSWORD' ? 'newPassword' : 'existingPassword' : session ? 'verify' : 'accept')}</h1>
    {error && <p role="alert" className="rounded-xl bg-danger-surface p-3 text-sm text-danger-fg">{t(error)}</p>}
    {!session && !accepted && <form key="invite" className="space-y-4" onSubmit={event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      void run(async () => setSession(await api.start(asciiDigits(String(fields.get('code')).trim()), String(fields.get('email')).trim())))
    }}>
      <p className="text-sm leading-7 text-fg-secondary">{t('acceptHint')}</p>
      {demo && <p className="rounded-xl bg-surface-muted p-3 text-sm leading-6">{t('demoCode')}</p>}
      <Field label={t('code')} dir="ltr" name="code" required pattern="[A-Za-z0-9۰-۹٠-٩]{5}" maxLength={5} autoComplete="off"/>
      <Field label={t('email')} dir="ltr" name="email" type="email" required autoComplete="email"/>
      <Button type="submit" variant="primary" disabled={busy} className="w-full">{t('sendOtp')}</Button>
    </form>}
    {session && !accepted && <p className="text-sm text-fg-secondary">{Number.isFinite(seconds) && seconds > 0 ? t('timeLeft', { time }) : t('expired')}</p>}
    {session && !verified && !accepted && <form key="otp" className="space-y-4" onSubmit={event => {
      event.preventDefault()
      const otp = asciiDigits(String(new FormData(event.currentTarget).get('otp')).trim())
      void run(async () => { const result = await api.verify(session.sessionId, otp); setVerified({ ...result, expiresAt: Date.now() + result.expiresIn * 1000 }) })
    }}>
      <p className="text-sm text-fg-secondary">{t('otpHint', { email: `\u2066${session.maskedEmail}\u2069` })}</p>
      {demo && <p className="text-sm">{t('demoOtp')}</p>}
      <Field label={t('otp')} dir="ltr" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9۰-۹٠-٩]+" required/>
      <div className="flex flex-wrap gap-2"><Button type="submit" variant="primary" disabled={busy || !(seconds > 0)}>{t('verify')}</Button><Button disabled={busy} onClick={() => void run(async () => { const result = await api.resendOtp(session.sessionId); setSession({ ...session, ...result }) })}>{t('resendOtp')}</Button></div>
    </form>}
    {session && verified && !accepted && <form key="password" className="space-y-4" onSubmit={event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      const password = String(fields.get('password'))
      if (verified.nextStep === 'SET_PASSWORD' && fields.get('confirm') !== password) { setError('mismatch'); return }
      void run(async () => {
        const result = await api.complete(session.sessionId, verified.registrationToken, password)
        if (result.invitationStatus !== 'ACCEPTED' || result.status !== 'CONNECTED') throw new Error('Incomplete acceptance')
        setSession(undefined); setVerified(undefined); setAccepted(true)
      })
    }}>
      {demo && <p className="rounded-xl bg-surface-muted p-3 text-sm">{t('demoCode')}</p>}
      <Field label={t('password')} dir="ltr" name="password" type="password" required autoComplete={verified.nextStep === 'SET_PASSWORD' ? 'new-password' : 'current-password'}/>
      {verified.nextStep === 'SET_PASSWORD' && <Field label={t('confirmPassword')} dir="ltr" name="confirm" type="password" required autoComplete="new-password"/>}
      <Button type="submit" variant="primary" disabled={busy || !(seconds > 0)}>{t('complete')}</Button>
    </form>}
    {session && !accepted && <Button disabled={busy} onClick={restart}>{t('restart')}</Button>}
    {accepted && <div className="space-y-4"><p className="text-sm text-fg-secondary">{t('successHint')}</p>{!demo && <a href={loginHref} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand">{t('login')}</a>}</div>}
  </section>
}