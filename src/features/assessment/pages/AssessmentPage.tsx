import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getUserErrorKey } from '../../../shared/api/user-error'
import { formatDateValue, toEnglishDigits } from '../../../shared/utils/date'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../../purchases/services/purchase.service'
import { isPastSubscription, phaseDescription, phaseLabel, subscriptionPhase } from '../../purchases/utils/subscription-workflow'
import type { Subscription } from '../../purchases/types/purchase.types'
import { assessmentService } from '../services/assessment.service'
import type { AssessmentAnswerValue, AssessmentForm, AssessmentQuestion, SaveAssessmentRequest } from '../types/assessment.types'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import Spinner from '../../../shared/components/feedback/Spinner'
import { isPersianLanguage } from '../../../shared/utils/language'

type Mode = 'athlete' | 'coach'

function cleanAnswers(answers: Record<string, AssessmentAnswerValue | undefined>) {
  return Object.fromEntries(
    Object.entries(answers).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Record<string, AssessmentAnswerValue>
}

function questionLabel(question: AssessmentQuestion, fa: boolean) {
  return fa ? question.labelFa : question.labelEn
}

function optionLabel(option: { code: string; labelFa: string; labelEn: string }, fa: boolean) {
  return fa ? option.labelFa : option.labelEn
}

export default function AssessmentPage({ mode }: { mode: Mode }) {
  const { t, i18n } = useTranslation()
  const { accessToken } = useAuth()
  const params = useParams()
  const returnTo: unknown = useLocation().state?.assessmentReturnTo
  const coachReturnPath = typeof returnTo === 'string' && /^\/coach\/(?:subscriptions|delivery)(?:\?[^#]*)?$/.test(returnTo)
    ? returnTo : '/coach/subscriptions'
  const orderId = params.orderId ?? ''
  const rawSubscriptionId = params.subscriptionId ?? ''
  const fa = isPersianLanguage(i18n)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [assessment, setAssessment] = useState<AssessmentForm | null>(null)
  const [answers, setAnswers] = useState<Record<string, AssessmentAnswerValue>>({})
  const [loading, setLoading] = useState(true)
  const [pendingActivation, setPendingActivation] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [pendingAction, setPendingAction] = useState<SaveAssessmentRequest['action'] | null>(null)
  const busy = pendingAction !== null
  const [confirmed, setConfirmed] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [retryRequest, setRetryRequest] = useState<SaveAssessmentRequest | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState('')
  const activeRequest = useRef(0)

  const subscriptionId = rawSubscriptionId ? Number(rawSubscriptionId) : subscription?.subscriptionId ?? 0

  const load = useCallback(async (requestId: number) => {

    if (!accessToken) {
      setLoading(false)
      setError('assessment.errorDescription')
      return
    }

    setLoading(true)
    setError('')
    setNotice('')
    setNotFound(false)
    setPendingActivation(false)
    setConflict(false)
    setRetryRequest(null)
    setFieldErrors({})
    setSubscription(null)
    setAssessment(null)
    setAnswers({})

    try {
      let targetId = Number(rawSubscriptionId)
      if (mode === 'athlete') {
        const rawId = rawSubscriptionId || orderId
        const numericId = Number(rawId)
        if (!/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(numericId)) {
          setNotFound(true)
          return
        }
        const found = await purchaseService.findSubscription(accessToken, rawSubscriptionId ? 'subscriptionId' : 'orderId', numericId)
        if (activeRequest.current !== requestId) return
        if (!found) {
          if (rawSubscriptionId) setNotFound(true)
          else setPendingActivation(true)
          return
        }
        setSubscription(found)
        targetId = found.subscriptionId
        // A direct or bookmarked assessment URL must respect the same lifecycle as the subscription detail.
        if (isPastSubscription(subscriptionPhase(found))) return
      } else if (!Number.isSafeInteger(targetId) || targetId <= 0) {
        setNotFound(true)
        return
      }

      const result = mode === 'coach'
        ? await assessmentService.getCoachAssessment(accessToken, targetId)
        : await assessmentService.getAthleteAssessment(accessToken, targetId)

      if (activeRequest.current !== requestId) return
      setAssessment(result)
      setAnswers(result.answers ?? {})
    } catch (requestError: unknown) {
      if (activeRequest.current !== requestId) return
      const apiError = requestError instanceof ApiError ? requestError : null
      if (apiError?.status === 404) {
        setNotFound(true)
      } else {
        setError(getUserErrorKey(requestError, 'assessment.errorDescription'))
      }
    } finally {
      if (activeRequest.current === requestId) setLoading(false)
    }
  }, [accessToken, mode, orderId, rawSubscriptionId])

  useEffect(() => {
    const requestId = ++activeRequest.current
    const timeoutId = window.setTimeout(() => { void load(requestId) }, 0)
    return () => {
      window.clearTimeout(timeoutId)
      if (activeRequest.current === requestId) activeRequest.current += 1
    }
  }, [load, reloadKey])

  const requiredCount = assessment?.requiredCount ?? 0
  const answeredRequiredCount = useMemo(() => assessment?.questions.filter(question =>
    question.required && answers[question.code] !== undefined && answers[question.code] !== '',
  ).length ?? 0, [assessment, answers])
  const isSubmitted = assessment?.status === 'SUBMITTED'

  function updateAnswer(question: AssessmentQuestion, rawValue: string) {
    setAnswers(current => {
      const next = { ...current }
      if (!rawValue.trim()) {
        delete next[question.code]
      } else if (question.type === 'INTEGER') {
        const normalized = toEnglishDigits(rawValue)
        if (!/^-?\d+$/.test(normalized)) return current
        next[question.code] = Number(normalized)
      } else {
        next[question.code] = rawValue
      }
      return next
    })
    setFieldErrors(current => {
      const next = { ...current }
      delete next[question.code]
      return next
    })
    setNotice('')
  }

  async function sendRequest(payload: SaveAssessmentRequest) {
    if (!accessToken || !subscriptionId || busy || (subscription && isPastSubscription(subscriptionPhase(subscription)))) return
    setPendingAction(payload.action)
    setError('')
    setNotice('')
    setConflict(false)
    setFieldErrors({})
    setRetryRequest(payload)

    try {
      const result = await assessmentService.saveAthleteAssessment(accessToken, subscriptionId, payload)
      setAssessment(result)
      setAnswers(result.answers ?? {})
      setRetryRequest(null)
      setConfirmed(false)
      setNotice(payload.action === 'SAVE_DRAFT'
        ? 'assessment.savedDraft'
        : isSubmitted ? 'assessment.submitUpdated' : 'assessment.submitted')
    } catch (requestError: unknown) {
      const apiError = requestError instanceof ApiError ? requestError : null
      if (apiError?.code === 'ASSESSMENT_REVISION_CONFLICT') {
        setConflict(true)
        setError('assessment.revisionConflict')
      } else if (apiError?.code === 'FORM_VERSION_CONFLICT') {
        setConflict(true)
        setError('assessment.versionConflict')
      } else if (apiError?.code === 'ALREADY_SUBMITTED') {
        setConflict(true)
        setError('assessment.alreadySubmitted')
      } else if (apiError?.code === 'VALIDATION_FAILED') {
        const issues = Array.isArray(apiError.data) ? apiError.data as Array<{ field?: string; code?: string }> : []
        const mapped = Object.fromEntries(issues
          .filter(issue => issue.field?.startsWith('answers.'))
          .map(issue => [issue.field!.slice('answers.'.length), issue.code || 'INVALID']))
        setFieldErrors(mapped)
        setError('assessment.validationError')
        setRetryRequest(null)
      } else {
        setError(getUserErrorKey(requestError, 'assessment.saveError'))
      }
    } finally {
      setPendingAction(null)
    }
  }

  function saveDraft() {
    if (!assessment || !subscriptionId) return
    void sendRequest({
      action: 'SAVE_DRAFT',
      formVersion: assessment.formVersion,
      answers: cleanAnswers(answers),
      shareWithCoach: false,
      expectedRevision: assessment.revision,
    })
  }

  function submit() {
    if (!assessment || !subscriptionId) return
    if (!confirmed) {
      setError('assessment.confirmRequired')
      return
    }
    const missing = assessment.questions.some(question =>
      question.required && (answers[question.code] === undefined || answers[question.code] === ''),
    )
    if (missing) {
      setError('assessment.missingRequired')
      return
    }
    const invalidIntegers = assessment.questions.filter(question => {
      if (question.type !== 'INTEGER') return false
      const value = answers[question.code]
      return typeof value !== 'number' || !Number.isInteger(value) ||
        (question.min !== null && value < question.min) ||
        (question.max !== null && value > question.max)
    })
    if (invalidIntegers.length) {
      setFieldErrors(Object.fromEntries(invalidIntegers.map(question => [question.code, 'INVALID_RANGE'])))
      setError('assessment.validationError')
      return
    }
    void sendRequest({
      action: 'SUBMIT',
      formVersion: assessment.formVersion,
      answers: cleanAnswers(answers),
      shareWithCoach: true,
      expectedRevision: assessment.revision,
    })
  }

  const closedPhase = mode === 'athlete' && subscription && isPastSubscription(subscriptionPhase(subscription)) ? subscriptionPhase(subscription) : null
  const title = t('assessment.title')
  const content = (
    <div className={`mx-auto w-full space-y-6 ${mode === 'coach' ? 'max-w-4xl' : ''}`}>
      <Link to={mode === 'coach' ? coachReturnPath : subscriptionId > 0 ? '/athlete/subscriptions/' + subscriptionId : '/athlete/subscriptions'} className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-fg-secondary hover:text-fg">
        <span aria-hidden="true">{fa ? '→' : '←'}</span>{t('assessment.back')}
      </Link>

      <header className="space-y-2">
        <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-brand">{t('assessment.brandLabel')} · {mode === 'coach' ? t('assessment.coachWorkspace') : t('assessment.athleteWorkspace')}</p>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-fg">{title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-fg-secondary">{mode === 'coach' ? t('assessment.coachOnly') : t('assessment.subtitle')}</p>
          </div>
          {assessment && <span className="rounded-full border border-border-default bg-surface-muted px-3 py-1.5 text-xs font-semibold text-fg-secondary">{t(`assessment.status.${assessment.status}`)}</span>}
        </div>
      </header>

      {mode==='athlete' && subscription && subscriptionPhase(subscription)==='basicInfo' && <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-border bg-warning-surface p-4"><p className="text-sm text-warning-fg">{t('basicInfo.phaseDescription')}</p><Link className="font-bold text-sm text-brand hover:underline" to={'/athlete/subscriptions/'+subscription.subscriptionId+'#basic-info'}>{t('basicInfo.open')}</Link></section>}
      {loading ? (
        <section className="flex min-h-48 items-center justify-center rounded-3xl border border-border-default bg-surface p-8">
          <Spinner size="lg" />
          <span className="ms-3 text-sm text-fg-muted">{mode === 'coach' ? t('assessment.loadingCoach') : t('assessment.loading')}</span>
        </section>
      ) : closedPhase && subscription ? (
        <section className="space-y-3 rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
          <h2 className="text-xl font-bold text-fg">{phaseLabel(closedPhase,t,subscription.endReason)}</h2>
          <p className="text-sm leading-7 text-fg-secondary">{phaseDescription(closedPhase,t,subscription.endReason)}</p>
          <Link to={'/athlete/subscriptions/' + subscription.subscriptionId} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-on-brand">{t('athleteDashboard.subscriptionDetails')}</Link>
        </section>
      ) : pendingActivation ? (
        <section className="space-y-4 rounded-3xl border border-warning-border bg-warning-surface p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface text-xl">◷</div>
          <h2 className="text-xl font-bold text-fg">{t('assessment.pendingTitle')}</h2>
          <p className="text-sm leading-7 text-fg-secondary">{t('assessment.pendingDescription')}</p>
          <button type="button" onClick={() => setReloadKey(value => value + 1)} className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-on-brand">{t('assessment.retry')}</button>
        </section>
      ) : notFound ? (
        <section className="space-y-3 rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
          <h2 className="text-xl font-bold text-fg">{t('assessment.notFoundTitle')}</h2>
          <p className="text-sm leading-7 text-fg-secondary">{mode === 'coach' ? t('assessment.noAssessment') : t('assessment.notFoundDescription')}</p>
          {mode === 'athlete' && <button type="button" onClick={() => setReloadKey(value => value + 1)} className="mt-2 inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-on-brand">{t('assessment.retry')}</button>}
        </section>
      ) : error && !assessment ? (
        <section role="alert" className="space-y-3 rounded-3xl border border-danger-border bg-danger-surface p-6 sm:p-8">
          <h2 className="text-xl font-bold text-fg">{t('assessment.errorTitle')}</h2>
          <p className="text-sm leading-7 text-danger-fg">{t(error)}</p>
          <button type="button" onClick={() => setReloadKey(value => value + 1)} className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-on-brand">{t('assessment.retry')}</button>
        </section>
      ) : assessment ? (
        <>
          <section className="rounded-3xl border border-border-default bg-surface p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-fg-muted">{t('assessment.progress')}</p>
                <p className="mt-1 text-lg font-bold text-fg">{t('assessment.answered', { answered: answeredRequiredCount, total: requiredCount })}</p>
              </div>
              <span className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-semibold text-fg-secondary">{t('assessment.revision', { revision: assessment.revision })}</span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${requiredCount ? Math.min(100, answeredRequiredCount / requiredCount * 100) : 0}%` }} />
            </div>
            {mode === 'athlete' && <p className="mt-4 text-xs leading-6 text-fg-muted">{isSubmitted ? t('assessment.submittedNote') : t('assessment.draftNote')}</p>}
            {mode === 'coach' && assessment.submittedAt && <p className="mt-3 text-xs text-fg-muted">{t('assessment.submittedAt')}: {formatDateValue(assessment.submittedAt, fa, { dateStyle: 'medium', timeStyle: 'short' })}</p>}
          </section>

          {notice && <p role="status" className="rounded-xl border border-success-border bg-success-surface px-4 py-3 text-sm text-success-fg">{t(notice)}</p>}
          {error && <div role="alert" className="space-y-2 rounded-xl border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-fg"><p>{t(error)}</p>{conflict && <button type="button" onClick={() => setReloadKey(value => value + 1)} className="font-bold underline">{t('assessment.reloadLatest')}</button>}{retryRequest && !conflict && <button type="button" onClick={() => void sendRequest(retryRequest)} className="font-bold underline">{t('assessment.retrySame')}</button>}</div>}

          <section className="space-y-4">
            {assessment.questions.map((question, index) => {
              const value = answers[question.code]
              const issue = fieldErrors[question.code]
              return (
                <article key={question.code} className="rounded-3xl border border-border-default bg-surface p-5 sm:p-7">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-xs font-bold text-fg-secondary">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(index + 1)}</span>
                      <div>
                        <h2 className="text-base font-bold leading-7 text-fg">{questionLabel(question, fa)}</h2>
                        <p className="mt-1 text-[10px] font-semibold text-fg-muted">{question.required ? t('assessment.required') : t('assessment.optional')}</p>
                      </div>
                    </div>
                    {mode === 'athlete' && <span className="text-[10px] font-semibold text-fg-muted">{t(question.type === 'INTEGER' ? 'sharedUi.integerAnswer' : 'sharedUi.selectAnswer')}</span>}
                  </div>

                  {question.type === 'SINGLE_SELECT' ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {question.options.map(option => {
                        const selected = value === option.code
                        return (
                          <button key={option.code} type="button" disabled={mode === 'coach'} aria-pressed={selected} onClick={() => updateAnswer(question, option.code)} className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start text-sm transition ${selected ? 'border-brand bg-brand/10 text-fg' : 'border-border-default bg-surface-subtle text-fg-secondary hover:border-brand/50'} disabled:cursor-default`}>
                            <span>{optionLabel(option, fa)}</span>
                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-brand bg-brand text-on-brand' : 'border-border-strong'}`}>{selected ? '✓' : ''}</span>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="max-w-xs">
                      {mode === 'coach' ? (
                        <p className="rounded-xl bg-surface-subtle px-4 py-3 text-sm font-semibold text-fg">{value ?? t('assessment.noAnswer')}</p>
                      ) : (
                        <input type="text" inputMode="numeric" pattern="-?[0-9۰-۹٠-٩]*" value={value ?? ''} placeholder={t('assessment.integerPlaceholder')} onChange={event => updateAnswer(question, event.target.value)} className="h-12 w-full rounded-xl border border-border-default bg-surface-subtle px-4 text-sm text-fg outline-none transition focus:border-brand" />
                      )}
                      {question.min !== null && question.max !== null && <p className="mt-2 text-xs text-fg-muted">{t('assessment.minMax', { min: question.min, max: question.max })}</p>}
                    </div>
                  )}
                  {issue && <p className="mt-3 text-xs font-semibold text-danger-fg">{t('assessment.validationError')}</p>}
                  {mode === 'coach' && question.type === 'SINGLE_SELECT' && !value && <p className="mt-2 text-xs text-fg-muted">{t('assessment.noAnswer')}</p>}
                </article>
              )
            })}
          </section>

          {mode === 'athlete' ? (
            <section className="space-y-4 rounded-3xl border border-border-default bg-surface p-5 sm:p-7">
              <p className="text-xs leading-6 text-fg-secondary">{t('assessment.healthPrivacy')}</p>
              {isSubmitted && <p className="text-xs leading-6 text-fg-muted">{t('assessment.submittedNote')}</p>}
              <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface-subtle p-4 text-sm leading-6 text-fg">
                <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-1 h-4 w-4 accent-brand" />
                <span><b className="block">{t('assessment.confirmTitle')}</b><span className="mt-1 block text-xs text-fg-secondary">{t('assessment.confirmLabel')}</span></span>
              </label>
              <p className="text-xs text-fg-muted">{t('assessment.confirmDescription')}</p>
              <div className="flex flex-wrap gap-3">
                {!isSubmitted && <LoadingButton type="button" loading={pendingAction === 'SAVE_DRAFT'} disabled={busy} onClick={saveDraft} className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-default px-5 text-sm font-bold text-fg transition hover:bg-surface-muted disabled:opacity-50">{t('assessment.saveDraft')}</LoadingButton>}
                <LoadingButton type="button" loading={pendingAction !== null && pendingAction !== 'SAVE_DRAFT'} disabled={busy || !confirmed} onClick={submit} className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-on-brand transition hover:bg-brand-hover disabled:opacity-50">{isSubmitted ? t('assessment.submitAgain') : t('assessment.submit')}</LoadingButton>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  )

  return mode === 'coach'
    ? content
    : <AthleteWorkspaceShell active="subscriptions">{content}</AthleteWorkspaceShell>
}
