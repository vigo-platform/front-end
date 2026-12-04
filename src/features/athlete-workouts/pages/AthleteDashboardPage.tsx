import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { userService } from '../../user/services/user.service'
import { storageService } from '../../storage/services/storage.service'
import { notificationService, type AthleteNotification } from '../services/notification.service'
import type { StoredFile } from '../../storage/types/storage.types'
import type { UserProfile } from '../../user/types/user.types'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import ThemeSwitcher from '../../../shared/components/ThemeSwitcher'
import { getUserErrorMessage } from '../../../shared/api/user-error'

type DashboardIconName = 'file' | 'download' | 'bell' | 'user' | 'moon' | 'arrow' | 'activity'

function Icon({ name, className = 'h-5 w-5' }: { name: DashboardIconName; className?: string }) {
  const paths: Record<DashboardIconName, ReactNode> = {
    file: <><path d="M7 3.75h7l5 5V20a.75.75 0 0 1-.75.75h-11.5A.75.75 0 0 1 6 20V4.5a.75.75 0 0 1 .75-.75Z"/><path d="M14 4v5h5M9 13h6M9 16.5h6"/></>,
    download: <><path d="M12 3.75v11m0 0 4-4m-4 4-4-4"/><path d="M5 16.75v2.5c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2.5"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>,
    moon: <path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z"/>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    activity: <path d="M3 12h4l2.2-6 4.1 12 2.2-6H21"/>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>
}

function formatDate(value: string, language: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

function formatSize(bytes?: number) {
  if (!bytes) return 'PDF'
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function AthleteDashboardPage({ isPreview = false }: { isPreview?: boolean }) {
  const { t, i18n } = useTranslation()
  const { user: authUser, accessToken, updateUser, isPreview: previewContext } = useAuth()
  const preview = Boolean(isPreview || previewContext)
  const [profile, setProfile] = useState<UserProfile | null>(authUser)
  const [files, setFiles] = useState<StoredFile[]>([])
  const [totalFiles, setTotalFiles] = useState(0)
  const [notifications, setNotifications] = useState<AthleteNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loadingFiles, setLoadingFiles] = useState(!preview)
  const [loadingNotifications, setLoadingNotifications] = useState(!preview)
  const [profileError, setProfileError] = useState('')
  const [filesError, setFilesError] = useState('')
  const [notificationsError, setNotificationsError] = useState('')
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [downloadBusy, setDownloadBusy] = useState<string | null>(null)

  useEffect(() => {
    if (preview || !accessToken) return
    let active = true
    userService.getMe(accessToken).then((value) => {
      if (!active) return
      setProfile(value)
      updateUser(value)
    }).catch((error: unknown) => {
      if (active) setProfileError(getUserErrorMessage(error, t, 'errors.loadProfile'))
    })
    return () => { active = false }
  }, [accessToken, preview, updateUser, t])

  useEffect(() => {
    if (preview || !accessToken) {
      setLoadingFiles(false)
      return
    }
    let active = true
    storageService.listFiles(accessToken, { page: 0, size: 3 }).then((result) => {
      if (active) {
        setFiles(result.content ?? [])
        setTotalFiles(result.total_elements ?? result.content?.length ?? 0)
      }
    }).catch((error: unknown) => {
      if (active) setFilesError(getUserErrorMessage(error, t, 'storage.loadError'))
    }).finally(() => { if (active) setLoadingFiles(false) })
    return () => { active = false }
  }, [accessToken, preview, t])

  useEffect(() => {
    if (preview || !accessToken) {
      setLoadingNotifications(false)
      return
    }
    let active = true
    Promise.all([
      notificationService.list(accessToken, 0, 3),
      notificationService.unreadCount(accessToken),
    ]).then(([list, count]) => {
      if (!active) return
      setNotifications(list.items ?? [])
      setUnreadCount(count)
    }).catch((error: unknown) => {
      if (active) setNotificationsError(getUserErrorMessage(error, t, 'athleteDashboard.notificationsError'))
    }).finally(() => { if (active) setLoadingNotifications(false) })
    return () => { active = false }
  }, [accessToken, preview, t])

  const displayName = profile?.display_name?.trim() || t('athleteDashboard.athlete')
  const initials = useMemo(() => displayName.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase(), [displayName])
  const visibleFiles = preview ? [] : files
  const visibleNotifications = preview ? [] : notifications

  async function downloadFile(file: StoredFile) {
    if (!accessToken) return
    setDownloadBusy(file.file_id)
    try {
      const blob = await storageService.downloadFile(accessToken, file.file_id)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = file.title || 'training-file'
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setFilesError(getUserErrorMessage(error, t, 'storage.downloadError'))
    } finally {
      setDownloadBusy(null)
    }
  }

  async function markAsRead(notification: AthleteNotification) {
    if (!accessToken || notification.read_at) return
    try {
      await notificationService.markRead(accessToken, notification.id)
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item))
      setUnreadCount((count) => Math.max(0, count - 1))
    } catch (error) {
      setNotificationsError(getUserErrorMessage(error, t, 'athleteDashboard.notificationsError'))
    }
  }

  return (
    <main className="athlete-dashboard min-h-screen bg-page px-4 py-4 text-fg sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1440px] overflow-hidden rounded-[26px] border border-border-default bg-surface-subtle shadow-[0_24px_80px_rgba(20,30,16,0.08)]">
        <header className="relative z-20 flex min-h-[76px] flex-wrap items-center justify-between gap-4 border-b border-border-default px-5 py-4 sm:px-8">
          <Link to="/athlete" className="flex items-center gap-3 text-sm font-bold tracking-tight text-fg" aria-label="Vigo">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-on-brand"><Icon name="activity" /></span>
            <span>Vigo <span className="font-medium text-fg-secondary">/ {t('athleteDashboard.brand')}</span></span>
          </Link>
          <nav className="order-3 flex w-full items-center justify-center gap-5 overflow-x-auto text-[12px] sm:order-none sm:w-auto sm:gap-7">
            <Link to="/athlete" className="whitespace-nowrap border-b-2 border-brand py-2 font-bold text-fg">{t('athleteDashboard.overview')}</Link>
            <Link to="/athlete/files" className="whitespace-nowrap py-2 text-fg-secondary transition hover:text-fg">{t('athleteDashboard.myFiles')}</Link>
            <button type="button" onClick={() => setNotificationOpen((open) => !open)} className="relative whitespace-nowrap py-2 text-fg-secondary transition hover:text-fg">
              {t('athleteDashboard.notifications')}
              {unreadCount > 0 && <span className="ms-1 inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-on-brand">{unreadCount}</span>}
            </button>
            <Link to="/profile" className="whitespace-nowrap py-2 text-fg-secondary transition hover:text-fg">{t('athleteDashboard.profile')}</Link>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <Link to="/profile" aria-label={t('athleteDashboard.profile')} className="flex h-10 w-10 items-center justify-center rounded-full border border-border-default bg-surface text-fg transition hover:bg-surface-muted"><Icon name="user" /></Link>
          </div>
          {notificationOpen && (
            <section className="absolute end-5 top-[68px] z-30 w-[min(360px,calc(100vw-2.5rem))] rounded-2xl border border-border-default bg-surface p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">{t('athleteDashboard.notifications')}</h2><span className="text-xs text-fg-muted">{unreadCount} {t('athleteDashboard.unread')}</span></div>
              {notificationsError && <p role="alert" className="mb-2 text-xs text-danger-fg">{notificationsError}</p>}
              {loadingNotifications ? <p className="py-4 text-sm text-fg-muted">{t('athleteDashboard.loading')}</p> : visibleNotifications.length ? visibleNotifications.map((item) => (
                <button key={item.id} type="button" onClick={() => void markAsRead(item)} className="block w-full border-t border-border-default py-3 text-start first:border-0">
                  <span className="flex items-center gap-2 text-sm font-semibold"><span className={item.read_at ? 'h-1.5 w-1.5 rounded-full bg-border-strong' : 'h-1.5 w-1.5 rounded-full bg-brand-hover'} />{item.title}</span>
                  <span className="mt-1 block text-xs leading-5 text-fg-secondary">{item.body}</span>
                  <span className="mt-1 block text-[10px] text-fg-muted">{formatDate(item.created_at, i18n.language)}</span>
                </button>
              )) : <p className="py-5 text-center text-sm text-fg-muted">{t('athleteDashboard.noNotifications')}</p>}
            </section>
          )}
        </header>

        <section className="px-5 pb-5 pt-7 sm:px-8 sm:pt-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[1.7px] text-success-fg">{t('athleteDashboard.workspace')}</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-[38px]">{t('athleteDashboard.title')}</h1>
              <p className="mt-2 text-sm text-fg-secondary">{t('athleteDashboard.subtitle')}</p>
            </div>
            <Link to="/profile" className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-border-default px-4 text-xs font-semibold transition hover:bg-surface-muted">
              <span className="h-2 w-2 rounded-full bg-brand-hover" />{t('athleteDashboard.accountSettings')}
            </Link>
          </div>
        </section>

        <div className="grid gap-5 px-5 pb-7 sm:px-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.9fr)]">
          <section className="athlete-hero relative flex min-h-[330px] flex-col justify-between overflow-hidden rounded-[24px] p-6 text-white sm:min-h-[350px] sm:p-8">
            <div className="relative z-10 max-w-[420px]">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-brand"><Icon name="file" /></span>
              <p className="mt-5 text-[10px] font-bold uppercase tracking-[1.4px] text-white/75">{t('athleteDashboard.personalProgram')}</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-[38px]">{t('athleteDashboard.trainingProgram')}</h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-white/75">{t('athleteDashboard.programDescription')}</p>
            </div>
            <div className="relative z-10 mt-8 flex flex-wrap items-center gap-3">
              <Link to="/athlete/files" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-xs font-bold text-on-brand transition hover:bg-brand-hover"><Icon name="download" className="h-4 w-4" />{t('athleteDashboard.openFiles')}</Link>
              <span className="rounded-full bg-white/10 px-4 py-2.5 text-[11px] text-white/85">{t('athleteDashboard.programAvailability')}</span>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <article className="rounded-[22px] border border-border-default bg-surface p-5 sm:p-6">
              <div className="flex items-center justify-between"><h2 className="text-sm font-bold">{t('athleteDashboard.myProfile')}</h2><span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-fg-secondary"><Icon name="user" /></span></div>
              <p className="mt-4 text-lg font-bold">{displayName}</p>
              <p className="mt-1 break-all text-xs text-fg-secondary">{profile?.email || '—'}</p>
              {profileError && <p role="alert" className="mt-2 text-xs text-danger-fg">{profileError}</p>}
              <Link to="/profile" className="mt-5 inline-flex rounded-full border border-border-default px-4 py-2 text-xs font-semibold transition hover:bg-surface-muted">{t('athleteDashboard.viewProfile')} <Icon name="arrow" className="ms-2 h-4 w-4" /></Link>
            </article>
            <article className="rounded-[22px] bg-brand p-5 text-on-brand sm:p-6">
              <h2 className="text-sm font-bold">{t('athleteDashboard.accountSummary')}</h2>
              <div className="mt-5 grid grid-cols-2 divide-x divide-on-brand/20 rtl:divide-x-reverse">
                <div className="px-3 first:ps-0"><p className="text-3xl font-bold">{loadingFiles ? '—' : (preview ? '3' : totalFiles)}</p><p className="mt-1 text-xs opacity-70">{t('athleteDashboard.files')}</p></div>
                <div className="px-3 last:pe-0"><p className="text-3xl font-bold">{preview ? '0' : unreadCount}</p><p className="mt-1 text-xs opacity-70">{t('athleteDashboard.unread')}</p></div>
              </div>
            </article>
          </section>
        </div>

        <div className="grid gap-5 px-5 pb-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="rounded-[22px] border border-border-default bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3"><h2 className="text-base font-bold">{t('athleteDashboard.recentFiles')}</h2><Link to="/athlete/files" className="rounded-full border border-border-default px-3 py-2 text-[11px] font-semibold transition hover:bg-surface-muted">{t('athleteDashboard.viewAll')}</Link></div>
            {filesError && <p role="alert" className="mt-3 text-xs text-danger-fg">{filesError}</p>}
            <div className="mt-4 divide-y divide-border-default">
              {loadingFiles ? <p className="py-6 text-center text-xs text-fg-muted">{t('athleteDashboard.loading')}</p> : visibleFiles.length ? visibleFiles.map((file) => (
                <div key={file.file_id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-success-fg"><Icon name="file" /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.title}</p><p className="mt-1 text-[11px] text-fg-muted">{formatSize(file.size_bytes)} · {formatDate(file.created_at, i18n.language)}</p></div>
                  <button type="button" disabled={downloadBusy === file.file_id} onClick={() => void downloadFile(file)} aria-label={t('athleteDashboard.downloadFile')} className="rounded-full p-2 text-fg-secondary transition hover:bg-surface-muted disabled:opacity-50"><Icon name="download" className="h-4 w-4" /></button>
                </div>
              )) : <div className="py-8 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-fg-muted"><Icon name="file" /></span><p className="mt-3 text-sm font-semibold">{t('athleteDashboard.noFiles')}</p><p className="mt-1 text-xs text-fg-muted">{t('athleteDashboard.noFilesDescription')}</p></div>}
            </div>
          </section>

          <section className="rounded-[22px] border border-border-default bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3"><h2 className="text-base font-bold">{t('athleteDashboard.notifications')}</h2><span className="rounded-full bg-surface-muted px-3 py-1.5 text-[10px] font-semibold text-fg-secondary">{unreadCount} {t('athleteDashboard.unread')}</span></div>
            {notificationsError && <p role="alert" className="mt-3 text-xs text-danger-fg">{notificationsError}</p>}
            {loadingNotifications ? <p className="py-7 text-center text-xs text-fg-muted">{t('athleteDashboard.loading')}</p> : visibleNotifications.length ? <div className="mt-4 divide-y divide-border-default">{visibleNotifications.slice(0, 2).map((item) => <button key={item.id} type="button" onClick={() => void markAsRead(item)} className="block w-full py-4 text-start first:pt-0 last:pb-0"><span className="flex items-center gap-2 text-sm font-bold"><span className={item.read_at ? 'h-1.5 w-1.5 rounded-full bg-border-strong' : 'h-1.5 w-1.5 rounded-full bg-brand-hover'} />{item.title}</span><span className="mt-1 block text-xs leading-5 text-fg-secondary">{item.body}</span><span className="mt-2 block text-[10px] text-fg-muted">{formatDate(item.created_at, i18n.language)}</span></button>)}</div> : <div className="py-8 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-fg-muted"><Icon name="bell" /></span><p className="mt-3 text-sm font-semibold">{t('athleteDashboard.noNotifications')}</p><p className="mt-1 text-xs text-fg-muted">{t('athleteDashboard.allCaughtUp')}</p></div>}
          </section>
        </div>

        <footer className="flex flex-col justify-between gap-2 border-t border-border-default px-5 py-4 text-[10px] text-fg-muted sm:flex-row sm:px-8"><span>Vigo · {t('athleteDashboard.brand')}</span><span>{t('athleteDashboard.sessionNotice')}</span></footer>
      </div>
    </main>
  )
}

export default AthleteDashboardPage
