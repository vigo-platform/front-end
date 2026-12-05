import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { ApiError } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { purchaseService } from '../services/purchase.service'
import type { OrderDetails, Subscription } from '../types/purchase.types'

type View = 'orders' | 'subscriptions'
type SubscriptionTab = 'active' | 'past'

const previewOrders: OrderDetails[] = [
  { orderId: 7301, purchaseReference: 98301, athleteId: 101, status: 'SETTLED', plan: { planId: 401, coachId: 202, title: 'Strength & Conditioning', amount: 1800000, currency: 'IRR', durationDays: 90 }, createdAt: '2026-11-18T10:20:00Z', settledAt: '2026-11-18T10:22:00Z', subscriptionActivationStatus: 'ACTIVATED' },
  { orderId: 7302, purchaseReference: 98302, athleteId: 101, status: 'PROCESSING', plan: { planId: 402, coachId: 202, title: 'Mobility & Recovery', amount: 1200000, currency: 'IRR', durationDays: 60 }, createdAt: '2026-12-02T12:15:00Z', settledAt: null, subscriptionActivationStatus: 'PENDING' },
  { orderId: 7303, purchaseReference: 98303, athleteId: 103, status: 'CANCELLED', plan: { planId: 403, coachId: 205, title: 'Core Stability', amount: 950000, currency: 'IRR', durationDays: 30 }, createdAt: '2026-10-28T08:00:00Z', settledAt: null, subscriptionActivationStatus: null },
  { orderId: 7304, purchaseReference: 98304, athleteId: 101, status: 'CREATED', plan: { planId: 407, coachId: 205, title: 'Performance Starter', amount: 1050000, currency: 'IRR', durationDays: 45 }, createdAt: '2026-12-04T09:30:00Z', settledAt: null, subscriptionActivationStatus: 'PENDING' },
]

const previewSubscriptions: Subscription[] = [
  { subscriptionId: 8401, orderId: 7301, planId: 401, coachId: 202, planTitle: 'Strength & Conditioning', amount: 1800000, currency: 'IRR', durationDays: 90, status: 'ACTIVE', planArchived: false, startsAt: '2026-11-18T10:22:00Z', endsAt: '2027-02-16T10:22:00Z', createdAt: '2026-11-18T10:22:00Z' },
  { subscriptionId: 8402, orderId: 7290, planId: 405, coachId: 202, planTitle: 'Mobility Basics', amount: 800000, currency: 'IRR', durationDays: 30, status: 'EXPIRED', planArchived: true, startsAt: '2026-08-01T09:00:00Z', endsAt: '2026-08-31T09:00:00Z', createdAt: '2026-08-01T09:00:00Z' },
  { subscriptionId: 8403, orderId: 7284, planId: 406, coachId: 205, planTitle: 'Core Stability', amount: 950000, currency: 'IRR', durationDays: 30, status: 'CANCELLED', planArchived: false, startsAt: '2026-07-12T09:00:00Z', endsAt: '2026-08-11T09:00:00Z', createdAt: '2026-07-12T09:00:00Z' },
]

const emptyFilters = {
  status: '',
  orderId: '',
  purchaseReference: '',
  athleteId: '',
  planId: '',
  coachId: '',
  title: '',
  amount: '',
  currency: '',
}

function amountLabel(amount: number | null, currency: string | null, locale: string) {
  if (amount == null || !currency) return '—'
  const unit = currency === 'IRR' ? (locale === 'fa' ? 'ریال' : 'IRR') : currency
  return `${new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(amount)} ${unit}`
}

