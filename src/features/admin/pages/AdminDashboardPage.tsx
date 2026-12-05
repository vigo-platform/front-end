import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { adminService } from '../services/admin.service'
import { makePreviewPage, previewAdminUsers, previewCoachApplications } from '../data/admin.mock'
import type { AdminCoachApplication, AdminPage, AdminUser, CoachApplicationStatus } from '../types/admin.types'
import type { UserRole, UserStatus } from '../../athlete-workouts/types/user.types'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import AdminUsersPanel from '../components/AdminUsersPanel'
import AdminApplicationsPanel from '../components/AdminApplicationsPanel'
import AdminDetailsDialog from '../components/AdminDetailsDialog'

type Section = 'users' | 'applications'

function formatNumber(value: number, language: string) {
  return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(value)
}

function MetricCard({ label, value, note, icon, accent = false }: { label: string; value: string | number; note: string; icon: string; accent?: boolean }) {
  return (
    <article className={'rounded-[22px] border p-5 sm:p-6 ' + (accent ? 'account-summary border-transparent' : 'border-border-default bg-surface')}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-semibold opacity-75">{label}</p>
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-current/15 text-base">{icon}</span>
      </div>
      <p className="mt-5 text-[30px] font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-[10px] opacity-70">{note}</p>
    </article>
  )
}

