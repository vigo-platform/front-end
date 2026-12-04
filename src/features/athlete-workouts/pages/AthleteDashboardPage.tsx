import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { userService } from '../../user/services/user.service'
import { storageService } from '../../storage/services/storage.service'
import { notificationService, type AthleteNotification } from '../services/notification.service'
import type { StoredFile } from '../../storage/types/storage.types'
import type { UserProfile } from '../../user/types/user.types'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { getUserErrorMessage } from '../../../shared/api/user-error'

function Icon({ name }: { name: 'file' | 'download' | 'user' | 'arrow' }) {
  const paths = {
    file: <><path d="M7 3.75h7l5 5V20a.75.75 0 0 1-.75.75h-11.5A.75.75 0 0 1 6 20V4.5a.75.75 0 0 1 .75-.75Z"/><path d="M14 4v5h5M9 13h6M9 16.5h6"/></>,
    download: <><path d="M12 3.75v11m0 0 4-4m-4 4-4-4"/><path d="M5 16.75v2.5c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2.5"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">{paths[name]}</svg>
}

function formatDate(value: string, language: string) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsed)
}

function Dashboard({ isPreview = false }: { isPreview?: boolean }) {
  const { t, i18n } = useTranslation()
  const isRtl = i18n.dir() === 'rtl'
  const contentDir = isRtl ? 'rtl' : 'ltr'
  const { user: authUser, accessToken, updateUser, isPreview: previewContext } = useAuth()
  const preview = Boolean(isPreview || previewContext)
  const basePath = preview ? '/_preview/athlete' : '/athlete'
  const [profile, setProfile] = useState<UserProfile | null>(authUser)
  const [files, setFiles] = useState<StoredFile[]>([])
  const [totalFiles, setTotalFiles] = useState(0)
  const [notifications, setNotifications] = useState<AthleteNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [loadingFiles, setLoadingFiles] = useState(!preview)
  const [loadingNotifications, setLoadingNotifications] = useState(!preview)
  const [errors, setErrors] = useState({ profile: '', files: '', notifications: '' })

  useEffect(() => {
    if (preview || !accessToken) return
    let active = true
    userService.getMe(accessToken).then(value => {
      if (active) { setProfile(value); updateUser(value) }
    }).catch(error => {
      if (active) setErrors(value => ({ ...value, profile: getUserErrorMessage(error, t, 'errors.loadProfile') }))
    })
    return () => { active = false }
  }, [accessToken, preview, updateUser, t])

  useEffect(() => {
    if (preview || !accessToken) { setLoadingFiles(false); return }
    let active = true
    storageService.listFiles(accessToken, { page: 0, size: 3 }).then(result => {
      if (active) { setFiles(result.content ?? []); setTotalFiles(result.total_elements ?? result.content?.length ?? 0) }
    }).catch(error => {
      if (active) setErrors(value => ({ ...value, files: getUserErrorMessage(error, t, 'storage.loadError') }))
    }).finally(() => { if (active) setLoadingFiles(false) })
    return () => { active = false }
  }, [accessToken, preview, t])

  useEffect(() => {
    if (preview || !accessToken) { setLoadingNotifications(false); return }
    let active = true
    Promise.all([notificationService.list(accessToken, 0, 3), notificationService.unreadCount(accessToken)]).then(([list, count]) => {
      if (active) { setNotifications(list.items ?? []); setUnread(count) }
    }).catch(error => {
      if (active) setErrors(value => ({ ...value, notifications: getUserErrorMessage(error, t, 'athleteDashboard.notificationsError') }))
    }).finally(() => { if (active) setLoadingNotifications(false) })
    return () => { active = false }
  }, [accessToken, preview, t])

  const displayName = profile?.display_name?.trim() || t('athleteDashboard.athlete')

  async function download(file: StoredFile) {
    if (!accessToken) return
    try {
      const blob = await storageService.downloadFile(accessToken, file.file_id)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = file.title || 'training-file'
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setErrors(value => ({ ...value, files: getUserErrorMessage(error, t, 'storage.downloadError') }))
    }
  }

  async function markRead(item: AthleteNotification) {
    if (!accessToken || item.read_at) return
    try {
      await notificationService.markRead(accessToken, item.id)
      setNotifications(value => value.map(notification => notification.id === item.id ? { ...notification, read_at: new Date().toISOString() } : notification))
      setUnread(value => Math.max(0, value - 1))
    } catch (error) {
      setErrors(value => ({ ...value, notifications: getUserErrorMessage(error, t, 'athleteDashboard.notificationsError') }))
    }
  }

  const visibleFiles = preview ? [] : files
  const visibleNotifications = preview ? [] : notifications

  return (
    <AthleteWorkspaceShell active="overview">
      <section dir="ltr" className="mb-5 flex flex-col-reverse justify-between gap-4 sm:flex-row sm:items-end">
        <Link to={basePath + '/profile'} dir={contentDir} className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-border-default px-4 text-[11px] font-semibold text-fg hover:bg-surface-muted">
          <span className="h-2 w-2 rounded-full bg-brand" />{t('athleteDashboard.accountSettings')}
        </Link>
        <div dir={contentDir} className="text-start sm:text-end">
          <p className="text-[10px] font-bold uppercase tracking-[1.4px] text-brand-hover">{t('athleteDashboard.workspace')}</p>
          <h1 className="mt-1 text-[30px] font-bold tracking-tight sm:text-[36px]">{t('athleteDashboard.title')}</h1>
          <p className="mt-1 text-xs text-fg-secondary">{t('athleteDashboard.subtitle')}</p>
        </div>
      </section>

      <div dir="ltr" className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:gap-4">
        {/* Recent files: left column on desktop */}
        <section dir={contentDir} className="order-4 min-w-0 md:order-4 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:order-none">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">{t('athleteDashboard.recentFiles')}</h2>
            <Link to={basePath + '/files'} className="rounded-full border border-border-default px-3 py-2 text-[10px] font-semibold hover:bg-surface-muted">{t('athleteDashboard.viewAll')}</Link>
          </div>
          <div className="min-h-[220px] rounded-[20px] border border-border-default bg-surface p-3 sm:p-4">
            {errors.files && <p role="alert" className="mb-2 text-xs text-danger-fg">{errors.files}</p>}
            {loadingFiles ? <p className="py-5 text-center text-xs text-fg-muted">{t('athleteDashboard.loading')}</p> : visibleFiles.length ? visibleFiles.map(file => (
              <div key={file.file_id} className="flex items-center gap-3 border-b border-border-default py-3 last:border-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-fg-secondary"><Icon name="file"/></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold">{file.title}</p>
                  <p className="mt-1 text-[10px] text-fg-muted">PDF · {t('athleteDashboard.sample')} · {formatDate(file.created_at, i18n.language)}</p>
                </div>
                <button onClick={() => void download(file)} aria-label={t('athleteDashboard.downloadFile')} className="rounded-full p-2 text-fg-secondary hover:bg-surface-muted"><Icon name="download"/></button>
              </div>
            )) : <p className="py-7 text-center text-xs text-fg-muted">{t('athleteDashboard.noFiles')}</p>}
          </div>
        </section>

        {/* Hero: spans the two right columns */}
        <section dir={contentDir} className="training-card order-1 relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[22px] p-5 text-white sm:min-h-[320px] sm:p-7 lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:order-none">
          <div className="training-photo" aria-hidden="true" />
          <div className={isRtl ? 'ms-auto max-w-[72%] text-end sm:max-w-[58%]' : 'me-auto max-w-[72%] text-start sm:max-w-[58%]'}>
            <span className="ms-auto flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand"><Icon name="file"/></span>
            <p className="mt-4 text-[10px] font-semibold uppercase tracking-wide text-white/75">{t('athleteDashboard.personalProgram')}</p>
            <h2 className="mt-2 text-[27px] font-bold sm:text-[32px]">{t('athleteDashboard.trainingProgram')}</h2>
            <p className="mt-2 text-xs leading-6 text-white/80">{t('athleteDashboard.programDescription')}</p>
          </div>
          <div className="relative z-10 mt-6 flex flex-wrap items-center justify-start gap-2">
            <Link to={basePath + '/files'} className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-[10px] font-bold text-on-brand hover:brightness-105"><Icon name="download"/>{t('athleteDashboard.openFiles')}</Link>
            <span className="rounded-full bg-white/10 px-3 py-2 text-[10px] text-white/90">{t('athleteDashboard.programAvailability')}</span>
          </div>
        </section>

        {/* Announcements: bottom-left */}
        <section dir={contentDir} className="order-5 min-w-0 rounded-[20px] border border-border-default bg-surface p-5 lg:col-span-5 lg:col-start-8 lg:row-start-2 lg:order-none">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold">{t('athleteDashboard.notifications')}</h2>
            <Link to={basePath + '/notifications'} className="rounded-full border border-border-default px-3 py-1.5 text-[10px] font-semibold hover:bg-surface-muted">{t('athleteDashboard.viewAll')}</Link>
          </div>
          {errors.notifications && <p role="alert" className="text-xs text-danger-fg">{errors.notifications}</p>}
          {loadingNotifications ? <p className="py-5 text-center text-xs text-fg-muted">{t('athleteDashboard.loading')}</p> : visibleNotifications.length ? visibleNotifications.slice(0, 2).map(item => (
            <button key={item.id} onClick={() => void markRead(item)} className="block w-full border-b border-border-default py-3 text-start last:border-0">
              <span className="block text-xs font-bold">{item.title}</span>
              <span className="mt-1 block text-[10px] leading-5 text-fg-secondary">{item.body}</span>
              <span className="mt-1 block text-[9px] text-fg-muted">{formatDate(item.created_at, i18n.language)}</span>
            </button>
          )) : <p className="py-7 text-center text-xs text-fg-muted">{t('athleteDashboard.noNotifications')}</p>}
        </section>

        {/* Account summary: bottom-middle */}
        <article dir={contentDir} className="account-summary order-3 flex min-h-[190px] flex-col rounded-[20px] border border-transparent p-5 text-end lg:col-span-4 lg:col-start-5 lg:row-start-2 lg:order-none">
          <h2 className="text-sm font-bold">{t('athleteDashboard.accountSummary')}</h2>
          <div className="mt-5 grid grid-cols-2 divide-x divide-border-default rtl:divide-x-reverse">
            <div className="px-3 first:ps-0">
              <p className="text-2xl font-bold">{loadingFiles ? '—' : preview ? 3 : totalFiles}</p>
              <p className="mt-1 text-[10px] text-fg-secondary">{t('athleteDashboard.files')}</p>
            </div>
            <div className="px-3 last:pe-0">
              <p className="text-2xl font-bold">{preview ? 0 : unread}</p>
              <p className="mt-1 text-[10px] text-fg-secondary">{t('athleteDashboard.unread')}</p>
            </div>
          </div>
        </article>

        {/* Profile: bottom-right */}
        <article dir={contentDir} className="order-2 flex min-h-[190px] flex-col rounded-[20px] border border-border-default bg-surface p-5 text-end lg:col-span-3 lg:col-start-1 lg:row-start-2 lg:order-none">
          <h2 className="text-sm font-bold">{t('athleteDashboard.myProfile')}</h2>
          <div className="mt-3 flex items-center justify-end gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{displayName}</p>
              <p className="truncate text-[10px] text-fg-secondary">{profile?.email || '—'}</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted"><Icon name="user"/></span>
          </div>
          {errors.profile && <p role="alert" className="mt-2 text-[10px] text-danger-fg">{errors.profile}</p>}
          <Link to={basePath + '/profile'} className="mt-auto ms-auto rounded-full border border-border-default px-4 py-2 text-[10px] font-semibold hover:bg-surface-muted">{t('athleteDashboard.viewProfile')}</Link>
        </article>
      </div>
    </AthleteWorkspaceShell>
  )
}

export default Dashboard
