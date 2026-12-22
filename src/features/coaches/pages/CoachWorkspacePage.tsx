import { programLabel } from '../utils/program'
import CoachOverview from '../components/CoachOverview'
import PlanEditor from '../components/PlanEditor'
import SubscriptionsPage from '../components/SubscriptionsPage'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LoadingButton, DashboardStatsSkeleton } from '../../../shared/components/feedback'
import { apiRequest } from '../../../shared/api/client'
import { userService } from '../../athlete-workouts/services/user.service'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useAuth } from '../../auth/context/auth-context'
import { useTheme } from '../../../shared/theme/useTheme'
import { previewCoach, previewCoachProfile } from '../../auth/data/dashboard-preview'
import { coachService } from '../services/coach.service'
import { planService } from '../services/plan.service'
import { coachSubscriptionService } from '../services/subscription.service'
import CoachProgramDelivery from '../components/CoachProgramDelivery'
import { isLiveSubscription } from '../utils/subscription-access'
import CoachFileHub from '../components/CoachFileHub'
import { getAvatarUrl } from '../utils/avatar'
import { notificationService } from '../../notifications/services/notification.service'
import type { CoachProfile, ManagedCoachPlan, CoachSubscription } from '../types/coach.types'
import type { NotificationItem } from '../../notifications/types/notification.types'
import CoachAthleteManager, { type View as AthleteView } from '../../athlete-management/CoachAthleteManager'
import { createAthleteApi } from '../../athlete-management/api'
import { makeDemoApi } from '../../athlete-management/demo'
import './coach-workspace.css'

type Page = 'athletes' | 'dashboard' | 'profile' | 'plans' | 'create-plan' | 'subscriptions' | 'assessment' | 'delivery' | 'files' | 'notifications' | 'settings'
type UserProfile = { userId?: number; displayName?: string; email?: string; phone?: string; birthDate?: string; gender?: string; avatarUrl?: string; role?: string; status?: string }
const pagePaths: Record<Page, string> = { athletes: '/coach/athletes', dashboard: '/coach', profile: '/coach/profile', plans: '/coach/plans', 'create-plan': '/coach/plans/new', assessment: '/coach/subscriptions', subscriptions: '/coach/subscriptions', delivery: '/coach/delivery', files: '/coach/files', notifications: '/coach/notifications', settings: '/coach/settings' }
const previewPlans: ManagedCoachPlan[] = [
  { planId: 10, coachId: 123, title: 'فیتنس حرفه‌ای', summary: 'برنامه کامل تمرین و تغذیه', description: 'مناسب ورزشکارانی که به‌دنبال تغییر جدی و پایدار هستند.', price: 1500000, compareAtPrice: null, currency: 'IRR', durationDays: 30, firstDeliveryDays: 3, includes: ['WORKOUT', 'NUTRITION', 'CHAT_SUPPORT'], features: [], featureIds: [], fieldValues: [], status: 'ACTIVE', isActive: true, isArchived: false, createdAt: '2026-01-10', updatedAt: '2026-01-10' },
  { planId: 11, coachId: 123, title: 'شروع قدرتمند', summary: 'مسیر اصولی برای شروع تمرین', description: 'برنامه تمرینی شخصی‌سازی شده همراه با پشتیبانی.', price: 890000, compareAtPrice: null, currency: 'IRR', durationDays: 30, firstDeliveryDays: 2, includes: ['WORKOUT', 'CHAT_SUPPORT'], features: [], featureIds: [], fieldValues: [], status: 'ACTIVE', isActive: true, isArchived: false, createdAt: '2026-01-12', updatedAt: '2026-01-12' },
  { planId: 12, coachId: 123, title: 'تغذیه و فرم‌دهی', summary: 'تغذیه هدفمند و اصلاح ترکیب بدنی', description: 'پلن غذایی متناسب با هدف و شرایط ورزشکار.', price: 1200000, compareAtPrice: null, currency: 'IRR', durationDays: 45, firstDeliveryDays: 4, includes: ['NUTRITION', 'SUPPLEMENT'], features: [], featureIds: [], fieldValues: [], status: 'ARCHIVED', isActive: false, isArchived: true, createdAt: '2025-12-01', updatedAt: '2025-12-20' },
]
const demoDefaults = {
  source:'COACH_ASSIGNED' as const, assessment_status:'NOT_REQUIRED', account_linked:true,can_send_program:true,can_publish:false,
  shared_file_available:true,required_services:['WORKOUT'],published_services:['WORKOUT'],missing_services:[],draft_services:[],workflow_status:'DELIVERED'
}
const previewSubs: CoachSubscription[] = [
  { ...demoDefaults, roster_athlete_id: 125, required_services:['WORKOUT','NUTRITION'],missing_services:['WORKOUT','NUTRITION'],published_services:[],shared_file_available:false,workflow_status:'WAITING_FOR_PROGRAM', subscription_id: 101, athlete_id: 501, athlete_display_name: 'سارا احمدی', plan_id: 10, plan_title: 'فیتنس حرفه‌ای', subscription_status: 'ACTIVE', starts_at: new Date(Date.now()-1*86400000).toISOString(), ends_at: new Date(Date.now()+18*86400000).toISOString(), delivery_status: 'WAITING_FOR_PROGRAM', program_revision: 0, program_assigned_at: null },
  { ...demoDefaults, roster_athlete_id: 127, subscription_id: 102, athlete_id: 502, athlete_display_name: 'مهسا کریمی', plan_id: 11, plan_title: 'شروع قدرتمند', subscription_status: 'ACTIVE', starts_at: new Date(Date.now()-2*86400000).toISOString(), ends_at: new Date(Date.now()+3*86400000).toISOString(), delivery_status: 'DELIVERED', program_revision: 2, program_assigned_at: '2026-11-26' },
  { ...demoDefaults, roster_athlete_id: 128, subscription_id: 103, athlete_id: 503, athlete_display_name: 'امیرحسین نوری', plan_id: 10, plan_title: 'فیتنس حرفه‌ای', subscription_status: 'ACTIVE', starts_at: new Date(Date.now()-3*86400000).toISOString(), ends_at: new Date(Date.now()+52*86400000).toISOString(), delivery_status: 'DELIVERED', program_revision: 1, program_assigned_at: '2026-11-21' },
]
const previewNotes: NotificationItem[] = [
  { id: '1', title: 'اشتراک جدید', body: 'سارا احمدی پلن فیتنس حرفه‌ای را خریداری کرد.', created_at: '2026-12-04T10:00:00Z', read_at: null },
  { id: '2', title: 'برنامه تحویل داده شد', body: 'نسخه دوم برنامه مهسا کریمی با موفقیت ثبت شد.', created_at: '2026-12-03T08:30:00Z', read_at: '2026-12-03T09:00:00Z' },
  { id: '3', title: 'اشتراک جدید', body: 'نسترن محمدی به پلن شروع قدرتمند پیوست.', created_at: '2026-12-02T15:20:00Z', read_at: null },
]
const pageNames: Record<Page, string> = { athletes: 'athleteManagement:athletes', dashboard: 'coachWorkspace.pageNames.dashboard', profile: 'coachWorkspace.pageNames.profile', plans: 'coachWorkspace.pageNames.plans', 'create-plan': 'coachWorkspace.pageNames.createPlan', assessment: 'assessment.title', subscriptions: 'coachWorkspace.pageNames.subscriptions', delivery: 'coachWorkspace.pageNames.delivery', files: 'coachWorkspace.pageNames.files', notifications: 'coachWorkspace.pageNames.notifications', settings: 'coachWorkspace.pageNames.settings' }
const descriptions: Record<Page, string> = { athletes: 'athleteManagement:subtitle', dashboard: 'coachWorkspace.descriptions.dashboard', profile: 'coachWorkspace.descriptions.profile', plans: 'coachWorkspace.descriptions.plans', 'create-plan': 'coachWorkspace.descriptions.createPlan', assessment: 'assessment.coachOnly', subscriptions: 'coachWorkspace.descriptions.subscriptions', delivery: 'coachWorkspace.descriptions.delivery', files: 'coachWorkspace.descriptions.files', notifications: 'coachWorkspace.descriptions.notifications', settings: 'coachWorkspace.descriptions.settings' }
const iconPaths: Record<string, ReactNode> = {
  help: <><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4m.1 3h.01"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
  plans: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M9 7h7M9 11h5"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M20 15v5H4v-5"/></>,
  folder: <path d="M3 5h6l2 2h10v12H3Z"/>, bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19 15a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2l-1-2 1-2-2-2-2 1-2-1-1-2H10L9 5 7 6 5 5 3 7l1 2-1 2v2l2 1 1 2-1 2 2 2 2-1 2 1 1 2h2l1-2 2-1 2 1 2-2-1-2Z"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, chevron: <path d="m9 18 6-6-6-6"/>, search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  check: <path d="m5 12 4 4L19 6"/>, clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>, archive: <><path d="M3 6h18v4H3Z"/><path d="M5 10v10h14V10M10 14h4"/></>,
  file: <><path d="M14 2H5v20h14V7Z"/><path d="M14 2v5h5M8 13h8M8 17h6"/></>, edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>,
  moon: <path d="M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z"/>, menu: <path d="M4 7h16M4 12h16M4 17h16"/>, close: <path d="m6 6 12 12M18 6 6 18"/>, globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>, logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 3h7v18h-7"/></>, download: <><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 19h16"/></>,
}
function Icon({ name, size = 19 }: { name: string; size?: number }) { return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name] ?? iconPaths.file}</svg> }
function Button({ children, icon, variant = 'secondary', onClick, onAction, type = 'button', disabled = false, loading = false }: { children: ReactNode; icon?: string; variant?: 'primary' | 'secondary' | 'ghost' | 'dark'; onClick?: () => void; onAction?: () => Promise<unknown>; type?: 'button' | 'submit'; disabled?: boolean; loading?: boolean }) { return <LoadingButton type={type} loading={loading} disabled={disabled} onClick={onClick} onAction={onAction} className={`cw-btn cw-btn-${variant}`}>{icon && <Icon name={icon} size={16}/>}<span>{children}</span></LoadingButton> }
function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`cw-card ${className}`}>{children}</section> }
function SectionTitle({ title, action }: { title: string; action?: ReactNode }) { return <div className="cw-section-title"><h2>{title}</h2>{action}</div> }
function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'success' | 'warning' | 'danger' | 'lime' | 'neutral' }) { return <span className={`cw-badge cw-${tone}`}>{children}</span> }
function Field({ label, value, onChange, type = 'text', readOnly = false }: { label: string; value: string; onChange?: (v: string) => void; type?: string; readOnly?: boolean }) {
  const { t } = useTranslation()
  return <label className="cw-field"><span>{label}{readOnly && <small>{t('coachWorkspace.copy.read_only')}</small>}</span><input type={type} value={value} readOnly={readOnly} onChange={e => onChange?.(e.target.value)}/></label> }
