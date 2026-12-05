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

type Props = {
  isPreview?: boolean
}

export default function AthleteDashboardPage({ isPreview: showPreview = false }: Props) {
  const isPreview = import.meta.env.DEV && showPreview
  const { accessToken, user, updateUser, signOut } = useAuth()
  const workspaceToken = isPreview ? null : accessToken
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const isPersian = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const translate = (fa: string, en: string) => (isPersian ? fa : en)
  const location = useLocation()

  const section = location.pathname.endsWith('/files')
    ? 'files'
    : location.pathname.endsWith('/notifications')
      ? 'notifications'
      : location.pathname.endsWith('/profile')
        ? 'profile'
        : 'overview'

  const [previewProfile, setPreviewProfile] = useState<UserProfile | null>(null)
  const profile = isPreview ? previewProfile ?? user : user
  const [files, setFiles] = useState<StoredFile[]>([])
  const [notifications, setNotifications] = useState<AthleteNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [totalFiles, setTotalFiles] = useState(0)
  const [loading, setLoading] = useState(false)
  const [readingNotificationId, setReadingNotificationId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async (signal: AbortSignal) => {
    if (signal.aborted) return
    if (isPreview) {
      const now = Date.now()

      setPreviewProfile({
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
          description: '',
          latest_version: 3,
          created_at: new Date(now - 8 * 86400000).toISOString(),
          updated_at: new Date(now - 86400000).toISOString(),
        },
        {
          file_id: 'preview-2',
          coach_id: 'preview-coach',
          athlete_id: 'preview-athlete',
          title: isPersian ? 'راهنمای گرم‌کردن' : 'Warm-up guide',
          category: 'OTHER',
          description: '',
          latest_version: 1,
          created_at: new Date(now - 7 * 86400000).toISOString(),
          updated_at: new Date(now - 2 * 86400000).toISOString(),
        },
        {
          file_id: 'preview-3',
          coach_id: 'preview-coach',
          athlete_id: 'preview-athlete',
          title: isPersian ? 'چک‌لیست ریکاوری' : 'Recovery checklist',
          category: 'OTHER',
          description: '',
          latest_version: 1,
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

    if (!workspaceToken) return

    setLoading(true)
    setError('')

    try {
      const [filePage, notificationPage, unread] = await Promise.all([
        storageService.listFiles(workspaceToken, { page: 0, size: 20 }),
        notificationService.list(workspaceToken, 0, 20),
        notificationService.unreadCount(workspaceToken),
      ])

      if (signal.aborted) return
      setFiles(filePage.content ?? [])
      setTotalFiles(filePage.total_elements ?? 0)
      setNotifications(notificationPage.items ?? [])
      setUnreadCount(unread)
    } catch (requestError) {
      if (!signal.aborted) setError(getUserErrorMessage(requestError, t, 'errors.action'))
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [workspaceToken, isPersian, isPreview, t])

  useEffect(() => {
    const load = new AbortController()
    void Promise.resolve().then(() => loadDashboard(load.signal))
    return () => load.abort()
  }, [loadDashboard])

  const downloadProgram = async () => {
    if (!workspaceToken && !isPreview) {
      setError(translate('برای دریافت برنامه وارد حساب شوید.', 'Sign in to download your program.'))
      return
    }

    setError(translate(
      'برای دریافت برنامه، شناسه اشتراک باید از جریان اشتراک فعال تأمین شود.',
      'An active subscription ID is required to download the assigned program.',
    ))
  }

  const markNotificationAsRead = async (id: string) => {
    if (!workspaceToken) return
    setReadingNotificationId(id)

    try {
      await notificationService.markRead(workspaceToken, id)
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, read_at: new Date().toISOString() }
            : notification,
        ),
      )
      setUnreadCount(await notificationService.unreadCount(workspaceToken))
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
    if (isPreview && profile) {
      setPreviewProfile({ ...profile, ...data })
      return
    }
    if (!workspaceToken) return
    setLoading(true)
    try {
      const updatedProfile = await userService.updateMe(workspaceToken, data)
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
                    : translate('پروفایل', 'Profile')}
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
          <AthleteFilesPanel files={files} token={workspaceToken} onError={setError} />
        ) : section === 'notifications' ? (
          <AthleteNotificationsPanel
            items={notifications}
            token={workspaceToken}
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
