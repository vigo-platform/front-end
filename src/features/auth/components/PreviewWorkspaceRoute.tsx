import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import type { AuthContextValue } from '../context/auth-context'
import { AuthContext } from '../context/auth-context'
import type { UserProfile, UserRole } from '../../athlete-workouts/types/user.types'
import { previewAthlete, previewCoach } from '../data/dashboard-preview'
import NotificationsProvider from '../../notifications/NotificationsProvider'
import { previewAdmin } from '../../admin/data/admin.mock'

interface PreviewWorkspaceRouteProps {
  role: Extract<UserRole, 'ATHLETE' | 'COACH' | 'ADMIN'>
}

function PreviewWorkspaceRoute({ role }: PreviewWorkspaceRouteProps) {
  const { t } = useTranslation()
  const initialUser = role === 'ADMIN' ? previewAdmin : role === 'COACH' ? previewCoach : previewAthlete
  const [user, setUser] = useState<UserProfile>(initialUser)

  const previewAuth: AuthContextValue = {
    accessToken: 'preview-token',
    user,
    isAuthenticated: true,
    isInitializing: false,
    signIn: async () => undefined,
    signOut: async () => undefined,
    refreshSession: async () => true,
    updateUser: setUser,
    isPreview: true,
  }

  return (
    <AuthContext.Provider value={previewAuth}>
      <div className="fixed bottom-4 right-4 z-[100] rounded-full border border-success-border bg-success-surface px-3 py-1.5 text-[9px] font-bold uppercase tracking-[1px] text-success-fg shadow-sm">
        {t('common.previewData')}
      </div>
      <NotificationsProvider key={role}><Outlet /></NotificationsProvider>
    </AuthContext.Provider>
  )
}

export default PreviewWorkspaceRoute