function AdminDashboardPage() {
  const { t, i18n } = useTranslation()
  const { accessToken, user, isPreview } = useAuth()
  const preview = Boolean(isPreview)
  const [section, setSection] = useState<Section>('users')
  const [previewUsers, setPreviewUsers] = useState(previewAdminUsers)
  const [previewApplications, setPreviewApplications] = useState(previewCoachApplications)
  const [users, setUsers] = useState<AdminPage<AdminUser>>(() => makePreviewPage([]))
  const [applications, setApplications] = useState<AdminPage<AdminCoachApplication>>(() => makePreviewPage([]))
  const [userQuery, setUserQuery] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [userStatus, setUserStatus] = useState<UserStatus | ''>('')
  const [applicationStatus, setApplicationStatus] = useState<CoachApplicationStatus | ''>('PENDING')
  const [userPage, setUserPage] = useState(0)
  const [applicationPage, setApplicationPage] = useState(0)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [selectedApplication, setSelectedApplication] = useState<AdminCoachApplication | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [totalUsers, setTotalUsers] = useState(0)
  const [pendingApplications, setPendingApplications] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const filteredPreviewUsers = useMemo(() => previewUsers.filter((item) => {
    const query = userQuery.trim().toLowerCase()
    return (!query || item.display_name?.toLowerCase().includes(query) || item.email.toLowerCase().includes(query))
      && (!role || item.role === role)
      && (!userStatus || item.status === userStatus)
  }), [previewUsers, userQuery, role, userStatus])

  const filteredPreviewApplications = useMemo(
    () => previewApplications.filter((item) => !applicationStatus || item.status === applicationStatus),
    [previewApplications, applicationStatus],
  )

  useEffect(() => {
    if (preview || !accessToken) {
      setTotalUsers(previewAdminUsers.length)
      setPendingApplications(previewCoachApplications.filter((item) => item.status === 'PENDING').length)
      return
    }
    let active = true
    Promise.all([
      adminService.listUsers(accessToken, { page: 0, size: 1 }),
      adminService.listCoachApplications(accessToken, { page: 0, size: 1, status: 'PENDING' }),
    ]).then(([userPageResult, applicationPageResult]) => {
      if (!active) return
      setTotalUsers(userPageResult.total_elements)
      setPendingApplications(applicationPageResult.total_elements)
    }).catch((reason: unknown) => {
      if (active) setError(getUserErrorMessage(reason, t, 'errors.loadApplications'))
    })
    return () => { active = false }
  }, [accessToken, preview, t])

  useEffect(() => {
    if (preview || !accessToken || section !== 'users') return
    let active = true
    setLoading(true)
    setError('')
    adminService.listUsers(accessToken, { page: userPage, size: 10, role, status: userStatus, q: userQuery })
      .then((result) => { if (active) setUsers(result) })
      .catch((reason: unknown) => { if (active) setError(getUserErrorMessage(reason, t, 'errors.loadUsers')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accessToken, preview, section, userPage, role, userStatus, userQuery, t])

  useEffect(() => {
    if (preview || !accessToken || section !== 'applications') return
    let active = true
    setLoading(true)
    setError('')
    adminService.listCoachApplications(accessToken, { page: applicationPage, size: 10, status: applicationStatus })
      .then((result) => { if (active) setApplications(result) })
      .catch((reason: unknown) => { if (active) setError(getUserErrorMessage(reason, t, 'errors.loadApplications')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accessToken, preview, section, applicationPage, applicationStatus, t])

  async function selectUser(item: AdminUser) {
    setSelectedApplication(null)
    setSelectedUser(null)
    setError('')
    if (preview || !accessToken) {
      setSelectedUser(item)
      return
    }
    setDetailLoading(true)
    try {
      setSelectedUser(await adminService.getUser(accessToken, item.user_id))
    } catch (reason) {
      setError(getUserErrorMessage(reason, t, 'errors.loadDetails'))
    } finally {
      setDetailLoading(false)
    }
  }

  async function selectApplication(item: AdminCoachApplication) {
    setSelectedUser(null)
    setSelectedApplication(null)
    setError('')
    if (preview || !accessToken) {
      setSelectedApplication(item)
      return
    }
    setDetailLoading(true)
    try {
      setSelectedApplication(await adminService.getCoachApplication(accessToken, item.coach_id))
    } catch (reason) {
      setError(getUserErrorMessage(reason, t, 'errors.loadDetails'))
    } finally {
      setDetailLoading(false)
    }
  }

  async function toggleUserStatus(item: AdminUser) {
    if (item.role === 'ADMIN' || item.user_id === user?.user_id || busyId) return
    const nextStatus: UserStatus = item.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    const reason = nextStatus === 'SUSPENDED' ? window.prompt(t('ui.Reason for suspension (optional):')) : undefined
    if (reason === null) return
    if (!window.confirm(t('ui.Change this account status to {{status}}?', { status: t('ui.' + nextStatus) }))) return

    setBusyId(item.user_id)
    setError('')
    setNotice('')
    try {
      const updated = preview
        ? { ...item, status: nextStatus }
        : await adminService.setUserStatus(accessToken!, item.user_id, { status: nextStatus, ...(reason?.trim() ? { reason: reason.trim() } : {}) })
      setPreviewUsers((current) => current.map((entry) => entry.user_id === updated.user_id ? updated : entry))
      setUsers((current) => ({ ...current, content: current.content.map((entry) => entry.user_id === updated.user_id ? updated : entry) }))
      setSelectedUser(updated)
      setNotice(t('ui.Account status changed to {{status}}.', { status: t('ui.' + nextStatus) }))
    } catch (reason) {
      setError(getUserErrorMessage(reason, t, 'errors.updateAccount'))
    } finally {
      setBusyId(null)
    }
  }

  async function reviewApplication(item: AdminCoachApplication, action: 'approve' | 'reject') {
    let reason = ''
    if (action === 'reject') {
      const answer = window.prompt(t('ui.Rejection reason (5–500 characters):'))
      if (answer === null) return
      reason = answer.trim()
      if (reason.length < 5 || reason.length > 500) {
        setError(t('ui.The reason must contain 5–500 characters.'))
        return
      }
    }
    if (!window.confirm(t('ui.Are you sure you want to {{action}} this application?', { action: t(action === 'approve' ? 'ui.Approve' : 'ui.Reject') }))) return

    setBusyId(item.coach_id)
    setError('')
    setNotice('')
    try {
      const updated = preview
        ? { ...item, status: action === 'approve' ? 'APPROVED' as const : 'REJECTED' as const, rejection_reason: action === 'reject' ? reason : null }
        : action === 'approve'
          ? await adminService.approveCoach(accessToken!, item.coach_id)
          : await adminService.rejectCoach(accessToken!, item.coach_id, reason)
      setPreviewApplications((current) => current.map((entry) => entry.coach_id === updated.coach_id ? updated : entry))
      setApplications((current) => ({ ...current, content: current.content.map((entry) => entry.coach_id === updated.coach_id ? updated : entry) }))
      setSelectedApplication(updated)
      setPendingApplications((count) => Math.max(0, count + (item.status === 'PENDING' ? -1 : 0)))
      setNotice(t('ui.Application {{action}}.', { action: t(action === 'approve' ? 'ui.Approved' : 'ui.Rejected') }))
    } catch (reason) {
      setError(getUserErrorMessage(reason, t, 'errors.reviewApplication'))
    } finally {
      setBusyId(null)
    }
  }

  const userRows = preview ? makePreviewPage(filteredPreviewUsers, userPage, 10).content : users.content
  const applicationRows = preview ? makePreviewPage(filteredPreviewApplications, applicationPage, 10).content : applications.content
  const userPageMeta = preview ? makePreviewPage(filteredPreviewUsers, userPage, 10) : users
  const applicationPageMeta = preview ? makePreviewPage(filteredPreviewApplications, applicationPage, 10) : applications
  const displayedTotalUsers = preview ? filteredPreviewUsers.length : totalUsers
  const displayedPending = preview ? previewApplications.filter((item) => item.status === 'PENDING').length : pendingApplications
  const closeDetails = () => { setSelectedUser(null); setSelectedApplication(null); setDetailLoading(false) }

  return (
    <AppShell title={t('ui.Admin overview')}>
      <div className="mx-auto w-full max-w-[1440px] space-y-6 sm:space-y-8">
        <header className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[2px] text-success-fg">{t('ui.Administration')}</p>
            <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-[-1px] text-fg sm:text-[40px]">{t('ui.Good to see you, {{name}}.', { name: (user?.display_name || 'Admin').split(/\s+/)[0] })}</h1>
            <p className="mt-2 max-w-2xl text-[11px] leading-6 text-fg-secondary">{t('ui.Manage platform accounts and review coach applications.')}</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-success-border bg-success-surface px-4 py-2.5 text-[9px] font-bold text-success-fg"><span className="h-1.5 w-1.5 rounded-full bg-brand" />{t('ui.Administrator')}</span>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard label={t('ui.Platform users')} value={formatNumber(totalUsers, i18n.language)} note={t('ui.Accounts in the platform')} icon="◎" />
          <MetricCard label={t('ui.Pending applications')} value={formatNumber(pendingApplications, i18n.language)} note={t('ui.Waiting for your review')} icon="◷" accent />
          <MetricCard label={t('ui.Your account')} value={t('ui.' + (user?.status || 'ACTIVE'))} note={t('ui.Administrator access')} icon="◇" />
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(260px,.65fr)]">
          <div className="relative overflow-hidden rounded-[26px] bg-sidebar p-6 text-sidebar-fg sm:p-8">
            <div className="pointer-events-none absolute -end-12 -top-20 h-64 w-64 rounded-full border border-sidebar-fg/10" />
            <div className="pointer-events-none absolute -end-2 -top-10 h-44 w-44 rounded-full border border-sidebar-fg/10" />
            <div className="relative">
              <span className="inline-flex rounded-full border border-sidebar-fg/20 px-3 py-1.5 text-[9px] font-semibold text-sidebar-muted">{t('ui.Platform management')}</span>
              <h2 className="mt-6 max-w-xl text-2xl font-bold leading-relaxed sm:text-3xl">{t('ui.Manage platform accounts and review coach applications.')}</h2>
              <p className="mt-3 max-w-lg text-[11px] leading-6 text-sidebar-muted">{t('ui.Inspect applications and approve or reject pending coaches.')}</p>
              <div className="mt-7 flex flex-wrap gap-2">
                <button type="button" onClick={() => { setSection('applications'); setSelectedUser(null); setSelectedApplication(null) }} className="min-h-10 rounded-full bg-brand px-5 text-[10px] font-bold text-on-brand hover:bg-brand-hover">{t('ui.Review queue')} <span aria-hidden="true">↗</span></button>
                <button type="button" onClick={() => { setSection('users'); setSelectedUser(null); setSelectedApplication(null) }} className="min-h-10 rounded-full border border-sidebar-fg/25 px-5 text-[10px] font-semibold text-sidebar-fg hover:bg-sidebar-fg/10">{t('ui.Users')}</button>
              </div>
            </div>
          </div>
          <div className="account-summary flex flex-col justify-between rounded-[26px] p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3"><p className="text-[10px] font-bold">{t('ui.Administrator access')}</p><span className="text-xl">✳</span></div>
            <div className="mt-8">
              <p className="text-[36px] font-bold tracking-tight">{formatNumber(displayedPending, i18n.language)}</p>
              <p className="mt-1 text-[11px] font-semibold">{t('ui.Pending applications')}</p>
              <p className="mt-4 text-[10px] leading-5 opacity-70">{t('ui.Waiting for your review')}</p>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[1.8px] text-fg-muted">{t('ui.Workspace')}</p>
            <h2 className="mt-1 text-lg font-bold text-fg">{t('ui.Platform management')}</h2>
          </div>
          <div className="flex rounded-full border border-border-default bg-surface p-1">
            <button type="button" onClick={() => { setSection('users'); setError(''); setNotice('') }} className={'rounded-full px-4 py-2.5 text-[10px] font-bold transition ' + (section === 'users' ? 'bg-brand text-on-brand' : 'text-fg-secondary hover:text-fg')}>{t('ui.Users')}</button>
            <button type="button" onClick={() => { setSection('applications'); setError(''); setNotice('') }} className={'rounded-full px-4 py-2.5 text-[10px] font-bold transition ' + (section === 'applications' ? 'bg-brand text-on-brand' : 'text-fg-secondary hover:text-fg')}>{t('ui.Coach applications')}</button>
          </div>
        </div>

        {section === 'users' ? (
          <AdminUsersPanel
            rows={userRows}
            page={userPageMeta}
            loading={loading}
            query={userQuery}
            role={role}
            status={userStatus}
            pageIndex={userPage}
            onQueryChange={(value) => { setUserQuery(value); setUserPage(0) }}
            onRoleChange={(value) => { setRole(value); setUserPage(0) }}
            onStatusChange={(value) => { setUserStatus(value); setUserPage(0) }}
            onPageChange={setUserPage}
            onSelect={(item) => void selectUser(item)}
            onToggleStatus={(item) => void toggleUserStatus(item)}
            busyId={busyId}
            currentUserId={user?.user_id}
            totalCount={displayedTotalUsers}
          />
        ) : (
          <AdminApplicationsPanel
            rows={applicationRows}
            page={applicationPageMeta}
            loading={loading}
            status={applicationStatus}
            pageIndex={applicationPage}
            onStatusChange={(value) => { setApplicationStatus(value); setApplicationPage(0) }}
            onPageChange={setApplicationPage}
            onSelect={(item) => void selectApplication(item)}
            onReview={(item, action) => void reviewApplication(item, action)}
            busyId={busyId}
          />
        )}

        {error ? <p role="alert" className="rounded-2xl border border-danger-border bg-danger-surface px-4 py-3 text-[10px] text-danger-fg">{error}</p> : null}
        {notice ? <p role="status" className="rounded-2xl border border-success-border bg-success-surface px-4 py-3 text-[10px] text-success-fg">{notice}</p> : null}

        <footer className="flex flex-col gap-2 border-t border-border-default pt-5 text-[9px] text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <span>VIGO · {t('ui.Administrator')}</span>
          <span>{t('ui.Preview data · Not connected to API') && preview ? t('ui.Preview data · Not connected to API') : t('ui.Platform management')}</span>
        </footer>
      </div>

      <AdminDetailsDialog
        user={selectedUser}
        application={selectedApplication}
        loading={detailLoading}
        busyId={busyId}
        onClose={closeDetails}
        onReview={(item, action) => void reviewApplication(item, action)}
      />
    </AppShell>
  )
}

export default AdminDashboardPage