function PurchaseHistoryPage({ admin = false, view = 'orders' }: { admin?: boolean; view?: View }) {
  const { i18n } = useTranslation()
  const { accessToken, isPreview } = useAuth()
  const fa = i18n.language.startsWith('fa')
  const [subscriptionTab, setSubscriptionTab] = useState<SubscriptionTab>('active')
  const [page, setPage] = useState(0)
  const [orders, setOrders] = useState<OrderDetails[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterDraft, setFilterDraft] = useState({ ...emptyFilters })
  const [filters, setFilters] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!accessToken) return
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      if (isPreview) {
        if (view === 'orders') {
          const filtered = previewOrders.filter((order) =>
            (admin || order.athleteId === 101) &&
            (!filters.status || order.status === filters.status) &&
            (!filters.orderId || String(order.orderId) === filters.orderId) &&
            (!filters.purchaseReference || String(order.purchaseReference) === filters.purchaseReference) &&
            (!filters.athleteId || String(order.athleteId) === filters.athleteId) &&
            (!filters.planId || String(order.plan.planId) === filters.planId) &&
            (!filters.coachId || String(order.plan.coachId) === filters.coachId) &&
            (!filters.title || order.plan.title === filters.title) &&
            (!filters.amount || String(order.plan.amount) === filters.amount) &&
            (!filters.currency || order.plan.currency === filters.currency),
          )
          setOrders(filtered.slice(page * 20, page * 20 + 20))
          setTotalElements(filtered.length)
          setTotalPages(Math.ceil(filtered.length / 20))
        } else {
          const filtered = previewSubscriptions.filter((subscription) => subscriptionTab === 'active' ? subscription.status === 'ACTIVE' : subscription.status !== 'ACTIVE')
          setSubscriptions(filtered.slice(page * 20, page * 20 + 20))
          setTotalElements(filtered.length)
          setTotalPages(Math.ceil(filtered.length / 20))
        }
        setLoading(false)
        return
      }
      try {
        if (view === 'orders') {
          const result = await purchaseService.listOrders(accessToken, page, 20, filters)
          if (active) {
            setOrders(result.items)
            setTotalPages(result.totalPages)
            setTotalElements(result.totalElements)
          }
        } else {
          const result = await purchaseService.listSubscriptions(accessToken, subscriptionTab === 'active', page, 20)
          if (active) {
            setSubscriptions(result.content)
            setTotalPages(result.totalPages)
            setTotalElements(result.totalElements)
          }
        }
      } catch (requestError: unknown) {
        if (!active) return
        const apiError = requestError instanceof ApiError ? requestError : null
        setError(apiError?.serverMessage || (fa ? 'دریافت اطلاعات ممکن نشد.' : 'Could not load this information.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [accessToken, admin, isPreview, view, subscriptionTab, page, fa, filters])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextFilters = Object.fromEntries(
      Object.entries(filterDraft).filter(([, value]) => value.trim()),
    )
    setFilters(nextFilters)
    setPage(0)
  }

  function clearFilters() {
    setFilterDraft({ ...emptyFilters })
    setFilters({})
    setPage(0)
  }

  function changeSubscriptionTab(next: SubscriptionTab) {
    setSubscriptionTab(next)
    setPage(0)
    setError('')
  }

  const isOrders = view === 'orders'
  const title = isOrders
    ? (admin ? (fa ? 'سفارش‌های پلتفرم' : 'Platform orders') : (fa ? 'سفارش‌های من' : 'My orders'))
    : (fa ? 'اشتراک‌های من' : 'My subscriptions')
  const subtitle = isOrders
    ? (fa ? 'همه سفارش‌های ثبت‌شده و وضعیت پرداخت آن‌ها.' : 'All submitted orders and their payment status.')
    : (fa ? 'اشتراک‌های فعال و اشتراک‌های منقضی یا لغوشده را بررسی کنید.' : 'Review your active, expired, and cancelled subscriptions.')

  const content = (
    <div className="mx-auto w-full max-w-[1180px] space-y-6">
      <header>
        <p className="text-[9px] font-bold uppercase tracking-[1.5px] text-success-fg">{fa ? 'حساب کاربری' : 'Account'}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg">{title}</h1>
        <p className="mt-2 text-sm text-fg-secondary">{subtitle}</p>
      </header>

      <section className="rounded-3xl border border-border-default bg-surface p-4 sm:p-6">
        {!isOrders && (
          <div className="flex flex-wrap gap-2 border-b border-border-default pb-4">
            <button type="button" aria-pressed={subscriptionTab === 'active'} onClick={() => changeSubscriptionTab('active')} className={`rounded-full px-4 py-2.5 text-xs font-bold transition ${subscriptionTab === 'active' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>
              {fa ? 'اشتراک‌های فعال' : 'Active subscriptions'}
            </button>
            <button type="button" aria-pressed={subscriptionTab === 'past'} onClick={() => changeSubscriptionTab('past')} className={`rounded-full px-4 py-2.5 text-xs font-bold transition ${subscriptionTab === 'past' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>
              {fa ? 'اشتراک‌های گذشته' : 'Past subscriptions'}
            </button>
          </div>
        )}

        {isOrders && (
          <form onSubmit={applyFilters} className="grid gap-3 rounded-2xl bg-surface-subtle p-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-[10px] font-semibold text-fg-secondary">
              {fa ? 'وضعیت سفارش' : 'Order status'}
              <select value={filterDraft.status} onChange={(event) => setFilterDraft((value) => ({ ...value, status: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-surface px-3 text-xs text-fg">
                <option value="">{fa ? 'همه وضعیت‌ها' : 'All statuses'}</option>
                <option value="CREATED">CREATED</option>
                <option value="PROCESSING">PROCESSING</option>
                <option value="SETTLED">SETTLED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </label>
            {([
              ['orderId', fa ? 'شناسه سفارش' : 'Order ID', 1],
              ['purchaseReference', fa ? 'شناسه خرید' : 'Purchase reference', 1],
              ['athleteId', fa ? 'شناسه ورزشکار' : 'Athlete ID', 1],
              ['planId', fa ? 'شناسه پلن' : 'Plan ID', 1],
              ['coachId', fa ? 'شناسه مربی' : 'Coach ID', 1],
              ['title', fa ? 'عنوان دقیق پلن' : 'Exact plan title', null],
              ['amount', fa ? 'مبلغ دقیق' : 'Exact amount', 0],
              ['currency', fa ? 'واحد پول (مثلاً IRR)' : 'Currency (e.g. IRR)', null],
            ] as [string, string, number | null][]).map(([key, label, min]) => (
              <label key={key} className="text-[10px] font-semibold text-fg-secondary">
                {label}
                <input
                  value={filterDraft[key as keyof typeof filterDraft]}
                  onChange={(event) => setFilterDraft((value) => ({ ...value, [key]: key === 'currency' ? event.target.value.toUpperCase() : event.target.value }))}
                  type={min !== null ? 'number' : 'text'}
                  min={min ?? undefined}
                  step={min !== null ? 1 : undefined}
                  maxLength={key === 'title' ? 100 : key === 'currency' ? 3 : undefined}
                  pattern={key === 'currency' ? '[A-Z]{3}' : undefined}
                  placeholder={key === 'currency' ? 'IRR' : undefined}
                  className="mt-1 h-10 w-full rounded-lg border border-border-default bg-surface px-3 text-xs text-fg"
                />
              </label>
            ))}
            <div className="flex items-end gap-2">
              <button type="submit" className="h-10 rounded-full bg-brand px-4 text-xs font-bold text-on-brand">{fa ? 'اعمال فیلترها' : 'Apply filters'}</button>
              <button type="button" onClick={clearFilters} className="h-10 rounded-full border border-border-default px-4 text-xs font-semibold text-fg-secondary">{fa ? 'پاک کردن' : 'Clear'}</button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 py-4">
          <h2 className="text-sm font-bold text-fg">
            {isOrders
              ? (fa ? 'تاریخچه سفارش‌ها' : 'Order history')
              : subscriptionTab === 'active'
                ? (fa ? 'اشتراک‌های فعال' : 'Active subscriptions')
                : (fa ? 'اشتراک‌های منقضی یا لغوشده' : 'Expired or cancelled subscriptions')}
          </h2>
          <span className="text-[10px] text-fg-muted">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(totalElements)} {fa ? 'مورد' : 'items'}</span>
        </div>

        {loading ? (
          <div role="status" className="py-12 text-center text-sm text-fg-muted">{fa ? 'در حال بارگذاری…' : 'Loading…'}</div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-danger-border bg-danger-surface px-5 py-8 text-center text-sm text-danger-fg">{error}</div>
        ) : isOrders ? (
          orders.length ? (
            <div className="divide-y divide-border-default">
              {orders.map((order) => (
                <article key={order.orderId} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-fg">{order.plan.title}</p>
                    <p className="mt-1 text-[10px] text-fg-muted">#{order.orderId} · {new Date(order.createdAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-bold text-fg">{amountLabel(order.plan.amount, order.plan.currency, i18n.language)}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${order.status === 'SETTLED' && order.subscriptionActivationStatus === 'ACTIVATED' ? 'bg-success-surface text-success-fg' : 'bg-warning-surface text-warning-fg'}`}>
                      {order.subscriptionActivationStatus === 'ACTIVATED' ? (fa ? 'فعال‌شده' : 'Activated') : order.status}
                    </span>
                    {!isPreview && <Link to={`${admin ? '/admin/orders' : '/athlete/orders'}/${order.orderId}`} className="text-xs font-bold text-success-fg hover:underline">{fa ? 'جزئیات' : 'Details'} →</Link>}
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="py-12 text-center text-sm text-fg-muted">{fa ? 'هنوز سفارشی ثبت نشده است.' : 'No orders yet.'}</p>
        ) : subscriptions.length ? (
          <div className="divide-y divide-border-default">
            {subscriptions.map((subscription) => (
              <article key={subscription.subscriptionId} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-fg">{subscription.planTitle}</p>
                  <p className="mt-1 text-[10px] text-fg-muted">#{subscription.subscriptionId} · {subscription.startsAt ? new Date(subscription.startsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'} – {subscription.endsAt ? new Date(subscription.endsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'}</p>
                  {subscription.planArchived && <p className="mt-1 text-[10px] text-warning-fg">{fa ? 'این پلن از فهرست فعلی مربی بایگانی شده است؛ بازه دسترسی اشتراک تغییر نمی‌کند.' : 'This plan is archived in the current catalogue; the subscription access window is unchanged.'}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-bold text-fg">{amountLabel(subscription.amount, subscription.currency, i18n.language)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${subscription.status === 'ACTIVE' ? 'bg-success-surface text-success-fg' : 'bg-surface-muted text-fg-secondary'}`}>{subscription.status}</span>
                  {subscription.orderId && !isPreview && <Link to={`/athlete/orders/${subscription.orderId}`} className="text-xs font-bold text-success-fg hover:underline">{fa ? 'مشاهده سفارش' : 'View order'} →</Link>}
                </div>
              </article>
            ))}
          </div>
        ) : <p className="py-12 text-center text-sm text-fg-muted">{fa ? 'موردی برای نمایش وجود ندارد.' : 'Nothing to show yet.'}</p>}

        {!loading && !error && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border-default pt-4">
            <span className="text-[10px] text-fg-muted">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(page + 1)} / {new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(totalPages)}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-full border border-border-default px-4 py-2 text-xs font-semibold disabled:opacity-40">{fa ? 'قبلی' : 'Previous'}</button>
              <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-full border border-border-default px-4 py-2 text-xs font-semibold disabled:opacity-40">{fa ? 'بعدی' : 'Next'}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )

  if (admin) return <AppShell title={fa ? 'سفارش‌های پلتفرم' : 'Platform orders'}>{content}</AppShell>
  return <AthleteWorkspaceShell active={isOrders ? 'orders' : 'subscriptions'}>{content}</AthleteWorkspaceShell>
}

export default PurchaseHistoryPage
