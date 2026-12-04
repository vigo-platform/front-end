import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { notificationService, type AthleteNotification } from '../services/notification.service'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { getUserErrorMessage } from '../../../shared/api/user-error'

export default function AthleteNotificationsPage() {
  const { t, i18n } = useTranslation()
  const { accessToken } = useAuth()
  const [items, setItems] = useState<AthleteNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(Boolean(accessToken))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!accessToken) return
    let active = true
    Promise.all([
      notificationService.list(accessToken, 0, 50),
      notificationService.unreadCount(accessToken),
    ])
      .then(([page, count]) => {
        if (!active) return
        setItems(page.items ?? [])
        setUnread(count)
      })
      .catch((requestError: unknown) => {
        if (active) setError(getUserErrorMessage(requestError, t, 'athleteDashboard.notificationsError'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [accessToken, t])

  async function markRead(item: AthleteNotification) {
    if (!accessToken || item.read_at) return
    try {
      await notificationService.markRead(accessToken, item.id)
      setItems((value) => value.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n)))
      setUnread((value) => Math.max(0, value - 1))
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'athleteDashboard.notificationsError'))
    }
  }

  const format = (value: string) => {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return new Intl.DateTimeFormat(i18n.language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
  }

  return (
    <AthleteWorkspaceShell active="notifications">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="text-start">
          <p className="text-[10px] font-bold uppercase tracking-widest text-brand-hover">{t('athleteDashboard.workspace')}</p>
          <h1 className="mt-1 text-3xl font-bold">{t('athleteDashboard.notifications')}</h1>
          <p className="mt-2 text-xs text-fg-secondary">{t('athleteDashboard.notificationsSubtitle')}</p>
        </div>
        <span className="rounded-full border border-border-default px-4 py-2 text-xs">{unread} {t('athleteDashboard.unread')}</span>
      </div>
      <section className="rounded-[22px] border border-border-default bg-surface p-4 sm:p-6">
        {error && <p role="alert" className="mb-3 text-xs text-danger-fg">{error}</p>}
        {loading ? (
          <p className="py-12 text-center text-xs text-fg-muted">{t('athleteDashboard.loading')}</p>
        ) : items.length ? (
          items.map((item) => (
            <button key={item.id} onClick={() => void markRead(item)} className="flex w-full items-start gap-3 border-b border-border-default py-4 text-start last:border-0">
              <span className={'mt-1 h-2.5 w-2.5 shrink-0 rounded-full ' + (item.read_at ? 'bg-border-strong' : 'bg-brand')} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{item.title}</span>
                <span className="mt-1 block text-xs leading-6 text-fg-secondary">{item.body}</span>
                <span className="mt-2 block text-[10px] text-fg-muted">{format(item.created_at)}</span>
              </span>
            </button>
          ))
        ) : (
          <p className="py-12 text-center text-xs text-fg-muted">{t('athleteDashboard.noNotifications')}</p>
        )}
      </section>
    </AthleteWorkspaceShell>
  )
}