import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../services/purchase.service'

export default function PurchasePlanAction({ planId }: { planId: number }) {
  const { i18n } = useTranslation()
  const { accessToken, user, isPreview } = useAuth()
  const navigate = useNavigate()
  const fa = i18n.language.startsWith('fa')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)

  if (isPreview) return null

  if (!accessToken || !user) {
    return (
      <section className="rounded-3xl border border-border-default bg-surface p-5 sm:p-7">
        <h2 className="text-lg font-bold text-fg">{fa ? 'خرید این پلن' : 'Purchase this plan'}</h2>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">{fa ? 'برای خرید پلن ابتدا وارد حساب ورزشکار خود شوید.' : 'Sign in with an athlete account to purchase this plan.'}</p>
        <Link to="/login" className="mt-4 inline-flex rounded-full bg-brand px-5 py-3 text-sm font-bold text-on-brand">{fa ? 'ورود به حساب' : 'Log in'}</Link>
      </section>
    )
  }

  if (user.role !== 'ATHLETE') return null

  async function startPurchase() {
    if (!accessToken || busy) return
    const key = idempotencyKey ?? crypto.randomUUID()
    setIdempotencyKey(key)
    setBusy(true)
    setError('')
    try {
      const result = await purchaseService.createPurchase(accessToken, planId, key)
      navigate(`/athlete/orders/${result.orderId}`)
    } catch (requestError) {
      const apiError = requestError instanceof ApiError ? requestError : null
      const fallback = fa ? 'ساخت سفارش انجام نشد. دوباره تلاش کنید؛ درخواست با همان کلید خرید تکرار می‌شود.' : 'The order could not be created. Retry; the same purchase key will be reused.'
      setError(apiError?.serverMessage || fallback)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl border border-success-border bg-success-surface p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[1.4px] text-success-fg">{fa ? 'خرید پلن' : 'Plan checkout'}</p>
          <h2 className="mt-2 text-lg font-bold text-fg">{fa ? 'آماده‌ای شروع کنی؟' : 'Ready to get started?'}</h2>
          <p className="mt-1 text-sm leading-6 text-fg-secondary">{fa ? 'مبلغ و مدت پلن هنگام ایجاد سفارش ثبت می‌شود.' : 'The plan price and duration are saved when your order is created.'}</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void startPurchase()} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-on-brand transition hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60">
          {busy ? (fa ? 'در حال ثبت سفارش…' : 'Creating order…') : (fa ? 'ادامه و ثبت سفارش' : 'Continue to checkout')}
        </button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-fg">{error}</p>}
    </section>
  )
}
