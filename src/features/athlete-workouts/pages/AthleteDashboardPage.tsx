import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { useAuth } from '../../auth/context/auth-context'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { userService } from '../services/user.service'
import { notificationService, type AthleteNotification } from '../services/notification.service'
import { storageService } from '../../storage/services/storage.service'
import type { StoredFile } from '../../storage/types/storage.types'
import type { UserProfile, UpdateProfileRequest } from '../types/user.types'
import AthleteOverview from '../components/AthleteOverview'
import AthleteFilesPanel from '../components/AthleteFilesPanel'
import AthleteNotificationsPanel from '../components/AthleteNotificationsPanel'
import AthleteProfilePanel from '../components/AthleteProfilePanel'
import Spinner from '../../../shared/components/feedback/Spinner'
import { useTheme } from '../../../shared/theme/useTheme'

type Props = {
  isPreview?: boolean
}

export default function AthleteDashboardPage({ isPreview = false }: Props) {
  const { accessToken, user, updateUser, signOut } = useAuth()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const isPersian = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const translate = (fa: string, en: string) => (isPersian ? fa : en)
  const location = useLocation()

  const section = location.pathname.endsWith('/files')
    ? 'files'
    : location.pathname.endsWith('/notifications')
      ? 'notifications'
      : location.pathname.endsWith('/profile')
        ? 'profile'
        : location.pathname.endsWith('/settings')
          ? 'settings'
          : 'overview'

  const [profile, setProfile] = useState<UserProfile | null>(user)
  const [files, setFiles] = useState<StoredFile[]>([])
  const [notifications, setNotifications] = useState<AthleteNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [totalFiles, setTotalFiles] = useState(0)
  const [loading, setLoading] = useState(false)
  const [readingNotificationId, setReadingNotificationId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    if (isPreview) {
      const now = Date.now()

      setProfile({
        user_id: 'preview-athlete',
        email: 'niloufar@example.com',
        display_name: isPersian ? 'نیلوفر رضایی' : 'Niloufar Rezaei',
        phone: '+98 912 000 0000',
        avatar_url: null,
        birth_date: '1998-06-18',
        gender: 'FEMALE',
        role: 'ATHLETE',
        status: 'ACTIVE',
        created_at: new Date(now - 45 * 86400000).toISOString(),
        updated_at: new Date(now - 2 * 86400000).toISOString(),
      })

      setFiles([
        {
          file_id: 'preview-1',
          coach_id: 'preview-coach',
          athlete_id: 'preview-athlete',
          title: isPersian ? 'برنامه استقامت · هفته چهارم' : 'Endurance plan · Week 4',
          category: 'WORKOUT',
          description: isPersian ? 'برنامه تمرینی به‌روزشده برای هفته چهارم.' : 'Updated training plan for week four.',
          latest_version: 3,
          content_type: 'application/pdf',
          size_bytes: 524288,
          created_at: new Date(now - 8 * 86400000).toISOString(),
          updated_at: new Date(now - 86400000).toISOString(),
        },
        {
          file_id: 'preview-2',
          coach_id: 'preview-coach',
          athlete_id: 'preview-athlete',
          title: isPersian ? 'راهنمای گرم‌کردن' : 'Warm-up guide',
          category: 'OTHER',
          description: isPersian ? 'راهنمای آماده‌سازی بدن پیش از تمرین.' : 'A guide to preparing before training.',
          latest_version: 1,
          content_type: 'application/pdf',
          size_bytes: 184320,
          created_at: new Date(now - 7 * 86400000).toISOString(),
          updated_at: new Date(now - 2 * 86400000).toISOString(),
        },
        {
          file_id: 'preview-3',
          coach_id: 'preview-coach',
          athlete_id: 'preview-athlete',
          title: isPersian ? 'چک‌لیست ریکاوری' : 'Recovery checklist',
          category: 'OTHER',
          description: isPersian ? 'مراحل ریکاوری بعد از تمرین.' : 'Post-workout recovery steps.',
          latest_version: 1,
          content_type: 'application/pdf',
          size_bytes: 102400,
          created_at: new Date(now - 6 * 86400000).toISOString(),
          updated_at: new Date(now - 3 * 86400000).toISOString(),
        },
      ])
      setTotalFiles(3)

      setNotifications([
        {
          id: 'preview-note-1',
          title: isPersian ? 'برنامه جدید آماده است' : 'Your updated plan is ready',
          body: isPersian
            ? 'نسخه سوم برنامه استقامت در بخش فایل‌ها قرار گرفت.'
            : 'Revision three of your endurance plan is in My files.',
          created_at: new Date(now - 86400000).toISOString(),
          read_at: null,
        },
        {
          id: 'preview-note-2',
          title: isPersian ? 'راهنمای ریکاوری اضافه شد' : 'Recovery guide added',
          body: isPersian
            ? 'چک‌لیست ریکاوری بعد از تمرین را مرور کنید.'
            : 'Review the checklist for post-training recovery.',
          created_at: new Date(now - 2 * 86400000).toISOString(),
          read_at: new Date(now - 86400000).toISOString(),
        },
      ])
      setUnreadCount(1)
      return
    }

    if (!accessToken) return

    setLoading(true)
    setError('')

    try {
      const [currentUser, filePage, notificationPage, unread] = await Promise.all([
        userService.getMe(accessToken),
        storageService.listFiles(accessToken, { page: 0, size: 20 }),
        notificationService.list(accessToken, 0, 20),
        notificationService.unreadCount(accessToken),
      ])

      setProfile(currentUser)
      updateUser(currentUser)
      setFiles(filePage.content ?? [])
      setTotalFiles(filePage.total_elements ?? 0)
      setNotifications(notificationPage.items ?? [])
      setUnreadCount(unread)
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.action'))
    } finally {
      setLoading(false)
    }
  }, [accessToken, isPersian, isPreview, t, updateUser])

  useEffect(() => {
    const task = Promise.resolve().then(loadDashboard)
    return () => {
      void task
    }
  }, [loadDashboard])

  const downloadProgram = async () => {
    if (!accessToken) {
      setError(translate('برای دریافت برنامه وارد حساب شوید.', 'Sign in to download your program.'))
      return
    }

    setError(translate(
      'برای دریافت برنامه، شناسه اشتراک باید از جریان اشتراک فعال تأمین شود.',
      'An active subscription ID is required to download the assigned program.',
    ))
  }

  const markNotificationAsRead = async (id: string) => {
    if (!accessToken) return

    setReadingNotificationId(id)

    try {
      if (!isPreview) await notificationService.markRead(accessToken, id)
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, read_at: new Date().toISOString() }
            : notification,
        ),
      )
      if (!isPreview) setUnreadCount(await notificationService.unreadCount(accessToken))
      else setUnreadCount(current => Math.max(0, current - 1))
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.action'))
    } finally {
      setReadingNotificationId(null)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  const saveProfile = async (data: UpdateProfileRequest) => {
    if (isPreview) {
      const updatedProfile = { ...(profile ?? user!), ...data, updated_at: new Date().toISOString() }
      setProfile(updatedProfile)
      updateUser(updatedProfile)
      return
    }
    if (!accessToken) return

    setLoading(true)

    try {
      const updatedProfile = await userService.updateMe(accessToken, data)
      setProfile(updatedProfile)
      updateUser(updatedProfile)
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.action'))
      throw requestError
    } finally {
      setLoading(false)
    }
  }

  return (
    <AthleteWorkspaceShell active={section}>
      <div className="mx-auto w-full max-w-[1536px] space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-sm font-semibold text-brand">
              {translate('فضای ورزشکار', 'ATHLETE WORKSPACE')}
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {section === 'overview'
                ? translate('داشبورد ورزشکار', 'Athlete dashboard')
                : section === 'files'
                  ? translate('فایل‌های من', 'My files')
                  : section === 'notifications'
                    ? translate('اعلان‌ها', 'Notifications')
                    : section === 'settings' ? translate('تنظیمات', 'Settings') : translate('پروفایل', 'Profile')}
            </h1>
            <p className="mt-2 text-sm text-fg-muted">
              {translate(
                'برنامه تمرینی، فایل‌ها و اعلان‌های شما در یک جا.',
                'Your training program, files, and notifications in one place.',
              )}
            </p>
          </div>
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-border-default p-3 text-sm text-danger-fg"
          >
            {error}
          </p>
        )}

        {loading && !profile && !isPreview ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" />
          </div>
        ) : section === 'settings' ? (
          <section className="grid w-full max-w-5xl grid-cols-1 items-stretch gap-4 md:grid-cols-2">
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
              <p className="mt-1 text-xs text-fg-muted">{translate('حالت روشن، تیره یا هماهنگ با سیستم را انتخاب کنید.', 'Choose light, dark, or system appearance.')}</p>
              <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
                {(['light', 'dark', 'system'] as const).map(mode => <button key={mode} type="button" onClick={() => setTheme(mode)} className={`min-h-11 w-full rounded-xl border px-2 py-2 text-sm font-semibold ${theme === mode ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>{mode === 'light' ? translate('روشن', 'Light') : mode === 'dark' ? translate('تیره', 'Dark') : translate('سیستم', 'System')}</button>)}
              </div>
            </div>
          </section>
        ) : section === 'overview' ? (
          <AthleteOverview
            profile={profile}
            files={files}
            notifications={notifications}
            unread={unreadCount}
            total={totalFiles}
            onDownload={() => void downloadProgram()}
            busy={loading}
          />
        ) : section === 'files' ? (
          <AthleteFilesPanel files={files} token={accessToken} onError={setError} />
        ) : section === 'notifications' ? (
          <AthleteNotificationsPanel
            items={notifications}
            token={accessToken}
            onRead={markNotificationAsRead}
            busyId={readingNotificationId}
          />
        ) : (
          <AthleteProfilePanel
            profile={profile}
            onSave={saveProfile}
            onLogout={handleSignOut}
            isPreview={isPreview}
            busy={loading}
          />
        )}
      </div>
    </AthleteWorkspaceShell>
  )
}
