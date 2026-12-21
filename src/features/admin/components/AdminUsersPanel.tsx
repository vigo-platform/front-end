import Skeleton from '../../../shared/components/feedback/Skeleton'
import PaginatedContent from '../../../shared/pagination/PaginatedContent'
import Pagination, { type PaginationProps } from '../../../shared/pagination/Pagination'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from '../types/admin.types'
import type { UserRole, UserStatus } from '../../athlete-workouts/types/user.types'

interface Props {
  rows: AdminUser[]
  loading: boolean
  hasData: boolean
  query: string
  role: UserRole | ''
  status: UserStatus | ''
  pagination: PaginationProps
  onQueryChange: (value: string) => void
  onRoleChange: (value: UserRole | '') => void
  onStatusChange: (value: UserStatus | '') => void
  onSelect: (user: AdminUser) => void
  onToggleStatus: (user: AdminUser) => void
  busyId: string | null
  currentUserId?: string
  totalCount: number
}

function formatNumber(value: number, language: string) {
  return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(value)
}

function formatDate(value: string, language: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric',
  }).format(date)
}

function StatusBadge({ status }: { status: UserStatus }) {
  const { t } = useTranslation()
  const tone = status === 'ACTIVE'
    ? 'border-success-border bg-success-surface text-success-fg'
    : 'border-danger-border bg-danger-surface text-danger-fg'
  return <span className={'inline-flex rounded-full border px-3 py-1 text-[10px] font-semibold ' + tone}>{t('ui.' + status)}</span>
}

type FilterDropdownOption = { value: string; label: string; tone?: 'lime' | 'blue' | 'violet' | 'success' | 'danger' }
function FilterDropdown({ label, value, options, onChange }: { label: string; value: string; options: FilterDropdownOption[]; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  const selected = options.find(option => option.value === value) ?? options[0]
  return (
    <div className="relative min-w-0">
      <span className="mb-2 block text-[9px] font-bold text-fg-muted">{label}</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)} className="admin-filter-trigger">
        <span className={selected.tone ? 'admin-filter-value tone-' + selected.tone : 'admin-filter-value'}>{selected.label}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      {open && <div className="admin-filter-menu" role="listbox" aria-label={label}>
        {options.map(option => <button key={option.value || 'all'} type="button" role="option" aria-selected={value === option.value} onClick={() => { onChange(option.value); setOpen(false) }} className={'admin-filter-option ' + (value === option.value ? 'selected' : '')}>
          <span className={option.tone ? 'admin-filter-dot tone-' + option.tone : 'admin-filter-dot'} />
          {option.label}
          {value === option.value && <span className="ms-auto text-brand">✓</span>}
        </button>)}
      </div>}
    </div>
  )
}