function money(value: number, language: string) { return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(value) + (language === 'fa' ? ' ریال' : ' IRR') }
function formatDate(value: string | null | undefined, language: string) { return value ? new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-US', { dateStyle: 'medium' }).format(new Date(value)) : '—' }

export default function CoachWorkspacePage({ isPreview = false }: { isPreview?: boolean }) {
  const { accessToken, user, isPreview: previewContext, signOut } = useAuth()
  const { t, i18n } = useTranslation()
  const { resolvedTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const preview = Boolean(isPreview || previewContext)
  const page = pageFromPath(location.pathname)
  const [demoAthletes] = useState(makeDemoApi)
  const athleteApi = useMemo(() => preview ? demoAthletes : createAthleteApi(apiRequest, accessToken ?? undefined), [preview, demoAthletes, accessToken])
  const athleteQuery = new URLSearchParams(location.search).get('view')
  const athleteView: AthleteView = athleteQuery === 'invitations' || athleteQuery === 'archive' ? athleteQuery : 'athletes'
  const [drawer, setDrawer] = useState(false)
  const menuRef = useRef<HTMLButtonElement>(null)
  const closeDrawer = () => {
    setDrawer(false)
    menuRef.current?.focus()
  }

  useEffect(() => {
    if (!drawer) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawer(false)
        menuRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [drawer])
  const [profile, setProfile] = useState<CoachProfile | null>(preview ? previewCoachProfile : null)
  const [account, setAccount] = useState<UserProfile>(preview ? {
    userId: 202,
    displayName: previewCoach.display_name || 'Jordan Davis',
    email: previewCoach.email,
    phone: previewCoach.phone || '+1 202 555 0178',
    birthDate: '1992-04-18',
    gender: 'MALE',
    avatarUrl: previewCoach.avatar_url || undefined,
    role: 'COACH',
    status: 'ACTIVE',
  } : {})
  const [plans, setPlans] = useState<ManagedCoachPlan[]>(preview ? previewPlans : [])
  const [subscriptions, setSubscriptions] = useState<CoachSubscription[]>(preview ? previewSubs : [])
  const [notifications, setNotifications] = useState<NotificationItem[]>(preview ? previewNotes : [])
  const [unread, setUnread] = useState(preview ? previewNotes.filter(n => !n.read_at).length : 0)
  const [loadedView, setLoadedView] = useState('')
  const [error, setError] = useState('')
  const contentRef = useRef<HTMLElement>(null)
  const params = new URLSearchParams(location.search)
  const archived = page === 'plans' && params.get('view') === 'archived'
  const selectedSubscription = Number(params.get('subscriptionId'))
  const rosterId = page === 'subscriptions' ? Number(params.get('athleteId')) || undefined : undefined
  const viewKey = page + '-' + (rosterId ?? '')
  const loading = !preview && viewKey !== loadedView
  const fa = i18n.dir() === 'rtl'
  const needsTerms = ['delivery', 'subscriptions','files'].includes(page)
  const needsPlans = (needsTerms && page !== 'delivery') || ['plans','create-plan'].includes(page)
  const [deliveryBusy, setDeliveryBusy] = useState(false)
  const editId = Number(params.get('edit'))
  const editingPlan = plans.find(p=>p.planId===editId) ?? null
  const [notice, setNotice] = useState('')
  const basePath = location.pathname.startsWith('/_preview/coach') ? '/_preview/coach' : '/coach'
  const go = (next: Page, query = '') => { setNotice(''); navigate(pagePaths[next].replace('/coach', basePath) + query); setDrawer(false) }

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname, location.search])

  useEffect(() => {
    if (preview) return
    if (!accessToken) return
    let alive = true
    const load = async () => {
      setError('')
      const results = await Promise.allSettled([
        page === 'profile' || page === 'files' || page === 'dashboard' ? coachService.getMyProfile(accessToken) : null,
        needsPlans ? planService.getMyPlans(accessToken) : [],
        needsTerms ? coachSubscriptionService.getAllMySubscriptions(accessToken,rosterId) : [],
        page === 'notifications' ? notificationService.getNotifications(accessToken, 0, 100) : {items:[]},
        notificationService.getUnreadCount(accessToken),
        page === 'profile' ? userService.getMe(accessToken) : user,
      ])
      if (!alive) return
      if (results[0].status === 'fulfilled' && results[0].value) setProfile(results[0].value)
      if (needsPlans && results[1].status === 'fulfilled') setPlans(results[1].value)
      if (needsTerms && results[2].status === 'fulfilled') setSubscriptions(results[2].value)
      if (results[3].status === 'fulfilled') setNotifications(results[3].value.items ?? [])
      if (results[4].status === 'fulfilled') setUnread(results[4].value.unread_count ?? 0)
      if (results[5].status === 'fulfilled' && results[5].value) {
        const current = results[5].value
        setAccount({
          displayName: current.display_name,
          email: current.email,
          phone: current.phone ?? undefined,
          birthDate: current.birth_date ?? undefined,
          gender: current.gender,
          avatarUrl: current.avatar_url ?? undefined,
          role: current.role,
          status: current.status,
        })
      }
      if (results[1].status === 'rejected') setPlans([])
      if (results[2].status === 'rejected') setSubscriptions([])
      const failedResult = results.find(result => result.status === 'rejected')
      if (failedResult?.status === 'rejected') setError(getUserErrorMessage(failedResult.reason, t, 'errors.loadData'))
      setLoadedView(viewKey)
    }
    void load()
    return () => { alive = false }
  }, [accessToken, preview, t, needsPlans, needsTerms, page, rosterId, viewKey, user])

  const activePlans = useMemo(() => plans.filter(p => p.isActive && !p.isArchived), [plans])
  const activeSubs = useMemo(() => subscriptions.filter(isLiveSubscription), [subscriptions])
  const waiting = useMemo(() => activeSubs.filter(s => s.can_send_program && s.delivery_status === 'WAITING_FOR_PROGRAM'), [activeSubs])
  const firstName = (profile?.display_name || user?.display_name || 'مربی').split(/\s+/)[0]
  const selected = selectedSubscription ? activeSubs.find(s => s.subscription_id === selectedSubscription) : waiting[0] ?? activeSubs[0]
  const openDelivery = (id: number) => { if (!deliveryBusy) go('delivery', '?subscriptionId='+id) }
  const openRoster = (id: number) => go('subscriptions','?athleteId='+id)
  const updateTerm = (term:CoachSubscription) => setSubscriptions(old=>[term,...old.filter(s=>s.subscription_id!==term.subscription_id)])

  const archivePlan = async (plan: ManagedCoachPlan) => {
    setError('')
    setNotice('')
    const nextArchived = !plan.isArchived
    const updateLocal = () => setPlans(old => old.map(p => p.planId === plan.planId
      ? { ...p, isArchived: nextArchived, isActive: !nextArchived, status: nextArchived ? 'ARCHIVED' : 'ACTIVE' }
      : p))
    if (preview) { updateLocal(); setNotice(t('coachWorkspace.copy.plan_status_updated')); return }
    if (!accessToken) return
    try {
      if (nextArchived) await planService.archivePlan(accessToken, plan.planId)
      else await planService.unarchivePlan(accessToken, plan.planId)
      updateLocal()
      setNotice(t('coachWorkspace.copy.plan_status_updated'))
      // Archive endpoints have no response body; reconcile the remaining plan metadata with the server.
      try { setPlans(await planService.getMyPlans(accessToken)) }
      catch { setError(fa ? 'وضعیت پلن تغییر کرد، اما دریافت آخرین اطلاعات پلن‌ها انجام نشد.' : 'The plan was updated, but the latest plan details could not be refreshed.') }
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'coachWorkspace.copy.could_not_update_the_plan_status'))
    }
  }
  const markRead = async (item: NotificationItem) => {
    if (!item.read_at && !preview && accessToken) { try { await notificationService.markAsRead(accessToken, item.id) } catch { return } }
    setNotifications(old => old.map(n => n.id === item.id ? { ...n, read_at: n.read_at || new Date().toISOString() } : n)); setUnread(old => Math.max(0, old - (item.read_at ? 0 : 1)))
  }
  const markAllRead = async () => { const unreadItems = notifications.filter(n => !n.read_at); if (!preview && accessToken) await Promise.allSettled(unreadItems.map(n => notificationService.markAsRead(accessToken, n.id))); setNotifications(old => old.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() }))); setUnread(0) }

  const handleSignOut = async () => {
    if (preview) {
      navigate(basePath, { replace: true })
      setDrawer(false)
      return
    }
    await signOut()
    navigate('/login', { replace: true })
  }

  return <div className="cw-canvas" data-theme={resolvedTheme} dir={i18n.dir()}>
    <div className="cw-shell">
      <aside id="coach-workspace-navigation" className={`cw-sidebar ${drawer ? 'is-open' : ''}`}>
        <div className="cw-brand"><span><Icon name="grid" size={21}/></span><div><b>VIGO</b><small>Coach workspace</small></div><button className="cw-mobile-close" onClick={closeDrawer} aria-label={t('coachWorkspace.copy.close')}><Icon name="close"/></button></div>
        <nav className="cw-nav" aria-label={t('coachWorkspace.copy.workspace')}>
          <small>{t('coachWorkspace.copy.workspace')}</small>
          <Nav active={page === 'dashboard'} icon="grid" label={t('coachWorkspace.pageNames.dashboard')} onClick={() => go('dashboard')}/>
          <Nav active={page === 'profile'} icon="user" label={t('coachWorkspace.pageNames.profile')} onClick={() => go('profile')}/>
          <Nav active={page === 'plans' || page === 'create-plan'} icon="plans" label={t('coachWorkspace.pageNames.plans')} onClick={() => go('plans')}/>
          <Nav active={page === 'subscriptions' || page === 'assessment'} icon="users" label={t('coachWorkspace.pageNames.subscriptions')} onClick={() => go('subscriptions')}/>
          <Nav active={page === 'athletes'} icon="users" label={t('athleteManagement:athletes')} onClick={() => go('athletes')}/>
          <Nav active={page === 'delivery'} icon="upload" label={t('coachWorkspace.pageNames.delivery')} onClick={() => go('delivery')}/>
          <Nav active={page === 'files'} icon="folder" label={t('coachWorkspace.pageNames.files')} onClick={() => go('files')}/>
          <Nav active={page === 'notifications'} icon="bell" label={t('coachWorkspace.pageNames.notifications')} count={unread} onClick={() => go('notifications')}/>
          <Nav active={false} icon="globe" label={i18n.resolvedLanguage?.startsWith('fa') ? 'صفحه اصلی ویگو' : 'Vigo website'} onClick={() => navigate('/')}/>
          <small className="cw-nav-account">{t('coachWorkspace.copy.account')}</small>
          <Nav active={page === 'settings'} icon="settings" label={t('coachWorkspace.pageNames.settings')} onClick={() => go('settings')}/>
        </nav>
        <div className="cw-help">
          <span className="cw-help-icon"><Icon name="help" size={17}/></span>
          <div><b>{t('coachWorkspace.copy.need_help')}</b><p>{t('coachWorkspace.copy.help_center')}</p></div>
        </div>
        <LoadingButton className="cw-logout" onAction={handleSignOut}><Icon name="logout" size={17}/> {preview ? t('coachWorkspace.copy.back_to_dashboard') : t('coachWorkspace.copy.sign_out')}</LoadingButton>
      </aside>
      {drawer && <button className="cw-backdrop" onClick={closeDrawer} aria-label={t('coachWorkspace.copy.close_menu')}/>}
      <div className="cw-main">
        <header className="cw-topbar"><button className="cw-menu" ref={menuRef} aria-expanded={drawer} aria-controls="coach-workspace-navigation" onClick={() => setDrawer(true)} aria-label={t('coachWorkspace.copy.menu')}><Icon name="menu"/></button><div className="cw-search"><Icon name="search" size={17}/><input placeholder={t('coachWorkspace.copy.search_the_dashboard')}/></div><div className="cw-top-actions"><button onClick={() => go('notifications')} className="cw-bell"><Icon name="bell"/>{unread > 0 && <i>{unread}</i>}</button><button className="cw-user" onClick={() => go('profile')}><span>{profile?.avatar_url || account.avatarUrl ? <img src={getAvatarUrl(profile?.avatar_url || account.avatarUrl) ?? undefined} alt="" className="size-full rounded-full object-cover"/> : firstName.slice(0,1)}</span><b>{profile?.display_name || user?.display_name || t('coachWorkspace.copy.coach_profile')}</b></button></div></header>
        <main className="cw-content" ref={contentRef}>
          {page !== 'dashboard' && page !== 'athletes' && page !== 'assessment' && <div className="cw-page-heading"><div><p>{t('coachWorkspace.copy.coach_workspace')}</p><h1>{page==='create-plan' && editId ? t('coachWorkspace.copy.edit_plan') : t(pageNames[page])}</h1><span>{t(descriptions[page])}</span></div>{page === 'plans' && <Button icon="plus" variant="primary" onClick={() => { go('create-plan') }}>{t('coachWorkspace.copy.create_a_new_plan')}</Button>}</div>}
          {page !== 'assessment' && error && <p className="cw-alert" role="alert">{error}</p>}{page !== 'assessment' && notice && <button className="cw-notice" onClick={() => setNotice('')}>{notice} ×</button>}
          {page === 'assessment' ? <Outlet/> : page === 'athletes' ? <CoachAthleteManager api={athleteApi} view={athleteView} onViewChange={view => navigate(view === 'athletes' ? location.pathname : `${location.pathname}?view=${view}`, { replace: true })}/> : loading ? <DashboardStatsSkeleton count={4}/> : <>
            {page === 'dashboard' && <CoachOverview name={firstName} items={activeSubs} go={go} open={openDelivery} roster={openRoster}/>}
            {page === 'profile' && <ProfilePage key={`${account.displayName ?? ''}:${profile?.headline ?? ''}:${profile?.bio ?? ''}`} profile={profile} account={account} preview={preview} token={accessToken ?? ''} onSaved={(p, nextAccount) => { setProfile(p); if (nextAccount) setAccount(old => ({ ...old, ...nextAccount })); setNotice(t('coachWorkspace.copy.profile_saved')) }}/>}
            {page === 'plans' && <PlansPage onGuide={id=>go('files','?planId='+id)} archived={archived} plans={plans} onTabChange={next => { if (next !== archived) go('plans', next ? '?view=archived' : '') }} onArchive={archivePlan} onEdit={p => { go('create-plan','?edit='+p.planId) }} go={go}/>}
            {page === 'create-plan' && (editId && !editingPlan ? <Card>{fa?'پلن پیدا نشد.':'Plan not found.'}</Card> :
              <PlanEditor key={editId} token={accessToken ?? ''} preview={preview} initial={editingPlan}
                onSave={plan=>{setPlans(old=>[plan,...old.filter(p=>p.planId!==plan.planId)]); go('plans'); setNotice(t('coachWorkspace.copy.plan_saved_successfully'))}}
                onCancel={()=>go('plans')}/>)}
            {page === 'subscriptions' && <SubscriptionsPage key={rosterId} rosterId={rosterId} api={athleteApi} plans={activePlans} items={subscriptions} onSelect={openDelivery} onChange={updateTerm} go={go}/>}
            {page === 'delivery' && <>
              <Card><label className="cw-field"><span>{i18n.resolvedLanguage?.startsWith('fa') ? 'اشتراک مورد نظر را انتخاب کنید' : 'Choose a subscription'}</span><select value={selected?.subscription_id ?? ''} disabled={!activeSubs.length || deliveryBusy} onChange={event => openDelivery(Number(event.target.value))}>
                {!selected && <option value="">{t('coachWorkspace.copy.no_subscription_available_for_program_delivery')}</option>}
                {activeSubs.map(subscription => <option key={subscription.subscription_id} value={subscription.subscription_id}>{subscription.athlete_display_name} · {subscription.plan_title} · #{subscription.subscription_id}</option>)}
              </select></label></Card>
              {selected ? <CoachProgramDelivery key={selected.subscription_id} item={selected} token={accessToken ?? ''} preview={preview} onBusyChange={setDeliveryBusy} onChange={updateTerm}/> : <Card className="cw-empty"><h2>{t('coachWorkspace.copy.no_subscription_available_for_program_delivery')}</h2><p>{t('coachWorkspace.copy.select_an_active_subscription_here_after_it_is_created')}</p></Card>}
            </>}
            {page === 'files' && <CoachFileHub key={params.get('planId')} initialPlanId={Number(params.get('planId'))} items={activeSubs} plans={plans} profile={profile} token={accessToken} preview={preview} onSelect={openDelivery} onProfileChange={setProfile}/>}
            {page === 'notifications' && <NotificationsPage items={notifications} onRead={markRead} onAllRead={markAllRead}/>}
            {page === 'settings' && <SettingsPage/>}
          </>}
          <footer className="cw-footer"><span>VIGO · Coach workspace</span></footer>
        </main>
      </div>
    </div>
  </div>
}

function pageFromPath(path: string): Page {
  path = path.replace(/\/+$/, '')
  if (/\/subscriptions\/[^/]+\/assessment$/.test(path)) return 'assessment'
  if (path.endsWith('/athletes')) return 'athletes'
  if (path.endsWith('/profile')) return 'profile'
  if (path.endsWith('/plans/new')) return 'create-plan'
  if (path.endsWith('/plans')) return 'plans'
  if (path.endsWith('/subscriptions')) return 'subscriptions'
  if (path.endsWith('/delivery')) return 'delivery'
  if (path.endsWith('/files')) return 'files'
  if (path.endsWith('/notifications')) return 'notifications'
  if (path.endsWith('/settings')) return 'settings'
  return 'dashboard'
}
function Nav({ active, icon, label, onClick, count = 0 }: { active: boolean; icon: string; label: string; onClick: () => void; count?: number }) { return <button type="button" className={`cw-nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick}><Icon name={icon}/><span>{label}</span>{count > 0 && <b>{count}</b>}</button> }

function ProfilePage({ profile, account, preview, token, onSaved }: { profile: CoachProfile | null; account: UserProfile; preview: boolean; token: string; onSaved: (p: CoachProfile, account?: Partial<UserProfile>) => void }) {
  const { t, i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa') ?? i18n.language.startsWith('fa')
  const [editing, setEditing] = useState(false)
  const [displayName, setDisplayName] = useState(account.displayName || profile?.display_name || '')
  const [birthDate, setBirthDate] = useState(account.birthDate || '')
  const [gender, setGender] = useState(account.gender || 'MALE')
  const [headline, setHeadline] = useState(profile?.headline || '')
  const [bio, setBio] = useState(profile?.bio || '')
  const [specialties, setSpecialties] = useState(profile?.specialties.join('، ') || '')
  const [experience, setExperience] = useState(String(profile?.experience_years ?? 0))
  const [instagram, setInstagram] = useState(profile?.instagram_handle || '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || account.avatarUrl || '')
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [imageError, setImageError] = useState('')
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null)
  const [localAvatarPreview, setLocalAvatarPreview] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')

  useEffect(() => {
    return () => {
      if (localAvatarPreview) URL.revokeObjectURL(localAvatarPreview)
    }
  }, [localAvatarPreview])

  const resetForm = () => {
    setDisplayName(account.displayName || profile?.display_name || '')
    setBirthDate(account.birthDate || '')
    setGender(account.gender || 'MALE')
    setHeadline(profile?.headline || '')
    setBio(profile?.bio || '')
    setSpecialties(profile?.specialties.join('، ') || '')
    setExperience(String(profile?.experience_years ?? 0))
    setInstagram(profile?.instagram_handle || '')
    setAvatarUrl(profile?.avatar_url || account.avatarUrl || '')
    setSelectedAvatarFile(null)
    setLocalAvatarPreview('')
    setImageError('')
    setFieldErrors({})
    setFormError('')
  }

  const startEditing = () => {
    resetForm()
    setEditing(true)
  }

  const cancelEditing = () => {
    resetForm()
    setEditing(false)
  }

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setImageError('')
    if (!/\.(png|jpe?g)$/i.test(file.name) || !file.size) {
      setImageError(fa ? 'یک تصویر غیرخالی PNG یا JPG انتخاب کنید.' : 'Choose a non-empty PNG or JPG image.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setImageError(fa ? 'حجم تصویر نباید بیشتر از ۲۰ مگابایت باشد.' : 'The image must be 20 MB or smaller.')
      return
    }
    setSelectedAvatarFile(file)
    setLocalAvatarPreview(URL.createObjectURL(file))
    if (preview) setAvatarUrl('')
  }

  const validate = () => {
    const errors: Record<string, string> = {}
    const cleanName = displayName.trim()
    const cleanBio = bio.trim()
    const specialtyList = specialties.split(/[،,]/).map(value => value.trim()).filter(Boolean)
    const years = experience.trim() === '' ? Number.NaN : Number(experience)

    if (cleanName.length < 2) errors.displayName = fa ? 'نام باید حداقل ۲ کاراکتر باشد.' : 'Name must contain at least 2 characters.'
    else if (cleanName.length > 60) errors.displayName = fa ? 'نام نمی‌تواند بیشتر از ۶۰ کاراکتر باشد.' : 'Name cannot exceed 60 characters.'

    if (cleanBio.length < 20) errors.bio = fa ? 'بیوگرافی باید حداقل ۲۰ کاراکتر باشد.' : 'Bio must contain at least 20 characters.'

    if (specialtyList.length < 1) errors.specialties = fa ? 'حداقل یک تخصص وارد کنید.' : 'Add at least one specialty.'
    else if (specialtyList.length > 10) errors.specialties = fa ? 'حداکثر ۱۰ تخصص می‌توانید وارد کنید.' : 'You can add up to 10 specialties.'

    if (!Number.isFinite(years)) errors.experience = fa ? 'سابقه را به‌صورت عدد وارد کنید.' : 'Enter experience as a number.'
    else if (!Number.isInteger(years)) errors.experience = fa ? 'سابقه باید عدد صحیح باشد.' : 'Experience must be a whole number.'
    else if (years < 0 || years > 60) errors.experience = fa ? 'سابقه باید بین صفر تا ۶۰ سال باشد.' : 'Experience must be between 0 and 60 years.'

    setFieldErrors(errors)
    setFormError(Object.keys(errors).length ? (fa ? 'لطفاً خطاهای مشخص‌شده را اصلاح کنید.' : 'Please fix the highlighted fields.') : '')
    return { valid: Object.keys(errors).length === 0, specialtyList, years }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving || uploadingImage) return
    const validation = validate()
    if (!validation.valid) return
    setSaving(true)
    setImageError('')
    setFormError('')
    try {
      const coachData = {
        display_name: displayName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        specialties: validation.specialtyList,
        experience_years: validation.years,
        instagram_handle: instagram.trim() || null,
      }
      let savedAvatarUrl = avatarUrl
      if (!preview && selectedAvatarFile) {
        setUploadingImage(true)
        try {
          const uploaded = await coachService.uploadMyProfileImage(token, selectedAvatarFile)
          savedAvatarUrl = uploaded.profile_image_url
          setAvatarUrl(savedAvatarUrl)
          setSelectedAvatarFile(null)
          setLocalAvatarPreview('')
        } catch (error) {
          const message = getUserErrorMessage(error, t, 'errors.action')
          setImageError(message)
          setFormError(fa ? 'بارگذاری تصویر انجام نشد. لطفاً تصویر را بررسی کنید و دوباره تلاش کنید.' : 'The profile image could not be uploaded. Check the image and try again.')
          setSaving(false)
          setUploadingImage(false)
          return
        } finally {
          setUploadingImage(false)
        }
      }
      if (!preview) {
        const updatedCoach = await coachService.updateMyProfile(token, coachData)
        const updatedAccount = await userService.updateMe(token, {
          display_name: displayName.trim(),
          birth_date: birthDate || null,
          gender: gender as 'MALE' | 'FEMALE' | 'OTHER',
        })
        onSaved({ ...updatedCoach, avatar_url: savedAvatarUrl || updatedCoach.avatar_url }, {
          displayName: updatedAccount.display_name || displayName.trim(),
          birthDate: updatedAccount.birth_date || '',
          gender: updatedAccount.gender || gender,
          avatarUrl: savedAvatarUrl,
        })
      } else {
        onSaved({
          ...(profile as CoachProfile),
          ...coachData,
          avatar_url: savedAvatarUrl || null,
        }, { displayName: displayName.trim(), birthDate, gender, avatarUrl: savedAvatarUrl })
      }
      setEditing(false)
      setFieldErrors({})
      setFormError('')
    } catch (error) {
      setFormError(getUserErrorMessage(error, t, 'errors.action'))
    } finally {
      setSaving(false)
    }
  }

  const specialtyList = profile?.specialties ?? []
  const genderLabel = gender === 'MALE' ? (fa ? 'مرد' : 'Male') : gender === 'FEMALE' ? (fa ? 'زن' : 'Female') : (fa ? 'سایر' : 'Other')
  const avatar = getAvatarUrl(profile?.avatar_url || account.avatarUrl) || ''

  if (!editing) {
    return <div className="cw-profile-layout">
      <Card className="cw-profile-summary">
        <div className="cw-profile-cover"/>
        <div className="cw-large-avatar">{avatar ? <img src={avatar} alt="" className="h-full w-full rounded-full object-cover"/> : (profile?.display_name || account.displayName || 'م').slice(0,1)}</div>
        <h2>{profile?.display_name || account.displayName || t('coachWorkspace.copy.coach_profile')}</h2>
        <p>{profile?.headline || '—'}</p>
        <Badge tone={profile?.status === 'APPROVED' ? 'success' : 'warning'}>{profile?.status || 'PENDING'}</Badge>
        <div className="cw-profile-progress"><b>{t('coachWorkspace.copy.profile_approval_status')}</b><small>{profile?.status === 'APPROVED' ? t('coachWorkspace.copy.approved') : t('coachWorkspace.copy.pending_review')}</small></div>
        <div className="cw-account-info"><span><small>{t('coachWorkspace.copy.account_role')}</small><b>{account.role || 'COACH'}</b></span><span><small>{t('coachWorkspace.copy.account_status')}</small><b>{account.status || 'ACTIVE'}</b></span></div>
        <div className="cw-form-actions"><Button variant="primary" icon="edit" onClick={startEditing}>{fa ? 'ویرایش پروفایل' : 'Edit profile'}</Button></div>
      </Card>
      <div className="cw-profile-forms">
        <Card>
          <SectionTitle title={t('coachWorkspace.copy.basic_information')}/>
          <div className="cw-profile-read-grid">
            <div><small>{t('coachWorkspace.copy.display_name')}</small><b>{profile?.display_name || account.displayName || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.email')}</small><b>{account.email || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.phone_number')}</small><b>{account.phone || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.date_of_birth')}</small><b>{account.birthDate ? formatDate(account.birthDate, i18n.resolvedLanguage ?? i18n.language) : '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.gender')}</small><b>{genderLabel}</b></div>
          </div>
        </Card>
        <Card>
          <SectionTitle title={t('coachWorkspace.copy.professional_profile')}/>
          <div className="cw-profile-read-grid">
            <div><small>{t('coachWorkspace.copy.professional_title')}</small><b>{profile?.headline || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.years_of_experience')}</small><b>{profile?.experience_years ?? '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.instagram')}</small><b>{profile?.instagram_handle || '—'}</b></div>
            <div className="cw-profile-read-wide"><small>{t('coachWorkspace.copy.specialties_separate_with_commas')}</small><b>{specialtyList.length ? specialtyList.join('، ') : '—'}</b></div>
            <div className="cw-profile-read-wide"><small>{t('coachWorkspace.copy.about_me')}</small><p>{profile?.bio || '—'}</p></div>
          </div>
        </Card>
      </div>
    </div>
  }

  return <form className="cw-profile-layout" onSubmit={submit} noValidate>
    <Card className="cw-profile-summary">
      <div className="cw-profile-cover"/>
      <div className="cw-large-avatar">{(localAvatarPreview || avatarUrl) ? <img src={localAvatarPreview || avatarUrl} alt="" className="h-full w-full rounded-full object-cover"/> : displayName.slice(0,1) || 'م'}</div>
      <h2>{displayName || t('coachWorkspace.copy.coach_profile')}</h2>
      <p>{headline}</p>
      <Badge tone={profile?.status === 'APPROVED' ? 'success' : 'warning'}>{profile?.status || 'PENDING'}</Badge>
      <div className="cw-profile-progress"><b>{t('coachWorkspace.copy.profile_approval_status')}</b><small>{profile?.status === 'APPROVED' ? t('coachWorkspace.copy.approved') : t('coachWorkspace.copy.pending_review')}</small></div>
      <div className="cw-account-info"><span><small>{t('coachWorkspace.copy.account_role')}</small><b>{account.role || 'COACH'}</b></span><span><small>{t('coachWorkspace.copy.account_status')}</small><b>{account.status || 'ACTIVE'}</b></span></div>
    </Card>
    <div className="cw-profile-forms">
      <Card>
        <SectionTitle title={t('coachWorkspace.copy.basic_information')}/>
        <div className="cw-form-grid">
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.display_name')} value={displayName} onChange={setDisplayName}/>{fieldErrors.displayName && <small className="cw-field-error">{fieldErrors.displayName}</small>}</div>
          <Field label={t('coachWorkspace.copy.date_of_birth')} value={birthDate} onChange={setBirthDate} type="date"/>
          <label className="cw-field"><span>{t('coachWorkspace.copy.gender')}</span><select value={gender} onChange={event => setGender(event.target.value)}><option value="MALE">{t('coachWorkspace.copy.male')}</option><option value="FEMALE">{t('coachWorkspace.copy.female')}</option><option value="OTHER">{fa ? 'سایر' : 'Other'}</option></select></label>
          <Field label={t('coachWorkspace.copy.email')} value={account.email || ''} readOnly/>
          <Field label={t('coachWorkspace.copy.phone_number')} value={account.phone || ''} readOnly/>
          <label className="cw-field cw-full">
            <span>{fa ? 'تصویر پروفایل' : 'Profile photo'}</span>
            <input type="file" accept=".png,.jpg,.jpeg" onChange={event => void uploadAvatar(event)} disabled={uploadingImage || saving}/>
            <small>{fa ? 'حداکثر حجم ۲۰ مگابایت.' : 'Maximum file size: 20 MB.'}</small>
            {imageError && <small className="cw-field-error">{imageError}</small>}
          </label>
        </div>
      </Card>
      <Card>
        <SectionTitle title={t('coachWorkspace.copy.professional_profile')}/>
        <div className="cw-form-grid">
          <Field label={t('coachWorkspace.copy.professional_title')} value={headline} onChange={setHeadline}/>
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.years_of_experience')} value={experience} onChange={setExperience} type="number"/>{fieldErrors.experience && <small className="cw-field-error">{fieldErrors.experience}</small>}</div>
          <Field label={t('coachWorkspace.copy.instagram')} value={instagram} onChange={setInstagram}/>
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.specialties_separate_with_commas')} value={specialties} onChange={setSpecialties}/>{fieldErrors.specialties && <small className="cw-field-error">{fieldErrors.specialties}</small>}</div>
          <label className="cw-field cw-full"><span>{t('coachWorkspace.copy.about_me')}</span><textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={3000}/>{fieldErrors.bio && <small className="cw-field-error">{fieldErrors.bio}</small>}</label>
        </div>
        <div className="cw-form-actions cw-profile-save-actions">
          <div className="cw-profile-form-error" role="alert">{formError}</div>
          <div className="cw-profile-form-buttons">
            <Button onClick={cancelEditing} disabled={saving || uploadingImage}>{fa ? 'انصراف' : 'Cancel'}</Button>
            <Button type="submit" variant="primary" loading={saving || uploadingImage}>{t('coachWorkspace.copy.save_changes')}</Button>
          </div>
        </div>
      </Card>
    </div>
  </form>
}

function PlansPage({ archived, plans, onTabChange, onArchive, onEdit, go, onGuide }: { onGuide:(id:number)=>void; archived: boolean; plans: ManagedCoachPlan[]; onTabChange: (archived: boolean) => void; onArchive: (p: ManagedCoachPlan) => Promise<void>; onEdit: (p: ManagedCoachPlan) => void; go: (p: Page) => void }) {
  const { t, i18n } = useTranslation()
  const [archivePending, setArchivePending] = useState<number | null>(null)
  const fa = i18n.dir() === 'rtl'
  const [recommended, setRecommended] = useState<number>()
  const [recommendError, setRecommendError] = useState(false)
  const {accessToken, isPreview} = useAuth()
  const recommend = async (id:number) => {
    if (!accessToken) return
    setRecommendError(false)
    try {
      if (!isPreview) await planService.recommendPlan(accessToken,id)
      setRecommended(id)
    } catch {setRecommendError(true)}
  }
  const archiveLock = useRef(false)
  const changeArchive = async (plan: ManagedCoachPlan) => {
    if (archiveLock.current) return
    archiveLock.current = true
    setArchivePending(plan.planId)
    try { await onArchive(plan) } finally { archiveLock.current = false; setArchivePending(null) }
  }
  const archivedCount = plans.filter(p => p.isArchived).length
  const visiblePlans = plans.filter(p => p.isArchived === archived)
  const formatCount = (count: number) => count.toLocaleString(fa ? 'fa-IR' : 'en-US')
  return <>
    <div className="cw-plans-toolbar">
      <div className="cw-plans-tabs" role="group" aria-label={t('coachWorkspace.pageNames.plans')}>
        <button type="button" aria-pressed={!archived} onClick={()=>onTabChange(false)}><Icon name="plans" size={17}/><span>{fa?'پلن‌های جاری':'Current plans'}</span><b>{formatCount(plans.length - archivedCount)}</b></button>
        <button type="button" aria-pressed={archived} onClick={()=>onTabChange(true)}><Icon name="archive" size={17}/><span>{t('coachWorkspace.copy.archivedItems')}</span><b>{formatCount(archivedCount)}</b></button>
      </div>
    </div>
    {recommendError && <p className="vg-error" role="alert">{t('errors.action')}</p>}
    {visiblePlans.length ? <div className="cw-plan-grid cw-plans-grid">
      {visiblePlans.map(p=><Card className="cw-plan-card vg-plan" key={p.planId}>
        <div className="vg-line">
          <div className="cw-plan-badges">
            <Badge tone={p.isArchived || !p.isActive ? 'neutral' : 'success'}>{p.isArchived ? (fa?'آرشیو شده':'Archived') : p.isActive ? t('coachWorkspace.copy.active') : (fa?'غیرفعال':'Inactive')}</Badge>
            {p.privateOnly && <Badge>{fa?'خصوصی':'Private'}</Badge>}
          </div>
          {p.structureLocked && <small>{fa?'ساختار ثابت':'Structure locked'}</small>}
        </div>
        <h2>{p.title}</h2><p>{p.summary||p.description}</p>
        <div className="cw-price">{money(p.price, i18n.resolvedLanguage ?? i18n.language)} <small>/ {formatCount(p.durationDays)} {t('coachWorkspace.copy.days')}</small></div>
        <div className="cw-services">{p.includes.map(code=><span key={code}><Icon name="check" size={14}/>{programLabel(code,fa)}</span>)}</div>
        <div className="vg-stack mt-auto">
          <Button icon="file" onClick={()=>onGuide(p.planId)}>{fa?'مدیریت فایل مشترک':'Manage shared file'}</Button>
          <div className="cw-plan-footer">
            {!archived && <Button icon="edit" variant="primary" onClick={()=>onEdit(p)}>{t('coachWorkspace.copy.edit_plan')}</Button>}
            <Button icon={archived?'check':'archive'} disabled={!!archivePending} loading={archivePending===p.planId} onClick={()=>void changeArchive(p)}>{archived?t('coachWorkspace.copy.restore'):t('coachWorkspace.copy.archive')}</Button>
          </div>
          {!archived && !p.privateOnly && p.isActive && <LoadingButton className="cw-text-button" disabled={recommended===p.planId} onAction={()=>recommend(p.planId)}>
            {recommended===p.planId?(fa?'✓ پلن پیشنهادی':'✓ Recommended'):(fa?'انتخاب به‌عنوان پلن پیشنهادی':'Set as recommended')}
          </LoadingButton>}
        </div>
      </Card>)}
    </div>:<Card className="cw-empty">
      <Icon name="plans" size={30}/><h2>{archived?t('coachWorkspace.copy.no_archived_plans'):t('coachWorkspace.copy.you_haven_t_created_any_plans_yet')}</h2>
      {!archived && <Button variant="primary" onClick={()=>go('create-plan')}>{t('coachWorkspace.copy.create_plan')}</Button>}
    </Card>}
  </>
}

function NotificationsPage({ items, onRead, onAllRead }: { items: NotificationItem[]; onRead: (item: NotificationItem) => Promise<void>; onAllRead: () => Promise<void> }) {
  const { t, i18n } = useTranslation()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const visible = items.filter(i => filter === 'all' || !i.read_at)
  return <Card className="cw-notifications"><div className="cw-notification-header"><div className="cw-tabs"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>{t('coachWorkspace.copy.all')} <span>{items.length}</span></button><button className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>{t('coachWorkspace.copy.unread')} <span>{items.filter(i => !i.read_at).length}</span></button></div><Button icon="check" onAction={onAllRead}>{t('coachWorkspace.copy.mark_all_as_read')}</Button></div>{visible.map(n => <article className={!n.read_at ? 'unread' : ''} key={n.id}><span><Icon name={n.title.includes('اشتراک') ? 'users' : 'check'}/></span><div><h3>{n.title}</h3><p>{n.body}</p><small>{formatDate(n.created_at, i18n.resolvedLanguage ?? i18n.language)}</small></div>{!n.read_at && <Button variant="ghost" onAction={() => onRead(n)}>{t('coachWorkspace.copy.mark_as_read')}</Button>}</article>)}{visible.length === 0 && <p className="cw-empty-text">{t('coachWorkspace.copy.no_notifications_to_display')}</p>}<p className="cw-hint">{t('coachWorkspace.copy.in_app_notifications_must_be_enabled_by_the_backend_in_the_target_environment')}</p></Card>
}
function SettingsPage() {
  const { i18n } = useTranslation()
  const { resolvedTheme: theme, setTheme } = useTheme()
  const isPersian = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const translate = (fa: string, en: string) => isPersian ? fa : en
  return (
          <section className="grid w-full grid-cols-1 items-stretch gap-4 md:grid-cols-2">
            <div className="flex h-full min-w-0 flex-col rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">{translate('زبان و جهت', 'Language & direction')}</h2>
              <p className="mt-1 text-xs text-fg-muted">{translate('زبان رابط و جهت نمایش را انتخاب کنید.', 'Choose the interface language and direction.')}</p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                <button type="button" onClick={() => void i18n.changeLanguage('fa')} className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${i18n.resolvedLanguage?.startsWith('fa') ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>فارسی</button>
                <button type="button" onClick={() => void i18n.changeLanguage('en')} className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${!i18n.resolvedLanguage?.startsWith('fa') ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>English</button>
              </div>
            </div>
            <div className="flex h-full min-w-0 flex-col rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">{translate('ظاهر داشبورد', 'Dashboard appearance')}</h2>
              <p className="mt-1 text-xs text-fg-muted">{translate('حالت روشن یا تیره را انتخاب کنید.', 'Choose light or dark appearance.')}</p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                {(['light', 'dark'] as const).map(mode => <button key={mode} type="button" onClick={() => setTheme(mode)} className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${theme === mode ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>{mode === 'light' ? translate('روشن', 'Light') : translate('تیره', 'Dark')}</button>)}
              </div>
            </div>
          </section>
  )
}
