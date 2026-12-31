import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import type { TFunction } from 'i18next'
import { usePaginatedQuery } from '../../../shared/pagination/usePaginatedQuery'
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { useAuth } from '../../auth/context/auth-context'
import AccountSecuritySettings from '../../auth/components/AccountSecuritySettings'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { userService } from '../services/user.service'
import { useNotifications } from '../../notifications/notification-context'
import { NotificationCenter } from '../../notifications/components/NotificationCenter'
import { purchaseService } from '../../purchases/services/purchase.service'
import { previewSubscriptions } from '../../purchases/utils/preview-subscriptions'
import type { UserProfile, UpdateProfileRequest } from '../types/user.types'
import AthleteOverview from '../components/AthleteOverview'
import AthleteSubscriptionFiles from '../components/AthleteSubscriptionFiles'
import AthleteProfilePanel from '../components/AthleteProfilePanel'
import Spinner from '../../../shared/components/feedback/Spinner'
import { useTheme } from '../../../shared/theme/useTheme'

type Props = {
  isPreview?: boolean
}

function makePreviewProfile(t: TFunction): UserProfile {
  const now = Date.now()
  return {
    user_id: 'preview-athlete',
    email: 'niloufar@example.com',
    display_name: t('athleteDashboard.previewName'),
    phone: '+98 912 000 0000',
    avatar_url: null,
    birth_date: '1998-06-18',
    gender: 'FEMALE',
    role: 'ATHLETE',
    status: 'ACTIVE',
    created_at: new Date(now - 45 * 86400000).toISOString(),
    updated_at: new Date(now - 2 * 86400000).toISOString(),
  }
}

