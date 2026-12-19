import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../services/purchase.service'

export default function PurchasePlanAction({ planId }: { planId: number }) {
  const { t } = useTranslation()
  const { accessToken, user, isPreview } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)

  if (isPreview) return null

  if (!accessToken || !user) {
    return (
      <section className="rounded-3xl border border-border-default bg-surface p-5 sm:p-7">
        <h2 className="text-lg font-bold text-fg">{t('purchaseAction.title')}</h2>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">{t('purchaseAction.signInDescription')}</p>
        <Link to="/login" state={{ from: location.pathname }} className="mt-4 inline-flex rounded-full bg-brand px-5 py-3 text-sm font-bold text-on-brand">{t('auth.login')}</Link>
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
      const fallback = t('purchaseAction.createError')
      setError(apiError?.serverMessage || fallback)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl border border-success-border bg-success-surface p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[1.4px] text-success-fg">{t('purchaseAction.checkoutLabel')}</p>
          <h2 className="mt-2 text-lg font-bold text-fg">{t('purchaseAction.readyTitle')}</h2>
          <p className="mt-1 text-sm leading-6 text-fg-secondary">{t('purchaseAction.detailsNote')}</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void startPurchase()} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-on-brand transition hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60">
          {busy ? (t('purchaseAction.creatingOrder')) : (t('purchaseAction.continue'))}
        </button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-fg">{error}</p>}
    </section>
  )
}
