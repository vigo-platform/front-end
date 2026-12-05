import { useEffect, useMemo, useState } from 'react'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { adminService } from '../services/admin.service'
import { makePreviewPage, previewAdminUsers, previewCoachApplications } from '../data/admin.mock'
import type { AdminCoachApplication, AdminPage, AdminUser, CoachApplicationStatus } from '../types/admin.types'
import type { UserRole, UserStatus } from '../../user/types/user.types'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { Avatar, EmptyState, NoticeBanner, StatTile, StatusPill } from '../../../shared/components/ui'

type Tab = 'users' | 'coaches'

function dateLabel(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}
function initials(value?: string) { return (value || 'Vigo').split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') }

function AdminDashboardPage() {
  const { accessToken, user, isPreview } = useAuth()
  const preview = Boolean(isPreview)
  const [tab, setTab] = useState<Tab>('users')
  const [previewUsers, setPreviewUsers] = useState(previewAdminUsers)
  const [previewCoaches, setPreviewCoaches] = useState(previewCoachApplications)
  const [users, setUsers] = useState<AdminPage<AdminUser>>(() => makePreviewPage([]))
  const [coaches, setCoaches] = useState<AdminPage<AdminCoachApplication>>(() => makePreviewPage([]))
  const [q, setQ] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserStatus | ''>('')
  const [coachStatus, setCoachStatus] = useState<CoachApplicationStatus | ''>('PENDING')
  const [userPage, setUserPage] = useState(0)
  const [coachPage, setCoachPage] = useState(0)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [selectedCoach, setSelectedCoach] = useState<AdminCoachApplication | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [apiPendingCount, setApiPendingCount] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const filteredPreviewUsers = useMemo(() => previewUsers.filter((item) => {
    const search = q.trim().toLowerCase()
    return (!search || item.display_name?.toLowerCase().includes(search) || item.email.toLowerCase().includes(search))
      && (!role || item.role === role) && (!status || item.status === status)
  }), [previewUsers, q, role, status])
  const filteredPreviewCoaches = previewCoaches.filter((item) => !coachStatus || item.status === coachStatus)
  const pendingCount = preview
    ? previewCoachApplications.filter((item) => item.status === 'PENDING').length
    : apiPendingCount

  useEffect(() => {
    if (preview || !accessToken) return
    let active = true
    adminService.listCoachApplications(accessToken, { page: 0, size: 1, status: 'PENDING' })
      .then((data) => { if (active) setApiPendingCount(data.total_elements) })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'Could not load pending application count.') })
    return () => { active = false }
  }, [accessToken, preview])

  useEffect(() => {
    if (preview || !accessToken || tab !== 'users') return
    let active = true
    // Deliberate: the table enters its loading state as soon as filters change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true); setError('')
    adminService.listUsers(accessToken, { page: userPage, size: 10, role, status, q })
      .then((data) => { if (active) setUsers(data) })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'Could not load users.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accessToken, preview, tab, userPage, role, status, q])

  useEffect(() => {
    if (preview || !accessToken || tab !== 'coaches') return
    let active = true
    // Deliberate: the queue enters its loading state as soon as filters change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true); setError('')
    adminService.listCoachApplications(accessToken, { page: coachPage, size: 10, status: coachStatus })
      .then((data) => { if (active) setCoaches(data) })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'Could not load applications.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accessToken, preview, tab, coachPage, coachStatus])

  async function showUser(item: AdminUser) {
    setSelectedCoach(null); setError('')
    if (preview || !accessToken) { setSelectedUser(item); return }
    try { setLoading(true); setSelectedUser(await adminService.getUser(accessToken, item.user_id)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load user details.') }
    finally { setLoading(false) }
  }
  async function showCoach(item: AdminCoachApplication) {
    setSelectedUser(null); setError('')
    if (preview || !accessToken) { setSelectedCoach(item); return }
    try { setLoading(true); setSelectedCoach(await adminService.getCoachApplication(accessToken, item.coach_id)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load application details.') }
    finally { setLoading(false) }
  }
  async function toggleUser(item: AdminUser) {
    const next: UserStatus = item.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    if (item.role === 'ADMIN' || item.user_id === user?.user_id) return
    const reason = next === 'SUSPENDED' ? window.prompt('Reason for suspension (optional):') : undefined
    if (reason === null || !window.confirm(`Change this account status to ${next}?`)) return
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = preview ? { ...item, status: next } : await adminService.setUserStatus(accessToken!, item.user_id, { status: next, ...(reason?.trim() ? { reason: reason.trim() } : {}) })
      setPreviewUsers((current) => current.map((entry) => entry.user_id === updated.user_id ? updated : entry))
      setUsers((current) => ({ ...current, content: current.content.map((entry) => entry.user_id === updated.user_id ? updated : entry) }))
      setSelectedUser(updated); setNotice(`Account status changed to ${next}.`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update account.') }
    finally { setBusy(false) }
  }
  async function reviewCoach(item: AdminCoachApplication, action: 'approve' | 'reject') {
    let reason = ''
    if (action === 'reject') {
      const answer = window.prompt('Rejection reason (5–500 characters):')
      if (answer === null) return
      reason = answer.trim()
      if (reason.length < 5 || reason.length > 500) { setError('The reason must contain 5–500 characters.'); return }
    }
    if (!window.confirm(`Are you sure you want to ${action} this application?`)) return
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = preview
        ? { ...item, status: action === 'approve' ? 'APPROVED' as const : 'REJECTED' as const, rejection_reason: action === 'reject' ? reason : null }
        : action === 'approve' ? await adminService.approveCoach(accessToken!, item.coach_id) : await adminService.rejectCoach(accessToken!, item.coach_id, reason)
      setPreviewCoaches((current) => current.map((entry) => entry.coach_id === updated.coach_id ? updated : entry))
      setCoaches((current) => ({ ...current, content: current.content.map((entry) => entry.coach_id === updated.coach_id ? updated : entry) }))
      setSelectedCoach(updated); setNotice(`Application ${action === 'approve' ? 'approved' : 'rejected'}.`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not review application.') }
    finally { setBusy(false) }
  }

  const totalUsers = preview ? previewUsers.length : users.total_elements
  const userRows = preview ? makePreviewPage(filteredPreviewUsers, userPage).content : users.content
  const coachRows = preview ? filteredPreviewCoaches : coaches.content
  const closeDetails = () => { setSelectedUser(null); setSelectedCoach(null) }

  const userPageCount = Math.max(1, preview ? Math.ceil(filteredPreviewUsers.length / 10) : users.total_pages)
  const coachPageCount = Math.max(1, coaches.total_pages)

  return (
    <AppShell title="Admin overview">
      <div className="mx-auto w-full max-w-[1320px] space-y-6">
        <PageHeader
          eyebrow="Administration"
          title={
            <>
              Good to see you, <span className="hl">{(user?.display_name || 'Admin').split(/\s+/)[0]}</span>.
            </>
          }
          description="Manage platform accounts and review coach applications."
          actions={
            <>
              <span className="chip chip-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Administrator
              </span>
              {pendingCount > 0 && (
                <span className="chip">
                  <Icon name="bell" size={12} />
                  {pendingCount} pending
                </span>
              )}
            </>
          }
        />

        <section className="grid gap-3 sm:grid-cols-3">
          <StatTile
            label="Platform users"
            value={totalUsers}
            caption="Accounts in the platform"
            icon="athlete"
            tone="accent"
          />
          <StatTile
            label="Pending applications"
            value={pendingCount}
            caption="Waiting for your review"
            icon="clock"
          />
          <StatTile
            label="Your account"
            value={<span className="text-[24px] leading-tight">{user?.status ?? 'ACTIVE'}</span>}
            caption="Administrator access"
            icon="shield"
          />
        </section>

        <section className="card overflow-hidden">
          {/* -------------------------------------------------------- Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:px-6">
            <div>
              <p className="eyebrow">Workspace</p>
              <h2 className="mt-1.5 text-[17px] font-extrabold text-ink">Platform management</h2>
            </div>
            <div className="segmented" role="tablist" aria-label="Platform management sections">
              <button
                role="tab"
                aria-selected={tab === 'users'}
                onClick={() => { setTab('users'); closeDetails(); setNotice(''); setError('') }}
              >
                Users
              </button>
              <button
                role="tab"
                aria-selected={tab === 'coaches'}
                onClick={() => { setTab('coaches'); closeDetails(); setNotice(''); setError('') }}
              >
                Coach applications
              </button>
            </div>
          </div>

          {tab === 'users' ? (
            <>
              <div className="grid gap-3 border-b border-line p-4 md:grid-cols-[minmax(220px,1fr)_180px_180px] sm:px-6">
                <label>
                  <span className="label">Search users</span>
                  <div className="relative mt-2">
                    <Icon name="search" size={15} className="pointer-events-none absolute inset-y-0 start-3 my-auto text-faint" />
                    <input
                      className="field ps-9"
                      value={q}
                      onChange={(e) => { setQ(e.target.value); setUserPage(0) }}
                      placeholder="Search by name or email"
                    />
                  </div>
                </label>
                <label>
                  <span className="label">Role</span>
                  <select className="field mt-2" value={role} onChange={(e) => { setRole(e.target.value as UserRole | ''); setUserPage(0) }}>
                    <option value="">All roles</option>
                    <option value="ATHLETE">Athlete</option>
                    <option value="COACH">Coach</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </label>
                <label>
                  <span className="label">Account status</span>
                  <select className="field mt-2" value={status} onChange={(e) => { setStatus(e.target.value as UserStatus | ''); setUserPage(0) }}>
                    <option value="">All statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </label>
              </div>

              <div className="overflow-x-auto">
                <table className="data-table min-w-[720px]">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userRows.map((item) => (
                      <tr key={item.user_id}>
                        <td>
                          <button onClick={() => void showUser(item)} className="flex items-center gap-3 text-start">
                            <span className="grid h-9 w-9 place-items-center rounded-full bg-soft-gray text-[10px] font-extrabold text-moss">
                              {initials(item.display_name || item.email)}
                            </span>
                            <span>
                              <span className="block max-w-[220px] truncate text-[12px] font-bold text-ink">
                                {item.display_name || 'Unnamed user'}
                              </span>
                              <span className="mt-0.5 block max-w-[220px] truncate text-[10px] text-faint">
                                {item.email}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="text-[10.5px] font-bold text-muted">{item.role}</td>
                        <td><StatusPill value={item.status} /></td>
                        <td className="text-[10.5px] text-muted">{dateLabel(item.created_at)}</td>
                        <td className="text-end">
                          <button
                            disabled={busy || item.role === 'ADMIN' || item.user_id === user?.user_id}
                            onClick={() => void toggleUser(item)}
                            className="btn btn-ghost btn-sm disabled:opacity-30"
                          >
                            {item.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loading && userRows.length === 0 && (
                  <div className="p-6">
                    <EmptyState icon="search" title="No users match these filters." />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3.5 sm:px-6">
                <p className="text-[10.5px] font-semibold text-faint">
                  {preview ? filteredPreviewUsers.length : users.total_elements} users found
                </p>
                <div className="flex items-center gap-2">
                  <button disabled={userPage <= 0} onClick={() => setUserPage((v) => Math.max(0, v - 1))} className="btn btn-ghost btn-sm disabled:opacity-30">
                    <Icon name="chevron-left" size={13} className="rtl:-scale-x-100" />
                    Previous
                  </button>
                  <span className="px-2 text-[10.5px] font-bold text-muted">{userPage + 1} / {userPageCount}</span>
                  <button disabled={userPage + 1 >= userPageCount} onClick={() => setUserPage((v) => v + 1)} className="btn btn-ghost btn-sm disabled:opacity-30">
                    Next
                    <Icon name="chevron-right" size={13} className="rtl:-scale-x-100" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line p-4 sm:px-6">
                <div>
                  <p className="eyebrow">Review queue</p>
                  <p className="mt-1.5 text-[11px] text-muted">
                    Inspect applications and approve or reject pending coaches.
                  </p>
                </div>
                <label className="w-full max-w-[200px]">
                  <span className="label">Application status</span>
                  <select className="field mt-2" value={coachStatus} onChange={(e) => { setCoachStatus(e.target.value as CoachApplicationStatus | ''); setCoachPage(0) }}>
                    <option value="">All applications</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 p-4 lg:grid-cols-2 sm:p-6">
                {coachRows.map((item) => (
                  <article key={item.coach_id} className="flex flex-col rounded-[16px] border border-line bg-canvas/40 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={item.display_name} size="sm" />
                        <div className="min-w-0">
                          <h3 className="truncate text-[13px] font-extrabold text-ink">{item.display_name}</h3>
                          <p className="mt-0.5 truncate text-[10.5px] text-muted">{item.headline || 'Coach applicant'}</p>
                        </div>
                      </div>
                      <StatusPill value={item.status || 'PENDING'} />
                    </div>

                    <p className="mt-3 line-clamp-2 text-[11px] leading-[1.8] text-muted">{item.bio}</p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item.specialties.map((s) => (
                        <span key={s} className="chip">{s}</span>
                      ))}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                        {item.experience_years} years · {dateLabel(item.created_at)}
                      </span>
                      <button onClick={() => void showCoach(item)} className="text-[10.5px] font-extrabold text-moss hover:underline">
                        View application →
                      </button>
                    </div>

                    {item.status === 'PENDING' && (
                      <div className="mt-3 flex gap-2">
                        <button disabled={busy} onClick={() => void reviewCoach(item, 'approve')} className="btn btn-primary btn-sm flex-1 disabled:opacity-50">
                          Approve
                        </button>
                        <button disabled={busy} onClick={() => void reviewCoach(item, 'reject')} className="btn btn-ghost btn-sm flex-1 text-danger disabled:opacity-50">
                          Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>

              {!loading && coachRows.length === 0 && (
                <div className="px-4 pb-6 sm:px-6">
                  <EmptyState icon="coach" title="No coach applications in this queue." />
                </div>
              )}

              {!preview && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3.5 sm:px-6">
                  <p className="text-[10.5px] font-semibold text-faint">{coaches.total_elements} applications</p>
                  <div className="flex items-center gap-2">
                    <button disabled={coachPage <= 0} onClick={() => setCoachPage((v) => Math.max(0, v - 1))} className="btn btn-ghost btn-sm disabled:opacity-30">
                      <Icon name="chevron-left" size={13} className="rtl:-scale-x-100" />
                      Previous
                    </button>
                    <span className="px-2 text-[10.5px] font-bold text-muted">{coachPage + 1} / {coachPageCount}</span>
                    <button disabled={coachPage + 1 >= coachPageCount} onClick={() => setCoachPage((v) => v + 1)} className="btn btn-ghost btn-sm disabled:opacity-30">
                      Next
                      <Icon name="chevron-right" size={13} className="rtl:-scale-x-100" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {(loading || error || notice) && (
            <div className="space-y-2 border-t border-line p-4 sm:px-6">
              {loading && <p className="text-[10.5px] text-muted">Loading data…</p>}
              {error && (
                <div role="alert">
                  <NoticeBanner tone="danger">{error}</NoticeBanner>
                </div>
              )}
              {notice && (
                <div role="status">
                  <NoticeBanner tone="success">{notice}</NoticeBanner>
                </div>
              )}
            </div>
          )}
        </section>

        {(selectedUser || selectedCoach) && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
            onMouseDown={(e) => { if (e.target === e.currentTarget) closeDetails() }}
          >
            <section
              role="dialog"
              aria-modal="true"
              className="max-h-[85vh] w-full max-w-[640px] overflow-y-auto rounded-[20px] border border-line bg-paper p-5 shadow-[0_40px_90px_-30px_rgba(12,17,14,0.6)] sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">{selectedUser ? 'Account details' : 'Coach application'}</p>
                  <h2 className="display mt-2 text-[24px] text-ink">
                    {selectedUser?.display_name || selectedCoach?.display_name}
                  </h2>
                </div>
                <button
                  onClick={closeDetails}
                  aria-label="Close details"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-ink hover:text-ink"
                >
                  <Icon name="close" size={15} />
                </button>
              </div>

              {selectedUser && (
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {([
                    ['Email', selectedUser.email],
                    ['Phone', selectedUser.phone || 'Not provided'],
                    ['Role', selectedUser.role],
                    ['Status', selectedUser.status],
                    ['User ID', selectedUser.user_id],
                    ['Joined', dateLabel(selectedUser.created_at)],
                  ] as const).map(([k, v]) => (
                    <div key={k} className="rounded-[12px] border border-line bg-canvas/40 p-3.5">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">{k}</p>
                      <p className="mt-1.5 break-all text-[11.5px] font-bold text-ink">{v}</p>
                    </div>
                  ))}
                </div>
              )}

              {selectedCoach && (
                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill value={selectedCoach.status || 'PENDING'} />
                    <span className="text-[10.5px] text-muted">{selectedCoach.experience_years} years experience</span>
                  </div>

                  <div className="rounded-[12px] border border-line bg-canvas/40 p-4">
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Professional headline</p>
                    <p className="mt-1.5 text-[12.5px] font-bold text-ink">{selectedCoach.headline || '—'}</p>

                    <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Biography</p>
                    <p className="mt-1.5 whitespace-pre-wrap text-[11.5px] leading-6 text-muted">{selectedCoach.bio}</p>

                    <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Specialties</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedCoach.specialties.map((s) => <span key={s} className="chip">{s}</span>)}
                    </div>

                    <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Certifications</p>
                    {(selectedCoach.certifications || []).length === 0 ? (
                      <p className="mt-1.5 text-[11px] text-faint">None listed.</p>
                    ) : (
                      (selectedCoach.certifications || []).map((c) => (
                        <p key={c.title} className="mt-1.5 text-[11px] text-muted">
                          {c.title}{c.issuer ? ' · ' + c.issuer : ''}{c.year ? ' · ' + c.year : ''}
                        </p>
                      ))
                    )}

                    {selectedCoach.rejection_reason && (
                      <p className="mt-4 rounded-[10px] border border-[#ecc9bd] bg-[#fdf0ea] p-3 text-[10.5px] text-danger">
                        Rejection reason: {selectedCoach.rejection_reason}
                      </p>
                    )}
                  </div>

                  {selectedCoach.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button disabled={busy} onClick={() => void reviewCoach(selectedCoach, 'approve')} className="btn btn-primary flex-1">
                        Approve
                      </button>
                      <button disabled={busy} onClick={() => void reviewCoach(selectedCoach, 'reject')} className="btn btn-ghost flex-1 text-danger">
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  )
}
export default AdminDashboardPage
