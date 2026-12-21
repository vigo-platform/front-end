import { useEffect, useRef, useState } from 'react'
import { retryAfterSeconds } from '../../shared/api/error-codes'
import { errorKey, type AthleteApi, type Session, type Verified } from './api'

type Stage =
  | { step: 'code' | 'checking' | 'accepted' }
  | { step: 'otp'; session: Session }
  | { step: 'password'; session: Session; verified: Verified; expiresAt: number }

function invitationError(failure: unknown) {
  const { code, status } = (failure ?? {}) as { code?: string; status?: number }
  switch (code) {
    case 'LOGIN_TEMPORARILY_LOCKED': return 'loginLocked'
    case 'OTP_DELIVERY_UNAVAILABLE':
    case 'AUTH_SERVICE_UNAVAILABLE': return 'unavailable'
    case 'INVALID_REGISTRATION_TOKEN': return 'expiredSession'
    case 'INVALID_INVITATION': return 'invalidInvite'
    case 'REGISTRATION_IN_PROGRESS': return 'processing'
    case 'INVALID_PASSWORD_LENGTH': return 'passwordTooLong'
    case 'REGISTRATION_DISABLED':
    case 'OTP_CHANNEL_DISABLED': return 'unavailable'
    default: return status === 409 ? 'invalidInvite' : errorKey(failure)
  }
}

function otpStage(session: Session): Stage {
  if (!session?.sessionId || !session.maskedEmail || !Number.isFinite(Date.parse(session.otpExpiresAt))) {
    throw new Error('Invalid invitation challenge')
  }
  return { step: 'otp', session }
}

export function useInvitationAcceptance(api: AthleteApi, linkCode: string | null) {
  const autoStart = linkCode !== null && /^[A-Z0-9]{5}$/.test(linkCode)
  const [stage, setStage] = useState<Stage>({ step: autoStart ? 'checking' : 'code' })
  const [code, setCode] = useState(autoStart ? linkCode : '')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState(linkCode !== null && !autoStart ? 'invalidCode' : '')
  const [pending, setPending] = useState<'submit' | 'resend' | null>(null)
  const [resent, setResent] = useState(false)
  const [now, setNow] = useState(Date.now)
  const [limit, setLimit] = useState<{ until: number; deliveryOnly: boolean }>()
  const initialRequest = useRef<Promise<Session> | null>(null)
  const requestLock = useRef(false)
  const retrySeconds = Math.max(0, Math.ceil(((limit?.until ?? 0) - now) / 1000))
  const submitBlocked = retrySeconds > 0 && (!limit?.deliveryOnly || stage.step === 'code')
  const deadline = stage.step === 'password' ? stage.expiresAt
    : stage.step === 'otp' ? Date.parse(stage.session.otpExpiresAt) : 0
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))

  const timing = seconds > 0 || retrySeconds > 0
  useEffect(() => {
    if (!timing) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [timing])

  function handleFailure(failure: unknown) {
    const key = invitationError(failure)
    const { code } = (failure ?? {}) as { code?: string }
    const retry = retryAfterSeconds(failure)
    if ((key === 'rateLimit' || key === 'loginLocked') && retry > 0) {
      setLimit({ until: Date.now() + retry * 1000, deliveryOnly: code === 'OTP_COOLDOWN' })
      if (key === 'loginLocked') setError(key)
      return
    }
    if (key === 'expiredSession' || key === 'invalidInvite') setStage({ step: 'code' })
    setError(key)
  }

  useEffect(() => {
    if (!autoStart) return
    // React StrictMode replays effects. Reuse the first delivery request.
    let active = true
    initialRequest.current ??= api.start(linkCode)
    initialRequest.current.then(session => {
      if (active) setStage(otpStage(session))
    }).catch(failure => {
      if (!active) return
      setStage({ step: 'code' })
      handleFailure(failure)
    }).finally(() => {
      if (active) setNow(Date.now())
    })
    return () => { active = false }
  }, [api, autoStart, linkCode])

  function restart() {
    setStage({ step: 'code' })
    setError('')
    setResent(false)
    setOtp('')
    setCode('')
  }

  async function run(action: 'submit' | 'resend', request: () => Promise<void>) {
    if (requestLock.current || (action === 'resend' ? retrySeconds > 0 : submitBlocked)) return
    requestLock.current = true
    setPending(action)
    setError('')
    setResent(false)
    try {
      await request()
    } catch (failure) {
      if (action === 'resend' && invitationError(failure) === 'invalidOtp') {
        restart()
        setError('expiredSession')
      } else {
        handleFailure(failure)
      }
    } finally {
      setNow(Date.now())
      requestLock.current = false
      setPending(null)
    }
  }

  function resend() {
    if (stage.step !== 'otp') return
    const { session } = stage
    return run('resend', async () => {
      const result = await api.resendOtp(session.sessionId)
      setStage(otpStage({ ...session, ...result }))
      setOtp('')
      setResent(true)
    })
  }

  function submit(fields: FormData, submittedOtp = otp) {
    return run('submit', async () => {
      if (stage.step === 'code') {
        if (!/^[A-Z0-9]{5}$/.test(code)) return setError('invalidCode')
        setStage(otpStage(await api.start(code)))
        setOtp('')
      } else if (stage.step === 'otp') {
        if (deadline <= Date.now() || !/^\d{6}$/.test(submittedOtp)) return setError('invalidOtp')
        const verified = await api.verify(stage.session.sessionId, submittedOtp)
        if (!verified?.registrationToken || !['SET_PASSWORD', 'ENTER_PASSWORD'].includes(verified.nextStep)
          || !Number.isFinite(verified.expiresIn) || verified.expiresIn <= 0) {
          throw new Error('Invalid verification response')
        }
        setLimit(undefined)
        setOtp('')
        setCode('')
        setStage({ step: 'password', session: stage.session, verified, expiresAt: Date.now() + verified.expiresIn * 1000 })
      } else if (stage.step === 'password') {
        if (deadline <= Date.now()) return setError('expiredSession')
        const password = String(fields.get('password') ?? '')
        if (!password.trim()) return setError('invalidRequest')
        if (new TextEncoder().encode(password).length > 72) return setError('passwordTooLong')
        if (stage.verified.nextStep === 'SET_PASSWORD') {
          if (password.length < 8) return setError('passwordHint')
          if (fields.get('confirm') !== password) return setError('mismatch')
        }
        const result = await api.complete(stage.session.sessionId, stage.verified.registrationToken, password)
        if (result?.invitationStatus !== 'ACCEPTED' || result.status !== 'CONNECTED') {
          throw new Error('Incomplete acceptance')
        }
        setStage({ step: 'accepted' })
      }
    })
  }

  return { stage, code, setCode, otp, setOtp, error, setError, pending, resent, seconds, retrySeconds, submitBlocked, submit, resend, restart }
}
