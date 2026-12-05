import { useState } from 'react'
import { AuthContext } from '../context/auth-context'
import type { AuthContextValue } from '../context/auth-context'
import type { UserRole, UserProfile } from '../../user/types/user.types'
import { previewAthlete, previewCoach, previewCoachProfile } from '../data/dashboard-preview'
import ProfilePage from '../../user/pages/ProfilePage'

interface ProfilePreviewRouteProps {
  role: Extract<UserRole, 'ATHLETE' | 'COACH'>
}

function ProfilePreviewRoute({ role }: ProfilePreviewRouteProps) {
  const initialUser = role === 'COACH' ? previewCoach : previewAthlete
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
      <div className="pointer-events-none fixed bottom-20 end-3 z-[100] inline-flex items-center gap-1 rounded-full border border-ink/10 bg-paper/90 px-2.5 py-1 text-[8px] font-extrabold uppercase tracking-[0.12em] text-muted shadow-[0_8px_24px_-14px_rgba(12,17,14,0.45)] backdrop-blur md:bottom-4 md:end-4 md:text-[9px]">
        Preview data · Not connected to API
      </div>
      <ProfilePage isPreview previewCoachProfile={role === 'COACH' ? previewCoachProfile : undefined} />
    </AuthContext.Provider>
  )
}

export default ProfilePreviewRoute
