import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { isPersianLanguage } from '../../../shared/utils/language'
import { formatDateValue } from '../../../shared/utils/date'
import { Button } from '../../../shared/components/ui'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import { useAuth } from '../../auth/context/auth-context'
import PlanIcon from '../../coaches/components/plans/PlanIcon'
import { purchaseService } from '../services/purchase.service'
import type { OrderDetails } from '../types/purchase.types'
import { canPayOrder, formatOrderAmount, getOrderState } from '../utils/order-state'
import { settleOrder } from '../utils/settle-order'
import { finishPurchaseIntent } from '../utils/purchase-intent'
import OrderStatusBadge from '../components/OrderStatusBadge'

function CheckoutContent({ orderId, admin }: { orderId: string; admin: boolean }) {
  const { t, i18n } = useTranslation()
  const { accessToken, user, isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const locale = fa ? 'fa-IR' : 'en-US'
  const [order, setOrder] = useState<OrderDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const mutation = useRef(false)
  const readVersion = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const version = ++readVersion.current
    async function load() {
      if (!accessToken || isPreview || !/^[1-9]\d*$/.test(orderId) || !Number.isSafeInteger(Number(orderId))) {
        setError(t('orderCheckout.invalidOrderId'))
        setLoading(false)
        return
      }
      try {
        const result = await purchaseService.getOrder(accessToken, orderId, controller.signal)
        if (!controller.signal.aborted && version === readVersion.current && !mutation.current) setOrder(result)
      } catch (requestError) {
        if (!controller.signal.aborted && version === readVersion.current && !mutation.current) setError(getUserErrorMessage(requestError, t, 'orderCheckout.loadError'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [accessToken, orderId, revision, isPreview, t])

  const state = order ? getOrderState(order) : null
  useEffect(() => {
    if (!admin && user && order && (state === 'activated' || state === 'cancelled')) {
      finishPurchaseIntent(user.user_id, order.plan.planId, order.orderId)
    }
  }, [admin, user, order, state])

  function refresh() {
    if (mutation.current || loading) return
    setLoading(true)
    setError('')
    // Never allow payment based on stale details after a failed refresh.
    setOrder(null)
    setRevision(value => value + 1)
  }

  async function pay() {
    if (admin || isPreview || !accessToken || !order || !canPayOrder(order) || loading || mutation.current) return
    mutation.current = true
    readVersion.current += 1
    setBusy(true)
    setError('')
    try {
      const outcome = await settleOrder(purchaseService, accessToken, order.orderId)
      if (!mounted.current) return
      readVersion.current += 1
      setOrder(outcome.order)
      if (outcome.order && getOrderState(outcome.order) === 'activated') return
      if (!outcome.failed) {
        if (getOrderState(outcome.order) !== 'activationPending') {
          setError(t('orderCheckout.paymentUnconfirmed'))
        }
        return
      }
      const latest = outcome.order
      const requestError = outcome.error
      const code = requestError instanceof ApiError ? requestError.code : ''
      if (code === 'SUBSCRIPTION_ACTIVATION_REJECTED') {
        setError(t('orderCheckout.activationRejected'))
      } else if (code === 'NOT_FOUND' && latest && canPayOrder(latest)) {
        setError(t('orderCheckout.paymentDisabled'))
      } else if (code === 'SUBSCRIPTION_ACTIVATION_PENDING' || code === 'SUBSCRIPTION_ACTIVATION_FAILED' || (latest && getOrderState(latest) === 'activationPending')) {
        setError(t('orderCheckout.activationPending'))
      } else if (code === 'ORDER_NOT_PAYABLE') {
        setError(t('orderCheckout.notPayable'))
      } else {
        setError(getUserErrorMessage(requestError, t, 'orderCheckout.paymentError'))
      }
    } finally {
      mutation.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const activated = state === 'activated'
  const pending = state === 'activationPending'
  const cancelled = state === 'cancelled'
  const settled = activated || pending || state === 'settled'
  const progress = activated ? 3 : settled ? 2 : 1
  const date = (value: string | null) => formatDateValue(value, fa, { dateStyle: 'medium', timeStyle: 'short' })
  const backPath = admin ? '/admin/orders' : '/athlete/orders'
  const actionClass = 'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-on-brand hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-focus-ring'

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-5">
      <Link to={backPath} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-fg-secondary hover:text-fg">
        <span className={fa ? '' : 'rotate-180'}><PlanIcon name="arrow" /></span>{t('orderCheckout.backToOrders')}
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-fg">{t(admin ? 'orderCheckout.orderDetails' : 'orderCheckout.pageTitle')}</h1>
          <p className="mt-2 text-sm text-fg-secondary">{t('orderCheckout.order')} <bdi className="font-semibold">#{orderId}</bdi></p>
        </div>
        {order && <OrderStatusBadge order={order} />}
      </header>

      {loading ? (
        <div role="status" aria-label={t('orderCheckout.loading')} className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Skeleton className="h-80 rounded-3xl" /><Skeleton className="h-72 rounded-3xl" />
        </div>
      ) : !order ? (
        <section className="rounded-3xl border border-border-default bg-surface p-8 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-danger-surface text-danger-fg"><PlanIcon name="info" size={25} /></span>
          <p role="alert" className="mt-4 text-sm leading-6 text-danger-fg">{error || t('orderCheckout.loadError')}</p>
          <Button type="button" onClick={refresh} className="mt-4 rounded-xl">{t('orderCheckout.refresh')}</Button>
        </section>
      ) : (
        <>
          {!cancelled && <ol className="grid grid-cols-3 gap-2 rounded-2xl border border-border-default bg-surface p-3 sm:p-4" aria-label={t('orderCheckout.progress')}>
            {['stepOrder', 'stepPayment', 'stepActivation'].map((step, index) => {
              const complete = index < progress
              const current = index === progress && !activated
              return <li key={step} aria-current={current ? 'step' : undefined} className="flex min-w-0 flex-col items-center gap-2 rounded-xl text-center sm:flex-row sm:text-start">
                <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${complete ? 'bg-brand text-on-brand' : current ? 'border-2 border-brand bg-success-surface text-success-fg' : 'bg-surface-muted text-fg-muted'}`}>
                  {complete ? <PlanIcon name="check" size={18} /> : new Intl.NumberFormat(locale).format(index + 1)}
                </span>
                <span className={`text-xs font-bold ${complete || current ? 'text-fg' : 'text-fg-muted'}`}>{t(`orderCheckout.${step}`)}</span>
              </li>
            })}
          </ol>}

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <section className="overflow-hidden rounded-3xl border border-border-default bg-surface">
              <div className="flex items-start gap-4 border-b border-border-default p-5 sm:p-6">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sidebar text-sidebar-active"><PlanIcon name="stack" size={24} /></span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-fg-muted">{t('orderCheckout.selectedPlan')}</p>
                  <h2 dir="auto" className="mt-1 break-words text-xl font-extrabold text-fg">{order.plan.title}</h2>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-fg-secondary"><PlanIcon name="clock" size={16} />{new Intl.NumberFormat(locale).format(order.plan.durationDays)} {t('common.days')}</p>
                </div>
              </div>
              <dl className="divide-y divide-border-default px-5 sm:px-6">
                {[
                  [t('orderCheckout.orderId'), <bdi>#{order.orderId}</bdi>],
                  [t('orderCheckout.createdAt'), date(order.createdAt)],
                  [t('orderCheckout.settledAt'), date(order.settledAt)],
                  [t('orderCheckout.subscriptionActivation'), t(activated ? 'orderCheckout.confirmed' : pending ? 'orderCheckout.pending' : 'orderCheckout.notConfirmed')],
                  ...(admin ? [[t('purchaseHistory.athleteId'), order.athleteId], [t('purchaseHistory.purchaseReference'), order.purchaseReference], [t('purchaseHistory.coachId'), order.plan.coachId]] : []),
                ].map(([label, value], index) => (
                  <div key={index} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-4 text-sm">
                    <dt className="text-fg-muted">{label}</dt><dd className="min-w-0 break-words font-semibold text-fg">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-border-default p-5 sm:p-6">
                <Link to={`${admin ? "/coaches" : "/athlete/coaches"}/${order.plan.coachId}/plans/${order.plan.planId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-success-fg hover:underline">{t('orderCheckout.viewPlan')} <PlanIcon name="external" size={16} /></Link>
              </div>
            </section>

            <section aria-busy={busy} className="overflow-hidden rounded-3xl border border-border-default bg-surface shadow-sm">
              <div className="bg-sidebar px-5 py-6 text-sidebar-fg sm:px-6">
                <p className="text-sm font-semibold text-sidebar-muted">{t(settled ? 'orderCheckout.paidAmount' : 'orderCheckout.savedAmount')}</p>
                <p className="mt-2 break-words text-2xl font-extrabold tabular-nums sm:text-3xl">{formatOrderAmount(order.plan.amount, order.plan.currency, locale)}</p>
              </div>
              <div className="space-y-4 p-5 sm:p-6">
                {activated ? (
                  <div role="status" className="rounded-2xl border border-success-border bg-success-surface p-4">
                    <span className="grid size-11 place-items-center rounded-full bg-brand text-on-brand"><PlanIcon name="check" size={25} /></span>
                    <h2 className="mt-3 font-extrabold text-fg">{t('orderCheckout.purchaseCompleted')}</h2>
                    <p className="mt-2 text-sm leading-6 text-fg-secondary">{t('orderCheckout.activationConfirmed')}</p>
                  </div>
                ) : (
                  <div className={`rounded-2xl border p-4 ${cancelled ? 'border-danger-border bg-danger-surface' : 'border-border-default bg-surface-subtle'}`}>
                    <h2 className="font-extrabold text-fg">{t(`orderState.${state}`)}</h2>
                    <p className="mt-2 text-sm leading-6 text-fg-secondary">{t(pending ? 'orderCheckout.activationPending' : state === 'awaitingPayment' ? 'orderCheckout.testPaymentNote' : cancelled ? 'orderCheckout.cancelledNote' : state === 'processing' ? 'orderCheckout.processingNote' : 'orderCheckout.legacyNote')}</p>
                  </div>
                )}
                {error && !(pending && error === t('orderCheckout.activationPending')) && <p role="alert" className="rounded-xl border border-warning-border bg-warning-surface p-3 text-sm leading-6 text-warning-fg">{error}</p>}
                {!admin && activated && <>
                  <Link to={`/athlete/subscriptions/from-order/${orderId}`} className={actionClass}>{fa ? 'مشاهده اشتراک و مراحل برنامه' : 'View subscription & program steps'} <PlanIcon name="arrow" /></Link>
                  <Link to="/athlete/subscriptions" className="flex min-h-11 items-center justify-center rounded-xl border border-border-default px-4 font-bold text-fg hover:bg-surface-muted">{t('orderCheckout.viewSubscriptions')}</Link>
                </>}
                {!admin && canPayOrder(order) && (
                  <Button type="button" size="lg" loading={busy} className="w-full rounded-xl" onClick={() => void pay()}>
                    {t(pending ? 'orderCheckout.retryActivation' : 'orderCheckout.runTestPayment')}
                  </Button>
                )}
                {!activated && !cancelled && <Button type="button" variant="outline" disabled={busy} onClick={refresh} className="w-full rounded-xl"><PlanIcon name="restore" size={16} />{t('orderCheckout.refresh')}</Button>}
                {!admin && !activated && <p className="text-center text-xs leading-5 text-fg-muted">{t('orderCheckout.resumeLater')}</p>}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default function OrderCheckoutPage({ admin = false }: { admin?: boolean }) {
  const { orderId = '' } = useParams()
  const { user } = useAuth()
  const { t } = useTranslation()
  const content = <CheckoutContent key={`${admin}:${user?.user_id}:${orderId}`} orderId={orderId} admin={admin} />
  return admin ? <AppShell title={t('orderCheckout.orderDetails')}>{content}</AppShell> : <AthleteWorkspaceShell active="orders">{content}</AthleteWorkspaceShell>
}
