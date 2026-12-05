import { Navigate } from 'react-router-dom'
import type { UserRole } from '../../athlete-workouts/types/user.types'

interface ProfilePreviewRouteProps {
  role: Extract<UserRole, 'ATHLETE' | 'COACH'>
}

// Profile previews now live inside each role's workspace.
function ProfilePreviewRoute({ role }: ProfilePreviewRouteProps) {
  return <Navigate to={role === 'COACH' ? '/_preview/coach' : '/_preview/athlete'} replace />
}

export default ProfilePreviewRoute
