import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import Button from '../../../shared/components/ui/Button'
import { useAuth } from '../../auth/context/auth-context'
import { previewCoachPlans, previewCoachProfile } from '../../auth/data/dashboard-preview'
import { coachService } from '../../coaches/services/coach.service'
import { planService } from '../../coaches/services/plan.service'
import { coachSubscriptionService } from '../../coaches/services/subscription.service'
import type { CoachProfile, CoachSubscription, ManagedCoachPlan } from '../../coaches/types/coach.types'
import { notificationService } from '../../notifications/services/notification.service'
import type { NotificationItem } from '../../notifications/types/notification.types'
import './coach-dashboard.css'

interface DashboardPlan {
  planId: number
  title: string
  summary: string | null
  description: string | null
  price: number
  compareAtPrice: number | null
  currency: string
  durationDays: number
  isActive: boolean
  isArchived: boolean
  createdAt?: string
  includes: string[]
}

const previewSubscriptions: CoachSubscription[] = [
  { subscription_id: 501, athlete_id: 102, athlete_display_name: 'Taylor Reed', plan_id: 401, plan_title: 'Strength & Conditioning', subscription_status: 'ACTIVE', starts_at: '2026-10-01T00:00:00Z', ends_at: '2026-12-30T23:59:59Z', delivery_status: 'DELIVERED', program_revision: 2, program_assigned_at: '2026-10-02T10:00:00Z' },
  { subscription_id: 502, athlete_id: 103, athlete_display_name: 'Casey Lee', plan_id: 402, plan_title: 'Mobility & Recovery', subscription_status: 'ACTIVE', starts_at: '2026-10-12T00:00:00Z', ends_at: '2027-01-12T23:59:59Z', delivery_status: 'WAITING_FOR_PROGRAM', program_revision: 0, program_assigned_at: null },
]

const previewNotifications: NotificationItem[] = [
  { id: 1, title: 'New athlete subscription', body: 'Taylor Reed joined Strength & Conditioning.', created_at: '2026-12-04T10:00:00Z', read_at: null },
  { id: 2, title: 'Program delivered', body: 'The latest program revision was assigned successfully.', created_at: '2026-12-03T08:30:00Z', read_at: '2026-12-03T09:00:00Z' },
]

const iconPaths: Record<string, ReactNode> = {
  plans: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M9 7h7M9 11h5"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M20 15v5H4v-5"/></>,
  edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>,
  chevron: <path d="m9 18 6-6-6-6"/>,
  check: <path d="m5 12 4 4L19 6"/>,
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]}</svg>
}

function formatNumber(value: number, locale: string) {
  return new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(value)
}

function formatDate(value: string | null | undefined, locale: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { dateStyle: 'medium' }).format(date)
}

function formatPrice(value: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US', {
      style: 'currency',
      currency: currency || 'IRR',
      maximumFractionDigits: 0,
    }).format(value)
  } catch {
    return `${formatNumber(value, locale)} ${currency}`
  }
}

function StatCard({ icon, value, label, note, warning = false }: { icon: string; value: number; label: string; note: string; warning?: boolean }) {
  return (
    <article className="cd-stat-card">
      <span className={`cd-stat-icon ${warning ? 'is-warning' : ''}`}><Icon name={icon} /></span>
      <div>
        <strong>{value.toLocaleString()}</strong>
        <b>{label}</b>
        <small>{note}</small>
      </div>
    </article>
  )
}

