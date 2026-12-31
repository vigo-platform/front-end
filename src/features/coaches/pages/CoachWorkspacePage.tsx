import { toLatinKeyboard } from '../../../shared/utils/verification-code'
import LocalizedInput from '../../../shared/components/forms/LocalizedInput'
import SelectionRail from '../../../shared/components/ui/SelectionRail'
import { useWorkspaceDrawer, useWorkspaceTransition } from '../../../shared/components/layout/useWorkspaceNavigation'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import { programLabel } from '../utils/program'
import CoachOverview from '../components/CoachOverview'
import PlanEditor from '../components/PlanEditor'
import SubscriptionsPage from '../components/SubscriptionsPage'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LoadingButton, DashboardStatsSkeleton } from '../../../shared/components/feedback'
import JalaliDatePicker from '../../../shared/components/ui/JalaliDatePicker'
import { FilterSelect } from '../../../shared/components/ui'
import { formatDateValue } from '../../../shared/utils/date'
import { apiRequest } from '../../../shared/api/client'
import { userService } from '../../athlete-workouts/services/user.service'
import type { UserProfile as AccountProfile, Gender } from '../../athlete-workouts/types/user.types'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useAuth } from '../../auth/context/auth-context'
import AccountSecuritySettings from '../../auth/components/AccountSecuritySettings'
import { useTheme } from '../../../shared/theme/useTheme'
import { previewCoach, previewCoachProfile } from '../../auth/data/dashboard-preview'
import { coachService } from '../services/coach.service'
import { planService } from '../services/plan.service'
import { coachSubscriptionService } from '../services/subscription.service'
import CoachProgramDelivery from '../components/CoachProgramDelivery'
import { DraftRecoveryStore } from '../../dynamic-program/draft-recovery'
import { isLiveSubscription } from '../utils/subscription-access'
import DeliveryQueue from '../components/DeliveryQueue'
import { formatPrice, planDiscount } from '../../../shared/utils/money'
import { applyPlanRecommendation, canRecommendPlan, removePlanRecommendation } from '../utils/plan-recommendation'
import CoachFileHub from '../components/CoachFileHub'
import AccountAvatar from '../../../shared/components/ui/AccountAvatar'
import { isPersianLanguage } from '../../../shared/utils/language'
import { NotificationBell, NotificationCenter } from '../../notifications/components/NotificationCenter'
import type { CoachProfile, ManagedCoachPlan, CoachSubscription } from '../types/coach.types'
import type { CatalogFile } from '../../storage/services/subscription-files.service'
import CoachAthleteManager, { type View as AthleteView } from '../../athlete-management/CoachAthleteManager'
import { createAthleteApi } from '../../athlete-management/api'
import { makeDemoApi } from '../../athlete-management/demo'
const CoachFinancePage = lazy(() => import('../../coach-finance/CoachFinancePage'))
const CoachCatalogPage = lazy(() => import('../../dynamic-program/CoachCatalogPage'))
import './coach-workspace.css'
import './coach-records.css'

type Page = 'catalog' | 'finance' | 'athletes' | 'dashboard' | 'profile' | 'plans' | 'create-plan' | 'subscriptions' | 'assessment' | 'delivery' | 'files' | 'notifications' | 'settings'
type UserProfile = { userId?: number; displayName?: string; email?: string; phone?: string; birthDate?: string; gender?: string; avatarUrl?: string; role?: string; status?: string }
const pagePaths: Record<Page, string> = { catalog: '/coach/catalog', finance: '/coach/finance', athletes: '/coach/athletes', dashboard: '/coach', profile: '/coach/profile', plans: '/coach/plans', 'create-plan': '/coach/plans/new', assessment: '/coach/subscriptions', subscriptions: '/coach/subscriptions', delivery: '/coach/delivery', files: '/coach/files', notifications: '/coach/notifications', settings: '/coach/settings' }
const previewPlans: ManagedCoachPlan[] = [
  { planId: 10, coachId: 123, title: 'فیتنس حرفه‌ای', summary: 'برنامه کامل تمرین و تغذیه', description: 'مناسب ورزشکارانی که به‌دنبال تغییر جدی و پایدار هستند.', price: 1500000, compareAtPrice: null, currency: 'IRR', durationDays: 30, firstDeliveryDays: 3, includes: ['WORKOUT', 'NUTRITION', 'CHAT_SUPPORT'], features: [], featureIds: [], fieldValues: [], status: 'ACTIVE', isActive: true, isArchived: false, isRecommended: true, createdAt: '2026-01-10', updatedAt: '2026-01-10' },
  { planId: 11, coachId: 123, title: 'شروع قدرتمند', summary: 'مسیر اصولی برای شروع تمرین', description: 'برنامه تمرینی شخصی‌سازی شده همراه با پشتیبانی.', price: 890000, compareAtPrice: null, currency: 'IRR', durationDays: 30, firstDeliveryDays: 2, includes: ['WORKOUT', 'CHAT_SUPPORT'], features: [], featureIds: [], fieldValues: [], status: 'ACTIVE', isActive: true, isArchived: false, isRecommended: false, createdAt: '2026-01-12', updatedAt: '2026-01-12' },
  { planId: 12, coachId: 123, title: 'تغذیه و فرم‌دهی', summary: 'تغذیه هدفمند و اصلاح ترکیب بدنی', description: 'پلن غذایی متناسب با هدف و شرایط ورزشکار.', price: 1200000, compareAtPrice: null, currency: 'IRR', durationDays: 45, firstDeliveryDays: 4, includes: ['NUTRITION', 'SUPPLEMENT'], features: [], featureIds: [], fieldValues: [], status: 'ARCHIVED', isActive: true, isArchived: true, isRecommended: false, createdAt: '2025-12-01', updatedAt: '2025-12-20' },
]
const demoDefaults = {
  source:'COACH_ASSIGNED' as const, basic_info_status:'COMPLETED' as const,basic_info_responder:'COACH' as const,previewBasicInfo:{ageYears:28,heightCm:178.5,weightKg:75.2},assessment_status:'NOT_REQUIRED', account_linked:true,can_send_program:true,can_publish:false,can_end:true,
  shared_file_available:true,required_services:['WORKOUT'],published_services:['WORKOUT'],missing_services:[],draft_services:[],workflow_status:'DELIVERED'
}
const previewSubs: CoachSubscription[] = [
  { ...demoDefaults, roster_athlete_id: 125, required_services:['WORKOUT','NUTRITION'],missing_services:['WORKOUT','NUTRITION'],published_services:[],shared_file_available:false,workflow_status:'WAITING_FOR_PROGRAM', subscription_id: 101, athlete_id: 501, athlete_display_name: 'سارا احمدی', plan_id: 10, plan_title: 'فیتنس حرفه‌ای', subscription_status: 'ACTIVE', starts_at: new Date(Date.now()-1*86400000).toISOString(), ends_at: new Date(Date.now()+18*86400000).toISOString(), delivery_status: 'WAITING_FOR_PROGRAM', program_revision: 0, program_assigned_at: null },
  { ...demoDefaults, roster_athlete_id: 127, subscription_id: 102, athlete_id: 502, athlete_display_name: 'مهسا کریمی', plan_id: 11, plan_title: 'شروع قدرتمند', subscription_status: 'ACTIVE', starts_at: new Date(Date.now()-2*86400000).toISOString(), ends_at: new Date(Date.now()+3*86400000).toISOString(), delivery_status: 'DELIVERED', program_revision: 2, program_assigned_at: '2026-11-26' },
  { ...demoDefaults, roster_athlete_id: 128, subscription_id: 103, athlete_id: 503, athlete_display_name: 'امیرحسین نوری', plan_id: 11, plan_title: 'شروع قدرتمند', subscription_status: 'ACTIVE', starts_at: new Date(Date.now()-3*86400000).toISOString(), ends_at: new Date(Date.now()+52*86400000).toISOString(), delivery_status: 'DELIVERED', program_revision: 1, program_assigned_at: '2026-11-21' },
  { ...demoDefaults, roster_athlete_id:125, subscription_id:104, athlete_id:501, athlete_display_name:'سارا احمدی', plan_id:10, plan_title:'فیتنس حرفه‌ای', subscription_status:'EXPIRED', workflow_status:'EXPIRED', can_send_program:false, can_end:false, starts_at:new Date(Date.now()-65*86400000).toISOString(), ends_at:new Date(Date.now()-35*86400000).toISOString(), delivery_status:'DELIVERED', program_revision:1, program_assigned_at:null, previewBasicInfo:{ageYears:28,heightCm:178.5,weightKg:82} },
  { ...demoDefaults, roster_athlete_id:125, subscription_id:105, athlete_id:501, athlete_display_name:'سارا احمدی', plan_id:10, plan_title:'فیتنس حرفه‌ای', subscription_status:'EXPIRED', workflow_status:'EXPIRED', can_send_program:false, can_end:false, starts_at:new Date(Date.now()-34*86400000).toISOString(), ends_at:new Date(Date.now()-4*86400000).toISOString(), delivery_status:'DELIVERED', program_revision:1, program_assigned_at:null, previewBasicInfo:{ageYears:28,heightCm:178.5,weightKg:79.5} },
]
const pageNames: Record<Page, string> = { catalog: 'dynamicProgram.catalogTitle', finance: 'coachFinance.title', athletes: 'athleteManagement:athletes', dashboard: 'coachWorkspace.pageNames.dashboard', profile: 'coachWorkspace.pageNames.profile', plans: 'coachWorkspace.pageNames.plans', 'create-plan': 'coachWorkspace.pageNames.createPlan', assessment: 'assessment.title', subscriptions: 'coachWorkspace.pageNames.subscriptions', delivery: 'coachWorkspace.pageNames.delivery', files: 'coachWorkspace.pageNames.files', notifications: 'coachWorkspace.pageNames.notifications', settings: 'coachWorkspace.pageNames.settings' }
const descriptions: Record<Page, string> = { catalog: 'dynamicProgram.catalogDescription', finance: 'coachFinance.description', athletes: 'athleteManagement:subtitle', dashboard: 'coachWorkspace.descriptions.dashboard', profile: 'coachWorkspace.descriptions.profile', plans: 'coachWorkspace.descriptions.plans', 'create-plan': 'coachWorkspace.descriptions.createPlan', assessment: 'assessment.coachOnly', subscriptions: 'coachWorkspace.descriptions.subscriptions', delivery: 'coachWorkspace.descriptions.delivery', files: 'coachWorkspace.descriptions.files', notifications: 'coachWorkspace.descriptions.notifications', settings: 'coachWorkspace.descriptions.settings' }
const iconPaths: Record<string, ReactNode> = {
  finance: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/></>,
  back: <path d="m14 7-5 5 5 5M9 12h11"/>,
  more: <><circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/></>,
  star: <path d="m12 3 2.8 5.7 6.3.9-4.55 4.44 1.07 6.26L12 17.36 6.38 20.3l1.07-6.26L2.9 9.6l6.3-.9Z"/>,
  unstar: <><path d="m12 3 2.8 5.7 6.3.9-4.55 4.44 1.07 6.26L12 17.36 6.38 20.3l1.07-6.26L2.9 9.6l6.3-.9Z"/><path d="m3 3 18 18"/></>,
  trash: <><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></>,
  restore: <><path d="M3 11a9 9 0 1 1 2.7 7M3 4v7h7"/><path d="M12 7v5l3 2"/></>,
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
  return <label className="cw-field"><span>{label}{readOnly && <small>{t('coachWorkspace.copy.read_only')}</small>}</span><LocalizedInput type={type} value={value} readOnly={readOnly} onChange={e => onChange?.(e.target.value)}/></label> }
