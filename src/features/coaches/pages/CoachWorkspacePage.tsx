import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiRequest } from '../../../shared/api/client'
import { useAuth } from '../../auth/context/auth-context'
import { useTheme } from '../../../shared/theme/useTheme'
import { previewCoach, previewCoachProfile } from '../../auth/data/dashboard-preview'
import { coachService } from '../services/coach.service'
import { planService } from '../services/plan.service'
import { coachSubscriptionService } from '../services/subscription.service'
import { coachFileService, type CoachFile } from '../services/file.service'
import { notificationService } from '../../notifications/services/notification.service'
import type { CoachProfile, ManagedCoachPlan, CoachPlanFormOptions, CoachPlanFormFeature, CoachPlanFieldValueInput, CoachSubscription } from '../types/coach.types'
import type { NotificationItem } from '../../notifications/types/notification.types'
import './coach-workspace.css'

type Page = 'dashboard' | 'profile' | 'plans' | 'create-plan' | 'archived' | 'subscriptions' | 'delivery' | 'files' | 'notifications' | 'settings'
type UserProfile = { userId?: number; displayName?: string; email?: string; phone?: string; birthDate?: string; gender?: string; avatarUrl?: string; role?: string; status?: string }
const pagePaths: Record<Page, string> = { dashboard: '/coach', profile: '/coach/profile', plans: '/coach/plans', 'create-plan': '/coach/plans/new', archived: '/coach/plans/archived', subscriptions: '/coach/subscriptions', delivery: '/coach/delivery', files: '/coach/files', notifications: '/coach/notifications', settings: '/coach/settings' }
const previewPlans: ManagedCoachPlan[] = [
  { planId: 10, coachId: 123, title: 'فیتنس حرفه‌ای', summary: 'برنامه کامل تمرین و تغذیه', description: 'مناسب ورزشکارانی که به‌دنبال تغییر جدی و پایدار هستند.', price: 1500000, compareAtPrice: null, currency: 'IRR', durationDays: 30, firstDeliveryDays: 3, includes: ['WORKOUT', 'NUTRITION', 'CHAT_SUPPORT'], features: [], featureIds: [], fieldValues: [], status: 'ACTIVE', isActive: true, isArchived: false, createdAt: '2026-01-10', updatedAt: '2026-01-10' },
  { planId: 11, coachId: 123, title: 'شروع قدرتمند', summary: 'مسیر اصولی برای شروع تمرین', description: 'برنامه تمرینی شخصی‌سازی شده همراه با پشتیبانی.', price: 890000, compareAtPrice: null, currency: 'IRR', durationDays: 30, firstDeliveryDays: 2, includes: ['WORKOUT', 'CHAT_SUPPORT'], features: [], featureIds: [], fieldValues: [], status: 'ACTIVE', isActive: true, isArchived: false, createdAt: '2026-01-12', updatedAt: '2026-01-12' },
  { planId: 12, coachId: 123, title: 'تغذیه و فرم‌دهی', summary: 'تغذیه هدفمند و اصلاح ترکیب بدنی', description: 'پلن غذایی متناسب با هدف و شرایط ورزشکار.', price: 1200000, compareAtPrice: null, currency: 'IRR', durationDays: 45, firstDeliveryDays: 4, includes: ['NUTRITION', 'SUPPLEMENT'], features: [], featureIds: [], fieldValues: [], status: 'ARCHIVED', isActive: false, isArchived: true, createdAt: '2025-12-01', updatedAt: '2025-12-20' },
]
const previewSubs: CoachSubscription[] = [
  { subscription_id: 101, athlete_id: 501, athlete_display_name: 'سارا احمدی', plan_id: 10, plan_title: 'فیتنس حرفه‌ای', subscription_status: 'ACTIVE', starts_at: '2026-12-01', ends_at: '2027-01-01', delivery_status: 'WAITING_FOR_PROGRAM', program_revision: 0, program_assigned_at: null },
  { subscription_id: 102, athlete_id: 502, athlete_display_name: 'مهسا کریمی', plan_id: 11, plan_title: 'شروع قدرتمند', subscription_status: 'ACTIVE', starts_at: '2026-11-25', ends_at: '2026-12-25', delivery_status: 'DELIVERED', program_revision: 2, program_assigned_at: '2026-11-26' },
  { subscription_id: 103, athlete_id: 503, athlete_display_name: 'امیرحسین نوری', plan_id: 10, plan_title: 'فیتنس حرفه‌ای', subscription_status: 'ACTIVE', starts_at: '2026-11-20', ends_at: '2026-12-20', delivery_status: 'DELIVERED', program_revision: 1, program_assigned_at: '2026-11-21' },
]
const previewFiles: CoachFile[] = [
  { file_id: 'preview-file-001', coach_id: 123, athlete_id: 502, category: 'TRAINING', title: 'برنامه تمرینی مهسا', description: 'برنامه ماه دوم', latest_version: 2, content_type: 'application/pdf', size_bytes: 204800, created_at: '2026-11-25T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' },
  { file_id: 'preview-file-002', coach_id: 123, athlete_id: null, category: 'NUTRITION', title: 'راهنمای تغذیه پایه', description: 'راهنمای عمومی', latest_version: 1, content_type: 'application/pdf', size_bytes: 438200, created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z' },
]
const previewNotes: NotificationItem[] = [
  { id: 1, title: 'اشتراک جدید', body: 'سارا احمدی پلن فیتنس حرفه‌ای را خریداری کرد.', created_at: '2026-12-04T10:00:00Z', read_at: null },
  { id: 2, title: 'برنامه تحویل داده شد', body: 'نسخه دوم برنامه مهسا کریمی با موفقیت ثبت شد.', created_at: '2026-12-03T08:30:00Z', read_at: '2026-12-03T09:00:00Z' },
  { id: 3, title: 'اشتراک جدید', body: 'نسترن محمدی به پلن شروع قدرتمند پیوست.', created_at: '2026-12-02T15:20:00Z', read_at: null },
]
const serviceNames: Record<string, string> = { WORKOUT: 'تمرین', NUTRITION: 'تغذیه', SUPPLEMENT: 'مکمل', CHAT_SUPPORT: 'پشتیبانی چت' }
const pageNames: Record<Page, string> = { dashboard: 'داشبورد', profile: 'پروفایل من', plans: 'پلن‌های من', 'create-plan': 'ساخت پلن', archived: 'پلن‌های آرشیو شده', subscriptions: 'ورزشکاران و اشتراک‌ها', delivery: 'تحویل برنامه', files: 'مدیریت فایل‌ها', notifications: 'اعلان‌ها', settings: 'تنظیمات' }
const descriptions: Record<Page, string> = { dashboard: 'مروری سریع بر وضعیت ورزشکاران، پلن‌ها و برنامه‌های شما.', profile: 'اطلاعات حساب و پروفایل حرفه‌ای خود را مدیریت کنید.', plans: 'پلن‌های فعال، خدمات و قیمت‌گذاری خود را مدیریت کنید.', 'create-plan': 'یک پلن مربیگری جدید با خدمات دلخواه بسازید.', archived: 'پلن‌های غیرفعال را مرور یا دوباره فعال کنید.', subscriptions: 'اشتراک‌ها و وضعیت تحویل برنامه ورزشکاران را پیگیری کنید.', delivery: 'فایل برنامه را به اشتراک واجد شرایط تخصیص دهید.', files: 'فایل‌ها، نسخه‌ها و فراداده‌های برنامه را مدیریت کنید.', notifications: 'رویدادهای مهم حساب را مرور کنید.', settings: 'زبان، ظاهر و ترجیحات داشبورد را تنظیم کنید.' }
const iconPaths: Record<string, ReactNode> = {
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
function Button({ children, icon, variant = 'secondary', onClick, type = 'button', disabled = false }: { children: ReactNode; icon?: string; variant?: 'primary' | 'secondary' | 'ghost' | 'dark'; onClick?: () => void; type?: 'button' | 'submit'; disabled?: boolean }) { return <button type={type} disabled={disabled} onClick={onClick} className={`cw-btn cw-btn-${variant}`}>{icon && <Icon name={icon} size={16}/>}<span>{children}</span></button> }
function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`cw-card ${className}`}>{children}</section> }
function SectionTitle({ title, action }: { title: string; action?: ReactNode }) { return <div className="cw-section-title"><h2>{title}</h2>{action}</div> }
function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'success' | 'warning' | 'danger' | 'lime' | 'neutral' }) { return <span className={`cw-badge cw-${tone}`}>{children}</span> }
function Field({ label, value, onChange, type = 'text', readOnly = false }: { label: string; value: string; onChange?: (v: string) => void; type?: string; readOnly?: boolean }) { return <label className="cw-field"><span>{label}{readOnly && <small>فقط خواندنی</small>}</span><input type={type} value={value} readOnly={readOnly} onChange={e => onChange?.(e.target.value)}/></label> }
function money(value: number) { return new Intl.NumberFormat('fa-IR').format(value) + ' تومان' }
function formatDate(value?: string | null) { return value ? new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value)) : '—' }

