import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { useAuth } from '../../auth/context/auth-context'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { userService } from '../services/user.service'
import { notificationService, type AthleteNotification } from '../services/notification.service'
import { purchaseService } from '../../purchases/services/purchase.service'
import type { Subscription } from '../../purchases/types/purchase.types'
import type { UserProfile, UpdateProfileRequest } from '../types/user.types'
import AthleteOverview from '../components/AthleteOverview'
import AthleteSubscriptionFiles from '../components/AthleteSubscriptionFiles'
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
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [subscriptionPage, setSubscriptionPage] = useState(0)
  const [subscriptionPages, setSubscriptionPages] = useState(0)
  const [subscriptionLoading, setSubscriptionLoading] = useState(true)
  const [subscriptionError, setSubscriptionError] = useState('')
  const [totalSubscriptions, setTotalSubscriptions] = useState(0)
  const [notifications, setNotifications] = useState<AthleteNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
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
      const [currentUser, notificationPage, unread] = await Promise.allSettled([
        userService.getMe(accessToken),
        notificationService.list(accessToken, 0, 20),
        notificationService.unreadCount(accessToken),
      ])

      if (currentUser.status === 'fulfilled') {
        setProfile(currentUser.value)
        updateUser(currentUser.value)
      }
      if (notificationPage.status === 'fulfilled') setNotifications(notificationPage.value.items ?? [])
      if (unread.status === 'fulfilled') setUnreadCount(unread.value)
      // A failure in notifications must not block subscription file access.
      if (currentUser.status === 'rejected') setError(getUserErrorMessage(currentUser.reason, t, 'errors.action'))
      else if (section === 'notifications' && notificationPage.status === 'rejected') setError(getUserErrorMessage(notificationPage.reason, t, 'errors.action'))
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.action'))
    } finally {
      setLoading(false)
    }
  }, [accessToken, isPersian, isPreview, t, updateUser, section])

  useEffect(() => {
    const task = Promise.resolve().then(loadDashboard)
    return () => {
      void task
    }
  }, [loadDashboard])

  const loadSubscriptions = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) return
    setSubscriptionLoading(true)
    setSubscriptionError('')
    try {
      if (isPreview) {
        const now = Date.now()
        const example: Subscription = { subscriptionId: 8401, orderId: 7301, planId: 401, coachId: 202, planTitle: isPersian ? 'برنامه استقامت و قدرت' : 'Strength & conditioning', amount: 1800000, currency: 'IRR', durationDays: 90, status: 'ACTIVE', planArchived: false, startsAt: new Date(now - 86400000).toISOString(), endsAt: new Date(now + 89 * 86400000).toISOString(), createdAt: new Date(now - 86400000).toISOString() }
        setSubscriptions([example]); setSubscriptionPages(1); setTotalSubscriptions(1)
      } else {
        const result = await purchaseService.listSubscriptions(accessToken, true, section === 'files' ? subscriptionPage : 0, 20, signal)
        if (signal?.aborted) return
        setSubscriptions(result.content)
        setSubscriptionPages(result.totalPages)
        setTotalSubscriptions(result.totalElements)
      }
    } catch (cause) {
      if (!signal?.aborted) setSubscriptionError(getUserErrorMessage(cause, t, 'errors.action'))
    } finally { if (!signal?.aborted) setSubscriptionLoading(false) }
  }, [accessToken, isPreview, isPersian, section, subscriptionPage, t])

  useEffect(() => {
    if (section !== 'overview' && section !== 'files') return
    const controller = new AbortController()
    void Promise.resolve().then(() => { if (!controller.signal.aborted) return loadSubscriptions(controller.signal) })
    return () => controller.abort()
  }, [loadSubscriptions, section])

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
          <section className="grid w-full grid-cols-1 items-stretch gap-4 md:grid-cols-2">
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
              <p className="mt-1 text-xs text-fg-muted">{translate('حالت روشن یا تیره را انتخاب کنید.', 'Choose light or dark appearance.')}</p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                {(['light', 'dark'] as const).map(mode => <button key={mode} type="button" onClick={() => setTheme(mode)} className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${theme === mode ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>{mode === 'light' ? translate('روشن', 'Light') : translate('تیره', 'Dark')}</button>)}
              </div>
            </div>
          </section>
        ) : section === 'overview' ? (
          <AthleteOverview
            profile={profile}
            subscriptions={subscriptions}
            notifications={notifications}
            unread={unreadCount}
            total={totalSubscriptions}
            subscriptionLoading={subscriptionLoading}
            subscriptionError={subscriptionError}
          />
        ) : section === 'files' ? (
          <AthleteSubscriptionFiles subscriptions={subscriptions} page={subscriptionPage} totalPages={subscriptionPages} loading={subscriptionLoading} error={subscriptionError} onPageChange={setSubscriptionPage} onRefresh={() => loadSubscriptions()} />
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