function formatDate(value: string | null | undefined, language: string) { return formatDateValue(value, language.startsWith('fa')) }

export default function CoachWorkspacePage({ isPreview = false }: { isPreview?: boolean }) {
  const { accessToken, user, isPreview: previewContext, signOut, updateUser, coachProfile, updateCoachProfile } = useAuth()
  const { t, i18n } = useTranslation()
  const { resolvedTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const preview = Boolean(isPreview || previewContext)
  const page = pageFromPath(location.pathname)
  const showFinance = !preview
  const showCatalog = !preview
  const [demoAthletes] = useState(makeDemoApi)
  const athleteApi = useMemo(() => preview ? demoAthletes : createAthleteApi(apiRequest, accessToken ?? undefined), [preview, demoAthletes, accessToken])
  const athleteQuery = new URLSearchParams(location.search).get('view')
  const athleteView: AthleteView = athleteQuery === 'invitations' || athleteQuery === 'archive' ? athleteQuery : 'athletes'
  const { drawer, openDrawer, closeDrawer, menuRef, sidebarRef } = useWorkspaceDrawer()
  const [profile, setProfile] = useState<CoachProfile | null>(preview ? previewCoachProfile : coachProfile ?? null)
  const accountUser = user ?? (preview ? previewCoach : null)
  const account: UserProfile = {
    displayName: accountUser?.display_name, email: accountUser?.email,
    phone: accountUser?.phone ?? undefined,
    birthDate: accountUser?.birth_date ?? undefined, gender: accountUser?.gender ?? undefined,
    avatarUrl: accountUser?.avatar_url ?? undefined, role: accountUser?.role, status: accountUser?.status,
  }
  const [plans, setPlans] = useState<ManagedCoachPlan[]>(preview ? previewPlans : [])
  const [subscriptions, setSubscriptions] = useState<CoachSubscription[]>(preview ? previewSubs : [])
  // A read already in flight must not reintroduce a subscription deleted in this workspace.
  const deletedSubscriptions = useRef(new Set<number>())
  const [previewSharedFiles, setPreviewSharedFiles] = useState<Record<number, boolean>>({10:false,11:true,12:false})
  const [previewCatalogs, setPreviewCatalogs] = useState<Record<number, CatalogFile[]>>({})
  const [loadedView, setLoadedView] = useState('')
  const [error, setError] = useState<{ cause: unknown; key: string } | null>(null)
  const contentRef = useRef<HTMLElement>(null)
  useWorkspaceTransition(contentRef, page, false)
  const programReturnScroll = useRef<{path:string;top:number}|null>(null)
  const lastScrollView=useRef('')
  const params = new URLSearchParams(location.search)
  const archived = page === 'plans' && params.get('view') === 'archived'
  const selectedSubscription = Number(params.get('subscriptionId'))
  const isProgramDetail = page==='delivery' && params.has('subscriptionId')
  const selectedAthleteId = Number(params.get('athleteId'))
  const rosterId = page === 'subscriptions' ? Number(params.get('athleteId')) || undefined : undefined
  const viewKey = page + '-' + (rosterId ?? '')
  const loading = !preview && viewKey !== loadedView
  const needsTerms = ['delivery', 'subscriptions','files'].includes(page)
  const needsPlans = (needsTerms && page !== 'delivery') || ['plans','create-plan'].includes(page)
  const draftRecovery = useMemo(() => new DraftRecoveryStore(!!accessToken && !preview), [accessToken, preview])
  const [deliveryBusy, setDeliveryBusy] = useState(false)
  const [deliveryDirty, setDeliveryDirty] = useState(false)
  const canLeaveDelivery = () => {
    if (deliveryBusy || deliveryDirty && !window.confirm(t('dynamicProgram.leave'))) return false
    if (deliveryDirty) draftRecovery.discardDelivery(selectedSubscription)
    return true
  }
  useEffect(()=>{
    if(!deliveryDirty && !deliveryBusy) return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[deliveryDirty,deliveryBusy])
  const editId = Number(params.get('edit'))
  const editingPlan = plans.find(p=>p.planId===editId) ?? null
  const [notice, setNotice] = useState('')
  const basePath = location.pathname.startsWith('/_preview/coach') ? '/_preview/coach' : '/coach'
  const go = (next: Page, query = '') => { if(!canLeaveDelivery()) return; setDeliveryDirty(false); setNotice(''); navigate(pagePaths[next].replace('/coach', basePath) + query); closeDrawer() }
  const getProgramReturn = (value:string|null) => {
    if(!value||value.includes('\\')||value.includes('#')) return `${basePath}/delivery`
    const [path,query='']=value.split('?')
    if(![basePath,`${basePath}/delivery`,`${basePath}/subscriptions`,`${basePath}/files`].includes(path)) return `${basePath}/delivery`
    if(path===`${basePath}/delivery`&&new URLSearchParams(query).has('subscriptionId')) return `${basePath}/delivery`
    return value
  }
  const deliveryReturnTo=getProgramReturn(params.get('returnTo'))
  const scrollView=`${location.pathname}|${viewKey}|${isProgramDetail?selectedSubscription:'list'}|${editId}`

  useEffect(() => {
    if(loading||lastScrollView.current===scrollView) return
    lastScrollView.current=scrollView
    const saved=programReturnScroll.current
    const restore=saved?.path===location.pathname+location.search && !isProgramDetail
    contentRef.current?.scrollTo({top:restore?saved?.top??0:0,behavior:'instant'})
    if(restore) programReturnScroll.current=null
  // Search and filter changes intentionally do not reset the content scroll.
  }, [location.pathname, location.search, loading, isProgramDetail, scrollView])

  useEffect(() => {
    if (preview) return
    if (!accessToken) return
    let alive = true
    const load = async () => {
      setError(null)
      const results = await Promise.allSettled([
        page === 'profile' || page === 'files' || page === 'dashboard' ? coachService.getMyProfile(accessToken) : null,
        needsPlans ? (page==='plans' ? planService.getMyPlansWithRecommendations(accessToken) : planService.getMyPlans(accessToken)) : [],
        needsTerms ? coachSubscriptionService.getAllMySubscriptions(accessToken,rosterId) : [],
        page === 'profile' ? userService.getMe(accessToken) : null,
      ])
      if (!alive) return
      if (results[0].status === 'fulfilled' && results[0].value) { setProfile(results[0].value); updateCoachProfile?.(results[0].value) }
      if (needsPlans && results[1].status === 'fulfilled') setPlans(results[1].value)
      if (needsTerms && results[2].status === 'fulfilled') setSubscriptions(results[2].value.filter(s=>!deletedSubscriptions.current.has(s.subscription_id)))
      if (results[3].status === 'fulfilled' && results[3].value) updateUser(results[3].value)
      if (results[1].status === 'rejected') setPlans([])
      if (results[2].status === 'rejected') setSubscriptions([])
      const failedResult = results.find(result => result.status === 'rejected')
      if (failedResult?.status === 'rejected') setError({ cause: failedResult.reason, key: 'errors.loadData' })
      setLoadedView(viewKey)
    }
    void load()
    return () => { alive = false }
  }, [accessToken, preview, needsPlans, needsTerms, page, rosterId, viewKey, updateUser, updateCoachProfile])

  const activePlans = useMemo(() => plans.filter(p => p.isActive && !p.isArchived), [plans])
  const activeSubs = useMemo(() => subscriptions.filter(isLiveSubscription), [subscriptions])
  const firstName = (profile?.display_name || user?.display_name || t('athleteProfilePanel.roles.coach')).split(/\s+/)[0]
  const selected = isProgramDetail ? subscriptions.find(s => s.subscription_id === selectedSubscription) : undefined
  const openDelivery = (id: number) => {
    if(deliveryBusy) return
    const returnTo=getProgramReturn(location.pathname+location.search)
    programReturnScroll.current={path:returnTo,top:contentRef.current?.scrollTop??0}
    const query=new URLSearchParams({subscriptionId:String(id),returnTo})
    go('delivery','?'+query.toString())
  }
  const closeDelivery = () => {if(canLeaveDelivery()){setDeliveryDirty(false);setNotice('');navigate(deliveryReturnTo,{replace:true})}}
  const openAthlete = (id: number) => go('athletes', '?athleteId=' + id)
  const openRoster = (id: number) => go('subscriptions','?athleteId='+id)
  const updateTerm = useCallback((term:CoachSubscription) => {
    if(!deletedSubscriptions.current.has(term.subscription_id)) setSubscriptions(old=>[term,...old.filter(s=>s.subscription_id!==term.subscription_id)])
  }, [])
  const removeTerm = (id:number) => {
    deletedSubscriptions.current.add(id)
    setSubscriptions(old=>old.filter(s=>s.subscription_id!==id))
    draftRecovery.discardDelivery(id)
    setPreviewCatalogs(old=>Object.fromEntries(Object.entries(old).filter(([key])=>Number(key)!==id)))
  }
  const updatePreviewSharedFile = (planId:number, attached:boolean) => {
    if (!preview) return // Production status is always reloaded from subscription detail.
    setPreviewSharedFiles(old=>({...old,[planId]:attached}))
    setSubscriptions(old=>old.map(s=>s.plan_id===planId?{...s,shared_file_available:attached}:s))
  }

  const archivePlan = async (plan: ManagedCoachPlan) => {
    setError(null)
    setNotice('')
    const nextArchived = !plan.isArchived
    const updateLocal = () => setPlans(old => old.map(p => p.planId === plan.planId
      ? { ...p, isArchived: nextArchived, status: nextArchived ? 'ARCHIVED' : p.isActive ? 'ACTIVE' : 'INACTIVE' }
      : p))
    const updatedMessage = nextArchived ? 'coachWorkspace.copy.planMovedToDeleted' : 'coachWorkspace.copy.planRestored'
    if (preview) { updateLocal(); setNotice(updatedMessage); return }
    if (!accessToken) return
    try {
      if (nextArchived) await planService.archivePlan(accessToken, plan.planId)
      else await planService.unarchivePlan(accessToken, plan.planId)
      updateLocal()
      setNotice(updatedMessage)
      // Archive endpoints have no response body; reconcile the remaining plan metadata with the server.
      try { setPlans(await planService.getMyPlansWithRecommendations(accessToken)) }
      catch { setError({ cause: null, key: 'coachWorkspace.copy.planRefreshFailed' }) }
    } catch (requestError) {
      setError({ cause: requestError, key: 'coachWorkspace.copy.could_not_update_the_plan_status' })
    }
  }
  const chooseRecommendation = async (plan:ManagedCoachPlan) => {
    if (!canRecommendPlan(plan) || plan.isRecommended || (!preview && !accessToken)) return
    setError(null);setNotice('')
    try {
      if (!preview) await planService.recommendPlan(accessToken!,plan.planId)
      setPlans(old=>applyPlanRecommendation(old,plan.planId))
      setNotice('coachWorkspace.copy.recommendationUpdated')
    } catch (requestError) { setError({ cause: requestError, key: 'errors.action' }) }
  }
  const removeRecommendation = async (plan:ManagedCoachPlan) => {
    if (plan.isRecommended !== true || (!preview && !accessToken)) return
    setError(null);setNotice('')
    try {
      if (!preview) await planService.removeRecommendation(accessToken!,plan.planId)
      setPlans(old=>removePlanRecommendation(old,plan.planId))
      setNotice('coachWorkspace.copy.recommendationRemoved')
    } catch (requestError) { setError({ cause: requestError, key: 'errors.action' }) }
  }
  const reloadPlanRecommendations = async () => {
    if (preview || !accessToken) return
    setError(null)
    try { setPlans(await planService.getMyPlansWithRecommendations(accessToken)) }
    catch(requestError) {setError({ cause: requestError, key: 'errors.loadData' })}
  }
  const handleSignOut = async () => {
    if(!canLeaveDelivery()) return
    setDeliveryDirty(false)
    if (preview) {
      navigate(basePath, { replace: true })
      closeDrawer()
      return
    }
    draftRecovery.clear()
    await signOut()
    navigate('/login', { replace: true })
  }

  return <div className="cw-canvas" data-theme={resolvedTheme} dir={i18n.dir()}>
    <div className="cw-shell">
      <aside ref={sidebarRef} role={drawer ? 'dialog' : undefined} aria-modal={drawer || undefined} aria-label={t('coachWorkspace.copy.workspace')} id="coach-workspace-navigation" className={`cw-sidebar ${drawer ? 'is-open' : ''}`}>
        <div className="cw-brand"><span><Icon name="grid" size={21}/></span><div><b>{t('coachWorkspace.copy.brandLabel')}</b><small>{t('coachWorkspace.copy.workspaceLabel')}</small></div><button className="cw-mobile-close" onClick={closeDrawer} aria-label={t('coachWorkspace.copy.close')}><Icon name="close"/></button></div>
        <nav className="cw-nav" aria-label={t('coachWorkspace.copy.workspace')}>
          <small>{t('coachWorkspace.copy.workspace')}</small>
          <Nav active={page === 'dashboard'} icon="grid" label={t('coachWorkspace.pageNames.dashboard')} onClick={() => go('dashboard')}/>
          <Nav active={page === 'athletes'} icon="users" label={t('athleteManagement:athletes')} onClick={() => go('athletes')}/>
          <Nav active={page === 'plans' || page === 'create-plan'} icon="plans" label={t('coachWorkspace.pageNames.plans')} onClick={() => go('plans')}/>
          <Nav active={page === 'subscriptions' || page === 'assessment'} icon="file" label={t('coachWorkspace.pageNames.subscriptions')} onClick={() => go('subscriptions')}/>
          {showCatalog && <Nav active={page === 'catalog'} icon="plans" label={t('dynamicProgram.catalogTitle')} onClick={() => go('catalog')}/>}
          {showFinance && <Nav active={page === 'finance'} icon="finance" label={t('coachFinance.title')} onClick={() => go('finance')}/>}
          <Nav active={page === 'delivery'} icon="upload" label={t('coachWorkspace.pageNames.delivery')} onClick={() => go('delivery')}/>
          <Nav active={page === 'files'} icon="folder" label={t('coachWorkspace.pageNames.files')} onClick={() => go('files')}/>
          <Nav active={false} icon="globe" label={t('coachWorkspace.copy.website')} onClick={() => {if(canLeaveDelivery()){setDeliveryDirty(false);navigate('/')}}}/>
          <small className="cw-nav-account">{t('coachWorkspace.copy.account')}</small>
          <Nav active={page === 'profile'} icon="user" label={t('coachWorkspace.pageNames.profile')} onClick={() => go('profile')}/>
          <Nav active={page === 'settings'} icon="settings" label={t('coachWorkspace.pageNames.settings')} onClick={() => go('settings')}/>
          <SelectionRail value={page} mode="sidebar" />
        </nav>
        <div className="cw-help">
          <span className="cw-help-icon"><Icon name="help" size={17}/></span>
          <div><b>{t('coachWorkspace.copy.need_help')}</b><p>{t('coachWorkspace.copy.help_center')}</p></div>
        </div>
        <LoadingButton className="cw-logout" onAction={handleSignOut}><Icon name="logout" size={17}/> {preview ? t('coachWorkspace.copy.back_to_dashboard') : t('coachWorkspace.copy.sign_out')}</LoadingButton>
      </aside>
      {drawer && <button className="cw-backdrop" tabIndex={-1} onClick={closeDrawer} aria-label={t('coachWorkspace.copy.close_menu')}/>}
      <div className="cw-main" inert={drawer}>
        <header className="cw-topbar"><button className="cw-menu" ref={menuRef} aria-expanded={drawer} aria-controls="coach-workspace-navigation" onClick={openDrawer} aria-label={t('coachWorkspace.copy.menu')}><Icon name="menu"/></button><div className="workspace-title"><small>{t('coachWorkspace.copy.workspaceLabel')}</small><b key={page}>{t(pageNames[page])}</b></div><div className="cw-top-actions"><NotificationBell active={page === 'notifications'} onViewAll={() => go('notifications')}/><button className="cw-user" onClick={() => go('profile')}><AccountAvatar url={profile?.avatar_url || account.avatarUrl} name={profile?.display_name || user?.display_name || firstName}/><b>{profile?.display_name || user?.display_name || t('coachWorkspace.copy.coach_profile')}</b></button></div></header>
        <main className="cw-content" ref={contentRef}>
          {page !== 'dashboard' && page !== 'athletes' && page !== 'assessment' && page!=='subscriptions' && page!=='delivery' && !isProgramDetail && <div className={'cw-page-heading'+(page==='plans'||page==='create-plan'?' cw-plans-heading':'')}><div>{page!=='plans'&&page!=='create-plan'&&<p>{t('coachWorkspace.copy.coach_workspace')}</p>}<h1>{page==='create-plan' && editId ? t('coachWorkspace.copy.edit_plan') : t(pageNames[page])}</h1><span>{t(descriptions[page])}</span></div>{page === 'plans' && <Button icon="plus" variant="primary" onClick={() => { go('create-plan') }}>{t('coachWorkspace.copy.create_a_new_plan')}</Button>}</div>}
          {isProgramDetail && <div className="vg-program-detail-heading vg-page-enter"><button type="button" className="vg-back-link" disabled={deliveryBusy} onClick={closeDelivery}><Icon name="back" size={17}/>{deliveryReturnTo.startsWith(`${basePath}/subscriptions`)?(t('coachWorkspace.copy.backSubscriptions')):deliveryReturnTo.startsWith(`${basePath}/files`)?(t('coachWorkspace.copy.backFiles')):deliveryReturnTo===basePath?(t('coachWorkspace.copy.backDashboard')):(t('coachWorkspace.copy.backPrograms'))}</button><h1 className="sr-only">{selected?.program_revision ? t('coachWorkspace.copy.latestProgram') : t('coachWorkspace.copy.athleteProgram')}</h1></div>}
          {page !== 'assessment' && error && <p className="cw-alert" role="alert">{getUserErrorMessage(error.cause, t, error.key)}</p>}{page !== 'assessment' && notice && <button className="cw-notice" onClick={() => setNotice('')}>{t(notice)} ×</button>}
          {page === 'assessment' ? <Outlet/> : page === 'athletes' ? <CoachAthleteManager api={athleteApi} view={athleteView} onOpenPrograms={openRoster} onOpenFinance={showFinance ? id => go('finance','?athleteId='+id) : undefined} selectedId={Number.isSafeInteger(selectedAthleteId) && selectedAthleteId > 0 ? selectedAthleteId : undefined} onViewChange={(view, id) => {
            const query = new URLSearchParams()
            if (view !== 'athletes') query.set('view', view)
            if (id) query.set('athleteId', String(id))
            go('athletes', query.size ? '?' + query : '')
          }}/> : page === 'catalog' ? (showCatalog && accessToken ? <Suspense fallback={<DashboardStatsSkeleton count={4}/>}><CoachCatalogPage key={accessToken} token={accessToken}/></Suspense> : <p>{t('dynamicProgram.catalogFeatureUnavailable')}</p>) : page === 'finance' ? (showFinance ? <Suspense fallback={<DashboardStatsSkeleton count={4}/> }><CoachFinancePage key={accessToken ?? ''} token={accessToken ?? ''} roster={athleteApi} rosterId={Number.isSafeInteger(selectedAthleteId) && selectedAthleteId > 0 ? selectedAthleteId : undefined} back={() => go('athletes')}/></Suspense> : <p>{t('coachFinance.unavailable')}</p>) : loading ? <DashboardStatsSkeleton count={4}/> : <>
            {page === 'dashboard' && <CoachOverview name={firstName} items={activeSubs} go={go} open={openDelivery} roster={openRoster}/>}
                        {page === 'profile' && <ProfilePage profile={profile} account={account} accountProfile={accountUser} preview={preview} token={accessToken ?? ''} onSaved={(p, nextAccount, complete) => {
              if (p) { setProfile(p); updateCoachProfile?.(p) }
              if (nextAccount) updateUser(nextAccount)
              if (complete) setNotice('coachWorkspace.copy.profile_saved')
            }}/>}
            {page === 'plans' && <PlansPage onGuide={id=>go('files','?planId='+id)} archived={archived} plans={plans} onTabChange={next => { if (next !== archived) go('plans', next ? '?view=archived' : '') }} onArchive={archivePlan} onRecommend={chooseRecommendation} onRemoveRecommendation={removeRecommendation} onReloadRecommendations={reloadPlanRecommendations} onEdit={p => { go('create-plan','?edit='+p.planId) }} go={go}/>}
            {page === 'create-plan' && (editId && !editingPlan ? <Card>{t('coachWorkspace.copy.planNotFound')}</Card> :
              <PlanEditor key={editId} token={accessToken ?? ''} preview={preview} initial={editingPlan} previewSharedFile={previewSharedFiles[editId] ?? false} onSharedFileChange={updatePreviewSharedFile}
                onSave={plan=>{setPlans(old=>[{...plan,isRecommended:plan.isRecommended ?? old.find(p=>p.planId===plan.planId)?.isRecommended ?? (preview?false:undefined)},...old.filter(p=>p.planId!==plan.planId)]); go('plans'); setNotice('coachWorkspace.copy.plan_saved_successfully')}}
                onCancel={()=>go('plans')}/>)}
            {page === 'subscriptions' && <SubscriptionsPage key={rosterId} rosterId={rosterId} api={athleteApi} plans={activePlans} items={subscriptions} previewSharedFiles={previewSharedFiles} onSelect={openDelivery} onChange={updateTerm} onDelete={removeTerm} go={go}/>}
            {page === 'delivery' && (isProgramDetail ? <div key={selectedSubscription} className="vg-program-detail-page vg-page-enter">
 {selected ? <CoachProgramDelivery onOpenAthlete={openAthlete} key={JSON.stringify([accessToken,selected.subscription_id])} item={selected} token={accessToken ?? ''} preview={preview} draftRecovery={draftRecovery} previewCatalog={previewCatalogs[selected.subscription_id]} onPreviewCatalogChange={(id,catalog)=>setPreviewCatalogs(old=>({...old,[id]:catalog}))} onBusyChange={setDeliveryBusy} onDirtyChange={setDeliveryDirty} onChange={updateTerm}/> : <Card className="cw-empty"><h2>{t('coachWorkspace.copy.programNotFound')}</h2><p>{t('coachWorkspace.copy.selectedSubscriptionUnavailable')}</p><Button onClick={closeDelivery}>{t('coachWorkspace.copy.back')}</Button></Card>}
            </div> : <DeliveryQueue onOpenHistory={openRoster} onOpenAthlete={openAthlete} items={subscriptions} disabled={deliveryBusy} onSelect={openDelivery}/>)}
            {page === 'files' && <CoachFileHub key={params.get('planId')} initialPlanId={Number(params.get('planId'))} items={activeSubs} plans={plans} profile={profile} token={accessToken} preview={preview} previewSharedFiles={previewSharedFiles} onSharedFileChange={updatePreviewSharedFile} onSelect={openDelivery} onProfileChange={p => { setProfile(p); updateCoachProfile?.(p) }}/>}
            {page === 'notifications' && <NotificationCenter/>}
            {page === 'settings' && <SettingsPage preview={preview}/>}
          </>}
          <footer className="cw-footer"><span>{t('coachWorkspace.copy.workspaceFooter')}</span></footer>
        </main>
      </div>
    </div>
  </div>
}

function pageFromPath(path: string): Page {
  path = path.replace(/\/+$/, '')
  if (/\/subscriptions\/[^/]+\/assessment$/.test(path)) return 'assessment'
  if (path.endsWith('/athletes')) return 'athletes'
  if (path.endsWith('/catalog')) return 'catalog'
  if (path.endsWith('/finance')) return 'finance'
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

function ProfilePage({ profile, account, accountProfile, preview, token, onSaved }: { profile: CoachProfile | null; account: UserProfile; accountProfile: AccountProfile | null; preview: boolean; token: string; onSaved: (p?: CoachProfile, account?: AccountProfile, complete?: boolean) => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [editing, setEditing] = useState<'basic' | 'professional' | null>(null)
  const [displayName, setDisplayName] = useState(profile?.display_name || account.displayName || '')
  const [initialDisplayName, setInitialDisplayName] = useState(displayName)
  const [birthDate, setBirthDate] = useState(account.birthDate || '')
  const [gender, setGender] = useState(account.gender || '')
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
  const submitLock = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const labels = fa ? { changePhoto:'انتخاب تصویر', cancelPhoto:'لغو تصویر انتخابی', editBasic:'ویرایش اطلاعات پایه', editProfessional:'ویرایش پروفایل حرفه‌ای', basicHint:'نام نمایشی، تاریخ تولد و جنسیت', professionalHint:'اطلاعاتی که در صفحه مربیگری شما نمایش داده می‌شود', savedPartial:'بخشی از تغییرات ذخیره شد؛ موارد باقی‌مانده را دوباره ذخیره کنید.', instagram:'نام کاربری اینستاگرام معتبر نیست.', specialty:'هر تخصص حداکثر ۴۰ کاراکتر است.' } : { changePhoto:'Choose photo', cancelPhoto:'Remove selected photo', editBasic:'Edit basic information', editProfessional:'Edit professional profile', basicHint:'Display name, birth date and gender', professionalHint:'Information shown on your coaching page', savedPartial:'Some changes were saved. Retry the remaining changes.', instagram:'Enter a valid Instagram username.', specialty:'Each specialty must be at most 40 characters.' }

  useEffect(() => {
    return () => {
      if (localAvatarPreview) URL.revokeObjectURL(localAvatarPreview)
    }
  }, [localAvatarPreview])

  const resetForm = () => {
    const currentName = profile?.display_name || account.displayName || ''
    setInitialDisplayName(currentName)
    setDisplayName(currentName)
    setBirthDate(account.birthDate || '')
    setGender(account.gender || '')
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

  const startEditing = (mode: 'basic' | 'professional') => {
    resetForm()
    setEditing(mode)
  }

  const cancelEditing = () => {
    resetForm()
    setEditing(null)
  }

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImageError('')
    if (!/\.(png|jpe?g)$/i.test(file.name) || !file.size) {
      setImageError(t('coachWorkspace.copy.imageInvalidType'))
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setImageError(t('coachWorkspace.copy.imageTooLarge'))
      return
    }
    setSelectedAvatarFile(file)
    setLocalAvatarPreview(URL.createObjectURL(file))
  }

  const validate = () => {
    const errors: Record<string, string> = {}
    const cleanName = displayName.trim()
    const cleanHeadline = headline.trim()
    const cleanBio = bio.trim()
    const specialtyList = specialties.split(/[،,]/).map(value => value.trim()).filter(Boolean)
    const years = experience.trim() === '' ? Number.NaN : Number(experience)

    if (editing === 'basic' && cleanName.length < 2) errors.displayName = t('coachWorkspace.copy.nameMin')
    else if (editing === 'basic' && cleanName.length > 60) errors.displayName = t('coachWorkspace.copy.nameMax')

    if (editing === 'basic' && birthDate) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
      const parsed = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12) : null
      const validDate = !!match && !!parsed && parsed.getFullYear() === Number(match[1]) && parsed.getMonth() === Number(match[2]) - 1 && parsed.getDate() === Number(match[3])
      if (!validDate || parsed > new Date()) errors.birthDate = t('coachWorkspace.copy.invalidBirthDate')
    }

    if (editing === 'professional') {
      if (cleanHeadline.length > 120) errors.headline = t('coachWorkspace.copy.professionalTitleMax')
      if (cleanBio.length < 20) errors.bio = t('coachWorkspace.copy.bioMin')
      else if (cleanBio.length > 3000) errors.bio = t('coachWorkspace.copy.bioMax')

      if (specialtyList.length < 1) errors.specialties = t('coachWorkspace.copy.specialtyMin')
      else if (specialtyList.length > 10) errors.specialties = t('coachWorkspace.copy.specialtyMax')

      if (!Number.isFinite(years)) errors.experience = t('coachWorkspace.copy.experienceNumber')
      else if (!Number.isInteger(years)) errors.experience = t('coachWorkspace.copy.experienceInteger')
      else if (years < 0 || years > 60) errors.experience = t('coachWorkspace.copy.experienceRange')

      if (specialtyList.some(value => value.length > 40)) errors.specialties = labels.specialty
      if (instagram.trim() && !/^[A-Za-z0-9._]{1,30}$/.test(instagram.trim().replace(/^@/, ''))) errors.instagram = labels.instagram
    }
    setFieldErrors(errors)
    setFormError(Object.keys(errors).length ? (t('coachWorkspace.copy.fixProfileErrors')) : '')
    return { valid: Object.keys(errors).length === 0, specialtyList, years }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitLock.current || !editing) return
    const validation = validate()
    if (!validation.valid) return
    submitLock.current = true
    setSaving(true)
    setImageError('')
    setFormError('')
    let partial = false
    let phase: 'coach' | 'account' | 'photo' = 'coach'
    try {
      if (editing === 'professional') {
        if (!profile) throw new Error(t('errors.loadProfile'))
        const coachData = {
          display_name: profile.display_name,
          headline: headline.trim(),
          bio: bio.trim(),
          specialties: validation.specialtyList,
          experience_years: validation.years,
          instagram_handle: instagram.trim().replace(/^@/, '') || null,
          certifications: profile.certifications,
          result_image_urls: profile.result_image_urls,
        }
        const updated = preview ? { ...profile, ...coachData } : await coachService.updateMyProfile(token, coachData)
        onSaved({ ...profile, ...updated, avatar_url: updated.avatar_url || profile.avatar_url }, undefined, true)
      } else {
        const name = displayName.trim()
        let currentCoach = profile
        // Changing the displayed name also changes the professional identity.
        // Birth date/gender alone never require a professional profile PUT.
        if (profile && name !== profile.display_name) {
          const updated = preview ? { ...profile, display_name: name } : await coachService.updateMyProfile(token, { ...profile, display_name: name })
          currentCoach = { ...profile, ...updated, avatar_url: updated.avatar_url || profile.avatar_url }
          onSaved(currentCoach)
          partial = true
        }
        phase = 'account'
        const accountData = {
          display_name: name !== initialDisplayName.trim() ? name : account.displayName || name,
          ...(account.avatarUrl ? { avatar_url: account.avatarUrl } : {}),
          birth_date: birthDate || null,
          gender: (gender || null) as Gender | null,
        }
        if (accountData.display_name !== account.displayName || accountData.birth_date !== (account.birthDate ?? null) || accountData.gender !== (account.gender ?? null)) {
          const updatedAccount = preview ? { ...(accountProfile ?? previewCoach), ...accountData } : await userService.updateMe(token, accountData)
          onSaved(undefined, updatedAccount)
          partial = true
        }
        if (selectedAvatarFile && currentCoach) {
          phase = 'photo'
          setUploadingImage(true)
          const savedAvatarUrl = preview ? await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result))
            reader.onerror = () => reject(reader.error)
            reader.readAsDataURL(selectedAvatarFile)
          }) : (await coachService.uploadMyProfileImage(token, selectedAvatarFile)).profile_image_url
          currentCoach = { ...currentCoach, avatar_url: savedAvatarUrl }
          onSaved(currentCoach)
          setSelectedAvatarFile(null)
          setLocalAvatarPreview('')
          setUploadingImage(false)
        }
        onSaved(undefined, undefined, true)
      }
      setEditing(null)
      setFieldErrors({})
    } catch (error) {
      const message = getUserErrorMessage(error, t, 'errors.saveProfile')
      if (phase === 'photo') setImageError(message)
      const context = phase === 'photo' ? t('coachWorkspace.copy.profileImageUploadFailed')
        : phase === 'account' && partial ? t('coachWorkspace.copy.profileSavedAccountUpdateFailed')
        : partial ? labels.savedPartial : ''
      setFormError([context, message].filter(Boolean).join(' '))
    } finally {
      submitLock.current = false
      setSaving(false)
      setUploadingImage(false)
    }
  }

  const professionalChanged = !!profile && (
    headline.trim() !== (profile.headline ?? '') || bio.trim() !== (profile.bio ?? '')
    || JSON.stringify(specialties.split(/[،,]/).map(value => value.trim()).filter(Boolean)) !== JSON.stringify(profile.specialties)
    || Number(experience) !== profile.experience_years || experience.trim() === ''
    || instagram.trim().replace(/^@/, '') !== (profile.instagram_handle ?? '')
  )
  const basicChanged = displayName.trim() !== initialDisplayName.trim()
    || birthDate !== (account.birthDate ?? '') || gender !== (account.gender ?? '') || !!selectedAvatarFile
  const accountGender = account.gender
  const genderLabel = accountGender === 'MALE' ? (t('coachWorkspace.copy.male')) : accountGender === 'FEMALE' ? (t('coachWorkspace.copy.female')) : accountGender === 'OTHER' ? (t('coachWorkspace.copy.other')) : (t('coachWorkspace.copy.notSet'))

  const readingView = (
    <div className="cw-profile-layout">
      <Card className="cw-profile-summary">
        <div className="cw-profile-cover"/>
        <AccountAvatar className="cw-large-avatar" url={profile?.avatar_url || account.avatarUrl} name={profile?.display_name || account.displayName}/>
        <h2>{profile?.display_name || account.displayName || t('coachWorkspace.copy.coach_profile')}</h2>
        <p>{profile?.headline || '—'}</p>
        <Badge tone={profile?.status === 'APPROVED' ? 'success' : 'warning'}>{t('sharedUi.account.' + (profile?.status || 'PENDING'))}</Badge>
        <div className="cw-profile-progress"><b>{t('coachWorkspace.copy.profile_approval_status')}</b><small>{profile?.status === 'APPROVED' ? t('coachWorkspace.copy.approved') : t('coachWorkspace.copy.pending_review')}</small></div>
        <div className="cw-account-info"><span><small>{t('coachWorkspace.copy.account_role')}</small><b>{t('sharedUi.account.' + (account.role || 'COACH'))}</b></span><span><small>{t('coachWorkspace.copy.account_status')}</small><b>{t('sharedUi.account.' + (account.status || 'ACTIVE'))}</b></span></div>
      </Card>
      <div className="cw-profile-forms">
        <Card>
          <SectionTitle title={t('coachWorkspace.copy.basic_information')} action={<Button icon="edit" onClick={() => startEditing('basic')}>{t('coachWorkspace.copy.edit_profile')}</Button>}/>
          <div className="cw-profile-read-grid">
            <div><small>{t('coachWorkspace.copy.display_name')}</small><b>{profile?.display_name || account.displayName || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.email')}</small><b>{account.email || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.phone_number')}</small><b>{account.phone || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.date_of_birth')}</small><b>{account.birthDate ? formatDate(account.birthDate, i18n.resolvedLanguage ?? i18n.language) : '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.gender')}</small><b>{genderLabel}</b></div>
          </div>
        </Card>
        <Card>
          <SectionTitle title={t('coachWorkspace.copy.professional_profile')} action={<Button icon="edit" disabled={!profile} onClick={() => startEditing('professional')}>{t('coachWorkspace.copy.edit_profile')}</Button>}/>
          <div className="cw-profile-read-grid">
            <div><small>{t('coachWorkspace.copy.professional_title')}</small><b>{profile?.headline || '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.years_of_experience')}</small><b>{profile?.experience_years ?? '—'}</b></div>
            <div><small>{t('coachWorkspace.copy.instagram')}</small><b>{profile?.instagram_handle || '—'}</b></div>
            <div className="cw-profile-read-wide"><small>{t('coachWorkspace.copy.specialties_separate_with_commas')}</small><b>{profile?.specialties?.length ? profile.specialties.join('، ') : '—'}</b></div>
            <div className="cw-profile-read-wide"><small>{t('coachWorkspace.copy.about_me')}</small><p>{profile?.bio || '—'}</p></div>
          </div>
        </Card>
      </div>
    </div>
  )
  if (!editing) return readingView

  return <form className="cw-profile-layout cw-profile-edit" onSubmit={submit} noValidate>
    <Card className="cw-profile-summary">
      <div className="cw-profile-cover"/>
      <AccountAvatar className="cw-large-avatar" url={localAvatarPreview || avatarUrl} name={displayName}/>
      <h2>{displayName || t('coachWorkspace.copy.coach_profile')}</h2>
      <p>{headline}</p>
      <Badge tone={profile?.status === 'APPROVED' ? 'success' : 'warning'}>{t('sharedUi.account.' + (profile?.status || 'PENDING'))}</Badge>
      <div className="cw-profile-progress"><b>{t('coachWorkspace.copy.profile_approval_status')}</b><small>{profile?.status === 'APPROVED' ? t('coachWorkspace.copy.approved') : t('coachWorkspace.copy.pending_review')}</small></div>
      <div className="cw-account-info"><span><small>{t('coachWorkspace.copy.account_role')}</small><b>{t('sharedUi.account.' + (account.role || 'COACH'))}</b></span><span><small>{t('coachWorkspace.copy.account_status')}</small><b>{t('sharedUi.account.' + (account.status || 'ACTIVE'))}</b></span></div>
      {editing === 'basic' && <div className="cw-avatar-picker">
        <input hidden ref={fileInput} aria-label={t('coachWorkspace.copy.profilePhoto')} type="file" accept=".png,.jpg,.jpeg" onChange={event => void uploadAvatar(event)} disabled={saving}/>
        <Button icon="upload" disabled={saving || !profile} onClick={() => fileInput.current?.click()}>{labels.changePhoto}</Button>
        {selectedAvatarFile && <><small dir="auto">{selectedAvatarFile.name}</small><Button variant="ghost" disabled={saving} onClick={() => {setSelectedAvatarFile(null);setLocalAvatarPreview('')}}>{labels.cancelPhoto}</Button></>}
        <small>{t('coachWorkspace.copy.imageSizeHint')}</small>{imageError && <p role="alert" className="cw-field-error">{imageError}</p>}
      </div>}
    </Card>
    <div className="cw-profile-forms">
      <fieldset disabled={saving} className="cw-profile-fieldset">
      {editing === 'basic' ?
      <Card>
        <SectionTitle title={labels.editBasic}/><p className="cw-profile-hint">{labels.basicHint}</p>
        <div className="cw-form-grid">
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.display_name')} value={displayName} onChange={setDisplayName}/>{fieldErrors.displayName && <small role="alert" className="cw-field-error">{fieldErrors.displayName}</small>}</div>
          <div className="cw-field-wrap">
            <div className="cw-field">
              <span>{t('coachWorkspace.copy.date_of_birth')}</span>
              <JalaliDatePicker
                value={birthDate}
                onChange={setBirthDate}
                mode="date"
                persian={fa}
                ariaLabel={t('coachWorkspace.copy.date_of_birth')}
                placeholder={t('athleteProfilePanel.chooseDateOfBirth')}
                invalid={!!fieldErrors.birthDate}
              />
            </div>
            {fieldErrors.birthDate && <small role="alert" className="cw-field-error">{fieldErrors.birthDate}</small>}
          </div>
          <div className="cw-field"><span>{t('coachWorkspace.copy.gender')}</span><FilterSelect label={t('coachWorkspace.copy.gender')} value={gender} onChange={setGender} options={[{value:'',label:t('coachWorkspace.copy.notSet')},{value:'MALE',label:t('coachWorkspace.copy.male')},{value:'FEMALE',label:t('coachWorkspace.copy.female')},{value:'OTHER',label:t('coachWorkspace.copy.other')}]}/></div>
          <Field label={t('coachWorkspace.copy.email')} value={account.email || ''} readOnly/>
          <Field label={t('coachWorkspace.copy.phone_number')} value={account.phone || ''} readOnly/>
        </div>
      </Card> : <Card>
        <SectionTitle title={labels.editProfessional}/><p className="cw-profile-hint">{labels.professionalHint}</p>
        <div className="cw-form-grid">
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.professional_title')} value={headline} onChange={setHeadline}/>{fieldErrors.headline && <small role="alert" className="cw-field-error">{fieldErrors.headline}</small>}</div>
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.years_of_experience')} value={experience} onChange={setExperience} type="number"/>{fieldErrors.experience && <small role="alert" className="cw-field-error">{fieldErrors.experience}</small>}</div>
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.instagram')} value={instagram} onChange={value=>setInstagram(toLatinKeyboard(value))}/>{fieldErrors.instagram && <small role="alert" className="cw-field-error">{fieldErrors.instagram}</small>}</div>
          <div className="cw-field-wrap"><Field label={t('coachWorkspace.copy.specialties_separate_with_commas')} value={specialties} onChange={setSpecialties}/>{fieldErrors.specialties && <small role="alert" className="cw-field-error">{fieldErrors.specialties}</small>}</div>
          <label className="cw-field cw-full"><span>{t('coachWorkspace.copy.about_me')}</span><textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={3000}/>{fieldErrors.bio && <small role="alert" className="cw-field-error">{fieldErrors.bio}</small>}</label>
        </div>
      </Card>}
      </fieldset>
      <Card className="cw-profile-save-card">
        <div className="cw-form-actions cw-profile-save-actions">
          <div className="cw-profile-form-error" role="alert">{formError}</div>
          <div className="cw-profile-form-buttons">
            <Button onClick={cancelEditing} disabled={saving || uploadingImage}>{t('coachWorkspace.copy.cancel')}</Button>
            <Button type="submit" variant="primary" disabled={editing === 'basic' ? !basicChanged : !professionalChanged} loading={saving || uploadingImage}>{t('coachWorkspace.copy.save_changes')}</Button>
          </div>
        </div>
      </Card>
    </div>
  </form>
}