function CoachDashboardPage({ isPreview = false }: { isPreview?: boolean }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user, accessToken, isPreview: previewContext } = useAuth()
  const preview = Boolean(isPreview || previewContext)
  const isFa = i18n.language.startsWith('fa')
  const locale = isFa ? 'fa' : 'en'
  const coachPath = preview ? '/_preview/coach' : '/coach'
  const [profile, setProfile] = useState<CoachProfile | null>(preview ? previewCoachProfile : null)
  const [plans, setPlans] = useState<DashboardPlan[]>(preview
    ? previewCoachPlans.map((plan) => ({
        planId: Number(plan.plan_id),
        title: plan.title,
        summary: null,
        description: plan.description,
        price: plan.price,
        compareAtPrice: null,
        currency: 'IRR',
        durationDays: plan.duration_days,
        isActive: plan.status === 'ACTIVE',
        isArchived: false,
        createdAt: undefined,
        includes: [...plan.includes],
      }))
    : [])
  const [subscriptions, setSubscriptions] = useState<CoachSubscription[]>(preview ? previewSubscriptions : [])
  const [notifications, setNotifications] = useState<NotificationItem[]>(preview ? previewNotifications : [])
  const [unreadCount, setUnreadCount] = useState(preview ? previewNotifications.filter((item) => !item.read_at).length : 0)
  const [loading, setLoading] = useState(!preview)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (preview || !accessToken) return
    let active = true

    async function loadDashboard() {
      setLoading(true)
      setLoadError('')
      const [profileResult, plansResult, subscriptionsResult, notificationsResult, unreadResult] = await Promise.allSettled([
        coachService.getMyProfile(accessToken),
        planService.getMyPlans(accessToken),
        coachSubscriptionService.getMySubscriptions(accessToken, { page: 0, size: 20 }),
        notificationService.getNotifications(accessToken, 0, 3),
        notificationService.getUnreadCount(accessToken),
      ])

      if (!active) return

      if (profileResult.status === 'fulfilled') setProfile(profileResult.value)
      if (plansResult.status === 'fulfilled') {
        setPlans(plansResult.value.map((plan) => ({
          planId: plan.planId,
          title: plan.title,
          summary: plan.summary,
          description: plan.description,
          price: plan.price,
          compareAtPrice: plan.compareAtPrice,
          currency: plan.currency,
          durationDays: plan.durationDays,
          isActive: plan.isActive,
          isArchived: plan.isArchived,
          createdAt: plan.createdAt,
          includes: plan.includes,
        })))
      } else {
        setLoadError(t('errors.loadData'))
      }
      if (subscriptionsResult.status === 'fulfilled') setSubscriptions(subscriptionsResult.value)
      if (notificationsResult.status === 'fulfilled') setNotifications(notificationsResult.value.items ?? [])
      if (unreadResult.status === 'fulfilled') setUnreadCount(unreadResult.value.unread_count ?? 0)
      setLoading(false)
    }

    void loadDashboard()
    return () => { active = false }
  }, [accessToken, preview, t])

  const activePlans = useMemo(() => plans.filter((plan) => plan.isActive && !plan.isArchived), [plans])
  const activeSubscriptions = useMemo(() => subscriptions.filter((item) => item.subscription_status === 'ACTIVE'), [subscriptions])
  const waitingSubscriptions = useMemo(() => subscriptions.filter((item) => item.delivery_status === 'WAITING_FOR_PROGRAM'), [subscriptions])
  const activeAthletes = useMemo(() => new Set(activeSubscriptions.map((item) => item.athlete_id)).size, [activeSubscriptions])
  const firstName = (profile?.display_name || user?.display_name || t('ui.Coach')).trim().split(/\s+/)[0]
  const profileStatus = profile?.status || 'PENDING'
  const profileStatusLabel = profileStatus === 'APPROVED'
    ? (isFa ? 'پروفایل تأیید شده' : 'Profile approved')
    : profileStatus === 'REJECTED'
      ? (isFa ? 'نیازمند بازبینی' : 'Needs review')
      : (isFa ? 'در انتظار تأیید' : 'Pending approval')
  const today = new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date())

  const openPlans = () => navigate(preview ? coachPath : '/coach/plans')
  const openFiles = () => navigate(preview ? coachPath + '/workouts' : '/coach/files')

  return (
    <AppShell title={t('ui.Overview')}>
      <div className="cd-dashboard" dir={isFa ? 'rtl' : 'ltr'}>
        <div className="cd-heading">
          <div>
            <p>{today}</p>
            <h1>{isFa ? `سلام ${firstName}، آماده‌ای؟` : `Welcome back, ${firstName}`}</h1>
            <span>{isFa ? 'این هم خلاصه‌ای از وضعیت امروز فضای مربیگری شما.' : 'Here is what is happening in your coaching workspace today.'}</span>
          </div>
          <Button size="md" onClick={openPlans} className="cd-create-button"><Icon name="plus" size={17} />{isFa ? 'ساخت پلن جدید' : 'Create new plan'}</Button>
        </div>

        <section className="cd-hero">
          <div className="cd-hero-art" aria-hidden="true"><span>V</span></div>
          <div className="cd-hero-copy">
            <span className="cd-hero-badge"><i />{profileStatusLabel}</span>
            <h2>{isFa ? 'هر ورزشکار، یک مسیر اختصاصی.' : 'A personal path for every athlete.'}</h2>
            <p>{isFa ? 'برنامه‌ها را به‌موقع تحویل دهید و ارتباط حرفه‌ای‌تری با ورزشکاران خود بسازید.' : 'Deliver programs on time and build stronger relationships with your athletes.'}</p>
            <div className="cd-hero-actions">
              <Button onClick={openFiles} className="cd-hero-primary"><Icon name="upload" size={17} />{isFa ? 'مدیریت فایل‌ها' : 'Manage files'}</Button>
              <Link to={coachPath + '/workouts/new'} className="cd-hero-secondary">{isFa ? 'ساخت برنامه تمرینی' : 'Create workout'}</Link>
            </div>
          </div>
          <div className="cd-profile-status" aria-label={profileStatusLabel}>
            <span><Icon name="check" size={23} /></span>
            <b>{isFa ? 'وضعیت پروفایل' : 'Profile status'}</b>
            <small>{profileStatusLabel}</small>
          </div>
        </section>

        <section className="cd-stat-grid" aria-label={isFa ? 'آمار داشبورد' : 'Dashboard statistics'}>
          <StatCard icon="plans" value={activePlans.length} label={isFa ? 'پلن فعال' : 'Active plans'} note={isFa ? 'قابل مشاهده برای ورزشکاران' : 'Visible to athletes'} />
          <StatCard icon="users" value={activeSubscriptions.length} label={isFa ? 'اشتراک فعال' : 'Active subscriptions'} note={isFa ? 'بر اساس اشتراک‌های شما' : 'Based on your subscriptions'} />
          <StatCard icon="clock" value={waitingSubscriptions.length} label={isFa ? 'در انتظار برنامه' : 'Awaiting program'} note={isFa ? 'نیازمند اقدام شما' : 'Needs your action'} warning />
          <StatCard icon="bell" value={unreadCount} label={isFa ? 'اعلان خوانده‌نشده' : 'Unread notifications'} note={isFa ? 'در مرکز اعلان‌ها' : 'In notification center'} />
        </section>

        {loadError && <p role="status" className="cd-load-note">{loadError}</p>}

        <div className="cd-dashboard-grid">
          <section className="cd-card cd-delivery-card" id="program-delivery">
            <div className="cd-section-title">
              <h2>{isFa ? 'تحویل برنامه‌ها' : 'Program delivery'}</h2>
              <button type="button" onClick={openFiles} className="cd-text-button">{isFa ? 'مدیریت فایل‌ها' : 'Manage files'}<Icon name="chevron" size={14} /></button>
            </div>
            {loading ? (
              <div className="cd-empty">{isFa ? 'در حال دریافت اطلاعات...' : 'Loading dashboard data...'}</div>
            ) : subscriptions.length ? (
              <div className="cd-delivery-list">
                {subscriptions.slice(0, 3).map((item) => (
                  <div className="cd-delivery-row" key={item.subscription_id}>
                    <span className="cd-athlete-avatar">{item.athlete_display_name?.slice(0, 1) || 'A'}</span>
                    <div className="cd-athlete-info">
                      <b>{item.athlete_display_name}</b>
                      <small>{item.plan_title}</small>
                    </div>
                    <span className={`cd-badge ${item.delivery_status === 'DELIVERED' ? 'is-success' : 'is-warning'}`}>
                      {item.delivery_status === 'DELIVERED' ? (isFa ? 'تحویل شده' : 'Delivered') : (isFa ? 'در انتظار برنامه' : 'Waiting for program')}
                    </span>
                    <span className="cd-row-date">{formatDate(item.delivery_status === 'DELIVERED' ? item.program_assigned_at : item.starts_at, locale)}</span>
                    <button type="button" className="cd-round-arrow" onClick={openFiles} aria-label={isFa ? 'مدیریت فایل برنامه' : 'Manage program files'}><Icon name="chevron" size={15} /></button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="cd-empty">{isFa ? 'هنوز اشتراکی برای نمایش وجود ندارد.' : 'No subscriptions to show yet.'}</div>
            )}
          </section>

          <section className="cd-card cd-quick-card">
            <div className="cd-section-title"><h2>{isFa ? 'دسترسی سریع' : 'Quick actions'}</h2></div>
            <div className="cd-quick-grid">
              <Link to={preview ? coachPath : '/coach/plans'} className="cd-quick-action"><span><Icon name="plus" /></span><b>{isFa ? 'مدیریت پلن‌ها' : 'Manage plans'}</b><Icon name="chevron" size={14} /></Link>
              <Link to={coachPath + '/workouts/new'} className="cd-quick-action"><span><Icon name="edit" /></span><b>{isFa ? 'ساخت برنامه تمرینی' : 'Build workout'}</b><Icon name="chevron" size={14} /></Link>
              <Link to={preview ? coachPath + '/workouts' : '/coach/files'} className="cd-quick-action"><span><Icon name="upload" /></span><b>{isFa ? 'مدیریت فایل‌ها' : 'Manage files'}</b><Icon name="chevron" size={14} /></Link>
              <Link to={coachPath + '/exercises'} className="cd-quick-action"><span><Icon name="plans" /></span><b>{isFa ? 'کتابخانه تمرین' : 'Exercise library'}</b><Icon name="chevron" size={14} /></Link>
            </div>
          </section>

          <section className="cd-card cd-notification-card">
            <div className="cd-section-title"><h2>{isFa ? 'اعلان‌های اخیر' : 'Recent notifications'}</h2></div>
            {notifications.length ? notifications.slice(0, 2).map((item) => (
              <div className="cd-mini-note" key={item.id}>
                <span className={`cd-note-dot ${item.read_at ? '' : 'is-unread'}`} />
                <div><b>{item.title}</b><p>{item.body}</p><small>{formatDate(item.created_at, locale)}</small></div>
              </div>
            )) : (
              <div className="cd-empty cd-notification-empty">{isFa ? 'اعلان جدیدی وجود ندارد.' : 'No recent notifications.'}</div>
            )}
          </section>
        </div>

        <section className="cd-plan-strip">
          <div>
            <span>{isFa ? 'مدیریت پلن‌ها' : 'PLAN MANAGEMENT'}</span>
            <h2>{isFa ? 'پلن‌های مربیگری شما' : 'Your coaching plans'}</h2>
          </div>
          <div className="cd-plan-strip-meta">
            <b>{formatNumber(plans.length, locale)} {isFa ? 'پلن' : 'plans'}</b>
            <span>{formatNumber(activePlans.length, locale)} {isFa ? 'فعال' : 'active'}</span>
            <Link to={coachPath + '/plans'}>{isFa ? 'مشاهده پلن‌ها' : 'View plans'} <Icon name="chevron" size={14} /></Link>
          </div>
        </section>

        {profile?.rejection_reason && <p className="cd-rejection-note">{profile.rejection_reason}</p>}
      </div>
    </AppShell>
  )
}

export default CoachDashboardPage