export default function CoachWorkspacePage({ isPreview = false }: { isPreview?: boolean }) {
  const { accessToken, user, isPreview: previewContext, signOut } = useAuth()
  const { i18n } = useTranslation()
  const { resolvedTheme, setTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const preview = isPreview || previewContext
  const [page, setPage] = useState<Page>(pageFromPath(location.pathname))
  const [drawer, setDrawer] = useState(false)
  const [planMenu, setPlanMenu] = useState(true)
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
  const [files, setFiles] = useState<CoachFile[]>(preview ? previewFiles : [])
  const [notifications, setNotifications] = useState<NotificationItem[]>(preview ? previewNotes : [])
  const [unread, setUnread] = useState(preview ? previewNotes.filter(n => !n.read_at).length : 0)
  const [loading, setLoading] = useState(!preview)
  const [error, setError] = useState('')
  const [selectedSubscription, setSelectedSubscription] = useState<number | null>(null)
  const [editingPlan, setEditingPlan] = useState<ManagedCoachPlan | null>(null)
  const [notice, setNotice] = useState('')
  const isFa = i18n.language.startsWith('fa')
  const basePath = location.pathname.startsWith('/_preview/coach') ? '/_preview/coach' : '/coach'
  const go = (next: Page) => { setPage(next); navigate(pagePaths[next].replace('/coach', basePath)); setDrawer(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  useEffect(() => { setPage(pageFromPath(location.pathname)) }, [location.pathname])
  useEffect(() => {
    if (preview) return
    if (!accessToken) { setLoading(false); return }
    let alive = true
    const load = async () => {
      setLoading(true); setError('')
      const results = await Promise.allSettled([
        coachService.getMyProfile(accessToken),
        planService.getMyPlans(accessToken),
        coachSubscriptionService.getMySubscriptions(accessToken, { page: 0, size: 100 }),
        notificationService.getNotifications(accessToken, 0, 100),
        notificationService.getUnreadCount(accessToken),
        coachFileService.list(accessToken, 0, 100),
        apiRequest<UserProfile>('/api/v1/users/me', { headers: { Authorization: `Bearer ${accessToken}` } }),
      ])
      if (!alive) return
      if (results[0].status === 'fulfilled') setProfile(results[0].value)
      if (results[1].status === 'fulfilled') setPlans(results[1].value)
      if (results[2].status === 'fulfilled') setSubscriptions(results[2].value)
      if (results[3].status === 'fulfilled') setNotifications(results[3].value.items ?? [])
      if (results[4].status === 'fulfilled') setUnread(results[4].value.unread_count ?? 0)
      if (results[5].status === 'fulfilled') setFiles(results[5].value.content ?? [])
      if (results[6].status === 'fulfilled') setAccount(results[6].value.data ?? {})
      if (results.every(r => r.status === 'rejected')) setError('دریافت اطلاعات پنل ناموفق بود.')
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [accessToken, preview])

  const activePlans = useMemo(() => plans.filter(p => p.isActive && !p.isArchived), [plans])
  const activeSubs = useMemo(() => subscriptions.filter(s => s.subscription_status === 'ACTIVE'), [subscriptions])
  const waiting = useMemo(() => subscriptions.filter(s => s.delivery_status === 'WAITING_FOR_PROGRAM'), [subscriptions])
  const firstName = (profile?.display_name || user?.display_name || 'مربی').split(/\s+/)[0]
  const selected = subscriptions.find(s => s.subscription_id === selectedSubscription) ?? waiting[0] ?? subscriptions[0]
  const refreshFiles = async () => { if (!preview && accessToken) { const result = await coachFileService.list(accessToken, 0, 100); setFiles(result.content ?? []) } }

  const archivePlan = async (plan: ManagedCoachPlan) => {
    if (preview) { setPlans(old => old.map(p => p.planId === plan.planId ? { ...p, isArchived: !p.isArchived, isActive: p.isArchived } : p)); return }
    if (!accessToken) return
    try { if (plan.isArchived) await planService.unarchivePlan(accessToken, plan.planId); else await planService.archivePlan(accessToken, plan.planId); setPlans(old => old.map(p => p.planId === plan.planId ? { ...p, isArchived: !p.isArchived, isActive: p.isArchived } : p)); setNotice('تغییر وضعیت پلن ذخیره شد.') }
    catch { setNotice('ذخیره تغییر وضعیت پلن ناموفق بود.') }
  }
  const savePlan = async (payload: { title: string; summary: string; description: string; price: number; durationDays: number; firstDeliveryDays: number; includes: string[]; featureIds: number[]; fieldValues: CoachPlanFieldValueInput[]; featureValues?: Array<{ featureId: number; fields: CoachPlanFieldValueInput[] | null }> }) => {
    if (preview) { const plan: ManagedCoachPlan = { planId: Date.now(), coachId: 123, ...payload, compareAtPrice: payload.price, currency: 'IRR', includes: payload.includes, featureIds: payload.featureIds, fieldValues: [], features: [], status: 'ACTIVE', isActive: true, isArchived: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; setPlans(old => editingPlan ? old.map(p => p.planId === editingPlan.planId ? { ...plan, planId: editingPlan.planId } : p) : [...old, plan]); setEditingPlan(null); go('plans'); return }
    if (!accessToken) return
    try {
      if (editingPlan) await planService.updatePlan(accessToken, editingPlan.planId, { title: payload.title, summary: payload.summary, description: payload.description, price: payload.price, durationDays: payload.durationDays, firstDeliveryDays: payload.firstDeliveryDays, includes: payload.includes.map(code => ({ code })), fields: payload.fieldValues, features: payload.featureValues })
      else await planService.createPlan(accessToken, payload)
      setEditingPlan(null); setPlans(await planService.getMyPlans(accessToken)); go('plans'); setNotice('پلن با موفقیت ذخیره شد.')
    } catch { setNotice('ذخیره پلن ناموفق بود. اطلاعات فرم را بررسی کنید.') }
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

  return <div className="cw-canvas" data-theme={resolvedTheme} dir={isFa ? 'rtl' : 'ltr'}>
    <div className="cw-shell">
      <aside className={`cw-sidebar ${drawer ? 'is-open' : ''}`}>
        <div className="cw-brand"><span><Icon name="grid" size={21}/></span><div><b>VIGO</b><small>Coach workspace</small></div><button className="cw-mobile-close" onClick={() => setDrawer(false)} aria-label="بستن"><Icon name="close"/></button></div>
        <nav className="cw-nav">
          <small>فضای کار</small>
          <Nav active={page === 'dashboard'} icon="grid" label="داشبورد" onClick={() => go('dashboard')}/>
          <Nav active={page === 'profile'} icon="user" label="پروفایل من" onClick={() => go('profile')}/>
          <button className={`cw-nav-item ${['plans','create-plan','archived'].includes(page) ? 'active' : ''}`} onClick={() => setPlanMenu(!planMenu)}><Icon name="plans"/><span>پلن‌های من</span><Icon name="chevron" size={14}/></button>
          {planMenu && <div className="cw-subnav"><button onClick={() => go('plans')}>همه پلن‌ها</button><button onClick={() => { setEditingPlan(null); go('create-plan') }}>ساخت پلن</button><button onClick={() => go('archived')}>آرشیو شده‌ها</button></div>}
          <Nav active={page === 'subscriptions'} icon="users" label="ورزشکاران و اشتراک‌ها" onClick={() => go('subscriptions')}/>
          <Nav active={page === 'delivery'} icon="upload" label="تحویل برنامه" count={waiting.length} onClick={() => go('delivery')}/>
          <Nav active={page === 'files'} icon="folder" label="مدیریت فایل‌ها" onClick={() => go('files')}/>
          <Nav active={page === 'notifications'} icon="bell" label="اعلان‌ها" count={unread} onClick={() => go('notifications')}/>
          <small className="cw-nav-account">حساب</small>
          <Nav active={page === 'settings'} icon="settings" label="تنظیمات" onClick={() => go('settings')}/>
        </nav>
        <div className="cw-help"><b>نیاز به راهنمایی دارید؟</b><p>مرکز راهنمای ویگو در دسترس شماست.</p><span>مرکز راهنما</span></div>
        <button type="button" className="cw-logout" onClick={() => void handleSignOut()}><Icon name="logout" size={17}/> {preview ? "بازگشت به داشبورد" : "خروج از حساب"}</button>
      </aside>
      {drawer && <button className="cw-backdrop" onClick={() => setDrawer(false)} aria-label="بستن منو"/>}
      <div className="cw-main">
        <header className="cw-topbar"><button className="cw-menu" onClick={() => setDrawer(true)} aria-label="منو"><Icon name="menu"/></button><div className="cw-search"><Icon name="search" size={17}/><input placeholder="جست‌وجو در داشبورد..."/></div><div className="cw-top-actions"><button onClick={() => i18n.changeLanguage(isFa ? 'en' : 'fa')}><Icon name="globe" size={16}/>{isFa ? 'EN' : 'فا'}</button><button onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')} aria-label="تغییر پوسته"><Icon name="moon" size={17}/></button><button onClick={() => go('notifications')} className="cw-bell"><Icon name="bell"/>{unread > 0 && <i>{unread}</i>}</button><button className="cw-user" onClick={() => go('profile')}><span>{firstName.slice(0,1)}</span><b>{profile?.display_name || user?.display_name || 'پروفایل مربی'}</b></button></div></header>
        <main className="cw-content">
          {page !== 'dashboard' && <div className="cw-page-heading"><div><p>فضای مربی</p><h1>{pageNames[page]}</h1><span>{descriptions[page]}</span></div>{page === 'plans' && <Button icon="plus" variant="primary" onClick={() => { setEditingPlan(null); go('create-plan') }}>ساخت پلن جدید</Button>}</div>}
          {error && <p className="cw-alert">{error}</p>}{notice && <button className="cw-notice" onClick={() => setNotice('')}>{notice} ×</button>}
          {loading ? <Card><p className="cw-loading">در حال دریافت اطلاعات...</p></Card> : <>
            {page === 'dashboard' && <Dashboard firstName={firstName} profile={profile} plans={activePlans} subscriptions={activeSubs} waiting={waiting} unread={unread} notifications={notifications} go={go}/>}
            {page === 'profile' && <ProfilePage profile={profile} account={account} preview={preview} token={accessToken ?? ''} onSaved={(p, nextAccount) => { setProfile(p); if (nextAccount) setAccount(old => ({ ...old, ...nextAccount })); setNotice('پروفایل ذخیره شد.') }}/>}
            {(page === 'plans' || page === 'archived') && <PlansPage archived={page === 'archived'} plans={plans.filter(p => p.isArchived === (page === 'archived'))} onArchive={archivePlan} onEdit={p => { setEditingPlan(p); go('create-plan') }} go={go}/>}
            {page === 'create-plan' && <PlanForm token={accessToken ?? ''} preview={preview} initial={editingPlan} onSave={savePlan} onCancel={() => { setEditingPlan(null); go('plans') }}/>}
            {page === 'subscriptions' && <SubscriptionsPage items={subscriptions} onSelect={id => { setSelectedSubscription(id); go('delivery') }}/>}
            {page === 'delivery' && <DeliveryPage item={selected} files={files} onUpload={async (file) => { if (!preview && accessToken) { const uploaded = await coachFileService.upload(accessToken, file, { title: file.name, category: 'TRAINING', athleteId: selected?.athlete_id }); await refreshFiles(); return uploaded.file_id } return 'preview-file-id' }} onAssign={async fileId => { if (!selected) return; if (preview) { setSubscriptions(old => old.map(s => s.subscription_id === selected.subscription_id ? { ...s, delivery_status: 'DELIVERED', program_revision: s.program_revision + 1, program_assigned_at: new Date().toISOString() } : s)); return } if (accessToken) { await coachSubscriptionService.assignProgram(accessToken, selected.subscription_id, { file_id: fileId, expected_revision: selected.program_revision }); setSubscriptions(await coachSubscriptionService.getMySubscriptions(accessToken, { page: 0, size: 100 })) } }}/>}
            {page === 'files' && <FilesPage files={files} preview={preview} token={accessToken ?? ''} onRefresh={refreshFiles}/>}
            {page === 'notifications' && <NotificationsPage items={notifications} onRead={markRead} onAllRead={markAllRead}/>}
            {page === 'settings' && <SettingsPage isFa={isFa} dark={resolvedTheme === 'dark'} setDark={value => setTheme(value ? 'dark' : 'light')} setLanguage={lang => i18n.changeLanguage(lang)}/>}
          </>}
          <footer className="cw-footer"><span>VIGO · Coach workspace</span><span>داده‌ها از API مستندشده دریافت می‌شوند.</span></footer>
        </main>
      </div>
    </div>
  </div>
}

function pageFromPath(path: string): Page {
  if (path.endsWith('/profile')) return 'profile'
  if (path.endsWith('/plans/new')) return 'create-plan'
  if (path.endsWith('/plans/archived')) return 'archived'
  if (path.endsWith('/plans')) return 'plans'
  if (path.endsWith('/subscriptions')) return 'subscriptions'
  if (path.endsWith('/delivery')) return 'delivery'
  if (path.endsWith('/files')) return 'files'
  if (path.endsWith('/notifications')) return 'notifications'
  if (path.endsWith('/settings')) return 'settings'
  return 'dashboard'
}
function Nav({ active, icon, label, onClick, count = 0 }: { active: boolean; icon: string; label: string; onClick: () => void; count?: number }) { return <button className={`cw-nav-item ${active ? 'active' : ''}`} onClick={onClick}><Icon name={icon}/><span>{label}</span>{count > 0 && <b>{count}</b>}</button> }

function Dashboard({ firstName, profile, plans, subscriptions, waiting, unread, notifications, go }: { firstName: string; profile: CoachProfile | null; plans: ManagedCoachPlan[]; subscriptions: CoachSubscription[]; waiting: CoachSubscription[]; unread: number; notifications: NotificationItem[]; go: (p: Page) => void }) {
  const status = profile?.status === 'APPROVED' ? 'پروفایل تأیید شده' : profile?.status === 'REJECTED' ? 'نیازمند بازبینی' : 'در انتظار تأیید'
  return <>
    <div className="cw-dashboard-heading"><div><p>{new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full' }).format(new Date())}</p><h1>سلام {firstName}، آماده‌ای؟</h1><span>این هم خلاصه‌ای از وضعیت امروز فضای مربیگری شما.</span></div><Button icon="plus" variant="primary" onClick={() => go('create-plan')}>ساخت پلن جدید</Button></div>
    <section className="cw-hero"><div className="cw-hero-art">V</div><div className="cw-hero-copy"><Badge tone="lime">{status}</Badge><h2>هر ورزشکار، یک مسیر اختصاصی.</h2><p>برنامه‌ها را به‌موقع تحویل دهید و ارتباط حرفه‌ای‌تری با ورزشکاران خود بسازید.</p><div><Button icon="upload" variant="primary" onClick={() => go('delivery')}>تحویل برنامه</Button><Button variant="ghost" onClick={() => go('profile')}>تکمیل پروفایل</Button></div></div><div className="cw-hero-mark"><Icon name="check" size={27}/><b>وضعیت پروفایل</b><small>{status}</small></div></section>
    <div className="cw-stats"><Stat icon="plans" value={plans.length} label="پلن فعال" note="قابل مشاهده برای ورزشکاران"/><Stat icon="users" value={subscriptions.length} label="اشتراک فعال" note="بر اساس اشتراک‌های شما"/><Stat icon="clock" value={waiting.length} label="در انتظار برنامه" note="نیازمند اقدام شما" warning/><Stat icon="bell" value={unread} label="اعلان خوانده‌نشده" note="در مرکز اعلان‌ها"/></div>
    <div className="cw-dashboard-grid"><Card><SectionTitle title="تحویل برنامه‌ها" action={<button className="cw-text-button" onClick={() => go('subscriptions')}>مشاهده همه <Icon name="chevron" size={14}/></button>}/>{subscriptions.slice(0,4).map(s => <div className="cw-delivery-row" key={s.subscription_id}><span className="cw-avatar">{s.athlete_display_name.slice(0,1)}</span><div><b>{s.athlete_display_name}</b><small>{s.plan_title}</small></div><Badge tone={s.delivery_status === 'DELIVERED' ? 'success' : 'warning'}>{s.delivery_status === 'DELIVERED' ? 'تحویل شده' : 'در انتظار برنامه'}</Badge><button onClick={() => go('delivery')}><Icon name="chevron"/></button></div>)}</Card><Card><SectionTitle title="دسترسی سریع"/><div className="cw-quick-grid"><Quick icon="plus" label="ساخت پلن" onClick={() => go('create-plan')}/><Quick icon="users" label="اشتراک‌ها" onClick={() => go('subscriptions')}/><Quick icon="upload" label="آپلود برنامه" onClick={() => go('delivery')}/><Quick icon="edit" label="ویرایش پروفایل" onClick={() => go('profile')}/></div></Card><Card><SectionTitle title="اعلان‌های اخیر" action={<button className="cw-text-button" onClick={() => go('notifications')}>همه اعلان‌ها</button>}/>{notifications.slice(0,3).map(n => <div className="cw-mini-note" key={n.id}><i className={!n.read_at ? 'unread' : ''}/><div><b>{n.title}</b><p>{n.body}</p><small>{formatDate(n.created_at)}</small></div></div>)}</Card></div>
  </>
}
function Stat({ icon, value, label, note, warning = false }: { icon: string; value: number; label: string; note: string; warning?: boolean }) { return <Card className="cw-stat"><span className={warning ? 'warning' : ''}><Icon name={icon}/></span><div><strong>{value.toLocaleString('fa-IR')}</strong><b>{label}</b><small>{note}</small></div></Card> }
function Quick({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) { return <button className="cw-quick" onClick={onClick}><span><Icon name={icon}/></span><b>{label}</b><Icon name="chevron" size={14}/></button> }

function ProfilePage({ profile, account, preview, token, onSaved }: { profile: CoachProfile | null; account: UserProfile; preview: boolean; token: string; onSaved: (p: CoachProfile, account?: Partial<UserProfile>) => void }) {
  const [displayName, setDisplayName] = useState(account.displayName || profile?.display_name || '')
  const [birthDate, setBirthDate] = useState(account.birthDate || '')
  const [gender, setGender] = useState(account.gender || 'MALE')
  const [headline, setHeadline] = useState(profile?.headline || '')
  const [bio, setBio] = useState(profile?.bio || '')
  const [specialties, setSpecialties] = useState(profile?.specialties.join('، ') || '')
  const [experience, setExperience] = useState(String(profile?.experience_years ?? 0))
  const [instagram, setInstagram] = useState(profile?.instagram_handle || '')
  const [saving, setSaving] = useState(false)
  useEffect(() => { setDisplayName(account.displayName || profile?.display_name || ''); setHeadline(profile?.headline || ''); setBio(profile?.bio || ''); setSpecialties(profile?.specialties.join('، ') || '') }, [account, profile])
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true)
    try {
      if (!preview) {
        await apiRequest('/api/v1/users/me', { method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: { displayName, ...(birthDate ? { birthDate } : {}), ...(gender ? { gender } : {}) } })
        const updated = await coachService.updateMyProfile(token, { display_name: displayName, headline, bio, specialties: specialties.split(/[،,]/).map(s => s.trim()).filter(Boolean), experience_years: Number(experience), instagram_handle: instagram })
        onSaved(updated, { displayName, birthDate, gender })
      } else onSaved({ ...(profile as CoachProfile), display_name: displayName, headline, bio, specialties: specialties.split(/[،,]/).map(s => s.trim()).filter(Boolean), experience_years: Number(experience), instagram_handle: instagram }, { displayName, birthDate, gender })
    } catch { window.alert('ذخیره اطلاعات انجام نشد.'); } finally { setSaving(false) }
  }
  return <form className="cw-profile-layout" onSubmit={submit}><Card className="cw-profile-summary"><div className="cw-profile-cover"/><div className="cw-large-avatar">{displayName.slice(0,1) || 'م'}</div><h2>{displayName || 'پروفایل مربی'}</h2><p>{headline}</p><Badge tone={profile?.status === 'APPROVED' ? 'success' : 'warning'}>{profile?.status || 'PENDING'}</Badge><div className="cw-profile-progress"><b>وضعیت تأیید پروفایل</b><small>{profile?.status === 'APPROVED' ? 'تأیید شده' : 'در انتظار بررسی'}</small></div><div className="cw-account-info"><span><small>نقش حساب</small><b>{account.role || 'COACH'}</b></span><span><small>وضعیت حساب</small><b>{account.status || 'ACTIVE'}</b></span></div></Card><div className="cw-profile-forms"><Card><SectionTitle title="اطلاعات پایه" action={<Badge>GET /users/me</Badge>}/><div className="cw-form-grid"><Field label="نام نمایشی" value={displayName} onChange={setDisplayName}/><Field label="تاریخ تولد" value={birthDate} onChange={setBirthDate} type="date"/><label className="cw-field"><span>جنسیت</span><select value={gender} onChange={e => setGender(e.target.value)}><option value="MALE">مرد</option><option value="FEMALE">زن</option></select></label><Field label="ایمیل" value={account.email || ''} readOnly/><Field label="شماره تماس" value={account.phone || ''} readOnly/></div><p className="cw-hint">ایمیل و شماره تماس از این بخش قابل ویرایش نیستند.</p></Card><Card><SectionTitle title="پروفایل حرفه‌ای"/><div className="cw-form-grid"><Field label="عنوان حرفه‌ای" value={headline} onChange={setHeadline}/><Field label="سابقه فعالیت (سال)" value={experience} onChange={setExperience} type="number"/><Field label="اینستاگرام" value={instagram} onChange={setInstagram}/><Field label="تخصص‌ها (با ویرگول جدا کنید)" value={specialties} onChange={setSpecialties}/><label className="cw-field cw-full"><span>درباره من</span><textarea value={bio} onChange={e => setBio(e.target.value)}/></label></div><div className="cw-form-actions"><Button type="submit" variant="primary" disabled={saving}>{saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</Button></div></Card></div></form>
}

function PlansPage({ archived, plans, onArchive, onEdit, go }: { archived: boolean; plans: ManagedCoachPlan[]; onArchive: (p: ManagedCoachPlan) => void; onEdit: (p: ManagedCoachPlan) => void; go: (p: Page) => void }) {
  return <><div className="cw-toolbar"><div className="cw-tabs"><button className={!archived ? 'active' : ''} onClick={() => go('plans')}>فعال</button><button className={archived ? 'active' : ''} onClick={() => go('archived')}>آرشیو شده</button></div><span>{plans.length} پلن</span></div>{plans.length ? <div className="cw-plan-grid">{plans.map(p => <Card className="cw-plan-card" key={p.planId}><div className="cw-plan-top"><Badge tone={p.isArchived ? 'neutral' : 'success'}>{p.isArchived ? 'آرشیو' : 'فعال'}</Badge><button className="cw-icon-button" onClick={() => onArchive(p)} aria-label="آرشیو یا بازیابی"><Icon name="archive"/></button></div><h2>{p.title}</h2><p>{p.summary || p.description}</p><div className="cw-price">{money(p.price)} <small>/ {p.durationDays} روز</small></div><div className="cw-services">{p.includes.map(code => <span key={code}><Icon name="check" size={14}/>{serviceNames[code] || code}</span>)}</div><div className="cw-plan-footer"><Button variant="primary" icon="edit" onClick={() => onEdit(p)}>ویرایش پلن</Button><Button icon={p.isArchived ? 'check' : 'archive'} onClick={() => onArchive(p)}>{p.isArchived ? 'بازیابی' : 'آرشیو'}</Button></div></Card>)}</div> : <Card className="cw-empty"><Icon name="archive" size={30}/><h2>{archived ? 'پلنی در آرشیو نیست' : 'هنوز پلنی نساخته‌اید'}</h2><p>{archived ? 'پلن‌های آرشیوشده اینجا نمایش داده می‌شوند.' : 'برای شروع، اولین پلن مربیگری خود را بسازید.'}</p>{!archived && <Button variant="primary" onClick={() => go('create-plan')}>ساخت پلن</Button>}</Card>}</>
}

function PlanForm({ token, preview, initial, onSave, onCancel }: { token: string; preview: boolean; initial: ManagedCoachPlan | null; onSave: (v: { title: string; summary: string; description: string; price: number; durationDays: number; firstDeliveryDays: number; includes: string[]; featureIds: number[]; fieldValues: CoachPlanFieldValueInput[]; featureValues?: Array<{ featureId: number; fields: CoachPlanFieldValueInput[] | null }> }) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(initial?.title || '')
  const [summary, setSummary] = useState(initial?.summary || '')
  const [description, setDescription] = useState(initial?.description || '')
  const [price, setPrice] = useState(String(initial?.price || 10000))
  const [duration, setDuration] = useState(String(initial?.durationDays || 30))
  const [firstDelivery, setFirstDelivery] = useState(String(initial?.firstDeliveryDays || 3))
  const [includes, setIncludes] = useState<string[]>(initial?.includes || ['WORKOUT'])
  const [options, setOptions] = useState<CoachPlanFormOptions | null>(null)
  const [features, setFeatures] = useState<Record<number, CoachPlanFormFeature>>({})
  const [featureIds, setFeatureIds] = useState<number[]>(initial?.featureIds || [])
  const [values, setValues] = useState<Record<number, unknown>>(() => Object.fromEntries((initial?.fieldValues ?? []).map(field => [field.fieldId, field.value])))
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (preview || !token) return
    void planService.getFormOptions(token).then(setOptions).catch(() => undefined)
    if (initial?.featureIds.length) {
      void Promise.all(initial.featureIds.map(async id => {
        try { return [id, await planService.getFeatureFormDetails(token, id)] as const } catch { return null }
      })).then(results => setFeatures(Object.fromEntries(results.filter((item): item is readonly [number, CoachPlanFormFeature] => item !== null)) as Record<number, CoachPlanFormFeature>))
    }
  }, [preview, token, initial?.planId])
  const toggleFeature = async (id: number) => {
    const next = featureIds.includes(id) ? featureIds.filter(x => x !== id) : [...featureIds, id]
    setFeatureIds(next)
    if (!features[id] && !preview) { try { const data = await planService.getFeatureFormDetails(token, id); setFeatures(old => ({ ...old, [id]: data })) } catch { /* form options may be unavailable until the gateway is configured */ } }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault(); setSaving(true)
    const featureFieldIds = new Set(featureIds.flatMap(id => (features[id]?.fields ?? []).map(field => field.id)))
    const fieldValues = Object.entries(values).filter(([id]) => !featureFieldIds.has(Number(id))).map(([fieldId, value]) => ({ fieldId: Number(fieldId), value }))
    const featureValues = featureIds.filter(featureId => Boolean(features[featureId])).map(featureId => ({
      featureId,
      fields: (features[featureId]?.fields ?? []).filter(field => values[field.id] !== undefined).map(field => ({ fieldId: field.id, value: values[field.id] })),
    }))
    onSave({ title, summary, description, price: Number(price), durationDays: Number(duration), firstDeliveryDays: Number(firstDelivery), includes, featureIds, fieldValues: preview || !initial ? [...fieldValues, ...featureValues.flatMap(item => item.fields ?? [])] : fieldValues, featureValues })
    setSaving(false)
  }
  const includeOptions = options?.includeOptions?.length ? options.includeOptions : Object.entries(serviceNames).map(([code, label], id) => ({ id, code, label }))
  return <form className="cw-create-layout" onSubmit={submit}><div className="cw-form-stack"><Card><FormStep number="۱" title="اطلاعات پایه" description="عنوان و توضیحات پلن را وارد کنید."/><div className="cw-form-grid"><Field label="عنوان پلن" value={title} onChange={setTitle}/><Field label="خلاصه" value={summary} onChange={setSummary}/><label className="cw-field cw-full"><span>توضیحات کامل</span><textarea value={description} onChange={e => setDescription(e.target.value)}/></label></div></Card><Card><FormStep number="۲" title="قیمت و زمان‌بندی" description="هزینه، مدت و زمان تحویل را مشخص کنید."/><div className="cw-form-grid three"><Field label="قیمت (تومان)" value={price} onChange={setPrice} type="number"/><Field label="مدت (روز)" value={duration} onChange={setDuration} type="number"/><Field label="اولین تحویل (روز)" value={firstDelivery} onChange={setFirstDelivery} type="number"/></div></Card><Card><FormStep number="۳" title="خدمات پلن" description="خدماتی که در این پلن ارائه می‌شوند."/><div className="cw-option-grid">{includeOptions.map(item => <button type="button" className={includes.includes(item.code) ? 'selected' : ''} key={item.code} onClick={() => setIncludes(old => old.includes(item.code) ? old.filter(x => x !== item.code) : [...old, item.code])}><b>{item.label}</b><small>{item.code}</small><i>{includes.includes(item.code) && <Icon name="check" size={14}/>}</i></button>)}</div>{options?.features?.length ? <><h3 className="cw-subheading">ویژگی‌های تکمیلی</h3><div className="cw-option-grid">{options.features.map(feature => <button type="button" className={featureIds.includes(feature.id) ? 'selected' : ''} key={feature.id} onClick={() => void toggleFeature(feature.id)}><b>{feature.label}</b><small>{feature.code}</small><i>{featureIds.includes(feature.id) && <Icon name="check" size={14}/>}</i></button>)}</div>{featureIds.flatMap(id => features[id]?.fields ?? []).map(field => <label className="cw-field" key={field.id}><span>{field.label}{field.required ? ' *' : ''}</span>{field.valueType === 'SINGLE_SELECT' ? <select value={String(values[field.id] ?? '')} onChange={e => setValues(old => ({ ...old, [field.id]: e.target.value }))}><option value="">انتخاب کنید</option>{(field.validationRules.options || []).map(o => <option value={o.code} key={o.code}>{o.label}</option>)}</select> : <input type={field.valueType === 'INTEGER' ? 'number' : 'text'} value={String(values[field.id] ?? '')} onChange={e => setValues(old => ({ ...old, [field.id]: field.valueType === 'INTEGER' ? Number(e.target.value) : e.target.value }))}/>}</label>)}</> : <p className="cw-hint">گزینه‌های ویژگی پس از دریافت form-options از سرویس نمایش داده می‌شوند.</p>}</Card><div className="cw-form-actions"><Button type="submit" variant="primary" disabled={saving || !title.trim() || Number(price) < 10000}>{initial ? 'ذخیره تغییرات' : 'ساخت و انتشار پلن'}</Button><Button onClick={onCancel}>انصراف</Button></div></div><Card className="cw-preview-plan"><small>پیش‌نمایش پلن</small><Badge tone="lime">پلن جدید</Badge><h2>{title || 'عنوان پلن'}</h2><p>{summary || 'خلاصه پلن در این بخش نمایش داده می‌شود.'}</p><strong>{money(Number(price) || 0)}</strong><span>{duration} روز</span><hr/>{includes.map(code => <small key={code}><Icon name="check" size={14}/>{serviceNames[code] || code}</small>)}<div className="cw-api-note">POST /api/v1/coaches/me/plans</div></Card></form>
}
function FormStep({ number, title, description }: { number: string; title: string; description: string }) { return <div className="cw-form-step"><b>{number}</b><div><h2>{title}</h2><p>{description}</p></div></div> }

function SubscriptionsPage({ items, onSelect }: { items: CoachSubscription[]; onSelect: (id: number) => void }) {
  return <Card className="cw-table-card"><div className="cw-table-toolbar"><b>{items.length} اشتراک</b><span>فهرست اشتراک‌های مربی</span></div><div className="cw-table-scroll"><table><thead><tr>{['ورزشکار','پلن','وضعیت اشتراک','تاریخ شروع','تاریخ پایان','وضعیت برنامه','نسخه','عملیات'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{items.map(s => <tr key={s.subscription_id}><td><div className="cw-athlete-cell"><span>{s.athlete_display_name.slice(0,1)}</span><div><b>{s.athlete_display_name}</b><small>ID: {s.athlete_id}</small></div></div></td><td>{s.plan_title}</td><td><Badge tone="success">{s.subscription_status}</Badge></td><td>{formatDate(s.starts_at)}</td><td>{formatDate(s.ends_at)}</td><td><Badge tone={s.delivery_status === 'DELIVERED' ? 'success' : 'warning'}>{s.delivery_status === 'DELIVERED' ? 'تحویل شده' : 'در انتظار برنامه'}</Badge></td><td>{s.program_revision || '—'}</td><td><Button variant="ghost" onClick={() => onSelect(s.subscription_id)}>{s.delivery_status === 'DELIVERED' ? 'جایگزینی' : 'تحویل'}</Button></td></tr>)}</tbody></table></div></Card>
}

function DeliveryPage({ item, files, onUpload, onAssign }: { item?: CoachSubscription; files: CoachFile[]; onUpload: (file: File) => Promise<string>; onAssign: (id: string) => Promise<void> }) {
  const [fileId, setFileId] = useState('')
  const [uploading, setUploading] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [message, setMessage] = useState('')
  const handleFile = async (file?: File) => { if (!file) return; if (file.size > 20 * 1024 * 1024) { setMessage('حداکثر حجم مجاز فایل ۲۰ مگابایت است.'); return } setUploading(true); setMessage(''); try { setFileId(await onUpload(file)); setMessage('فایل بارگذاری شد. پیش از تخصیص، دسترسی و هدف ATHLETE_PROGRAM را بررسی کنید.') } catch { setMessage('بارگذاری فایل انجام نشد.') } finally { setUploading(false) } }
  const submit = async () => { if (!fileId) return; setAssigning(true); try { await onAssign(fileId); setMessage('درخواست تخصیص برنامه ثبت شد.') } catch { setMessage('تخصیص برنامه ناموفق بود. وضعیت اشتراک، فایل و revision را بررسی کنید.') } finally { setAssigning(false) } }
  if (!item) return <Card className="cw-empty"><h2>اشتراکی برای تحویل برنامه وجود ندارد</h2><p>پس از ایجاد اشتراک فعال، آن را در این بخش انتخاب کنید.</p></Card>
  return <div className="cw-delivery-layout"><Card><SectionTitle title="انتخاب اشتراک"/>{files.length === 0 && <p className="cw-hint">فایلی برای انتخاب وجود ندارد.</p>}<div className="cw-file-select">{files.map(f => <button key={f.file_id} className={fileId === f.file_id ? 'selected' : ''} onClick={() => setFileId(f.file_id)}><Icon name="file"/><span><b>{f.title}</b><small>{f.file_id} · v{f.latest_version}</small></span></button>)}</div><label className="cw-upload-zone"><Icon name="upload" size={28}/><b>{uploading ? 'در حال بارگذاری...' : 'بارگذاری فایل برنامه'}</b><span>PDF, DOCX, XLSX, PNG, JPG, TXT · حداکثر ۲۰ MiB</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt" disabled={uploading} onChange={e => void handleFile(e.target.files?.[0])}/></label><p className="cw-hint">فایل تخصیص‌یافته باید خصوصی، فعال و با هدف ATHLETE_PROGRAM باشد. آپلود عادی در /files به‌تنهایی این شرط را تضمین نمی‌کند.</p>{message && <p className="cw-alert">{message}</p>}<Button variant="primary" icon="upload" disabled={!fileId || assigning} onClick={() => void submit()}>{assigning ? 'در حال ثبت...' : item.delivery_status === 'DELIVERED' ? 'جایگزینی برنامه' : 'ثبت و تحویل برنامه'}</Button></Card><Card className="cw-subscription-summary"><span className="cw-large-avatar">{item.athlete_display_name.slice(0,1)}</span><small>برنامه برای</small><h2>{item.athlete_display_name}</h2><p>{item.plan_title} · #{item.subscription_id}</p><Badge tone={item.delivery_status === 'DELIVERED' ? 'success' : 'warning'}>{item.delivery_status === 'DELIVERED' ? 'تحویل شده' : 'در انتظار برنامه'}</Badge><div className="cw-meta"><span><small>نسخه فعلی</small><b>{item.program_revision || '—'}</b></span><span><small>تاریخ تخصیص</small><b>{formatDate(item.program_assigned_at)}</b></span><span><small>پایان اشتراک</small><b>{formatDate(item.ends_at)}</b></span></div></Card></div>
}

function FilesPage({ files, preview, token, onRefresh }: { files: CoachFile[]; preview: boolean; token: string; onRefresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('TRAINING')
  const [selected, setSelected] = useState<File | null>(null)
  const [message, setMessage] = useState('')
  const upload = async (e: FormEvent) => { e.preventDefault(); if (!selected || !title.trim()) return; if (selected.size > 20 * 1024 * 1024) { setMessage('حداکثر حجم مجاز فایل ۲۰ مگابایت است.'); return } setBusy(true); try { if (!preview) await coachFileService.upload(token, selected, { title, category }); setMessage('فایل با موفقیت بارگذاری شد.'); setSelected(null); setTitle(''); await onRefresh() } catch { setMessage('بارگذاری فایل انجام نشد.') } finally { setBusy(false) } }
  const download = async (id: string) => { try { const blob = preview ? new Blob(['Preview file']) : await coachFileService.download(token, id); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = id; a.click(); URL.revokeObjectURL(url) } catch { setMessage('دریافت فایل انجام نشد.') } }
  const remove = async (id: string) => { if (!preview) await coachFileService.remove(token, id); await onRefresh() }
  return <><Card className="cw-upload-card"><SectionTitle title="آپلود فایل جدید"/><form className="cw-upload-form" onSubmit={upload}><Field label="عنوان فایل" value={title} onChange={setTitle}/><label className="cw-field"><span>دسته‌بندی</span><select value={category} onChange={e => setCategory(e.target.value)}><option value="TRAINING">TRAINING</option><option value="NUTRITION">NUTRITION</option></select></label><label className="cw-field cw-file-input"><span>انتخاب فایل (حداکثر ۲۰ MiB)</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt" onChange={e => setSelected(e.target.files?.[0] || null)}/></label><Button type="submit" variant="primary" disabled={busy || !title.trim() || !selected}>{busy ? 'در حال بارگذاری...' : 'آپلود فایل'}</Button></form>{message && <p className="cw-hint">{message}</p>}</Card><Card className="cw-table-card"><SectionTitle title="فایل‌های من"/><div className="cw-table-scroll"><table><thead><tr>{['نام فایل','دسته‌بندی','نسخه','حجم','آخرین تغییر','عملیات'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{files.map(f => <tr key={f.file_id}><td><div className="cw-file-cell"><Icon name="file"/><div><b>{f.title}</b><small>{f.file_id}</small></div></div></td><td><Badge>{f.category}</Badge></td><td>v{f.latest_version}</td><td>{Math.round(f.size_bytes / 1024)} KB</td><td>{formatDate(f.updated_at)}</td><td><div className="cw-row-actions"><button onClick={() => void download(f.file_id)} aria-label="دانلود"><Icon name="download"/></button><button onClick={() => void remove(f.file_id)} aria-label="حذف"><Icon name="archive"/></button></div></td></tr>)}</tbody></table></div>{files.length === 0 && <p className="cw-empty-text">فایلی ثبت نشده است.</p>}</Card></>
}

function NotificationsPage({ items, onRead, onAllRead }: { items: NotificationItem[]; onRead: (item: NotificationItem) => void; onAllRead: () => void }) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const visible = items.filter(i => filter === 'all' || !i.read_at)
  return <Card className="cw-notifications"><div className="cw-notification-header"><div className="cw-tabs"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>همه <span>{items.length}</span></button><button className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>خوانده‌نشده <span>{items.filter(i => !i.read_at).length}</span></button></div><Button icon="check" onClick={onAllRead}>خواندن همه</Button></div>{visible.map(n => <article className={!n.read_at ? 'unread' : ''} key={n.id}><span><Icon name={n.title.includes('اشتراک') ? 'users' : 'check'}/></span><div><h3>{n.title}</h3><p>{n.body}</p><small>{formatDate(n.created_at)}</small></div>{!n.read_at && <Button variant="ghost" onClick={() => onRead(n)}>خواندم</Button>}</article>)}{visible.length === 0 && <p className="cw-empty-text">اعلانی برای نمایش وجود ندارد.</p>}<p className="cw-hint">اعلان‌های درون‌برنامه‌ای باید در محیط هدف توسط بک‌اند فعال شده باشند.</p></Card>
}
function SettingsPage({ isFa, dark, setDark, setLanguage }: { isFa: boolean; dark: boolean; setDark: (v: boolean) => void; setLanguage: (v: 'fa' | 'en') => void }) {
  return <div className="cw-settings-grid"><Card><SectionTitle title="زبان و جهت"/><div className="cw-setting-row"><div><b>زبان داشبورد</b><p>جهت رابط بر اساس زبان تغییر می‌کند.</p></div><div className="cw-segmented"><button className={isFa ? 'active' : ''} onClick={() => setLanguage('fa')}>فارسی</button><button className={!isFa ? 'active' : ''} onClick={() => setLanguage('en')}>English</button></div></div></Card><Card><SectionTitle title="ظاهر"/><div className="cw-setting-row"><div><b>حالت تیره</b><p>برای محیط‌های کم‌نور مناسب است.</p></div><button className={`cw-switch ${dark ? 'on' : ''}`} onClick={() => setDark(!dark)}><i/></button></div></Card><Card><SectionTitle title="اطلاعات API"/><div className="cw-api-list"><code>GET /api/v1/users/me</code><code>GET /api/v1/coaches/me</code><code>GET /api/v1/coaches/me/plans</code><code>GET /api/v1/coaches/me/subscriptions</code></div></Card></div>
}
