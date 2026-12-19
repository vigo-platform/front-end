import Skeleton from '../../../shared/components/feedback/Skeleton'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { useTranslation } from 'react-i18next'
import type { AdminCoachApplication, AdminPage, CoachApplicationStatus } from '../types/admin.types'

interface Props {
  rows: AdminCoachApplication[]
  page: AdminPage<AdminCoachApplication>
  loading: boolean
  status: CoachApplicationStatus | ''
  pageIndex: number
  onStatusChange: (value: CoachApplicationStatus | '') => void
  onPageChange: (value: number) => void
  onSelect: (application: AdminCoachApplication) => void
  onReview: (application: AdminCoachApplication, action: 'approve' | 'reject') => void
  busyId: string | null
  busyAction: 'approve' | 'reject' | null
}

function formatNumber(value: number, language: string) {
  return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(value)
}
function formatDate(value: string | undefined, language: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}
function StatusBadge({ value }: { value: string }) {
  const { t } = useTranslation()
  const tone = value === 'APPROVED'
    ? 'border-success-border bg-success-surface text-success-fg'
    : value === 'REJECTED'
      ? 'border-danger-border bg-danger-surface text-danger-fg'
      : 'border-warning-border bg-warning-surface text-warning-fg'
  return <span className={'inline-flex rounded-full border px-3 py-1 text-[9px] font-semibold ' + tone}>{t('ui.' + value)}</span>
}

function AdminApplicationsPanel({ rows, page, loading, status, pageIndex, onStatusChange, onPageChange, onSelect, onReview, busyId, busyAction }: Props) {
  const { t, i18n } = useTranslation()
  const fieldClass = 'h-10 rounded-xl border border-border-default bg-surface-subtle px-3 text-[10px] text-fg outline-none focus:border-brand'

  return (
    <section className="rounded-[24px] border border-border-default bg-surface p-4 sm:p-6">
      <div className="flex flex-col gap-4 border-b border-border-default pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[1.8px] text-fg-muted">{t('ui.Review queue')}</p>
          <h2 className="mt-1 text-xl font-bold text-fg">{t('ui.Coach applications')}</h2>
          <p className="mt-1 text-[11px] text-fg-secondary">{t('ui.Inspect applications and approve or reject pending coaches.')}</p>
        </div>
        <label className="flex items-center gap-3">
          <span className="whitespace-nowrap text-[9px] font-bold text-fg-muted">{t('ui.Application status')}</span>
          <select className={fieldClass} value={status} onChange={(event) => onStatusChange(event.target.value as CoachApplicationStatus | '')}>
            <option value="">{t('ui.All applications')}</option>
            <option value="PENDING">{t('ui.Pending')}</option>
            <option value="APPROVED">{t('ui.Approved')}</option>
            <option value="REJECTED">{t('ui.Rejected')}</option>
          </select>
        </label>
      </div>

      {loading && rows.length === 0 ? (
        <div aria-busy="true" className="grid gap-3 py-5 lg:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-44 rounded-2xl"/>)}
        </div>
      ) : rows.length ? (
        <div className="grid gap-3 py-5 lg:grid-cols-2">
          {rows.map((item) => {
            const name = item.display_name || item.email || t('ui.Coach applicant')
            const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
            const itemStatus = item.status || 'PENDING'
            return (
              <article key={item.coach_id} className="rounded-[20px] border border-border-default bg-surface-subtle p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {item.avatar_url ? <img src={item.avatar_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" /> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[11px] font-bold text-success-fg">{initials || 'V'}</span>}
                    <div className="min-w-0">
                      <h3 className="truncate text-[13px] font-bold text-fg">{name}</h3>
                      <p className="mt-1 truncate text-[10px] text-fg-muted">{item.headline || t('ui.Coach applicant')}</p>
                    </div>
                  </div>
                  <StatusBadge value={itemStatus} />
                </div>
                <p className="mt-4 line-clamp-2 min-h-10 text-[10px] leading-5 text-fg-secondary">{item.bio}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.specialties.slice(0, 4).map((specialty) => <span key={specialty} className="rounded-full bg-surface-muted px-2.5 py-1 text-[8px] font-medium text-fg-secondary">{specialty}</span>)}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-4">
                  <span className="text-[9px] text-fg-muted">{t('ui.{{count}} years experience', { count: formatNumber(item.experience_years, i18n.language) })} · {formatDate(item.created_at, i18n.language)}</span>
                  <button type="button" onClick={() => onSelect(item)} className="text-[10px] font-bold text-success-fg hover:underline">{t('ui.View application →')}</button>
                </div>
                {itemStatus === 'PENDING' && (
                  <div className="mt-4 flex gap-2">
                    <LoadingButton type="button" disabled={busyId !== null} loading={busyId === item.coach_id && busyAction === 'approve'} onClick={() => onReview(item, 'approve')} className="min-h-10 flex-1 rounded-full bg-brand px-4 text-[10px] font-bold text-on-brand disabled:opacity-50">{t('ui.Approve')}</LoadingButton>
                    <LoadingButton type="button" disabled={busyId !== null} loading={busyId === item.coach_id && busyAction === 'reject'} onClick={() => onReview(item, 'reject')} className="min-h-10 flex-1 rounded-full border border-danger-border bg-surface px-4 text-[10px] font-bold text-danger-fg disabled:opacity-50">{t('ui.Reject')}</LoadingButton>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="py-16 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-xl text-fg-muted">✓</span>
          <p className="mt-4 text-[12px] font-semibold text-fg">{t('ui.No coach applications in this queue.')}</p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-border-default pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[10px] text-fg-muted">{t('ui.{{count}} applications', { count: formatNumber(page.total_elements, i18n.language) })}</p>
        <div className="flex items-center gap-2">
          <button type="button" disabled={pageIndex <= 0 || loading} onClick={() => onPageChange(pageIndex - 1)} className="rounded-full border border-border-default px-3.5 py-2 text-[10px] text-fg-secondary disabled:opacity-35">{t('ui.Previous')}</button>
          <span className="min-w-14 text-center text-[10px] text-fg-secondary">{formatNumber(pageIndex + 1, i18n.language)} / {formatNumber(Math.max(1, page.total_pages), i18n.language)}</span>
          <button type="button" disabled={pageIndex + 1 >= page.total_pages || loading} onClick={() => onPageChange(pageIndex + 1)} className="rounded-full border border-border-default px-3.5 py-2 text-[10px] text-fg-secondary disabled:opacity-35">{t('ui.Next')}</button>
        </div>
      </div>
    </section>
  )
}

export default AdminApplicationsPanel
