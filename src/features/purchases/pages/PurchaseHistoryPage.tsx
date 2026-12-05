import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../services/purchase.service'
import type { OrderDetails, Subscription } from '../types/purchase.types'

type Tab = 'orders' | 'active' | 'past'

function amountLabel(amount: number | null, currency: string | null, locale: string) {
  if (amount == null || !currency) return '—'
  const unit = currency === 'IRR' ? (locale === 'fa' ? 'ریال' : 'IRR') : currency
  return `${new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(amount)} ${unit}`
}

function PurchaseHistoryPage({ admin = false }: { admin?: boolean }) {
  const { i18n } = useTranslation()
  const { accessToken } = useAuth()
  const fa = i18n.language.startsWith('fa')
  const [tab, setTab] = useState<Tab>('orders')
  const [page, setPage] = useState(0)
  const [orders, setOrders] = useState<OrderDetails[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterDraft, setFilterDraft] = useState<Record<string, string>>({ status: '', orderId: '', purchaseReference: '', athleteId: '', planId: '', coachId: '', title: '', amount: '', currency: '' })
  const [filters, setFilters] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!accessToken) return
    let active = true
    setLoading(true)
    setError('')
    const request = tab === 'orders'
      ? purchaseService.listOrders(accessToken, page, 20, filters).then((result) => {
          if (active) { setOrders(result.items); setTotalPages(result.totalPages); setTotalElements(result.totalElements) }
        })
      : purchaseService.listSubscriptions(accessToken, tab === 'active', page, 20).then((result) => {
          if (active) { setSubscriptions(result.content); setTotalPages(result.totalPages); setTotalElements(result.totalElements) }
        })
    request.catch((requestError: unknown) => {
      if (!active) return
      const apiError = requestError instanceof ApiError ? requestError : null
      setError(apiError?.serverMessage || (fa ? 'دریافت اطلاعات ممکن نشد.' : 'Could not load this information.'))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accessToken, tab, page, fa, filters])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilters(filterDraft)
    setPage(0)
  }

  function clearFilters() {
    const empty = { status: '', orderId: '', purchaseReference: '', athleteId: '', planId: '', coachId: '', title: '', amount: '', currency: '' }
    setFilterDraft(empty)
    setFilters({})
    setPage(0)
  }

  function changeTab(next: Tab) {
    setTab(next)
    setPage(0)
    setError('')
  }

  const content = (
      <div className="mx-auto w-full max-w-[1180px] space-y-6">
        <header>
          <p className="text-[9px] font-bold uppercase tracking-[1.5px] text-success-fg">{fa ? 'حساب کاربری' : 'Account'}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg">{fa ? (admin ? 'سفارش‌های پلتفرم' : 'خریدها و اشتراک‌های من') : (admin ? 'Platform orders' : 'My purchases & subscriptions')}</h1>
          <p className="mt-2 text-sm text-fg-secondary">{fa ? 'سوابق سفارش و وضعیت دسترسی پلن‌ها را مشاهده کنید.' : 'Review order history and plan access status.'}</p>
        </header>

        <section className="rounded-3xl border border-border-default bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap gap-2 border-b border-border-default pb-4">
            <button type="button" aria-pressed={tab === 'orders'} onClick={() => changeTab('orders')} className={`rounded-full px-4 py-2.5 text-xs font-bold transition ${tab === 'orders' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>{fa ? 'سفارش‌ها' : 'Orders'}</button>
            {!admin && <>
              <button type="button" aria-pressed={tab === 'active'} onClick={() => changeTab('active')} className={`rounded-full px-4 py-2.5 text-xs font-bold transition ${tab === 'active' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>{fa ? 'اشتراک‌های فعال' : 'Active subscriptions'}</button>
              <button type="button" aria-pressed={tab === 'past'} onClick={() => changeTab('past')} className={`rounded-full px-4 py-2.5 text-xs font-bold transition ${tab === 'past' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>{fa ? 'اشتراک‌های گذشته' : 'Past subscriptions'}</button>
            </>}
          </div>
          {tab === 'orders' && <form onSubmit={applyFilters} className="grid gap-3 rounded-2xl bg-surface-subtle p-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-[10px] font-semibold text-fg-secondary">{fa ? 'وضعیت' : 'Status'}<select value={filterDraft.status} onChange={(event) => setFilterDraft((value) => ({ ...value, status: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-surface px-3 text-xs text-fg"><option value="">{fa ? 'همه' : 'All'}</option><option value="CREATED">CREATED</option><option value="PROCESSING">PROCESSING</option><option value="SETTLED">SETTLED</option><option value="CANCELLED">CANCELLED</option></select></label>
            {(['orderId', 'purchaseReference', ...(admin ? ['athleteId'] : []), 'planId', 'coachId', 'title', 'amount', 'currency'] as string[]).map((key) => <label key={key} className="text-[10px] font-semibold text-fg-secondary">{({ orderId: fa ? 'شناسه سفارش' : 'Order ID', purchaseReference: fa ? 'شناسه خرید' : 'Purchase reference', athleteId: fa ? 'شناسه ورزشکار' : 'Athlete ID', planId: fa ? 'شناسه پلن' : 'Plan ID', coachId: fa ? 'شناسه مربی' : 'Coach ID', title: fa ? 'عنوان دقیق پلن' : 'Exact plan title', amount: fa ? 'مبلغ دقیق' : 'Exact amount', currency: fa ? 'واحد پول' : 'Currency' } as Record<string, string>)[key]}<input value={filterDraft[key] ?? ''} onChange={(event) => setFilterDraft((value) => ({ ...value, [key]: event.target.value }))} inputMode={['orderId', 'purchaseReference', 'athleteId', 'planId', 'coachId', 'amount'].includes(key) ? 'numeric' : 'text'} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-surface px-3 text-xs text-fg" /></label>)}
            <div className="flex items-end gap-2"><button type="submit" className="h-10 rounded-full bg-brand px-4 text-xs font-bold text-on-brand">{fa ? 'اعمال فیلتر' : 'Apply filters'}</button><button type="button" onClick={clearFilters} className="h-10 rounded-full border border-border-default px-4 text-xs font-semibold text-fg-secondary">{fa ? 'پاک کردن' : 'Clear'}</button></div>
          </form>}
          <div className="flex flex-wrap items-center justify-between gap-2 py-4">
            <h2 className="text-sm font-bold text-fg">{tab === 'orders' ? (fa ? 'تاریخچه سفارش‌ها' : 'Order history') : tab === 'active' ? (fa ? 'اشتراک‌های فعال' : 'Active subscriptions') : (fa ? 'اشتراک‌های منقضی یا لغوشده' : 'Expired or cancelled subscriptions')}</h2>
            <span className="text-[10px] text-fg-muted">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(totalElements)} {fa ? 'مورد' : 'items'}</span>
          </div>

          {loading ? <div role="status" className="py-12 text-center text-sm text-fg-muted">{fa ? 'در حال بارگذاری…' : 'Loading…'}</div>
            : error ? <div role="alert" className="rounded-2xl border border-danger-border bg-danger-surface px-5 py-8 text-center text-sm text-danger-fg">{error}</div>
            : tab === 'orders' ? orders.length ? (
              <div className="divide-y divide-border-default">
                {orders.map((order) => <article key={order.orderId} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0"><p className="text-sm font-bold text-fg">{order.plan.title}</p><p className="mt-1 text-[10px] text-fg-muted">#{order.orderId} · {new Date(order.createdAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US')}</p></div>
                  <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-bold text-fg">{amountLabel(order.plan.amount, order.plan.currency, i18n.language)}</span><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${order.status === 'SETTLED' && order.subscriptionActivationStatus === 'ACTIVATED' ? 'bg-success-surface text-success-fg' : 'bg-warning-surface text-warning-fg'}`}>{order.subscriptionActivationStatus === 'ACTIVATED' ? (fa ? 'فعال‌شده' : 'Activated') : order.status}</span><Link to={`${admin ? '/admin/orders' : '/athlete/orders'}/${order.orderId}`} className="text-xs font-bold text-success-fg hover:underline">{fa ? 'جزئیات' : 'Details'} →</Link></div>
                </article>)}
              </div>
            ) : <p className="py-12 text-center text-sm text-fg-muted">{fa ? 'هنوز سفارشی ثبت نشده است.' : 'No orders yet.'}</p>
            : subscriptions.length ? (
              <div className="divide-y divide-border-default">
                {subscriptions.map((subscription) => <article key={subscription.subscriptionId} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0"><p className="text-sm font-bold text-fg">{subscription.planTitle}</p><p className="mt-1 text-[10px] text-fg-muted">#{subscription.subscriptionId} · {subscription.startsAt ? new Date(subscription.startsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'} – {subscription.endsAt ? new Date(subscription.endsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'}</p>{subscription.planArchived && <p className="mt-1 text-[10px] text-warning-fg">{fa ? 'این پلن از فهرست فعلی مربی بایگانی شده است؛ بازه دسترسی اشتراک تغییر نمی‌کند.' : 'This plan is archived in the current catalogue; the subscription access window is unchanged.'}</p>}</div>
                  <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-bold text-fg">{amountLabel(subscription.amount, subscription.currency, i18n.language)}</span><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${subscription.status === 'ACTIVE' ? 'bg-success-surface text-success-fg' : 'bg-surface-muted text-fg-secondary'}`}>{subscription.status}</span>{subscription.orderId && <Link to={`/athlete/orders/${subscription.orderId}`} className="text-xs font-bold text-success-fg hover:underline">{fa ? 'مشاهده سفارش' : 'View order'} →</Link>}</div>
                </article>)}
              </div>
            ) : <p className="py-12 text-center text-sm text-fg-muted">{fa ? 'موردی برای نمایش وجود ندارد.' : 'Nothing to show yet.'}</p>
          }
          {!loading && !error && totalPages > 1 && <div className="flex items-center justify-between border-t border-border-default pt-4"><span className="text-[10px] text-fg-muted">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(page + 1)} / {new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(totalPages)}</span><div className="flex gap-2"><button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-full border border-border-default px-4 py-2 text-xs font-semibold disabled:opacity-40">{fa ? 'قبلی' : 'Previous'}</button><button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-full border border-border-default px-4 py-2 text-xs font-semibold disabled:opacity-40">{fa ? 'بعدی' : 'Next'}</button></div></div>}
        </section>
      </div>
    )
    return admin ? <AppShell title={fa ? (admin ? 'سفارش‌های پلتفرم' : 'خریدها و اشتراک‌ها') : (admin ? 'Platform orders' : 'Purchases & subscriptions')}>{content}</AppShell> : <AthleteWorkspaceShell active="purchases">{content}</AthleteWorkspaceShell>
}

export default PurchaseHistoryPage
