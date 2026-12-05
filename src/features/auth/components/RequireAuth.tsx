import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import type { UserRole } from '../../user/types/user.types'

interface RequireAuthProps {
  children: ReactNode
  allowedRoles?: UserRole[]
}
function RequireAuth({ children, allowedRoles }: RequireAuthProps) {
  const { isAuthenticated, isInitializing, user } = useAuth()
  const location = useLocation()
  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
        <span className="grid h-11 w-11 place-items-center rounded-[10px] bg-ink">
          <span className="h-3 w-3 rotate-45 bg-accent" />
        </span>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">
          Restoring your session…
        </p>
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />
  if (user?.status === 'SUSPENDED') return <Navigate to="/account-suspended" replace />
  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
export default RequireAuth