export default function AthleteDashboardPage({ isPreview = false }: Props) {
  const { accessToken, user, updateUser } = useAuth()
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const location = useLocation()

  const pathname = location.pathname.replace(/\/+$/, '')
  const section = pathname.endsWith('/files')
    ? 'files'
    : pathname.endsWith('/notifications')
      ? 'notifications'
      : pathname.endsWith('/profile')
        ? 'profile'
        : pathname.endsWith('/settings')
          ? 'settings'
          : 'overview'

  const [profile, setProfile] = useState<UserProfile | null>(() => (user ?? (isPreview ? makePreviewProfile(t) : null)))
  const { items: notifications, unread: unreadCount } = useNotifications()
  const [loading, setLoading] = useState(section === 'profile' && !isPreview && !!accessToken)
  const [profileSaving, setProfileSaving] = useState(false)
  const [error, setError] = useState<{ cause: unknown; key: string } | null>(null)

  useEffect(() => {
    if (isPreview || !accessToken || section !== 'profile') return
    let active = true
    const loadProfile = async () => {
      if (!active) return
      setLoading(true)
      setError(null)
      try {
        const currentUser = await userService.getMe(accessToken)
        if (!active) return
        setProfile(currentUser)
        updateUser(currentUser)
      } catch (requestError) {
        if (active) setError({ cause: requestError, key: 'errors.loadProfile' })
      } finally {
        if (active) setLoading(false)
      }
    }
    void Promise.resolve().then(loadProfile)
    return () => { active = false }
  }, [accessToken, isPreview, updateUser, section])

  const loadSubscriptions = useCallback(async (page: number, signal: AbortSignal) => {
    if (isPreview) {
      const content = previewSubscriptions(t).filter(sub => sub.status === 'ACTIVE')
      return { page, size: 20, content: content.slice(page * 20, page * 20 + 20), totalPages: Math.ceil(content.length / 20), totalElements: content.length }
    }
    if (!accessToken) throw new Error('Missing access token')
    return purchaseService.listSubscriptions(accessToken, true, page, 20, signal)
  }, [accessToken, isPreview, t])
  const subscriptionsPager = usePaginatedQuery(loadSubscriptions, { enabled: section === 'files' && (!!accessToken || isPreview), revision: section })
  const subscriptions = subscriptionsPager.data?.content ?? []
  const subscriptionLoading = subscriptionsPager.loading
  const subscriptionError = subscriptionsPager.error ? getUserErrorMessage(subscriptionsPager.error, t, 'errors.action') : ''


  const saveProfile = async (data: UpdateProfileRequest) => {
    setError(null)
    if (isPreview) {
      const base = profile ?? user ?? makePreviewProfile(t)
      const updatedProfile: UserProfile = { ...base, ...data, updated_at: new Date().toISOString() }
      setProfile(updatedProfile)
      if (typeof updateUser === 'function') updateUser(updatedProfile)
      return
    }
    if (!accessToken) throw new Error('Missing access token')

    setProfileSaving(true)

    try {
      const updatedProfile = await userService.updateMe(accessToken, data)
      setProfile(updatedProfile)
      if (typeof updateUser === 'function') updateUser(updatedProfile)
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <AthleteWorkspaceShell active={section}>
      <div className="mx-auto w-full max-w-[1536px] space-y-5">
        {section !== 'overview' && <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {section === 'files'
                  ? t('athleteDashboard.myFiles')
                  : section === 'notifications'
                    ? t('athleteDashboard.notifications')
                    : section === 'settings' ? t('athleteDashboard.settings') : t('athleteDashboard.profile')}
            </h1>
            <p className="mt-2 text-sm text-fg-muted">
              {section === 'files' ? t('athleteDashboard.filesDescription') : section === 'notifications' ? t('athleteDashboard.notificationDescription') : section === 'settings' ? t('athleteDashboard.settingsDescription') : t('athleteDashboard.profileDescription')}
            </p>
          </div>
        </header>}

        {section === 'profile' && error && (
          <p
            role="alert"
            className="rounded-xl border border-border-default p-3 text-sm text-danger-fg"
          >
            {getUserErrorMessage(error.cause, t, error.key)}
          </p>
        )}

        {loading && section === 'profile' && !isPreview ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" />
          </div>
        ) : section === 'settings' ? (
          <section className="grid w-full grid-cols-1 items-stretch gap-4 md:grid-cols-2">
            <AccountSecuritySettings preview={isPreview} />
            <div className="flex h-full min-w-0 flex-col rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">{t('athleteDashboard.languageDirection')}</h2>
              <p className="mt-1 text-xs text-fg-muted">{t('athleteDashboard.languageDirectionHint')}</p>
              <LanguageSwitcher variant="segmented" />
            </div>
            <div className="flex h-full min-w-0 flex-col rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">{t('athleteDashboard.appearance')}</h2>
              <p className="mt-1 text-xs text-fg-muted">{t('athleteDashboard.appearanceHint')}</p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                {(['light', 'dark'] as const).map(mode => <button key={mode} type="button" onClick={() => setTheme(mode)} className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${theme === mode ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>{mode === 'light' ? t('athleteDashboard.light') : t('athleteDashboard.dark')}</button>)}
              </div>
            </div>
          </section>
        ) : section === 'overview' ? (
          <AthleteOverview name={profile?.display_name} unread={unreadCount} notifications={notifications}/>
        ) : section === 'files' ? (
          <AthleteSubscriptionFiles subscriptions={subscriptions} page={subscriptionsPager.page} totalPages={subscriptionsPager.totalPages} range={subscriptionsPager.range} loading={subscriptionLoading} pendingPage={subscriptionsPager.pendingPage} hasData={!!subscriptionsPager.data} error={subscriptionError} onPageChange={subscriptionsPager.goTo} onRefresh={() => subscriptionsPager.refresh()} onRetry={subscriptionsPager.retry} />
        ) : section === 'notifications' ? (
          <NotificationCenter/>
        ) : (
          <AthleteProfilePanel
            key={`${profile?.user_id ?? ''}:${profile?.updated_at ?? ''}`}
            profile={profile}
            onSave={saveProfile}
            busy={profileSaving}
          />
        )}
      </div>
    </AthleteWorkspaceShell>
  )
}
