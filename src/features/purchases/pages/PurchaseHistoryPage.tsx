import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { Button } from '../../../shared/components/ui'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import PlanIcon from '../../coaches/components/plans/PlanIcon'
import { formatOrderAmount, getOrderState } from '../utils/order-state'
import SubscriptionFileActions from '../components/SubscriptionFileActions'
import OrderStatusBadge from '../components/OrderStatusBadge'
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

function PurchaseHistoryContent({ admin = false, view = 'orders' }: { admin?: boolean; view?: View }) {
  const { t, i18n } = useTranslation()
  const { accessToken, isPreview } = useAuth()
  const fa = i18n.language.startsWith('fa')
  const [subscriptionTab, setSubscriptionTab] = useState<SubscriptionTab>('active')
  const [page, setPage] = useState(0)
  const [orders, setOrders] = useState<OrderDetails[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [filterDraft, setFilterDraft] = useState({ ...emptyFilters })
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [statusMenuOpen, setStatusMenuOpen] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState(admin)
  const statusFilterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!statusMenuOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (!statusFilterRef.current?.contains(event.target as Node)) setStatusMenuOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStatusMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [statusMenuOpen])

  useEffect(() => {
    if (!accessToken) return
    let active = true
    const controller = new AbortController()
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
          const result = await purchaseService.listOrders(accessToken, page, 20, filters, controller.signal)
          if (active) {
            setOrders(result.items)
            setTotalPages(result.totalPages)
            setTotalElements(result.totalElements)
          }
        } else {
          const result = await purchaseService.listSubscriptions(accessToken, subscriptionTab === 'active', page, 20, controller.signal)
          if (active) {
            setSubscriptions(result.content)
            setTotalPages(result.totalPages)
            setTotalElements(result.totalElements)
          }
        }
      } catch (requestError: unknown) {
        if (!active) return
        setError(getUserErrorMessage(requestError, t, 'purchaseHistory.loadError'))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false; controller.abort() }
  }, [accessToken, admin, isPreview, view, subscriptionTab, page, filters, t, revision])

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

  const browsePath = isPreview ? '/_preview/athlete/coaches' : '/athlete/coaches'
  const isOrders = view === 'orders'
  const title = isOrders
    ? (admin ? (t('purchaseHistory.platformOrders')) : (t('purchaseHistory.myOrders')))
    : (t('purchaseHistory.mySubscriptions'))
  const subtitle = isOrders
    ? (t('purchaseHistory.ordersDescription'))
    : (t('purchaseHistory.subscriptionsDescription'))

  const content = (
    <div className={`w-full space-y-6 ${admin ? 'mx-auto max-w-[1180px]' : ''}`}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold tracking-tight text-fg">{title}</h1>
        <p className="mt-2 text-sm text-fg-secondary">{subtitle}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" loading={loading} onClick={() => setRevision(value => value + 1)} className="rounded-xl"><PlanIcon name="restore" size={16} />{t('purchaseHistory.refresh')}</Button>
          {!admin && <Link to={browsePath} className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand">{t('purchaseHistory.browse')}</Link>}
        </div>
      </header>

      <section className="rounded-3xl border border-border-default bg-surface p-4 sm:p-6">
        {!isOrders && (
          <div className="flex flex-wrap gap-2 border-b border-border-default pb-4">
            <button type="button" aria-pressed={subscriptionTab === 'active'} onClick={() => changeSubscriptionTab('active')} className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${subscriptionTab === 'active' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>
              {t('purchaseHistory.activeSubscriptions')}
            </button>
            <button type="button" aria-pressed={subscriptionTab === 'past'} onClick={() => changeSubscriptionTab('past')} className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${subscriptionTab === 'past' ? 'bg-brand text-on-brand' : 'bg-surface-muted text-fg-secondary hover:text-fg'}`}>
              {t('purchaseHistory.pastSubscriptions')}
            </button>
          </div>
        )}

        {isOrders && (
          <form onSubmit={applyFilters} className="grid gap-3 rounded-2xl bg-surface-subtle p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div ref={statusFilterRef} className="relative text-sm font-semibold text-fg-secondary">
              <span>{t('purchaseHistory.orderStatus')}</span>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={statusMenuOpen}
                onClick={() => setStatusMenuOpen((open) => !open)}
                className="mt-1 flex h-10 w-full items-center justify-between rounded-lg border border-border-default bg-surface px-3 text-sm font-medium text-fg shadow-sm transition hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <span>{filterDraft.status ? t(`purchaseHistory.${filterDraft.status.toLowerCase()}`) : t('purchaseHistory.allStatuses')}</span>
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`h-4 w-4 text-fg-muted transition-transform ${statusMenuOpen ? 'rotate-180' : ''}`}>
                  <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {statusMenuOpen && (
                <div role="listbox" aria-label={t('purchaseHistory.orderStatus')} className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-border-default bg-surface p-1.5 shadow-xl shadow-black/10 ring-1 ring-black/5">
                  {[
                    { value: '', label: t('purchaseHistory.allStatuses') },
                    { value: 'CREATED', label: t('purchaseHistory.created') },
                    { value: 'PROCESSING', label: t('purchaseHistory.processing') },
                    { value: 'SETTLED', label: t('purchaseHistory.settled') },
                    { value: 'CANCELLED', label: t('purchaseHistory.cancelled') },
                  ].map((option) => {
                    const selected = filterDraft.status === option.value
                    return (
                      <button
                        key={option.value || 'all'}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setFilterDraft((value) => ({ ...value, status: option.value }))
                          setStatusMenuOpen(false)
                        }}
                        className={`flex min-h-9 w-full items-center justify-between rounded-lg px-3 text-right text-sm transition ${selected ? 'bg-brand/10 font-bold text-fg' : 'text-fg-secondary hover:bg-surface-muted hover:text-fg'}`}
                      >
                        <span>{option.label}</span>
                        {selected && <span aria-hidden="true" className="text-sm font-bold text-brand">✓</span>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            {([
              ['orderId', t('purchaseHistory.orderId'), 1],
              ['purchaseReference', t('purchaseHistory.purchaseReference'), 1],
              ['athleteId', t('purchaseHistory.athleteId'), 1],
              ['planId', t('purchaseHistory.planId'), 1],
              ['coachId', t('purchaseHistory.coachId'), 1],
              ['title', t('purchaseHistory.exactPlanTitle'), null],
              ['amount', t('purchaseHistory.exactAmount'), 0],
              ['currency', t('purchaseHistory.currencyPlaceholder'), null],
            ] as [string, string, number | null][]).filter(([key]) => advancedFilters || ['orderId', 'title'].includes(key)).map(([key, label, min]) => (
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
                  className="mt-1 h-10 w-full rounded-lg border border-border-default bg-surface px-3 text-sm text-fg"
                />
              </label>
            ))}
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3">
              <button type="submit" className="h-10 rounded-full bg-brand px-4 text-xs font-bold text-on-brand">{t('purchaseHistory.applyFilters')}</button>
              <button type="button" onClick={clearFilters} className="h-10 rounded-full border border-border-default px-4 text-xs font-semibold text-fg-secondary">{t('purchaseHistory.clear')}</button>
              {!admin && <button type="button" aria-expanded={advancedFilters} onClick={() => setAdvancedFilters(value => !value)} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-fg-secondary hover:bg-surface-muted"><PlanIcon name="sliders" size={15} />{t(advancedFilters ? 'purchaseHistory.lessFilters' : 'purchaseHistory.moreFilters')}</button>}
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 py-4">
          <h2 className="text-sm font-bold text-fg">
            {isOrders
              ? (t('purchaseHistory.orderHistory'))
              : subscriptionTab === 'active'
                ? (t('purchaseHistory.activeSubscriptions'))
                : (t('purchaseHistory.expiredCancelledSubscriptions'))}
          </h2>
          <span className="text-sm text-fg-muted">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(totalElements)} {t('purchaseHistory.items')}</span>
        </div>

        {loading ? (
          <div role="status" aria-label={t('purchaseHistory.loading')} className="grid gap-3">{[1, 2, 3].map(n => <Skeleton key={n} className="h-20 rounded-2xl" />)}</div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-danger-border bg-danger-surface px-5 py-8 text-center text-sm text-danger-fg">{error}<div className="mt-3"><Button type="button" variant="outline" onClick={() => setRevision(value => value + 1)}>{t('purchaseHistory.refresh')}</Button></div></div>
        ) : isOrders ? (
          orders.length ? (
            <div className="divide-y divide-border-default">
              {orders.map((order) => (
                <article key={order.orderId} className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-muted text-fg"><PlanIcon name="stack" size={20} /></span>
                    <div className="min-w-0"><p dir="auto" className="break-words text-sm font-bold text-fg">{order.plan.title}</p>
                    <p className="mt-1 text-xs text-fg-muted"><bdi>#{order.orderId}</bdi> · {new Date(order.createdAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US')}</p></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-bold text-fg">{formatOrderAmount(order.plan.amount, order.plan.currency, i18n.language)}</span>
                    <OrderStatusBadge order={order} />
                    {!isPreview && <Link to={`${admin ? '/admin/orders' : '/athlete/orders'}/${order.orderId}`} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border-default px-3 text-xs font-bold text-fg hover:bg-surface-muted">{t(admin ? 'purchaseHistory.details' : getOrderState(order) === 'awaitingPayment' ? 'orderCheckout.continuePayment' : getOrderState(order) === 'activationPending' ? 'orderCheckout.checkActivation' : 'purchaseHistory.details')} <span className={fa ? 'rotate-180' : ''}><PlanIcon name="arrow" size={15} /></span></Link>}
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="py-12 text-center text-sm text-fg-muted">{t(Object.keys(filters).length ? 'purchaseHistory.emptyFiltered' : 'purchaseHistory.noOrders')}</p>
        ) : subscriptions.length ? (
          <div className="divide-y divide-border-default">
            {subscriptions.map((subscription) => (
              <article key={subscription.subscriptionId} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-fg">{subscription.planTitle}</p>
                  <p className="mt-1 text-sm text-fg-muted">#{subscription.subscriptionId} · {subscription.startsAt ? new Date(subscription.startsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'} – {subscription.endsAt ? new Date(subscription.endsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US') : '—'}</p>
                  {subscription.planArchived && <p className="mt-1 text-sm text-warning-fg">{t('purchaseHistory.archivedPlanNote')}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-bold text-fg">{formatOrderAmount(subscription.amount, subscription.currency, i18n.language)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${subscription.status === 'ACTIVE' ? 'bg-success-surface text-success-fg' : 'bg-surface-muted text-fg-secondary'}`}>{t(subscription.status === 'ACTIVE' ? 'orderCheckout.subscriptionActive' : subscription.status === 'EXPIRED' ? 'orderCheckout.subscriptionExpired' : 'orderCheckout.subscriptionCancelled')}</span>
                  <SubscriptionFileActions subscription={subscription} />
                  {subscription.orderId && !isPreview && <Link to={`/athlete/orders/${subscription.orderId}`} className="text-xs font-bold text-success-fg hover:underline">{t('purchaseHistory.viewOrder')} →</Link>}
                  {subscription.status === 'ACTIVE' && subscription.orderId && !isPreview && <Link to={`/athlete/orders/${subscription.orderId}/assessment`} className="inline-flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-xs font-bold text-on-brand">{t('assessment.start')} →</Link>}
                </div>
              </article>
            ))}
          </div>
        ) : <p className="py-12 text-center text-sm text-fg-muted">{t('purchaseHistory.empty')}</p>}

        {!loading && !error && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border-default pt-4">
            <span className="text-sm text-fg-muted">{new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(page + 1)} / {new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(totalPages)}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-full border border-border-default px-4 py-2 text-sm font-semibold disabled:opacity-40">{t('purchaseHistory.previous')}</button>
              <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-full border border-border-default px-4 py-2 text-sm font-semibold disabled:opacity-40">{t('purchaseHistory.next')}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )

  if (admin) return <AppShell title={t('purchaseHistory.platformOrders')}>{content}</AppShell>
  return <AthleteWorkspaceShell active={isOrders ? 'orders' : 'subscriptions'}>{content}</AthleteWorkspaceShell>
}

export default function PurchaseHistoryPage({ admin = false, view = 'orders' }: { admin?: boolean; view?: View }) {
  const { user } = useAuth()
  return <PurchaseHistoryContent key={`${user?.user_id}:${admin}:${view}`} admin={admin} view={view} />
}
