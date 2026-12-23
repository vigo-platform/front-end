import PaginatedContent from '../../../shared/pagination/PaginatedContent'
import Pagination, { type PaginationProps } from '../../../shared/pagination/Pagination'
import { usePaginatedQuery } from '../../../shared/pagination/usePaginatedQuery'
import { Brief, Overview } from '../../dashboard/components/Overview'
import Spinner from '../../../shared/components/feedback/Spinner'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import JalaliDatePicker from '../../../shared/components/ui/JalaliDatePicker'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { useTheme } from '../../../shared/theme/useTheme'
import { adminService } from '../services/admin.service'
import { previewAdmin, previewAdminUsers, previewCoachApplications, previewAdminFiles, previewAdminNotifications, makePreviewPage } from '../data/admin.mock'
import type { AdminCoachApplication, AdminPage, AdminUser, CoachApplicationStatus } from '../types/admin.types'
import type { UserRole, UserStatus } from '../../athlete-workouts/types/user.types'
import { userService } from '../../athlete-workouts/services/user.service'
import { notificationService, type AthleteNotification } from '../../athlete-workouts/services/notification.service'
import { storageService } from '../../storage/services/storage.service'
import type { StoredFile } from '../../storage/types/storage.types'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { getAppLanguage, isPersianLanguage } from '../../../shared/utils/language'
import { isHttpsUrl } from '../../athlete-workouts/services/user.service'
import type { UpdateProfileRequest } from '../../athlete-workouts/types/user.types'
import AdminUsersPanel from '../components/AdminUsersPanel'
import AdminApplicationsPanel from '../components/AdminApplicationsPanel'
import AdminDetailsDialog from '../components/AdminDetailsDialog'
import './admin-dashboard.css'

type Page = 'dashboard' | 'users' | 'coaches' | 'applications' | 'files' | 'notifications' | 'profile' | 'settings'
type IconName = 'grid' | 'users' | 'user' | 'award' | 'file' | 'bell' | 'settings' | 'search' | 'moon' | 'globe' | 'logout' | 'plus' | 'arrow' | 'check' | 'clock' | 'upload' | 'download' | 'menu' | 'close'

const iconPaths: Record<IconName, string> = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12 M8.2 14.6 7 22l5-3 5 3-1.2-7.4',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-4v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.5 1z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16 M21 21l-4.3-4.3',
  moon: 'M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14z',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M2 12h20 M12 2a15 15 0 0 1 0 20 M12 2a15 15 0 0 0 0 20',
  logout: 'M10 17l5-5-5-5 M15 12H3 M14 3h7v18h-7',
  plus: 'M12 5v14 M5 12h14',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  check: 'M5 12l4 4L19 6',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 19h16',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  close: 'M6 6l12 12 M18 6L6 18',
}
function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>
}

const labels: Record<string, { fa: string; en: string }> = {
  dashboard: { fa: 'داشبورد', en: 'Dashboard' }, users: { fa: 'مدیریت کاربران', en: 'Users' },
  coaches: { fa: 'مربی‌ها', en: 'Coaches' }, applications: { fa: 'درخواست‌های مربیگری', en: 'Coach applications' },
  files: { fa: 'مدیریت فایل‌ها', en: 'File management' }, notifications: { fa: 'اعلان‌ها', en: 'Notifications' },
  profile: { fa: 'پروفایل من', en: 'My profile' }, settings: { fa: 'تنظیمات', en: 'Settings' },
}
const fmt = (n: number, language: string) => new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(n)
const dateLabel = (value: string | null | undefined, language: string) => {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { dateStyle: 'medium' }).format(d)
}
function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'success' | 'warning' | 'danger' | 'neutral' }) {
  return <span className={'vigo-badge tone-' + tone}>{children}</span>
}
function PanelTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return <div className="admin-panel-title"><h2>{title}</h2>{action}</div>
}

function AdminDashboardPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { accessToken, user, isPreview, signOut, updateUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const preview = Boolean(isPreview)
  const lang = getAppLanguage(i18n)
  const fa = isPersianLanguage(i18n)
  const [page, setPage] = useState<Page>('dashboard')
  const [drawer, setDrawer] = useState(false)
  const [users, setUsers] = useState<AdminPage<AdminUser>>(makePreviewPage([]))
  const [mockUsers, setMockUsers] = useState(previewAdminUsers)
  const [applications, setApplications] = useState<AdminPage<AdminCoachApplication>>(makePreviewPage([]))
  const [mockApplications, setMockApplications] = useState(previewCoachApplications)
  const [userQuery, setUserQuery] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserStatus | ''>('')
  const [applicationStatus, setApplicationStatus] = useState<CoachApplicationStatus | ''>('PENDING')
  const [effectiveQuery, setEffectiveQuery] = useState('')
  const [usersRevision, setUsersRevision] = useState(0)
  const [applicationsRevision, setApplicationsRevision] = useState(0)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [selectedApplication, setSelectedApplication] = useState<AdminCoachApplication | null>(null)
  const [selectedIsCoach, setSelectedIsCoach] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<'approve' | 'reject' | null>(null)
  const [loading, setLoading] = useState(false)
  const [totalUsers, setTotalUsers] = useState(preview ? previewAdminUsers.length : 0)
  const [pendingCount, setPendingCount] = useState(preview ? previewCoachApplications.filter(x => x.status === 'PENDING').length : 0)
  const [notifications, setNotifications] = useState<AthleteNotification[]>(preview ? previewAdminNotifications : [])
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof userService.getMe>> | null>(() => (preview ? previewAdmin : user ?? null))
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setEffectiveQuery(userQuery.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [userQuery])
  const loadUsers = useCallback((index: number, signal: AbortSignal) => {
    if (preview) { const q = effectiveQuery.toLowerCase(); return Promise.resolve(makePreviewPage(mockUsers.filter(item => (!q || item.email.toLowerCase().includes(q) || item.display_name?.toLowerCase().includes(q)) && (!role || item.role === role) && (!status || item.status === status)), index, 10)) }
    if (!accessToken) throw new Error('Missing access token')
    return adminService.listUsers(accessToken, { page: index, size: 10, role, status, q: effectiveQuery }, signal)
  }, [accessToken, preview, mockUsers, role, status, effectiveQuery])
  const loadApplications = useCallback((index: number, signal: AbortSignal) => {
    if (preview) return Promise.resolve(makePreviewPage(mockApplications.filter(item => !applicationStatus || item.status === applicationStatus), index, 10))
    if (!accessToken) throw new Error('Missing access token')
    return adminService.listCoachApplications(accessToken, { page: index, size: 10, status: applicationStatus }, signal)
  }, [accessToken, preview, mockApplications, applicationStatus])
  const loadCoaches = useCallback((index: number, signal: AbortSignal) => {
    if (preview) return Promise.resolve(makePreviewPage(mockApplications.filter(item => item.status === 'APPROVED'), index, 20))
    if (!accessToken) throw new Error('Missing access token')
    return adminService.listCoaches(accessToken, { page: index, size: 20 }, signal)
  }, [accessToken, preview, mockApplications])
  const loadFiles = useCallback((index: number, signal: AbortSignal) => {
    if (preview) return Promise.resolve(makePreviewPage(previewAdminFiles, index, 20))
    if (!accessToken) throw new Error('Missing access token')
    return storageService.listFiles(accessToken, { page: index, size: 20 }, signal)
  }, [accessToken, preview])
  const canLoad = preview || !!accessToken
  const usersPager = usePaginatedQuery(loadUsers, { enabled: canLoad && page === 'users', revision: usersRevision })
  const applicationsPager = usePaginatedQuery(loadApplications, { enabled: canLoad && page === 'applications', revision: applicationsRevision })
  const coachesPager = usePaginatedQuery(loadCoaches, { enabled: canLoad && page === 'coaches', revision: applicationsRevision })
  const filesPager = usePaginatedQuery(loadFiles, { enabled: canLoad && page === 'files' })
  const displayUsers = usersPager.data ?? makePreviewPage<AdminUser>([])
  const displayApplications = applicationsPager.data ?? makePreviewPage<AdminCoachApplication>([])
  function controls(pager: { page: number; totalPages: number; range?: PaginationProps['range']; pendingPage: number | null; error: unknown; goTo: (page: number) => void; retry: () => void }): PaginationProps {
    return { page: pager.page, totalPages: pager.totalPages, range: pager.range, pendingPage: pager.pendingPage, onPageChange: pager.goTo, error: pager.error ? getUserErrorMessage(pager.error, t, 'errors.loadData') : undefined, onRetry: pager.retry }
  }
  const changePage = (next: Page) => { setPage(next); setDrawer(false); document.querySelector('.admin-vigo-content')?.scrollTo({ top: 0, behavior: 'smooth' }) }
  useEffect(() => {
    if (preview || !accessToken) return

    let alive = true
    const loadSummary = async () => {
      try {
        const [u, a] = await Promise.all([
          adminService.listUsers(accessToken, { page: 0, size: 4 }),
          adminService.listCoachApplications(accessToken, { page: 0, size: 4, status: 'PENDING' }),
        ])
        if (!alive) return
        setUsers(u); setApplications(a)
        setTotalUsers(u.total_elements)
        setPendingCount(a.total_elements)
      } catch (e) {
        if (alive) setError(getUserErrorMessage(e, t, 'errors.loadData'))
      }
    }

    void loadSummary()
    return () => { alive = false }
  }, [accessToken, preview, t])
  useEffect(() => {
    if (!accessToken || preview) return
    let alive = true
    const loadPage = async () => {
    if (page === 'notifications') {
      setLoading(true)
      notificationService.list(accessToken, 0, 50)
        .then(result => { if (alive) setNotifications(result.items ?? []) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadData')) })
        .finally(() => { if (alive) setLoading(false) })
    } else if (page === 'profile') {
      setProfileLoading(true)
      userService.getMe(accessToken).then(result => { if (alive) { setProfile(result); if (typeof updateUser === 'function') updateUser(result) } }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadProfile')) }).finally(() => { if (alive) setProfileLoading(false) })
    }
    }
    void loadPage()
    return () => { alive = false }
  }, [accessToken, preview, page, t, updateUser])

  const unread = notifications.filter(n => !n.read_at).length

  async function openUser(item: AdminUser) {
    setSelectedIsCoach(false); setSelectedApplication(null); setSelectedUser(null)
    if (preview || !accessToken) { setSelectedUser(item); return }
    setDetailLoading(true)
    try { setSelectedUser(await adminService.getUser(accessToken, item.user_id)) }
    catch (e) { setError(getUserErrorMessage(e, t, 'errors.loadDetails')) }
    finally { setDetailLoading(false) }
  }
  async function changeUserStatus(item: AdminUser) {
    if (!accessToken || item.role === 'ADMIN' || item.user_id === user?.user_id || busyId) return
    const next: UserStatus = item.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    const reason = next === 'SUSPENDED' ? window.prompt(lang === 'fa' ? 'دلیل تعلیق (اختیاری)' : 'Reason for suspension (optional)') : ''
    if (reason === null) return
    setBusyId(item.user_id); setError('')
    try {
      const updated = preview ? { ...item, status: next } : await adminService.setUserStatus(accessToken, item.user_id, { status: next, ...(reason?.trim() ? { reason: reason.trim() } : {}) })
      if (preview) setMockUsers(old => old.map(x => x.user_id === updated.user_id ? updated : x))
      setUsersRevision(value => value + 1)
      setUsers(old => ({ ...old, content: old.content.map(x => x.user_id === updated.user_id ? updated : x) }))
      setSelectedUser(updated); setNotice(lang === 'fa' ? 'وضعیت حساب به‌روزرسانی شد.' : 'Account status updated.')
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.updateAccount')) }
    finally { setBusyId(null); setBusyAction(null) }
  }
  async function openApplication(item: AdminCoachApplication) {
    setSelectedIsCoach(false); setSelectedUser(null); setSelectedApplication(null)
    if (preview || !accessToken) { setSelectedApplication(item); return }
    setDetailLoading(true)
    try { setSelectedApplication(await adminService.getCoachApplication(accessToken, item.coach_id)) }
    catch (e) { setError(getUserErrorMessage(e, t, 'errors.loadDetails')) }
    finally { setDetailLoading(false) }
  }
  async function reviewApplication(item: AdminCoachApplication, action: 'approve' | 'reject') {
    if (!accessToken || busyId) return
    const reason = action === 'reject' ? window.prompt(lang === 'fa' ? 'دلیل رد درخواست (۵ تا ۵۰۰ کاراکتر)' : 'Rejection reason (5–500 characters)') : ''
    if (reason === null) return
    if (action === 'reject' && (reason.trim().length < 5 || reason.trim().length > 500)) {
      setError(lang === 'fa' ? 'دلیل رد باید بین ۵ تا ۵۰۰ کاراکتر باشد.' : 'Rejection reason must be 5–500 characters.'); return
    }
    setBusyId(item.coach_id); setBusyAction(action); setError('')
    try {
      const updated = preview
        ? { ...item, status: action === 'approve' ? 'APPROVED' as const : 'REJECTED' as const, rejection_reason: action === 'reject' ? reason : null }
        : action === 'approve' ? await adminService.approveCoachApplication(accessToken, item.coach_id) : await adminService.rejectCoachApplication(accessToken, item.coach_id, reason.trim())
      if (preview) setMockApplications(old => old.map(x => x.coach_id === updated.coach_id ? updated : x))
      setApplicationsRevision(value => value + 1)
      setApplications(old => ({ ...old, content: old.content.map(x => x.coach_id === updated.coach_id ? updated : x) }))
      setSelectedApplication(updated)
      setPendingCount(n => Math.max(0, n - (item.status === 'PENDING' ? 1 : 0)))
      setNotice(lang === 'fa' ? 'وضعیت درخواست به‌روزرسانی شد.' : 'Application reviewed successfully.')
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.reviewApplication')) }
    finally { setBusyId(null); setBusyAction(null) }
  }
  async function openCoach(item: AdminCoachApplication) {
    setSelectedIsCoach(true); setSelectedUser(null); setSelectedApplication(null)
    if (preview || !accessToken) { setSelectedApplication(item); return }
    setDetailLoading(true)
    try { setSelectedApplication(await adminService.getCoach(accessToken, item.coach_id)) }
    catch (e) { setError(getUserErrorMessage(e, t, 'errors.loadDetails')) }
    finally { setDetailLoading(false) }
  }
  async function reviewCoach(item: AdminCoachApplication, action: 'approve' | 'reject') {
    if (!accessToken || busyId) return
    const reason = action === 'reject' ? window.prompt(lang === 'fa' ? 'دلیل رد مربی (۵ تا ۵۰۰ کاراکتر)' : 'Rejection reason (5–500 characters)') : ''
    if (reason === null) return
    if (action === 'reject' && (reason.trim().length < 5 || reason.trim().length > 500)) {
      setError(lang === 'fa' ? 'دلیل رد باید بین ۵ تا ۵۰۰ کاراکتر باشد.' : 'Rejection reason must be 5–500 characters.'); return
    }
    setBusyId(item.coach_id); setBusyAction(action); setError('')
    try {
      const updated = preview ? { ...item, status: action === 'approve' ? 'APPROVED' as const : 'REJECTED' as const } : action === 'approve'
        ? await adminService.approveCoach(accessToken, item.coach_id)
        : await adminService.rejectCoach(accessToken, item.coach_id, reason.trim())
      if (preview) setMockApplications(old => old.map(x => x.coach_id === updated.coach_id ? updated : x))
      setApplicationsRevision(value => value + 1)
      setSelectedApplication(updated)
      setNotice(lang === 'fa' ? 'وضعیت مربی به‌روزرسانی شد.' : 'Coach status updated.')
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.action')) }
    finally { setBusyId(null); setBusyAction(null) }
  }

  async function saveOwnProfile(data: UpdateProfileRequest) {
    if (profileSaving) return
    setProfileSaving(true)
    setError('')
    setNotice('')
    try {
      const base = profile ?? user ?? previewAdmin
      const updated = preview
        ? ({ ...base, ...data, updated_at: new Date().toISOString() } as typeof base)
        : await userService.updateMe(accessToken ?? '', data)
      setProfile(updated as NonNullable<typeof profile>)
      if (typeof updateUser === 'function' && updated && 'role' in updated) updateUser(updated as Parameters<typeof updateUser>[0])
      setNotice(lang === 'fa' ? 'اطلاعات پروفایل با موفقیت ذخیره شد.' : 'Profile details were saved successfully.')
    } catch (e) {
      setError(getUserErrorMessage(e, t, 'errors.saveProfile'))
      throw e
    } finally {
      setProfileSaving(false)
    }
  }
  async function markRead(item: AthleteNotification) {
    if (!accessToken || !item.id || item.read_at) return
    try {
      if (!preview) await notificationService.markRead(accessToken, item.id)
      setNotifications(old => old.map(n => n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n))
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.action')) }
  }
  async function markAllRead() { for (const n of notifications.filter(x => !x.read_at)) await markRead(n) }
  async function download(file: StoredFile) {
    if (!accessToken) return
    if (preview) {
      setNotice(lang === 'fa' ? 'دانلود در حالت پیش‌نمایش به API متصل نیست.' : 'Downloads are disabled in preview mode.')
      return
    }
    try {
      const blob = await storageService.downloadFile(accessToken, file.file_id)
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = file.title || file.file_id; a.click(); URL.revokeObjectURL(url)
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.action')) }
  }

  const nav: Page[] = ['dashboard', 'users', 'coaches', 'applications', 'files', 'notifications', 'profile', 'settings']
  const pendingRows = (preview ? mockApplications : applications.content).filter(x => x.status === 'PENDING').slice(0, 4)
  const allUsers = preview ? mockUsers : users.content
  const heading = labels[page][lang]

  return (
    <div className="admin-vigo-root" dir={lang === 'fa' ? 'rtl' : 'ltr'}>
      <div className={'admin-vigo-shell ' + (drawer ? 'drawer-visible' : '')}>
        <aside className="admin-vigo-sidebar">
          <div className="admin-vigo-brand"><span className="admin-brand-mark"><Icon name="award" size={21}/></span><span><b>{fa ? 'ویگو' : 'VIGO'}</b><small>{fa ? 'پنل مدیریت' : 'Admin workspace'}</small></span><button className="admin-icon-btn admin-close" onClick={() => setDrawer(false)} aria-label={fa ? 'بستن منو' : 'Close menu'}><Icon name="close"/></button></div>
          <p className="admin-nav-caption">{lang === 'fa' ? 'فضای کار' : 'Workspace'}</p>
          <nav className="admin-vigo-nav">
            {nav.slice(0, 6).map(key => <button key={key} className={page === key ? 'active' : ''} onClick={() => changePage(key)}><Icon name={key === 'dashboard' ? 'grid' : key === 'users' ? 'users' : key === 'coaches' || key === 'applications' ? 'award' : key === 'files' ? 'file' : 'bell'}/><span>{labels[key][lang]}</span>{key === 'applications' && pendingCount > 0 ? <i>{fmt(pendingCount, lang)}</i> : key === 'notifications' && unread > 0 ? <i>{fmt(unread, lang)}</i> : null}</button>)}
          </nav>
          {preview && <nav className="admin-vigo-nav"><button onClick={() => navigate('/_preview/admin/orders')}><Icon name="file"/><span>{lang === 'fa' ? 'سفارش‌های پلتفرم' : 'Platform orders'}</span></button></nav>}
          <p className="admin-nav-caption account-caption">{lang === 'fa' ? 'حساب' : 'Account'}</p>
          <nav className="admin-vigo-nav"><button onClick={() => navigate('/')}><Icon name="globe"/><span>{lang === 'fa' ? 'صفحه اصلی ویگو' : 'Vigo website'}</span></button><button className={page === 'profile' ? 'active' : ''} onClick={() => changePage('profile')}><Icon name="user"/><span>{labels.profile[lang]}</span></button><button className={page === 'settings' ? 'active' : ''} onClick={() => changePage('settings')}><Icon name="settings"/><span>{labels.settings[lang]}</span></button></nav>
          <div className="admin-sidebar-help"><span><Icon name="bell"/></span><b>{lang === 'fa' ? 'نیاز به راهنمایی دارید؟' : 'Need some help?'}</b><p>{lang === 'fa' ? 'مرکز راهنمای ویگو در دسترس شماست.' : 'Vigo support center is here for you.'}</p><button onClick={() => changePage('settings')}>{lang === 'fa' ? 'مشاهده راهنما' : 'View help'}</button></div>
          <button className="admin-logout" onClick={() => void signOut()}><Icon name="logout"/>{lang === 'fa' ? 'خروج از حساب' : 'Sign out'}</button>
        </aside>
        {drawer && <button className="admin-drawer-backdrop" onClick={() => setDrawer(false)} aria-label={fa ? 'بستن منو' : 'Close menu'}/>}
        <section className="admin-vigo-main">
          <header className="admin-vigo-topbar">
            <button className="admin-icon-btn admin-menu" onClick={() => setDrawer(true)} aria-label={fa ? 'باز کردن منو' : 'Open menu'}><Icon name="menu"/></button>
            <div className="admin-top-search"><Icon name="search"/><input placeholder={lang === 'fa' ? 'جست‌وجو در داشبورد...' : 'Search dashboard...'} onKeyDown={e => { if (e.key === 'Enter') { setUserQuery(e.currentTarget.value); setEffectiveQuery(e.currentTarget.value.trim()); changePage('users') } }}/><kbd>⌘ K</kbd></div>
            <div className="admin-top-actions">
              <button className="admin-icon-btn admin-top-bell" onClick={() => changePage('notifications')} aria-label={fa ? 'اعلان‌ها' : 'Notifications'}><Icon name="bell"/>{unread > 0 && <i>{unread}</i>}</button>
              <button className="admin-profile-chip" onClick={() => changePage('profile')}><span className="admin-avatar">{(user?.display_name || 'A').slice(0, 1)}</span><span><b>{user?.display_name || (fa ? 'مدیر سیستم' : 'Administrator')}</b><small>{fa ? 'مدیر سیستم' : 'Administrator'}</small></span></button>
            </div>
          </header>
          <main className="admin-vigo-content">
            {page !== 'dashboard' && <div className="admin-page-heading"><div><p>{lang === 'fa' ? 'فضای مدیریت' : 'Admin workspace'}</p><h1>{heading}</h1><span>{page === 'users' ? (lang === 'fa' ? 'حساب‌های پلتفرم را جست‌وجو و مدیریت کنید.' : 'Search and manage platform accounts.') : page === 'applications' ? (lang === 'fa' ? 'درخواست‌های مربیگری را بررسی و تعیین تکلیف کنید.' : 'Review and process coach applications.') : page === 'coaches' ? (lang === 'fa' ? 'مربی‌های ثبت‌شده در پلتفرم را مدیریت کنید.' : 'Manage registered coaches on the platform.') : ''}</span></div></div>}
            {error && <div className="admin-alert alert-error" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
            {notice && <div className="admin-alert alert-success" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
            {page === 'dashboard' && <DashboardView lang={lang} userName={user?.display_name || 'Admin'} totalUsers={totalUsers} pendingCount={pendingCount} go={changePage} pendingRows={pendingRows} recentUsers={allUsers.slice(0, 4)} onApplication={openApplication}/>}
            {page === 'users' && <AdminUsersPanel rows={displayUsers.content} loading={usersPager.loading} hasData={!!usersPager.data} query={userQuery} role={role} status={status} pagination={controls(usersPager)} onQueryChange={setUserQuery} onRoleChange={setRole} onStatusChange={setStatus} onSelect={item => void openUser(item)} onToggleStatus={item => void changeUserStatus(item)} busyId={busyId} currentUserId={user?.user_id} totalCount={displayUsers.total_elements}/>}
            {page === 'applications' && <AdminApplicationsPanel rows={displayApplications.content} loading={applicationsPager.loading} hasData={!!applicationsPager.data} status={applicationStatus} pagination={controls(applicationsPager)} onStatusChange={setApplicationStatus} onSelect={item => void openApplication(item)} busyAction={busyAction} onReview={(item, action) => void reviewApplication(item, action)} busyId={busyId}/>}
            {page === 'coaches' && <><CoachesView lang={lang} rows={coachesPager.data?.content ?? []} loading={coachesPager.loading && !coachesPager.data} hasData={!!coachesPager.data} pagination={controls(coachesPager)} onSelect={item => void openCoach(item)} busyId={busyId} busyAction={busyAction} onReview={(item, action) => void reviewCoach(item, action)}/></>}
            {page === 'files' && <><FilesView lang={lang} rows={filesPager.data?.content ?? []} loading={filesPager.loading && !filesPager.data} hasData={!!filesPager.data} pagination={controls(filesPager)} onDownload={download}/></>}
            {page === 'notifications' && <NotificationsView lang={lang} rows={notifications} loading={loading} onRead={markRead} onReadAll={markAllRead}/>}
            {page === 'profile' && <ProfileView key={`${profile?.user_id ?? ''}:${profile?.updated_at ?? ''}`} lang={lang} profile={profile} loading={profileLoading} saving={profileSaving} onSave={saveOwnProfile}/>}
            {page === 'settings' && <SettingsView theme={theme} setTheme={setTheme}/>}
            <footer className="admin-vigo-footer"><span>{fa ? 'ویگو' : 'VIGO'} · {lang === 'fa' ? 'پنل مدیریت' : 'Admin workspace'}</span><span>{preview ? (lang === 'fa' ? 'داده‌های پیش‌نمایش' : 'Preview data') : (lang === 'fa' ? 'ویگو' : 'Vigo Platform')}</span></footer>
          </main>
        </section>
      </div>
      <AdminDetailsDialog user={selectedUser} application={selectedApplication} loading={detailLoading} busyId={busyId} busyAction={busyAction} onClose={() => { setSelectedUser(null); setSelectedApplication(null); setSelectedIsCoach(false); setDetailLoading(false) }} onReview={(item, action) => void (selectedIsCoach ? reviewCoach(item, action) : reviewApplication(item, action))}/>
    </div>
  )
}

function DashboardView({ lang, userName, totalUsers, pendingCount, go, pendingRows, recentUsers, onApplication }: { lang: 'fa'|'en'; userName: string; totalUsers: number; pendingCount: number; go: (p: Page) => void; pendingRows: AdminCoachApplication[]; recentUsers: AdminUser[]; onApplication: (item: AdminCoachApplication) => void }) {
  const fa = lang === 'fa'
  return <>
    <Overview role="admin" sample={{ statistics:{totalUsers,totalAthletes:recentUsers.filter(u=>u.role==='ATHLETE').length,totalCoaches:2,suspendedUsers:1,activeSubscriptions:8,activePlans:4,newUsersLast7Days:3},actionRequired:{pendingCoachApplications:pendingCount,pendingCoachProfiles:1} }}>
      {({statistics:s,actionRequired:a}) => <Brief title={fa ? 'سلام، ' + userName : 'Welcome, ' + userName}
        subtitle={fa ? 'درخواست‌های عضویت و تغییرات پروفایل مربیان را بررسی کنید.' : 'Review applications and profile updates.'}
        focus={[fa ? 'نیاز به بررسی' : 'To review',a.pendingCoachApplications + a.pendingCoachProfiles]}
        actions={<><button onClick={() => go('applications')}>{fa ? 'درخواست مربیگری' : 'Applications'} · {a.pendingCoachApplications}</button><button onClick={() => go('coaches')}>{fa ? 'پروفایل مربیان' : 'Coach profiles'} · {a.pendingCoachProfiles}</button></>}
        metrics={[[fa?'کل کاربران':'Users',s.totalUsers],[fa?'ورزشکاران':'Athletes',s.totalAthletes],[fa?'مربیان':'Coaches',s.totalCoaches],[fa?'تعلیق‌شده':'Suspended',s.suspendedUsers],[fa?'اشتراک فعال':'Active subscriptions',s.activeSubscriptions],[fa?'پلن فعال':'Active plans',s.activePlans],[fa?'عضو جدید در ۷ روز':'New in 7 days',s.newUsersLast7Days]]}/>}
    </Overview>
    <section className="admin-dashboard-grid"><article className="admin-panel admin-recent-apps"><PanelTitle title={fa ? 'درخواست‌های اخیر مربیگری' : 'Recent coach applications'} action={<button className="admin-text-btn" onClick={() => go('applications')}>{fa ? 'مشاهده همه' : 'View all'} <Icon name="arrow" size={14}/></button>}/>{pendingRows.length ? pendingRows.map(item => <button className="admin-recent-row" key={item.coach_id} onClick={() => onApplication(item)}><span className="admin-small-avatar">{(item.display_name || 'C').slice(0,1)}</span><span className="admin-recent-copy"><b>{item.display_name}</b><small>{item.headline || item.email || (fa ? 'متقاضی مربیگری' : 'Coach applicant')}</small></span><Badge tone="warning">{fa ? 'در انتظار' : 'Pending'}</Badge><Icon name="arrow" size={15}/></button>) : <div className="admin-empty-inline">{fa ? 'درخواست در انتظاری وجود ندارد.' : 'No pending applications.'}</div>}</article><article className="admin-panel admin-quick-panel"><PanelTitle title={fa ? 'دسترسی سریع' : 'Quick actions'}/><div className="admin-quick-grid"><button onClick={() => go('users')}><span><Icon name="users"/></span><b>{fa ? 'کاربران' : 'Users'}</b><Icon name="arrow" size={14}/></button><button onClick={() => go('applications')}><span><Icon name="award"/></span><b>{fa ? 'درخواست‌ها' : 'Applications'}</b><Icon name="arrow" size={14}/></button><button onClick={() => go('files')}><span><Icon name="file"/></span><b>{fa ? 'فایل‌ها' : 'Files'}</b><Icon name="arrow" size={14}/></button><button onClick={() => go('notifications')}><span><Icon name="bell"/></span><b>{fa ? 'اعلان‌ها' : 'Notifications'}</b><Icon name="arrow" size={14}/></button></div></article><article className="admin-panel admin-recent-users"><PanelTitle title={fa ? 'کاربران اخیر' : 'Recent users'} action={<button className="admin-text-btn" onClick={() => go('users')}>{fa ? 'همه کاربران' : 'All users'} <Icon name="arrow" size={14}/></button>}/>{recentUsers.map(item => <div className="admin-recent-row" key={item.user_id}><span className="admin-small-avatar">{(item.display_name || item.email || 'U').slice(0,1)}</span><span className="admin-recent-copy"><b>{item.display_name || item.email}</b><small>{item.email}</small></span><Badge tone={item.status === 'ACTIVE' ? 'success' : 'danger'}>{item.status === 'ACTIVE' ? (fa ? 'فعال' : 'Active') : (fa ? 'تعلیق' : 'Suspended')}</Badge></div>)}</article></section>
  </>
}

function CoachesView({ lang, rows, loading, hasData, pagination, onSelect, onReview, busyId, busyAction }: { lang: 'fa'|'en'; rows: AdminCoachApplication[]; loading: boolean; hasData: boolean; pagination: PaginationProps; busyId: string | null; busyAction: 'approve'|'reject'|null; onSelect: (item: AdminCoachApplication) => void; onReview: (item: AdminCoachApplication, action: 'approve'|'reject') => void }) {
  const fa = lang === 'fa'
  return <section className="admin-panel admin-list-panel"><PanelTitle title={fa ? 'مربی‌های تأییدشده' : 'Approved coaches'}/><PaginatedContent page={pagination.page} pendingPage={pagination.pendingPage} hasData={hasData} table={rows.length > 0}>{loading ? <div className="admin-loading"><Spinner size="lg"/></div> : rows.length ? <div className="admin-table-wrap"><table className="admin-table vigo-admin-paged-table"><colgroup><col style={{width:'27%'}}/><col style={{width:'20%'}}/><col style={{width:'11%'}}/><col style={{width:'13%'}}/><col style={{width:'12%'}}/><col style={{width:'17%'}}/></colgroup><thead><tr>{(fa ? ['مربی', 'تخصص', 'سابقه', 'ورزشکار فعال', 'وضعیت', 'جزئیات'] : ['Coach', 'Specialties', 'Experience', 'Active athletes', 'Status', 'Details']).map(x => <th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(item => <tr key={item.coach_id}><td><b>{item.display_name}</b><small>{item.email || item.headline}</small></td><td>{item.specialties.slice(0,3).join('، ') || '—'}</td><td>{fmt(item.experience_years, lang)} {fa ? 'سال' : 'years'}</td><td>{item.active_athletes_count ?? '—'}</td><td><Badge tone={item.status === 'REJECTED' ? 'danger' : item.status === 'PENDING' ? 'warning' : 'success'}>{item.status === 'REJECTED' ? (fa ? 'ردشده' : 'Rejected') : item.status === 'PENDING' ? (fa ? 'در انتظار' : 'Pending') : (fa ? 'تأییدشده' : 'Approved')}</Badge></td><td><div className="admin-row-actions"><button className="admin-table-action" onClick={() => onSelect(item)}>{fa ? 'مشاهده' : 'View'}</button>{item.status === 'PENDING' && <><LoadingButton className="admin-table-action" disabled={busyId !== null} loading={busyId === item.coach_id && busyAction === 'approve'} onClick={() => onReview(item, 'approve')}>{fa ? 'تأیید' : 'Approve'}</LoadingButton><LoadingButton className="admin-table-action" disabled={busyId !== null} loading={busyId === item.coach_id && busyAction === 'reject'} onClick={() => onReview(item, 'reject')}>{fa ? 'رد' : 'Reject'}</LoadingButton></>}</div></td></tr>)}</tbody></table></div> : pagination.error && !hasData ? null : <div className="admin-empty-inline">{fa ? 'مربی تأییدشده‌ای یافت نشد.' : 'No approved coaches found.'}</div>}</PaginatedContent><Pagination {...pagination} className="mt-3 border-t border-border-default"/></section>
}
function FilesView({ lang, rows, loading, hasData, pagination, onDownload }: { lang: 'fa'|'en'; rows: StoredFile[]; loading: boolean; hasData: boolean; pagination: PaginationProps; onDownload: (file: StoredFile) => Promise<void> }) {
  const fa = lang === 'fa'
  return <section className="admin-panel admin-list-panel"><PanelTitle title={fa ? 'فایل‌های پلتفرم' : 'Platform files'}/><PaginatedContent page={pagination.page} pendingPage={pagination.pendingPage} hasData={hasData} table={rows.length > 0}>{loading ? <div className="admin-loading"><Spinner size="lg"/></div> : rows.length ? <div className="admin-table-wrap"><table className="admin-table vigo-admin-paged-table"><colgroup><col style={{width:'27%'}}/><col style={{width:'14%'}}/><col style={{width:'20%'}}/><col style={{width:'10%'}}/><col style={{width:'17%'}}/><col style={{width:'12%'}}/></colgroup><thead><tr>{(fa ? ['فایل', 'دسته‌بندی', 'شناسه مربی', 'نسخه', 'آخرین تغییر', 'عملیات'] : ['File', 'Category', 'Coach ID', 'Version', 'Updated', 'Actions']).map(x => <th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(file => <tr key={file.file_id}><td><b>{file.title}</b><small>{file.file_id}</small></td><td>{file.category}</td><td>{file.coach_id}</td><td>v{file.latest_version}</td><td>{dateLabel(file.updated_at, lang)}</td><td><LoadingButton className="admin-table-action" onAction={() => onDownload(file)}><Icon name="download" size={15}/>{fa ? 'دانلود' : 'Download'}</LoadingButton></td></tr>)}</tbody></table></div> : pagination.error && !hasData ? null : <div className="admin-empty-inline">{fa ? 'فایلی برای نمایش وجود ندارد.' : 'No files available.'}</div>}</PaginatedContent><Pagination {...pagination} className="mt-3 border-t border-border-default"/></section>
}
function NotificationsView({ lang, rows, loading, onRead, onReadAll }: { lang: 'fa'|'en'; rows: AthleteNotification[]; loading: boolean; onRead: (item: AthleteNotification) => Promise<void>; onReadAll: () => Promise<void> }) {
  const fa = lang === 'fa'
  return <section className="admin-panel admin-notifications"><PanelTitle title={fa ? 'مرکز اعلان‌ها' : 'Notification center'} action={<LoadingButton className="admin-primary-btn" onAction={onReadAll}><Icon name="check"/>{fa ? 'خواندن همه' : 'Mark all read'}</LoadingButton>}/>{loading ? <div className="admin-loading"><Spinner size="lg"/></div> : rows.length ? rows.map(item => <article className={'admin-notification-row ' + (!item.read_at ? 'is-unread' : '')} key={item.id}><span className="notification-icon"><Icon name="bell"/></span><div><b>{item.title}</b><p>{item.body}</p><small>{dateLabel(item.created_at, lang)}</small></div>{!item.read_at && <LoadingButton className="admin-table-action" onAction={() => onRead(item)}>{fa ? 'خواندم' : 'Mark read'}</LoadingButton>}</article>) : <div className="admin-empty-inline">{fa ? 'اعلانی وجود ندارد.' : 'No notifications yet.'}</div>}</section>
}
function ProfileView({ lang, profile, loading, saving, onSave }: { lang: 'fa'|'en'; profile: Awaited<ReturnType<typeof userService.getMe>> | null; loading: boolean; saving: boolean; onSave: (data: UpdateProfileRequest) => Promise<void> }) {
  const { t } = useTranslation()
  const fa = lang === 'fa'
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(profile?.display_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '')
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [gender, setGender] = useState(profile?.gender ?? '')
  const [errors, setErrors] = useState<{ name?: string; avatarUrl?: string; birthDate?: string }>({})
  const [formError, setFormError] = useState('')

  const genderLabel = profile?.gender === 'MALE' ? (fa ? 'مرد' : 'Male') : profile?.gender === 'FEMALE' ? (fa ? 'زن' : 'Female') : profile?.gender === 'OTHER' ? (fa ? 'سایر' : 'Other') : (fa ? 'ثبت نشده' : 'Not set')
  const roleLabel = profile?.role === 'ADMIN' ? (fa ? 'مدیر' : 'Admin') : profile?.role === 'COACH' ? (fa ? 'مربی' : 'Coach') : profile?.role === 'ATHLETE' ? (fa ? 'ورزشکار' : 'Athlete') : (profile?.role || '—')
  const statusLabel = profile?.status === 'ACTIVE' ? (fa ? 'فعال' : 'Active') : profile?.status === 'SUSPENDED' ? (fa ? 'تعلیق‌شده' : 'Suspended') : (profile?.status || '—')

  const startEditing = () => {
    setName(profile?.display_name ?? '')
    setAvatarUrl(profile?.avatar_url ?? '')
    setBirthDate(profile?.birth_date ?? '')
    setGender(profile?.gender ?? '')
    setErrors({})
    setFormError('')
    setEditing(true)
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const cleanName = name.trim()
    const cleanAvatar = avatarUrl.trim()
    const nextErrors: { name?: string; avatarUrl?: string; birthDate?: string } = {}
    if (cleanName.length < 2 || cleanName.length > 60) nextErrors.name = fa ? 'نام باید بین ۲ تا ۶۰ کاراکتر باشد.' : 'Name must be between 2 and 60 characters.'
    if (cleanAvatar && !isHttpsUrl(cleanAvatar)) nextErrors.avatarUrl = fa ? 'آدرس تصویر باید یک نشانی معتبر HTTPS باشد.' : 'Enter a valid HTTPS image URL.'
    if (birthDate) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
      const parsed = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12) : null
      const valid = !!match && !!parsed && parsed.getFullYear() === Number(match[1]) && parsed.getMonth() === Number(match[2]) - 1 && parsed.getDate() === Number(match[3]) && parsed <= new Date()
      if (!valid) nextErrors.birthDate = fa ? 'تاریخ تولد معتبر نیست.' : 'Enter a valid date of birth.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setFormError('')
    try {
      await onSave({
        display_name: cleanName,
        avatar_url: cleanAvatar || null,
        birth_date: birthDate || null,
        gender: (gender || null) as 'MALE' | 'FEMALE' | 'OTHER' | null,
      })
      setEditing(false)
    } catch (e) {
      setFormError(getUserErrorMessage(e, t, 'errors.saveProfile'))
    }
  }

  const inputClass = 'h-11 w-full rounded-xl border border-border-default bg-surface px-3 text-sm text-fg outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20'

  return <div className="admin-profile-layout">
    <section className="admin-panel admin-profile-card">
      <div className="profile-cover"/>
      {!editing && profile?.avatar_url ? <img className="profile-big-avatar" src={profile.avatar_url} alt="" /> : <span className="profile-big-avatar">{(profile?.display_name || 'A').slice(0,1)}</span>}
      <h2>{profile?.display_name || '—'}</h2>
      <p>{profile?.email || '—'}</p>
      <Badge tone="success">{profile?.status ? statusLabel : (fa ? 'مدیر' : 'Administrator')}</Badge>
      <div className="profile-meta"><span><small>{fa ? 'نقش' : 'Role'}</small><b>{roleLabel}</b></span><span><small>{fa ? 'وضعیت' : 'Status'}</small><b>{statusLabel}</b></span></div>
      {!editing && <div className="admin-profile-actions"><button type="button" className="admin-primary-btn" onClick={startEditing}>{fa ? 'ویرایش پروفایل' : 'Edit profile'}</button></div>}
    </section>
    <section className="admin-panel admin-profile-details">
      <PanelTitle title={fa ? 'اطلاعات حساب' : 'Account information'}/>
      {loading ? <div className="admin-loading"><Spinner size="lg"/></div> : editing ? (
        <form onSubmit={submit} className="admin-profile-form" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="admin-field"><span>{fa ? 'نام نمایشی' : 'Display name'}</span><input className={inputClass} value={name} onChange={e => setName(e.target.value)} maxLength={60} aria-invalid={!!errors.name}/>{errors.name && <small className="admin-field-error" role="alert">{errors.name}</small>}</label>
            <label className="admin-field"><span>{fa ? 'آدرس تصویر پروفایل' : 'Profile image URL'}</span><input className={inputClass} dir="ltr" type="url" value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)} placeholder="https://example.com/avatar.jpg" aria-invalid={!!errors.avatarUrl}/>{errors.avatarUrl && <small className="admin-field-error" role="alert">{errors.avatarUrl}</small>}</label>
            <div className="admin-field"><span>{fa ? 'تاریخ تولد' : 'Date of birth'}</span><JalaliDatePicker value={birthDate} onChange={setBirthDate} mode="date" persian={fa} ariaLabel={fa ? 'تاریخ تولد' : 'Date of birth'} placeholder={fa ? 'انتخاب تاریخ تولد' : 'Select date of birth'} invalid={!!errors.birthDate}/>{errors.birthDate && <small className="admin-field-error" role="alert">{errors.birthDate}</small>}</div>
            <label className="admin-field"><span>{fa ? 'جنسیت' : 'Gender'}</span><select className={inputClass} value={gender} onChange={e => setGender(e.target.value as typeof gender)}><option value="">{fa ? 'ثبت نشده' : 'Not set'}</option><option value="MALE">{fa ? 'مرد' : 'Male'}</option><option value="FEMALE">{fa ? 'زن' : 'Female'}</option><option value="OTHER">{fa ? 'سایر' : 'Other'}</option></select></label>
          </div>
          <div className="admin-hint">{fa ? 'ایمیل، شماره تماس، نقش و وضعیت حساب از این بخش قابل ویرایش نیستند.' : 'Email, phone, role, and account status cannot be edited here.'}</div>
          {formError && <div className="admin-alert alert-error" role="alert">{formError}</div>}
          <div className="admin-profile-form-buttons">
            <button type="button" className="admin-secondary-btn" disabled={saving} onClick={() => { setEditing(false); setErrors({}); setFormError('') }}>{fa ? 'انصراف' : 'Cancel'}</button>
            <LoadingButton type="submit" className="admin-primary-btn" loading={saving}>{saving ? (fa ? 'در حال ذخیره...' : 'Saving...') : (fa ? 'ذخیره تغییرات' : 'Save changes')}</LoadingButton>
          </div>
        </form>
      ) : (
        <div className="admin-profile-fields">{[
          [fa?'نام نمایشی':'Display name',profile?.display_name],
          [fa?'ایمیل':'Email',profile?.email],
          [fa?'شماره تماس':'Phone',profile?.phone],
          [fa?'تاریخ تولد':'Birth date',dateLabel(profile?.birth_date,lang)],
          [fa?'جنسیت':'Gender',genderLabel],
          [fa?'نقش':'Role',roleLabel],
          [fa?'وضعیت':'Status',statusLabel],
          [fa?'تاریخ عضویت':'Joined',dateLabel(profile?.created_at,lang)],
          [fa?'آخرین به‌روزرسانی':'Last updated',dateLabel(profile?.updated_at,lang)],
          [fa?'شناسه کاربر':'User ID',profile?.user_id],
        ].map(([key,value])=><div key={String(key)}><small>{key}</small><b>{value || '—'}</b></div>)}</div>
      )}
    </section>
  </div>
}
function SettingsView({ theme, setTheme }: { theme: string; setTheme: (v: 'light'|'dark'|'system') => void }) {
  const { i18n } = useTranslation()
  const isPersian = isPersianLanguage(i18n)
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

export default AdminDashboardPage