type PlanMenuAction = 'recommend' | 'unrecommend' | 'archive'

function PlansPage({ archived, plans, onTabChange, onArchive, onRecommend, onRemoveRecommendation, onReloadRecommendations, onEdit, go, onGuide }: { onGuide:(id:number)=>void; archived: boolean; plans: ManagedCoachPlan[]; onTabChange: (archived: boolean) => void; onArchive: (p: ManagedCoachPlan) => Promise<void>; onRecommend:(p:ManagedCoachPlan)=>Promise<void>; onRemoveRecommendation:(p:ManagedCoachPlan)=>Promise<void>; onReloadRecommendations:()=>Promise<void>; onEdit: (p: ManagedCoachPlan) => void; go: (p: Page) => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [query, setQuery] = useState('')
  const [openMenu,setOpenMenu] = useState<number|null>(null)
  const [helpOpen,setHelpOpen] = useState(false)
  const [menuHelpId,setMenuHelpId] = useState<number|null>(null)
  const [pending,setPending] = useState<{id:number;action:PlanMenuAction}|null>(null)
  const lock=useRef(false)
  const recommendationUnknown = plans.some(p=>canRecommendPlan(p) && typeof p.isRecommended !== 'boolean')
  const closeMenu = () => {setOpenMenu(null);setMenuHelpId(null)}

  useEffect(()=>{
    if (openMenu===null && !helpOpen) return
    const pointerDown=(event:PointerEvent)=>{
      const target=event.target
      if(!(target instanceof Element)) return
      if (!target.closest('[data-plan-menu]')) {setOpenMenu(null);setMenuHelpId(null)}
      if (!target.closest('[data-plan-help]')) setHelpOpen(false)
    }
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=='Escape') return
      if(openMenu!==null) document.getElementById(`plan-menu-trigger-${openMenu}`)?.focus()
      setOpenMenu(null);setMenuHelpId(null);setHelpOpen(false)
    }
    document.addEventListener('pointerdown',pointerDown)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',pointerDown);document.removeEventListener('keydown',escape)}
  },[openMenu,helpOpen])

  const mutate = async (plan:ManagedCoachPlan,action:PlanMenuAction)=>{
    if(lock.current) return
    lock.current=true;setPending({id:plan.planId,action})
    try { await (action==='recommend'?onRecommend(plan):action==='unrecommend'?onRemoveRecommendation(plan):onArchive(plan)) }
    finally {lock.current=false;setPending(null);closeMenu();document.getElementById(`plan-menu-trigger-${plan.planId}`)?.focus()}
  }
  const archivedCount = plans.filter(p => p.isArchived).length
  const term = query.trim().toLowerCase()
  const visiblePlans = plans.filter(p => p.isArchived === archived && [p.title,p.summary,p.description].some(text=>text?.toLowerCase().includes(term)))
  const formatCount = (count: number) => count.toLocaleString(fa ? 'fa-IR' : 'en-US')
  const switchTab=(next:boolean)=>{closeMenu();setHelpOpen(false);setQuery('');onTabChange(next)}
  return <>
    <div className="cw-plans-toolbar">
      <div className="cw-plans-tabs" role="group" aria-label={t('coachWorkspace.pageNames.plans')}>
        <SelectionRail value={archived ? 'archived' : 'current'} />
        <button type="button" aria-pressed={!archived} disabled={!!pending} onClick={()=>switchTab(false)}><Icon name="plans" size={17}/><span>{t('coachWorkspace.copy.currentPlans')}</span><b>{formatCount(plans.length - archivedCount)}</b></button>
        <div className="cw-deleted-tab">
          <button type="button" aria-pressed={archived} disabled={!!pending} onClick={()=>switchTab(true)}><Icon name="trash" size={17}/><span>{t('coachWorkspace.copy.deletedPlans')}</span><b>{formatCount(archivedCount)}</b></button>
          <div className="cw-plan-help" data-plan-help data-open={helpOpen}>
            <button type="button" className="cw-plan-help-trigger" aria-label={t('coachWorkspace.copy.planDeletionTitle')} aria-expanded={helpOpen} aria-describedby="plan-deletion-help" onClick={()=>setHelpOpen(v=>!v)}><Icon name="help" size={16}/></button>
            <div className="cw-plan-tooltip" id="plan-deletion-help" role="tooltip">{t('coachWorkspace.copy.planDeletionDescription')}</div>
          </div>
        </div>
      </div>
      <label className="vg-history-search">
        <Icon name="search" size={17}/>
        <input type="search" value={query} onChange={event=>setQuery(event.target.value)} disabled={!!pending}
          aria-label={t('dynamicProgram.searchPlans')} placeholder={t('dynamicProgram.searchPlans')}/>
      </label>
    </div>
    {!archived && recommendationUnknown && <div className="cw-plan-recommendation-notice" role="status"><span><Icon name="help" size={17}/>{t('coachWorkspace.copy.recommendationUnavailable')}</span><LoadingButton className="cw-plan-text-action" disabled={!!pending} onAction={onReloadRecommendations}>{t('coachWorkspace.copy.retry')}</LoadingButton></div>}
    {visiblePlans.length ? <div className="cw-plan-grid cw-plans-grid">
      {visiblePlans.map(p=>{
        const eligible=canRecommendPlan(p)
        const recommended=eligible && p.isRecommended===true
        const hasRecommendationAction=!archived && (eligible || p.isRecommended===true)
        const expanded=openMenu===p.planId
        return <Card className={`cw-plan-card vg-plan${recommended?' cw-plan-recommended':''}${expanded?' cw-plan-menu-open':''}`} key={p.planId}>
          <div className="cw-plan-card-head">
            <div className="cw-plan-card-content">
              <h2 dir="auto">{p.title}</h2>
              <div className="cw-plan-badges">
              <Badge tone={p.isArchived || !p.isActive ? 'neutral' : 'success'}>{p.isArchived ? t('coachWorkspace.copy.deleted') : p.isActive ? t('coachWorkspace.copy.active') : t('coachWorkspace.copy.inactive')}</Badge>
              {p.privateOnly && <Badge>{t('coachWorkspace.copy.private')}</Badge>}
              {recommended && <span className="cw-plan-recommend-badge"><Icon name="star" size={13}/>{t('coachWorkspace.copy.coachRecommendation')}</span>}
              </div>
              {p.summary||p.description?<p dir="auto">{p.summary||p.description}</p>:null}
            </div>
            <div className="cw-plan-menu-anchor" data-plan-menu onKeyDown={event=>{
              if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
              event.preventDefault()
              const anchor = event.currentTarget
              const offset = event.key === 'ArrowDown' ? 1 : -1
              const focus = () => {
                const actions = Array.from(anchor.querySelectorAll<HTMLButtonElement>('.cw-plan-menu button:enabled'))
                const at = actions.indexOf(document.activeElement as HTMLButtonElement)
                const next = at < 0 ? (offset > 0 ? 0 : actions.length - 1) : (at + offset + actions.length) % actions.length
                actions[next]?.focus({ preventScroll: true })
              }
              if (expanded) focus()
              else { setOpenMenu(p.planId); setMenuHelpId(null); requestAnimationFrame(focus) }
            }} onBlur={event=>{
              if (!pending && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu()
            }}>
              <button type="button" id={`plan-menu-trigger-${p.planId}`} className="cw-plan-more" aria-label={t('coachWorkspace.copy.planActionsFor', { title: p.title })} aria-expanded={expanded} aria-controls={`plan-menu-${p.planId}`} disabled={!!pending && pending.id!==p.planId} onClick={()=>{setOpenMenu(expanded?null:p.planId);setMenuHelpId(null)}}><Icon name="more" size={22}/></button>
              <div id={`plan-menu-${p.planId}`} role="group" aria-label={t('coachWorkspace.copy.planActions')} className="cw-plan-menu" hidden={!expanded} inert={!expanded}>
                {hasRecommendationAction && <>
                  <LoadingButton className="cw-plan-menu-action" loadingSize="compact" loading={pending?.id===p.planId&&(pending.action==='recommend'||pending.action==='unrecommend')} disabled={!!pending || (p.isRecommended!==true && recommendationUnknown)} onClick={()=>void mutate(p,p.isRecommended===true?'unrecommend':'recommend')}><Icon name={p.isRecommended===true?'unstar':'star'} size={17}/><span>{p.isRecommended===true?t('coachWorkspace.copy.removeRecommendation'):t('coachWorkspace.copy.recommendPlan')}</span></LoadingButton>
                  <div className="cw-plan-menu-divider" role="separator"/>
                </>}
                <div className="cw-plan-menu-delete-row">
                  <LoadingButton className={`cw-plan-menu-action ${archived?'is-restore':'is-delete'}`} loadingSize="compact" loading={pending?.id===p.planId&&pending.action==='archive'} disabled={!!pending} onClick={()=>void mutate(p,'archive')}><Icon name={archived?'restore':'trash'} size={17}/><span>{archived?t('coachWorkspace.copy.restorePlan'):t('coachWorkspace.copy.delete')}</span></LoadingButton>
                  {!archived && <button type="button" className="cw-plan-menu-help" aria-label={t('coachWorkspace.copy.aboutPlanDeletion')} aria-expanded={menuHelpId===p.planId} aria-controls={`plan-delete-help-${p.planId}`} onClick={()=>setMenuHelpId(id=>id===p.planId?null:p.planId)}><Icon name="help" size={17}/></button>}
                </div>
                {!archived && <p className="cw-plan-menu-help-text" id={`plan-delete-help-${p.planId}`} hidden={menuHelpId!==p.planId}>{t('coachWorkspace.copy.planRemovedFromSaleHint')}</p>}
              </div>
            </div>
          </div>
          <div className="cw-plan-pricing">
            {p.compareAtPrice != null && p.compareAtPrice > p.price && <div className="vg-plan-discount"><s>{formatPrice(p.compareAtPrice, p.currency || 'IRR', i18n.resolvedLanguage ?? i18n.language)}</s><span>{formatCount(planDiscount(p.compareAtPrice,p.price).percent)}{fa?'٪':'%'} {t('coachWorkspace.copy.off')}</span></div>}
            <div className="cw-plan-price-row"><strong>{formatPrice(p.price, p.currency || 'IRR', i18n.resolvedLanguage ?? i18n.language)}</strong><span><Icon name="clock" size={14}/>{formatCount(p.durationDays)} {t('coachWorkspace.copy.days')}</span></div>
          </div>
          <div className="cw-plan-details"><div className="cw-services">{p.includes.map(code=><span key={code}><Icon name="check" size={13}/>{programLabel(code,t)}</span>)}</div>{p.structureLocked && <small>{t('coachWorkspace.copy.structureLocked')}</small>}</div>
          <div className={`cw-plan-actions${archived?' is-archived':''}`}>
            {!archived && <button className="cw-plan-action cw-plan-action-primary" type="button" disabled={!!pending} onClick={()=>onEdit(p)}><Icon name="edit" size={16}/>{t('coachWorkspace.copy.editPlan')}</button>}
            <button className="cw-plan-action cw-plan-action-secondary" type="button" aria-label={t('coachWorkspace.copy.manageSharedFile') + p.title} disabled={!!pending} onClick={()=>onGuide(p.planId)}><Icon name="file" size={16}/>{t('coachWorkspace.copy.sharedFile')}</button>
          </div>
        </Card>
      })}
    </div>:term ? <Card className="cw-empty"><h2>{t('dynamicProgram.noPlansFound')}</h2>
      <button type="button" className="vg-text-link" onClick={()=>setQuery('')}>{t('coachUi.deliveryQueue.clearSearch')}</button>
    </Card>:<Card className="cw-empty">
      <Icon name={archived?'trash':'plans'} size={30}/><h2>{archived?t('coachWorkspace.copy.noDeletedPlans'):t('coachWorkspace.copy.you_haven_t_created_any_plans_yet')}</h2>
      {!archived && <Button variant="primary" onClick={()=>go('create-plan')}>{t('coachWorkspace.copy.create_plan')}</Button>}
    </Card>}
  </>
}

function SettingsPage({ preview }: { preview: boolean }) {
  const { t } = useTranslation()
  const { resolvedTheme: theme, setTheme } = useTheme()
  return (
          <section className="grid w-full grid-cols-1 items-stretch gap-4 md:grid-cols-2">
            <AccountSecuritySettings preview={preview} />
            <div className="flex h-full min-w-0 flex-col rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">{t('coachWorkspace.copy.language_and_direction')}</h2>
              <p className="mt-1 text-xs text-fg-muted">{t('coachWorkspace.copy.the_interface_direction_changes_with_the_selected_language')}</p>
              <LanguageSwitcher variant="segmented" />
            </div>
            <div className="flex h-full min-w-0 flex-col rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">{t('coachWorkspace.copy.appearance')}</h2>
              <p className="mt-1 text-xs text-fg-muted">{t('coachWorkspace.copy.chooseDashboardAppearance')}</p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                {(['light', 'dark'] as const).map(mode => <button key={mode} type="button" onClick={() => setTheme(mode)} className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${theme === mode ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>{mode === 'light' ? t('coachWorkspace.copy.light') : t('coachWorkspace.copy.dark')}</button>)}
              </div>
            </div>
          </section>
  )
}
