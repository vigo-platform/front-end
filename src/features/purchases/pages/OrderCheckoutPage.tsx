import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../services/purchase.service'
import type { OrderDetails } from '../types/purchase.types'

function money(amount: number, currency: string, locale: string) {
  return `${new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(amount)} ${currency === 'IRR' ? (locale === 'fa' ? 'ریال' : 'IRR') : currency}`
}

function OrderCheckoutPage({ admin = false }: { admin?: boolean }) {
  const { i18n } = useTranslation()
  const { orderId = '' } = useParams()
  const { accessToken } = useAuth()
  const fa = i18n.language.startsWith('fa')
  const [order, setOrder] = useState<OrderDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const loadOrder = async () => {
      if (!accessToken || !/^\d+$/.test(orderId)) {
        setLoading(false)
        setError(fa ? 'شناسه سفارش معتبر نیست.' : 'The order ID is invalid.')
        return
      }
      try {
        const result = await purchaseService.getOrder(accessToken, orderId, controller.signal)
        if (!controller.signal.aborted) setOrder(result)
      } catch (requestError: unknown) {
        if (!controller.signal.aborted) {
          const apiError = requestError instanceof ApiError ? requestError : null
          setError(apiError?.serverMessage || (fa ? 'دریافت سفارش ممکن نشد.' : 'Could not load this order.'))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void loadOrder()
    return () => controller.abort()
  }, [accessToken, orderId, fa])

  async function retryPayment() {
    if (!accessToken || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await purchaseService.payOrderForTesting(accessToken, orderId)
      setOrder(result)
      if (result.status !== 'SETTLED' || result.subscriptionActivationStatus !== 'ACTIVATED') {
        setError(fa ? 'پرداخت ثبت شده، اما فعال‌سازی اشتراک هنوز تأیید نشده است. همین درخواست را دوباره امتحان کنید.' : 'Payment is recorded, but subscription activation is not confirmed yet. Retry this same request.')
      }
    } catch (requestError) {
      const apiError = requestError instanceof ApiError ? requestError : null
      setError(apiError?.serverMessage || (fa ? 'پرداخت آزمایشی کامل نشد. می‌توانید همین سفارش را دوباره امتحان کنید.' : 'Test payment did not complete. You can retry this same order.'))
      if (apiError?.status === 503 || apiError?.status === 502) {
        try { setOrder(await purchaseService.getOrder(accessToken, orderId)) } catch { /* Keep the retry action available. */ }
      }
    } finally {
      setBusy(false)
    }
  }

  const activated = order?.status === 'SETTLED' && order.subscriptionActivationStatus === 'ACTIVATED'

  const content = (
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <Link to={admin ? '/admin/orders' : '/athlete/orders'} className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-fg-secondary hover:text-fg">
          <span aria-hidden="true">←</span>{fa ? 'بازگشت به سفارش‌ها' : 'Back to orders'}
        </Link>
        <header>
          <p className="text-[9px] font-bold uppercase tracking-[1.5px] text-success-fg">{fa ? 'خرید پلن' : 'Plan purchase'}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg">{fa ? 'سفارش' : 'Order'} #{orderId}</h1>
          <p className="mt-2 text-sm text-fg-secondary">{fa ? 'جزئیات ذخیره‌شده سفارش و وضعیت فعال‌سازی اشتراک' : 'Saved order details and subscription activation status'}</p>
        </header>

        {loading ? (
          <div role="status" className="rounded-3xl border border-border-default bg-surface p-7 text-sm text-fg-muted">{fa ? 'در حال دریافت سفارش…' : 'Loading order…'}</div>
        ) : error && !order ? (
          <section role="alert" className="rounded-3xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-fg">{error}</section>
        ) : order ? (
          <>
            <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs text-fg-muted">{fa ? 'پلن انتخاب‌شده' : 'Selected plan'}</p><h2 className="mt-1 text-xl font-bold text-fg">{order.plan.title}</h2></div>
                <span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${activated ? 'bg-success-surface text-success-fg' : order.status === 'CANCELLED' ? 'bg-danger-surface text-danger-fg' : 'bg-warning-surface text-warning-fg'}`}>{activated ? (fa ? 'اشتراک فعال شد' : 'Subscription activated') : order.status}</span>
              </div>
              <dl className="mt-6 grid gap-5 border-t border-border-default pt-5 sm:grid-cols-2">
                <div><dt className="text-xs text-fg-muted">{fa ? 'مبلغ ثبت‌شده' : 'Saved amount'}</dt><dd className="mt-1 text-xl font-bold text-fg">{money(order.plan.amount, order.plan.currency, i18n.language)}</dd></div>
                <div><dt className="text-xs text-fg-muted">{fa ? 'مدت پلن' : 'Plan duration'}</dt><dd className="mt-1 text-sm font-bold text-fg">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(order.plan.durationDays)} {fa ? 'روز' : 'days'}</dd></div>
                <div><dt className="text-xs text-fg-muted">{fa ? 'شناسه سفارش' : 'Order ID'}</dt><dd className="mt-1 text-sm font-semibold text-fg">{order.orderId}</dd></div>
                <div><dt className="text-xs text-fg-muted">{fa ? 'زمان ثبت سفارش' : 'Created at'}</dt><dd className="mt-1 text-sm font-semibold text-fg">{new Date(order.createdAt).toLocaleString(fa ? 'fa-IR' : 'en-US')}</dd></div>
                <div><dt className="text-xs text-fg-muted">{fa ? 'زمان تسویه' : 'Settled at'}</dt><dd className="mt-1 text-sm font-semibold text-fg">{order.settledAt ? new Date(order.settledAt).toLocaleString(fa ? 'fa-IR' : 'en-US') : '—'}</dd></div>
                <div><dt className="text-xs text-fg-muted">{fa ? 'وضعیت فعال‌سازی اشتراک' : 'Subscription activation'}</dt><dd className="mt-1 text-sm font-semibold text-fg">{order.subscriptionActivationStatus ?? '—'}</dd></div>
              </dl>
            </section>
            {error && <p role="alert" className="rounded-xl border border-warning-border bg-warning-surface px-4 py-3 text-sm text-warning-fg">{error}</p>}
            {activated ? (
              <section className="rounded-3xl border border-success-border bg-success-surface p-6 sm:p-8">
                <h2 className="text-lg font-bold text-fg">{fa ? 'خرید با موفقیت تکمیل شد' : 'Purchase completed'}</h2>
                <p className="mt-2 text-sm leading-6 text-fg-secondary">{fa ? 'پرداخت تسویه شده و سرویس User فعال‌شدن دسترسی اشتراک را تأیید کرده است.' : 'Payment is settled and the User service confirmed subscription access.'}</p>
                {!admin && <Link to="/athlete/subscriptions" className="mt-4 inline-flex rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-on-brand">{fa ? 'مشاهده اشتراک‌ها' : 'View subscriptions'}</Link>}
              </section>
            ) : !admin ? (
              <section className="rounded-3xl border border-border-default bg-surface p-6 sm:p-8">
                <h2 className="text-lg font-bold text-fg">{fa ? 'پرداخت آزمایشی' : 'Test payment'}</h2>
                <p className="mt-2 text-sm leading-6 text-fg-secondary">{fa ? 'این گزینه فقط در محیط‌هایی کار می‌کند که پرداخت آزمایشی در سمت سرور فعال شده باشد.' : 'This action works only when test payment is enabled by the server environment.'}</p>
                <button type="button" disabled={busy || order.status === 'CANCELLED'} onClick={() => void retryPayment()} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-on-brand transition hover:bg-brand-hover disabled:opacity-50">{busy ? (fa ? 'در حال پرداخت…' : 'Processing…') : (fa ? 'پرداخت آزمایشی و فعال‌سازی اشتراک' : 'Run test payment')}</button>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    )
    return admin ? <AppShell title={fa ? 'پرداخت سفارش' : 'Order checkout'}>{content}</AppShell> : <AthleteWorkspaceShell active="orders">{content}</AthleteWorkspaceShell>
}

export default OrderCheckoutPage
