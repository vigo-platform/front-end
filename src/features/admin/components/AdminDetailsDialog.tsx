import { isPersianLanguage } from '../../../shared/utils/language'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { useTranslation } from 'react-i18next'
import type { AdminCoachApplication, AdminUser } from '../types/admin.types'

interface Props {
  user: AdminUser | null
  application: AdminCoachApplication | null
  loading: boolean
  busyId: string | null
  busyAction: 'approve' | 'reject' | null
  onClose: () => void
  onReview: (application: AdminCoachApplication, action: 'approve' | 'reject') => void
}

function formatDate(value: string | undefined, language: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { dateStyle: 'medium' }).format(date)
}

function AdminDetailsDialog({ user, application, loading, busyId, busyAction, onClose, onReview }: Props) {
  const { t, i18n } = useTranslation()
  if (!user && !application && !loading) return null
  const title = user?.display_name || user?.email || application?.display_name || application?.email || t('ui.Account details')

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-sidebar/55 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="admin-detail-title" className="max-h-[88vh] w-full max-w-[680px] overflow-y-auto rounded-[26px] border border-border-default bg-surface p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border-default pb-5">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[1.8px] text-fg-muted">{t(user ? 'ui.Account details' : 'ui.Coach application')}</p>
            <h2 id="admin-detail-title" className="mt-2 truncate text-xl font-bold text-fg">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-default text-fg-secondary hover:bg-surface-muted" aria-label={t('ui.Close')}>×</button>
        </div>

        {loading ? <div aria-busy="true" className="space-y-3 py-8">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-14 rounded-xl"/>)}</div> : null}

        {!loading && user && (
          <div className="grid gap-3 py-6 sm:grid-cols-2">
            {[
              [t('common.email'), user.email],
              [t('common.phoneNumber'), user.phone || t('ui.Not provided')],
              [t('ui.Role'), t('ui.' + user.role)],
              [t('ui.Status'), t('ui.' + user.status)],
              [t('ui.User ID'), user.user_id],
              [t('ui.Joined'), formatDate(user.created_at, i18n.language)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-border-default bg-surface-subtle p-4">
                <p className="text-[9px] font-bold text-fg-muted">{label}</p>
                <p className="mt-2 break-all text-[11px] font-semibold text-fg">{value}</p>
              </div>
            ))}
          </div>
        )}

        {!loading && application && (
          <div className="space-y-5 py-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-warning-surface px-3 py-1 text-[9px] font-bold text-warning-fg">{t('ui.' + (application.status || 'PENDING'))}</span>
              <span className="text-[10px] text-fg-muted">{t('ui.{{count}} years experience', { count: new Intl.NumberFormat(isPersianLanguage(i18n) ? 'fa-IR' : 'en-US').format(application.experience_years) })}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border-default bg-surface-subtle p-4"><p className="text-[9px] font-bold text-fg-muted">{t('common.emailAddress')}</p><p className="mt-2 break-all text-[11px] font-semibold text-fg">{application.email || '—'}</p></div>
              <div className="rounded-2xl border border-border-default bg-surface-subtle p-4"><p className="text-[9px] font-bold text-fg-muted">{t('common.phoneNumber')}</p><p className="mt-2 text-[11px] font-semibold text-fg">{application.phone || '—'}</p></div>
            </div>
            <div className="rounded-2xl border border-border-default bg-surface-subtle p-4">
              <p className="text-[9px] font-bold text-fg-muted">{t('ui.Professional headline')}</p>
              <p className="mt-2 text-[12px] font-semibold text-fg">{application.headline || '—'}</p>
              <p className="mt-5 text-[9px] font-bold text-fg-muted">{t('ui.Biography')}</p>
              <p className="mt-2 whitespace-pre-wrap text-[11px] leading-6 text-fg-secondary">{application.bio || '—'}</p>
              <p className="mt-5 text-[9px] font-bold text-fg-muted">{t('ui.Specialties')}</p>
              <div className="mt-2 flex flex-wrap gap-2">{application.specialties.map((item) => <span key={item} className="rounded-full bg-surface-muted px-3 py-1.5 text-[9px] text-fg-secondary">{item}</span>)}</div>
            </div>
            {(application.certificates?.length || application.certifications?.length) ? (
              <div className="rounded-2xl border border-border-default p-4">
                <p className="text-[9px] font-bold text-fg-muted">{t('ui.Certifications')}</p>
                {(application.certificates?.length ? application.certificates : application.certifications || []).map((item, index) => (
                  <div key={item.title + index} className="mt-3 rounded-xl bg-surface-subtle p-3">
                    <p className="text-[10px] font-semibold text-fg">{item.title}</p>
                    {'issuer' in item && item.issuer ? <p className="mt-1 text-[9px] text-fg-muted">{item.issuer}</p> : null}
                    {'file_id' in item && item.file_id ? <p className="mt-1 break-all text-[9px] text-fg-muted">{t('ui.File ID:')} {item.file_id}</p> : null}
                    {'fileId' in item && item.fileId ? <p className="mt-1 break-all text-[9px] text-fg-muted">{t('ui.File ID:')} {String(item.fileId)}</p> : null}
                  </div>
                ))}
              </div>
            ) : null}
            {application.experiences?.length ? (
              <div className="rounded-2xl border border-border-default p-4">
                <p className="text-[9px] font-bold text-fg-muted">{t('ui.Work experience')}</p>
                {application.experiences.map((item, index) => <div key={item.experience_id ?? index} className="mt-3 rounded-xl bg-surface-subtle p-3"><p className="text-[10px] font-semibold text-fg">{item.title}</p>{item.organization ? <p className="mt-1 text-[9px] text-fg-muted">{item.organization}</p> : null}{item.description ? <p className="mt-2 text-[10px] leading-5 text-fg-secondary">{item.description}</p> : null}</div>)}
              </div>
            ) : null}
            {application.rejection_reason ? <p className="rounded-xl bg-danger-surface p-3 text-[10px] text-danger-fg">{t('ui.Rejection reason:')} {application.rejection_reason}</p> : null}
            {application.status === 'PENDING' && (
              <div className="flex gap-2">
                <LoadingButton type="button" disabled={busyId !== null} loading={busyId === application.coach_id && busyAction === 'approve'} onClick={() => onReview(application, 'approve')} className="min-h-11 flex-1 rounded-full bg-brand text-[10px] font-bold text-on-brand disabled:opacity-50">{t('ui.Approve')}</LoadingButton>
                <LoadingButton type="button" disabled={busyId !== null} loading={busyId === application.coach_id && busyAction === 'reject'} onClick={() => onReview(application, 'reject')} className="min-h-11 flex-1 rounded-full border border-danger-border text-[10px] font-bold text-danger-fg disabled:opacity-50">{t('ui.Reject')}</LoadingButton>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminDetailsDialog
