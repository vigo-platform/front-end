import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { Button } from '../../../shared/components/ui'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseAuthUrl } from '../../auth/utils/purchase-return'
import { purchaseService } from '../services/purchase.service'
import { getPurchaseIntent, readPurchaseIntent, rememberPurchaseOrder } from '../utils/purchase-intent'

import BasicInfoFields from '../../basic-info/BasicInfoFields'
import { basicInput, parseBasicInfo } from '../../basic-info/model'
import { basicErrorKey } from '../../basic-info/errors'

export default function PurchasePlanAction({ planId }: { planId: number }) {
  const { t } = useTranslation()
  const { accessToken, user, isPreview, isInitializing } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [input, setInput] = useState(basicInput())
  const [attempted, setAttempted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const inFlight = useRef(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  if (isInitializing) return <p role="status" className="text-sm text-fg-muted">{t('orderCheckout.loading')}</p>
  if (isPreview) return <p className="text-sm text-fg-secondary">{t('purchaseAction.preview')}</p>
  if (!accessToken || !user) {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-6 text-fg-secondary">{t('purchaseAction.signInDescription')}</p>
        <Link to={purchaseAuthUrl('/login', location.pathname)} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-on-brand hover:bg-brand-hover">{t('purchaseAction.signInAndContinue')}</Link>
        <Link to={purchaseAuthUrl('/register', location.pathname)} className="block text-center text-sm font-semibold text-fg-secondary hover:underline">{t('auth.createAnAccount')}</Link>
      </div>
    )
  }
  if (user.role !== 'ATHLETE' || user.status !== 'ACTIVE') return <p className="rounded-xl bg-surface-muted p-3 text-sm text-fg-secondary">{t('purchaseAction.athleteOnly')}</p>

  const previousOrder = readPurchaseIntent(user.user_id, planId)?.orderId
  const resume = Number.isSafeInteger(previousOrder) && previousOrder! > 0

  async function startPurchase() {
    if (!accessToken || !user || user.role !== 'ATHLETE' || user.status !== 'ACTIVE' || inFlight.current) return
    const basicInfo = parseBasicInfo(input)
    setAttempted(true)
    if (!resume && !basicInfo) { setError(t('basicInfo.invalid')); setErrorCode(''); return }
    inFlight.current = true
    setBusy(true)
    setError('')
    setErrorCode('')
    try {
      const intent = getPurchaseIntent(user.user_id, planId)
      if (intent.orderId && Number.isSafeInteger(intent.orderId) && intent.orderId > 0) {
        navigate(`/athlete/orders/${intent.orderId}`)
        return
      }
      if (!basicInfo) { setError(t('basicInfo.invalid')); return }
      const result = await purchaseService.createPurchase(accessToken, planId, intent.key, basicInfo)
      rememberPurchaseOrder(user.user_id, planId, intent.key, result.orderId)
      if (mounted.current) navigate(`/athlete/orders/${result.orderId}`)
    } catch (requestError) {
      if (!mounted.current) return
      const code = requestError instanceof ApiError ? requestError.code : ''
      setErrorCode(code)
      const knownErrors: Record<string, string> = {
        PLAN_PURCHASE_ALREADY_OPEN: 'activePlan',
        ATHLETE_HAS_ACTIVE_COACH: 'activeCoach',
        PLAN_ARCHIVED: 'unavailablePlan',
        PLAN_INACTIVE: 'unavailablePlan',
        ORDER_UNAVAILABLE: 'createError',
        ORDER_INVALID_RESPONSE: 'createError',
      }
      setError(knownErrors[code] ? t(`purchaseAction.${knownErrors[code]}`) : basicErrorKey(requestError, '') ? t(basicErrorKey(requestError, '')) : getUserErrorMessage(requestError, t, 'purchaseAction.createError'))
    } finally {
      inFlight.current = false
      if (mounted.current) setBusy(false)
    }
  }

  return (
    <form className="space-y-4" noValidate onSubmit={event=>{event.preventDefault();void startPurchase()}}>
      <p className="text-sm leading-6 text-fg-secondary">{t('purchaseAction.detailsNote')}</p>
      {!resume && <section className="bi-enrollment-fields"><div><h3>{t('basicInfo.title')}</h3><p>{t('basicInfo.purchaseIntro')}</p></div><BasicInfoFields value={input} onChange={setInput} disabled={busy} attempted={attempted} compact/></section>}
      {error && <div role="alert" className="rounded-xl border border-danger-border bg-danger-surface p-3 text-sm leading-6 text-danger-fg">{error}</div>}
      {errorCode === 'PLAN_PURCHASE_ALREADY_OPEN' || errorCode === 'ATHLETE_HAS_ACTIVE_COACH' ? (
        <Link className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-on-brand" to="/athlete/subscriptions">{t('orderCheckout.viewSubscriptions')}</Link>
      ) : (
        <Button type="submit" size="lg" loading={busy} className="w-full rounded-xl">
          {resume ? t('basicInfo.resume') : error ? t('purchaseAction.retryOrder') : t('purchaseAction.continue')}
        </Button>
      )}
      <Link to="/athlete/orders" className="block text-center text-sm font-semibold text-fg-secondary hover:underline">{t('purchaseHistory.myOrders')}</Link>
    </form>
  )
}
