import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { useTheme } from '../../../shared/theme/useTheme'
import { adminService } from '../services/admin.service'
import { previewAdmin, previewAdminUsers, previewCoachApplications, previewAdminFiles, previewAdminNotifications, makePreviewPage } from '../data/admin.mock'
import type { AdminCoachApplication, AdminPage, AdminUser, CoachApplicationStatus } from '../types/admin.types'
import type { Gender, UpdateProfileRequest, UserRole, UserStatus } from '../../athlete-workouts/types/user.types'
import { userService } from '../../athlete-workouts/services/user.service'
import { notificationService, type AthleteNotification } from '../../athlete-workouts/services/notification.service'
import { storageService } from '../../storage/services/storage.service'
import type { StoredFile } from '../../storage/types/storage.types'
import { getUserErrorMessage } from '../../../shared/api/user-error'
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
function Metric({ icon, label, value, note, accent = false }: { icon: IconName; label: string; value: string | number; note: string; accent?: boolean }) {
  return <article className={'vigo-metric ' + (accent ? 'metric-accent' : '')}><span className="metric-icon"><Icon name={icon} /></span><small>{label}</small><strong>{value}</strong><p>{note}</p></article>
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
  const lang = i18n.resolvedLanguage?.startsWith('fa') ? 'fa' : 'en'
  const [page, setPage] = useState<Page>('dashboard')
  const [drawer, setDrawer] = useState(false)
  const [users, setUsers] = useState<AdminPage<AdminUser>>(makePreviewPage(previewAdminUsers))
  const [coaches, setCoaches] = useState<AdminPage<AdminCoachApplication>>(makePreviewPage(previewCoachApplications.filter(x => x.status === 'APPROVED')))
  const [applications, setApplications] = useState<AdminPage<AdminCoachApplication>>(makePreviewPage(previewCoachApplications))
  const [userQuery, setUserQuery] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserStatus | ''>('')
  const [applicationStatus, setApplicationStatus] = useState<CoachApplicationStatus | ''>('PENDING')
  const [userPage, setUserPage] = useState(0)
  const [applicationPage, setApplicationPage] = useState(0)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [selectedApplication, setSelectedApplication] = useState<AdminCoachApplication | null>(null)
  const [selectedIsCoach, setSelectedIsCoach] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [totalUsers, setTotalUsers] = useState(previewAdminUsers.length)
  const [pendingCount, setPendingCount] = useState(previewCoachApplications.filter(x => x.status === 'PENDING').length)
  const [notifications, setNotifications] = useState<AthleteNotification[]>(preview ? previewAdminNotifications : [])
  const [files, setFiles] = useState<StoredFile[]>(preview ? previewAdminFiles : [])
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof userService.getMe>> | null>(preview ? previewAdmin : null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const changePage = (next: Page) => { setPage(next); setDrawer(false); document.querySelector('.admin-vigo-content')?.scrollTo({ top: 0, behavior: 'smooth' }) }
  useEffect(() => {
    if (preview || !accessToken) return

    let alive = true
    const loadSummary = async () => {
      try {
        const [u, a] = await Promise.all([
          adminService.listUsers(accessToken, { page: 0, size: 1 }),
          adminService.listCoachApplications(accessToken, { page: 0, size: 1, status: 'PENDING' }),
        ])
        if (!alive) return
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
    if (page === 'users') {
      setLoading(true)
      adminService.listUsers(accessToken, { page: userPage, size: 10, role, status, q: userQuery })
        .then(result => { if (alive) setUsers(result) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadUsers')) })
        .finally(() => { if (alive) setLoading(false) })
    } else if (page === 'applications') {
      setLoading(true)
      adminService.listCoachApplications(accessToken, { page: applicationPage, size: 10, status: applicationStatus })
        .then(result => { if (alive) setApplications(result) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadApplications')) })
        .finally(() => { if (alive) setLoading(false) })
    } else if (page === 'coaches') {
      setLoading(true)
      adminService.listCoaches(accessToken, { page: 0, size: 20 })
        .then(result => { if (alive) setCoaches(result) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadData')) })
        .finally(() => { if (alive) setLoading(false) })
    } else if (page === 'files') {
      setLoading(true)
      storageService.listFiles(accessToken, { page: 0, size: 20 })
        .then(result => { if (alive) setFiles(result.content ?? []) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadData')) })
        .finally(() => { if (alive) setLoading(false) })
    } else if (page === 'notifications') {
      setLoading(true)
      notificationService.list(accessToken, 0, 50)
        .then(result => { if (alive) setNotifications(result.items ?? []) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadData')) })
        .finally(() => { if (alive) setLoading(false) })
    } else if (page === 'profile') {
      setLoading(true)
      userService.getMe(accessToken).then(result => { if (alive) setProfile(result) }).catch(e => { if (alive) setError(getUserErrorMessage(e, t, 'errors.loadProfile')) }).finally(() => { if (alive) setLoading(false) })
    }
    }
    void loadPage()
    return () => { alive = false }
  }, [accessToken, preview, page, userPage, role, status, userQuery, applicationPage, applicationStatus, t])

  const unread = notifications.filter(n => !n.read_at).length
  const displayUsers = preview ? makePreviewPage(previewAdminUsers.filter(item => {
    const q = userQuery.trim().toLowerCase()
    return (!q || item.email.toLowerCase().includes(q) || item.display_name?.toLowerCase().includes(q)) && (!role || item.role === role) && (!status || item.status === status)
  }), userPage, 10) : users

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
      setUsers(old => ({ ...old, content: old.content.map(x => x.user_id === updated.user_id ? updated : x) }))
      setSelectedUser(updated); setNotice(lang === 'fa' ? 'وضعیت حساب به‌روزرسانی شد.' : 'Account status updated.')
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.updateAccount')) }
    finally { setBusyId(null) }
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
    setBusyId(item.coach_id); setError('')
    try {
      const updated = preview
        ? { ...item, status: action === 'approve' ? 'APPROVED' as const : 'REJECTED' as const, rejection_reason: action === 'reject' ? reason : null }
        : action === 'approve' ? await adminService.approveCoachApplication(accessToken, item.coach_id) : await adminService.rejectCoachApplication(accessToken, item.coach_id, reason.trim())
      setApplications(old => ({ ...old, content: old.content.map(x => x.coach_id === updated.coach_id ? updated : x) }))
      setSelectedApplication(updated)
      setPendingCount(n => Math.max(0, n - (item.status === 'PENDING' ? 1 : 0)))
      setNotice(lang === 'fa' ? 'وضعیت درخواست به‌روزرسانی شد.' : 'Application reviewed successfully.')
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.reviewApplication')) }
    finally { setBusyId(null) }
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
    setBusyId(item.coach_id); setError('')
    try {
      const updated = preview ? { ...item, status: action === 'approve' ? 'APPROVED' as const : 'REJECTED' as const } : action === 'approve'
        ? await adminService.approveCoach(accessToken, item.coach_id)
        : await adminService.rejectCoach(accessToken, item.coach_id, reason.trim())
      setCoaches(old => ({ ...old, content: old.content.map(x => x.coach_id === updated.coach_id ? updated : x) }))
      setSelectedApplication(updated)
      setNotice(lang === 'fa' ? 'وضعیت مربی به‌روزرسانی شد.' : 'Coach status updated.')
    } catch (e) { setError(getUserErrorMessage(e, t, 'errors.action')) }
    finally { setBusyId(null) }
  }
  async function saveOwnProfile(data: UpdateProfileRequest) {
    if (preview) {
      if (!profile) return
      const updated = { ...profile, ...data, updated_at: new Date().toISOString() }
      setProfile(updated)
      updateUser(updated)
      setNotice(lang === 'fa' ? 'پروفایل با موفقیت به‌روزرسانی شد.' : 'Profile updated successfully.')
      return
    }
    if (!accessToken) return
    setLoading(true)
    try {
      const updated = await userService.updateMe(accessToken, data)
      setProfile(updated)
      updateUser(updated)
      setNotice(lang === 'fa' ? 'پروفایل با موفقیت به‌روزرسانی شد.' : 'Profile updated successfully.')
    } catch (e) {
      setError(getUserErrorMessage(e, t, 'errors.action'))
      throw e
    } finally {
      setLoading(false)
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
  const pendingRows = (preview ? previewCoachApplications : applications.content).filter(x => x.status === 'PENDING').slice(0, 4)
  const allUsers = preview ? previewAdminUsers : users.content
  const heading = labels[page][lang]

  return (
    <div className="admin-vigo-root" dir={lang === 'fa' ? 'rtl' : 'ltr'}>
      <div className={'admin-vigo-shell ' + (drawer ? 'drawer-visible' : '')}>
        <aside className="admin-vigo-sidebar">
          <div className="admin-vigo-brand"><span className="admin-brand-mark"><Icon name="award" size={21}/></span><span><b>VIGO</b><small>{lang === 'fa' ? 'پنل مدیریت' : 'Admin workspace'}</small></span><button className="admin-icon-btn admin-close" onClick={() => setDrawer(false)}><Icon name="close"/></button></div>
          <p className="admin-nav-caption">{lang === 'fa' ? 'فضای کار' : 'Workspace'}</p>
          <nav className="admin-vigo-nav">
            {nav.slice(0, 6).map(key => <button key={key} className={page === key ? 'active' : ''} onClick={() => changePage(key)}><Icon name={key === 'dashboard' ? 'grid' : key === 'users' ? 'users' : key === 'coaches' || key === 'applications' ? 'award' : key === 'files' ? 'file' : 'bell'}/><span>{labels[key][lang]}</span>{key === 'applications' && pendingCount > 0 ? <i>{fmt(pendingCount, lang)}</i> : key === 'notifications' && unread > 0 ? <i>{fmt(unread, lang)}</i> : null}</button>)}
          </nav>
          {preview && <nav className="admin-vigo-nav"><button onClick={() => navigate('/_preview/admin/orders')}><Icon name="file"/><span>{lang === 'fa' ? 'سفارش‌های پلتفرم' : 'Platform orders'}</span></button></nav>}
          <p className="admin-nav-caption account-caption">{lang === 'fa' ? 'حساب' : 'Account'}</p>
          <nav className="admin-vigo-nav"><button className={page === 'profile' ? 'active' : ''} onClick={() => changePage('profile')}><Icon name="user"/><span>{labels.profile[lang]}</span></button><button className={page === 'settings' ? 'active' : ''} onClick={() => changePage('settings')}><Icon name="settings"/><span>{labels.settings[lang]}</span></button></nav>
          <div className="admin-sidebar-help"><span><Icon name="bell"/></span><b>{lang === 'fa' ? 'نیاز به راهنمایی دارید؟' : 'Need some help?'}</b><p>{lang === 'fa' ? 'مرکز راهنمای ویگو در دسترس شماست.' : 'Vigo support center is here for you.'}</p><button onClick={() => changePage('settings')}>{lang === 'fa' ? 'مشاهده راهنما' : 'View help'}</button></div>
          <button className="admin-logout" onClick={() => void signOut()}><Icon name="logout"/>{lang === 'fa' ? 'خروج از حساب' : 'Sign out'}</button>
        </aside>
        {drawer && <button className="admin-drawer-backdrop" onClick={() => setDrawer(false)} aria-label="Close menu"/>}
        <section className="admin-vigo-main">
          <header className="admin-vigo-topbar">
            <button className="admin-icon-btn admin-menu" onClick={() => setDrawer(true)} aria-label="Menu"><Icon name="menu"/></button>
            <div className="admin-top-search"><Icon name="search"/><input placeholder={lang === 'fa' ? 'جست‌وجو در داشبورد...' : 'Search dashboard...'} onKeyDown={e => { if (e.key === 'Enter') { setUserQuery((e.currentTarget as HTMLInputElement).value); changePage('users') } }}/><kbd>⌘ K</kbd></div>
            <div className="admin-top-actions">
              <button className="admin-icon-btn admin-top-bell" onClick={() => changePage('notifications')} aria-label="Notifications"><Icon name="bell"/>{unread > 0 && <i>{unread}</i>}</button>
              <button className="admin-profile-chip" onClick={() => changePage('profile')}><span className="admin-avatar">{(user?.display_name || 'A').slice(0, 1)}</span><span><b>{user?.display_name || 'Administrator'}</b><small>{lang === 'fa' ? 'مدیر سیستم' : 'Administrator'}</small></span></button>
            </div>
          </header>
          <main className="admin-vigo-content">
            {page !== 'dashboard' && <div className="admin-page-heading"><div><p>{lang === 'fa' ? 'فضای مدیریت' : 'Admin workspace'}</p><h1>{heading}</h1><span>{page === 'users' ? (lang === 'fa' ? 'حساب‌های پلتفرم را جست‌وجو و مدیریت کنید.' : 'Search and manage platform accounts.') : page === 'applications' ? (lang === 'fa' ? 'درخواست‌های مربیگری را بررسی و تعیین تکلیف کنید.' : 'Review and process coach applications.') : page === 'coaches' ? (lang === 'fa' ? 'مربی‌های ثبت‌شده در پلتفرم را مدیریت کنید.' : 'Manage registered coaches on the platform.') : ''}</span></div></div>}
            {error && <div className="admin-alert alert-error" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
            {notice && <div className="admin-alert alert-success" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
            {page === 'dashboard' && <DashboardView lang={lang} userName={user?.display_name || 'Admin'} totalUsers={totalUsers} pendingCount={pendingCount} unread={unread} go={changePage} pendingRows={pendingRows} recentUsers={allUsers.slice(0, 4)} onApplication={openApplication}/>}
            {page === 'users' && <AdminUsersPanel rows={displayUsers.content} page={displayUsers} loading={loading} query={userQuery} role={role} status={status} pageIndex={userPage} onQueryChange={v => { setUserQuery(v); setUserPage(0) }} onRoleChange={v => { setRole(v); setUserPage(0) }} onStatusChange={v => { setStatus(v); setUserPage(0) }} onPageChange={setUserPage} onSelect={item => void openUser(item)} onToggleStatus={item => void changeUserStatus(item)} busyId={busyId} currentUserId={user?.user_id} totalCount={displayUsers.total_elements}/>}
            {page === 'applications' && <AdminApplicationsPanel rows={applications.content} page={applications} loading={loading} status={applicationStatus} pageIndex={applicationPage} onStatusChange={v => { setApplicationStatus(v); setApplicationPage(0) }} onPageChange={setApplicationPage} onSelect={item => void openApplication(item)} onReview={(item, action) => void reviewApplication(item, action)} busyId={busyId}/>}
            {page === 'coaches' && <CoachesView lang={lang} rows={coaches.content} loading={loading} onSelect={item => void openCoach(item)} onReview={(item, action) => void reviewCoach(item, action)}/>}
            {page === 'files' && <FilesView lang={lang} rows={files} loading={loading} onDownload={download}/>}
            {page === 'notifications' && <NotificationsView lang={lang} rows={notifications} loading={loading} onRead={markRead} onReadAll={markAllRead}/>}
            {page === 'profile' && <ProfileView lang={lang} profile={profile} loading={loading} onSave={saveOwnProfile}/>}
            {page === 'settings' && <SettingsView theme={theme} setTheme={setTheme}/>}
            <footer className="admin-vigo-footer"><span>VIGO · {lang === 'fa' ? 'پنل مدیریت' : 'Admin workspace'}</span><span>{preview ? (lang === 'fa' ? 'داده‌های پیش‌نمایش' : 'Preview data') : 'Vigo Platform'}</span></footer>
          </main>
        </section>
      </div>
      <AdminDetailsDialog user={selectedUser} application={selectedApplication} loading={detailLoading} busyId={busyId} onClose={() => { setSelectedUser(null); setSelectedApplication(null); setSelectedIsCoach(false); setDetailLoading(false) }} onReview={(item, action) => void (selectedIsCoach ? reviewCoach(item, action) : reviewApplication(item, action))}/>
    </div>
  )
}

function DashboardView({ lang, userName, totalUsers, pendingCount, unread, go, pendingRows, recentUsers, onApplication }: { lang: 'fa'|'en'; userName: string; totalUsers: number; pendingCount: number; unread: number; go: (p: Page) => void; pendingRows: AdminCoachApplication[]; recentUsers: AdminUser[]; onApplication: (item: AdminCoachApplication) => void }) {
  const fa = lang === 'fa'
  return <>
    <div className="admin-dashboard-heading"><div><p>{fa ? 'امروز چه خبر است؟' : 'YOUR PLATFORM AT A GLANCE'}</p><h1>{fa ? 'سلام ' + userName + '، آماده‌ای؟' : 'Welcome back, ' + userName}</h1><span>{fa ? 'این هم خلاصه‌ای از وضعیت کاربران و درخواست‌های پلتفرم.' : 'Here is a quick overview of users and coach applications.'}</span></div><button className="admin-primary-btn" onClick={() => go('applications')}><Icon name="check"/>{fa ? 'بررسی درخواست‌ها' : 'Review applications'}</button></div>
    <section className="admin-hero"><div className="admin-hero-copy"><Badge tone="success">{fa ? 'دسترسی مدیر فعال است' : 'Administrator access active'}</Badge><h2>{fa ? 'مدیریت هوشمند، تجربه بهتر برای همه.' : 'A better experience starts with better management.'}</h2><p>{fa ? 'کاربران را مدیریت کنید، درخواست مربی‌ها را بررسی کنید و سلامت فضای ویگو را زیر نظر داشته باشید.' : 'Manage accounts, review coach applications, and keep the Vigo workspace running smoothly.'}</p><div><button className="admin-primary-btn" onClick={() => go('users')}><Icon name="users"/>{fa ? 'مدیریت کاربران' : 'Manage users'}</button><button className="admin-hero-secondary" onClick={() => go('coaches')}>{fa ? 'مشاهده مربی‌ها' : 'View coaches'}</button></div></div><div className="admin-hero-mark"><div className="hero-ring"><Icon name="award" size={46}/></div><p>{fa ? 'فضای مدیریت ویگو' : 'VIGO ADMIN WORKSPACE'}</p><small>{fa ? 'همه چیز در یک نگاه' : 'Everything in one place'}</small></div></section>
    <section className="admin-metric-grid"><Metric icon="users" label={fa ? 'کل کاربران' : 'Platform users'} value={fmt(totalUsers, lang)} note={fa ? 'حساب‌های ثبت‌شده در پلتفرم' : 'Registered platform accounts'}/><Metric icon="clock" label={fa ? 'در انتظار بررسی' : 'Pending applications'} value={fmt(pendingCount, lang)} note={fa ? 'نیازمند اقدام مدیر' : 'Requires administrator review'} accent/><Metric icon="award" label={fa ? 'مربی‌های تأییدشده' : 'Approved coaches'} value="—" note={fa ? 'آمار مستقل در API موجود نیست' : 'No dedicated aggregate endpoint'}/><Metric icon="bell" label={fa ? 'اعلان خوانده‌نشده' : 'Unread notifications'} value={fmt(unread, lang)} note={fa ? 'در مرکز اعلان‌ها' : 'In notification center'}/></section>
    <section className="admin-dashboard-grid"><article className="admin-panel admin-recent-apps"><PanelTitle title={fa ? 'درخواست‌های اخیر مربیگری' : 'Recent coach applications'} action={<button className="admin-text-btn" onClick={() => go('applications')}>{fa ? 'مشاهده همه' : 'View all'} <Icon name="arrow" size={14}/></button>}/>{pendingRows.length ? pendingRows.map(item => <button className="admin-recent-row" key={item.coach_id} onClick={() => onApplication(item)}><span className="admin-small-avatar">{(item.display_name || 'C').slice(0,1)}</span><span className="admin-recent-copy"><b>{item.display_name}</b><small>{item.headline || item.email || (fa ? 'متقاضی مربیگری' : 'Coach applicant')}</small></span><Badge tone="warning">{fa ? 'در انتظار' : 'Pending'}</Badge><Icon name="arrow" size={15}/></button>) : <div className="admin-empty-inline">{fa ? 'درخواست در انتظاری وجود ندارد.' : 'No pending applications.'}</div>}</article><article className="admin-panel admin-quick-panel"><PanelTitle title={fa ? 'دسترسی سریع' : 'Quick actions'}/><div className="admin-quick-grid"><button onClick={() => go('users')}><span><Icon name="users"/></span><b>{fa ? 'کاربران' : 'Users'}</b><Icon name="arrow" size={14}/></button><button onClick={() => go('applications')}><span><Icon name="award"/></span><b>{fa ? 'درخواست‌ها' : 'Applications'}</b><Icon name="arrow" size={14}/></button><button onClick={() => go('files')}><span><Icon name="file"/></span><b>{fa ? 'فایل‌ها' : 'Files'}</b><Icon name="arrow" size={14}/></button><button onClick={() => go('notifications')}><span><Icon name="bell"/></span><b>{fa ? 'اعلان‌ها' : 'Notifications'}</b><Icon name="arrow" size={14}/></button></div></article><article className="admin-panel admin-recent-users"><PanelTitle title={fa ? 'کاربران اخیر' : 'Recent users'} action={<button className="admin-text-btn" onClick={() => go('users')}>{fa ? 'همه کاربران' : 'All users'} <Icon name="arrow" size={14}/></button>}/>{recentUsers.map(item => <div className="admin-recent-row" key={item.user_id}><span className="admin-small-avatar">{(item.display_name || item.email || 'U').slice(0,1)}</span><span className="admin-recent-copy"><b>{item.display_name || item.email}</b><small>{item.email}</small></span><Badge tone={item.status === 'ACTIVE' ? 'success' : 'danger'}>{item.status === 'ACTIVE' ? (fa ? 'فعال' : 'Active') : (fa ? 'تعلیق' : 'Suspended')}</Badge></div>)}</article></section>
  </>
}

function CoachesView({ lang, rows, loading, onSelect, onReview }: { lang: 'fa'|'en'; rows: AdminCoachApplication[]; loading: boolean; onSelect: (item: AdminCoachApplication) => void; onReview: (item: AdminCoachApplication, action: 'approve'|'reject') => void }) {
  const fa = lang === 'fa'
  return <section className="admin-panel admin-list-panel"><PanelTitle title={fa ? 'مربی‌های تأییدشده' : 'Approved coaches'}/>{loading ? <div className="admin-loading">{fa ? 'در حال دریافت اطلاعات…' : 'Loading…'}</div> : rows.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{(fa ? ['مربی', 'تخصص', 'سابقه', 'ورزشکار فعال', 'وضعیت', 'جزئیات'] : ['Coach', 'Specialties', 'Experience', 'Active athletes', 'Status', 'Details']).map(x => <th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(item => <tr key={item.coach_id}><td><b>{item.display_name}</b><small>{item.email || item.headline}</small></td><td>{item.specialties.slice(0,3).join('، ') || '—'}</td><td>{fmt(item.experience_years, lang)} {fa ? 'سال' : 'years'}</td><td>{item.active_athletes_count ?? '—'}</td><td><Badge tone={item.status === 'REJECTED' ? 'danger' : item.status === 'PENDING' ? 'warning' : 'success'}>{item.status === 'REJECTED' ? (fa ? 'ردشده' : 'Rejected') : item.status === 'PENDING' ? (fa ? 'در انتظار' : 'Pending') : (fa ? 'تأییدشده' : 'Approved')}</Badge></td><td><div className="admin-row-actions"><button className="admin-table-action" onClick={() => onSelect(item)}>{fa ? 'مشاهده' : 'View'}</button>{item.status === 'PENDING' && <><button className="admin-table-action" onClick={() => onReview(item, 'approve')}>{fa ? 'تأیید' : 'Approve'}</button><button className="admin-table-action" onClick={() => onReview(item, 'reject')}>{fa ? 'رد' : 'Reject'}</button></>}</div></td></tr>)}</tbody></table></div> : <div className="admin-empty-inline">{fa ? 'مربی تأییدشده‌ای یافت نشد.' : 'No approved coaches found.'}</div>}</section>
}
function FilesView({ lang, rows, loading, onDownload }: { lang: 'fa'|'en'; rows: StoredFile[]; loading: boolean; onDownload: (file: StoredFile) => void }) {
  const fa = lang === 'fa'
  return <section className="admin-panel admin-list-panel"><PanelTitle title={fa ? 'فایل‌های پلتفرم' : 'Platform files'}/>{loading ? <div className="admin-loading">Loading…</div> : rows.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{(fa ? ['فایل', 'دسته‌بندی', 'شناسه مربی', 'نسخه', 'آخرین تغییر', 'عملیات'] : ['File', 'Category', 'Coach ID', 'Version', 'Updated', 'Actions']).map(x => <th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(file => <tr key={file.file_id}><td><b>{file.title}</b><small>{file.file_id}</small></td><td>{file.category}</td><td>{file.coach_id}</td><td>v{file.latest_version}</td><td>{dateLabel(file.updated_at, lang)}</td><td><button className="admin-table-action" onClick={() => onDownload(file)}><Icon name="download" size={15}/>{fa ? 'دانلود' : 'Download'}</button></td></tr>)}</tbody></table></div> : <div className="admin-empty-inline">{fa ? 'فایلی برای نمایش وجود ندارد.' : 'No files available.'}</div>}</section>
}
function NotificationsView({ lang, rows, loading, onRead, onReadAll }: { lang: 'fa'|'en'; rows: AthleteNotification[]; loading: boolean; onRead: (item: AthleteNotification) => void; onReadAll: () => void }) {
  const fa = lang === 'fa'
  return <section className="admin-panel admin-notifications"><PanelTitle title={fa ? 'مرکز اعلان‌ها' : 'Notification center'} action={<button className="admin-primary-btn" onClick={onReadAll}><Icon name="check"/>{fa ? 'خواندن همه' : 'Mark all read'}</button>}/>{loading ? <div className="admin-loading">Loading…</div> : rows.length ? rows.map(item => <article className={'admin-notification-row ' + (!item.read_at ? 'is-unread' : '')} key={item.id}><span className="notification-icon"><Icon name="bell"/></span><div><b>{item.title}</b><p>{item.body}</p><small>{dateLabel(item.created_at, lang)}</small></div>{!item.read_at && <button className="admin-table-action" onClick={() => onRead(item)}>{fa ? 'خواندم' : 'Mark read'}</button>}</article>) : <div className="admin-empty-inline">{fa ? 'اعلانی وجود ندارد.' : 'No notifications yet.'}</div>}</section>
}
function ProfileView({ lang, profile, loading, onSave }: { lang: 'fa'|'en'; profile: Awaited<ReturnType<typeof userService.getMe>> | null; loading: boolean; onSave: (data: UpdateProfileRequest) => Promise<void> }) {
  const fa = lang === 'fa'
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '')
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [gender, setGender] = useState<Gender | ''>(profile?.gender ?? '')
  useEffect(() => {
    setDisplayName(profile?.display_name ?? '')
    setAvatarUrl(profile?.avatar_url ?? '')
    setBirthDate(profile?.birth_date ?? '')
    setGender(profile?.gender ?? '')
  }, [profile])

  const genderLabel = profile?.gender === 'MALE' ? (fa ? 'مرد' : 'Male') : profile?.gender === 'FEMALE' ? (fa ? 'زن' : 'Female') : profile?.gender === 'OTHER' ? (fa ? 'سایر' : 'Other') : '—'
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (displayName.trim().length < 2 || displayName.trim().length > 60) return
    if (avatarUrl.trim() && !/^https:\/\//i.test(avatarUrl.trim())) return
    setSaving(true)
    try {
      await onSave({
        display_name: displayName.trim(),
        avatar_url: avatarUrl.trim() || null,
        birth_date: birthDate || null,
        gender: gender || undefined,
      })
      setEditing(false)
    } catch {
      // The parent surfaces the API error and the form stays open.
    } finally {
      setSaving(false)
    }
  }

  return <div className="admin-profile-layout">
    <section className="admin-panel admin-profile-card">
      <div className="profile-cover"/>
      {profile?.avatar_url ? <img className="profile-big-avatar" src={profile.avatar_url} alt="" /> : <span className="profile-big-avatar">{(profile?.display_name || 'A').slice(0,1)}</span>}
      <h2>{profile?.display_name || '—'}</h2>
      <p>{profile?.email || '—'}</p>
      <Badge tone="success">{profile?.status || (fa ? 'مدیر' : 'Administrator')}</Badge>
      <div className="profile-meta"><span><small>{fa ? 'نقش' : 'Role'}</small><b>{profile?.role || 'ADMIN'}</b></span><span><small>{fa ? 'وضعیت' : 'Status'}</small><b>{profile?.status || '—'}</b></span></div>
    </section>
    <section className="admin-panel admin-profile-details">
      <PanelTitle title={fa ? 'اطلاعات حساب' : 'Account information'} action={!editing ? <button className="admin-primary-btn" type="button" onClick={() => setEditing(true)}>{fa ? 'ویرایش پروفایل' : 'Edit profile'}</button> : undefined}/>
      {loading ? <div className="admin-loading">Loading…</div> : editing ? (
        <form className="admin-profile-fields" onSubmit={submit}>
          <label><small>{fa ? 'نام نمایشی' : 'Display name'}</small><input required minLength={2} maxLength={60} value={displayName} onChange={event => setDisplayName(event.target.value)}/></label>
          <label><small>{fa ? 'آدرس تصویر پروفایل (HTTPS)' : 'Profile image URL (HTTPS)'}</small><input type="url" maxLength={500} placeholder="https://example.com/avatar.jpg" dir="ltr" value={avatarUrl} onChange={event => setAvatarUrl(event.target.value)}/></label>
          <p className="admin-hint">{fa ? 'برای حساب ادمین، API فعلی آپلود مستقیم فایل ارائه نمی‌کند؛ می‌توانید آدرس HTTPS تصویر را ثبت کنید.' : 'The admin profile API does not expose direct file upload; you can save an HTTPS image URL.'}</p>
          <label><small>{fa ? 'تاریخ تولد' : 'Birth date'}</small><input type="date" value={birthDate} onChange={event => setBirthDate(event.target.value)}/></label>
          <label><small>{fa ? 'جنسیت' : 'Gender'}</small><select value={gender} onChange={event => setGender(event.target.value as Gender | '')}><option value="">{fa ? 'ثبت نشده' : 'Not set'}</option><option value="MALE">{fa ? 'مرد' : 'Male'}</option><option value="FEMALE">{fa ? 'زن' : 'Female'}</option><option value="OTHER">{fa ? 'سایر' : 'Other'}</option></select></label>
          <div className="admin-profile-actions">
            <button type="button" className="admin-table-action" disabled={saving} onClick={() => { setEditing(false); setDisplayName(profile?.display_name ?? ''); setAvatarUrl(profile?.avatar_url ?? ''); setBirthDate(profile?.birth_date ?? ''); setGender(profile?.gender ?? '') }}>{fa ? 'انصراف' : 'Cancel'}</button>
            <button type="submit" className="admin-primary-btn" disabled={saving || !displayName.trim() || (avatarUrl.trim() !== '' && !/^https:\/\//i.test(avatarUrl.trim()))}>{saving ? (fa ? 'در حال ذخیره…' : 'Saving…') : (fa ? 'ذخیره تغییرات' : 'Save changes')}</button>
          </div>
        </form>
      ) : (
        <div className="admin-profile-fields">{[
          [fa?'نام نمایشی':'Display name',profile?.display_name],
          [fa?'ایمیل':'Email',profile?.email],
          [fa?'شماره تماس':'Phone',profile?.phone],
          [fa?'تاریخ تولد':'Birth date',dateLabel(profile?.birth_date,lang)],
          [fa?'جنسیت':'Gender',genderLabel],
          [fa?'نقش':'Role',profile?.role],
          [fa?'وضعیت':'Status',profile?.status],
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

export default AdminDashboardPage