function AdminUsersPanel({
  rows, loading, hasData, query, role, status, pagination, onQueryChange, onRoleChange,
  onStatusChange, onSelect, onToggleStatus, busyId, currentUserId, totalCount,
}: Props) {
  const { t, i18n } = useTranslation()
  const fieldClass = 'h-11 w-full rounded-xl border border-border-default bg-surface-subtle px-3.5 text-[11px] text-fg outline-none transition focus:border-brand focus:ring-2 focus:ring-focus-ring'

  return (
    <section className="overflow-hidden rounded-[24px] border border-border-default bg-surface p-4 sm:p-6">
      <div className="flex flex-col gap-4 border-b border-border-default pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[1.8px] text-fg-muted">{t('ui.Workspace')}</p>
          <h2 className="mt-1 text-xl font-bold text-fg">{t('ui.Users')}</h2>
          <p className="mt-1 text-[11px] text-fg-secondary">{t('ui.Manage platform accounts and review coach applications.')}</p>
        </div>
        <span className="w-fit rounded-full bg-surface-muted px-3 py-2 text-[10px] font-semibold text-fg-secondary">
          {formatNumber(totalCount, i18n.language)} {t('ui.users found')}
        </span>
      </div>

      <div className="grid gap-3 py-5 md:grid-cols-[minmax(220px,1fr)_170px_170px]">
        <label className="block">
          <span className="mb-2 block text-[9px] font-bold text-fg-muted">{t('ui.Search users')}</span>
          <input className={fieldClass} value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={t('ui.Search by name or email')} />
        </label>
        <FilterDropdown label={t('ui.Role')} value={role} options={[
          { value: '', label: t('ui.All roles') },
          { value: 'ATHLETE', label: t('ui.Athlete'), tone: 'lime' },
          { value: 'COACH', label: t('ui.Coach'), tone: 'blue' },
          { value: 'ADMIN', label: t('ui.Admin'), tone: 'violet' },
        ]} onChange={value => onRoleChange(value as UserRole | '')} />
        <FilterDropdown label={t('ui.Account status')} value={status} options={[
          { value: '', label: t('ui.All statuses') },
          { value: 'ACTIVE', label: t('ui.Active'), tone: 'success' },
          { value: 'SUSPENDED', label: t('ui.Suspended'), tone: 'danger' },
        ]} onChange={value => onStatusChange(value as UserStatus | '')} />
      </div>

      <PaginatedContent page={pagination.page} pendingPage={pagination.pendingPage} hasData={hasData} table>
      <div className="overflow-x-auto">
        <table className="vigo-admin-users-table w-full min-w-[690px] table-fixed border-collapse text-start">
          <colgroup><col style={{ width:'35%' }}/><col style={{ width:'13%' }}/><col style={{ width:'16%' }}/><col style={{ width:'17%' }}/><col style={{ width:'19%' }}/></colgroup>
          <thead>
            <tr className="border-y border-border-default text-[9px] font-bold text-fg-muted">
              <th scope="col" className="px-3 text-start">{t('ui.User')}</th>
              <th scope="col" className="px-3 text-start">{t('ui.Role')}</th>
              <th scope="col" className="px-3 text-start">{t('ui.Status')}</th>
              <th scope="col" className="px-3 text-start">{t('ui.Joined')}</th>
              <th scope="col" className="px-3 text-end">{t('ui.Action')}</th>
            </tr>
          </thead>
          <tbody>
            {loading && !hasData ? (
              Array.from({ length: 5 }, (_, index) => <tr key={index} aria-hidden="true" className="border-b border-border-default"><td className="px-3 py-4"><div className="flex items-center gap-3"><Skeleton className="size-10 shrink-0 rounded-full"/><div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3 w-24 max-w-full"/><Skeleton className="h-2.5 w-32 max-w-full"/></div></div></td><td className="px-3 py-4"><Skeleton className="h-3 w-16 max-w-full"/></td><td className="px-3 py-4"><Skeleton className="h-6 w-20 max-w-full rounded-full"/></td><td className="px-3 py-4"><Skeleton className="h-3 w-20 max-w-full"/></td><td className="px-3 py-4"><Skeleton className="ms-auto h-9 w-20 max-w-full rounded-xl"/></td></tr>)
            ) : rows.map((item) => {
              const name = item.display_name || item.email || t('ui.Unnamed user')
              const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
              const protectedAccount = item.role === 'ADMIN' || item.user_id === currentUserId
              return (
                <tr key={item.user_id} className="border-b border-border-default last:border-0">
                  <td className="px-3 py-4">
                    <button type="button" onClick={() => onSelect(item)} className="flex w-full min-w-0 items-center gap-3 text-start">
                      {item.avatar_url ? <img src={item.avatar_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[11px] font-bold text-success-fg">{initials || 'V'}</span>}
                      <span className="flex min-w-0 flex-1 flex-col items-start">
                        <span className="block max-w-full truncate text-[11px] font-bold text-fg">{name}</span>
                        <bdi dir="ltr" className="mt-1 block max-w-full truncate text-[10px] font-normal text-fg-muted">{item.email}</bdi>
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-4 text-[10px] font-semibold text-fg-secondary">{t('ui.' + item.role)}</td>
                  <td className="px-3 py-4"><StatusBadge status={item.status} /></td>
                  <td className="px-3 py-4 text-[10px] text-fg-secondary">{formatDate(item.created_at, i18n.language)}</td>
                  <td className="px-3 py-4 text-end">
                    <LoadingButton type="button" disabled={protectedAccount || busyId !== null} loading={busyId === item.user_id} onClick={() => onToggleStatus(item)} className="inline-flex min-h-9 items-center justify-center rounded-full border border-border-default px-3.5 text-[10px] font-semibold text-fg-secondary transition hover:border-brand hover:text-fg disabled:cursor-not-allowed disabled:opacity-35">
                      {item.status === 'ACTIVE' ? t('ui.Suspend') : t('ui.Activate')}
                    </LoadingButton>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!loading && !pagination.error && rows.length === 0 && <div className="px-3 py-12 text-center text-[11px] text-fg-muted">{t('ui.No users match these filters.')}</div>}
      </div>
      </PaginatedContent>

      <Pagination {...pagination} className="border-t border-border-default"/>

    </section>
  )
}

export default AdminUsersPanel
