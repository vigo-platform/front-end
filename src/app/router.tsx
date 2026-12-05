import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import CoachDashboardPage from '../features/workouts/pages/CoachDashboardPage'
import ExerciseLibraryPage from '../features/workouts/pages/ExerciseLibraryPage'
import WorkoutBuilderPage from '../features/workouts/pages/WorkoutBuilderPage'
import CoachWorkoutsPage from '../features/workouts/pages/CoachWorkoutsPage'
import AthleteDashboardPage from '../features/athlete-workouts/pages/AthleteDashboardPage'
import AthleteWorkoutsPage from '../features/athlete-workouts/pages/AthleteWorkoutsPage'
import WorkoutExecutionPage from '../features/athlete-workouts/pages/WorkoutExecutionPage'
import CoachDirectoryPage from '../features/coaches/pages/CoachDirectoryPage'
import CoachProfilePage from '../features/coaches/pages/CoachProfilePage'
import PublicLandingPage from '../features/landing/pages/PublicLandingPage'
import LoginPage from '../features/auth/pages/LoginPage'
import RegisterPage from '../features/auth/pages/RegisterPage'
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage'
import RequireAuth from '../features/auth/components/RequireAuth'
import { useAuth } from '../features/auth/context/auth-context'
import ProfilePreviewRoute from '../features/auth/components/ProfilePreviewRoute'
import PreviewWorkspaceRoute from '../features/auth/components/PreviewWorkspaceRoute'
import ProfilePage from '../features/user/pages/ProfilePage'
import AdminDashboardPage from '../features/admin/pages/AdminDashboardPage'
import Logo from '../shared/components/Logo'
import LanguageSwitcher from '../shared/components/LanguageSwitcher'

function SessionLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <Logo />
      <span className="h-1 w-28 overflow-hidden rounded-full bg-soft-gray">
        <span className="block h-full w-1/2 animate-pulse rounded-full bg-accent-deep" />
      </span>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Loading</p>
    </div>
  )
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth()
  if (isInitializing) return <SessionLoader />
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children
}

function AccountSuspendedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="fixed end-4 top-4 z-20">
        <LanguageSwitcher />
      </div>
      <section className="card relative w-full max-w-md overflow-hidden p-8 text-center">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-blaze" />
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#fdf0ea] text-danger">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M12 8v5M12 16h.01" strokeLinecap="round" />
            <path d="M10.3 3.9 2.6 17.4A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3.1L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
        </span>
        <h1 className="display mt-5 text-[26px] text-ink">Account suspended</h1>
        <p className="mt-3 text-[13px] leading-6 text-muted">
          Your account is currently suspended. Please contact support for assistance.
        </p>
      </section>
    </main>
  )
}


function DashboardRedirect() {
  const { user } = useAuth()
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />
  return user?.role === 'COACH'
    ? <Navigate to="/coach" replace />
    : <Navigate to="/athlete" replace />
}

function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<PublicLandingPage />} />
      {import.meta.env.DEV && (
        <>
          <Route path="/_preview/athlete" element={<PreviewWorkspaceRoute role="ATHLETE" />}>
            <Route index element={<AthleteDashboardPage isPreview />} />
            <Route path="profile" element={<ProfilePage isPreview />} />
            <Route path="workouts" element={<AthleteWorkoutsPage />} />
            <Route path="workouts/:workoutId" element={<WorkoutExecutionPage />} />
            <Route path="coaches" element={<CoachDirectoryPage />} />
            <Route path="coaches/:coachId" element={<CoachProfilePage />} />
          </Route>
          <Route path="/_preview/admin" element={<PreviewWorkspaceRoute role="ADMIN" />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="profile" element={<ProfilePage isPreview />} />
          </Route>
          <Route path="/_preview/coach" element={<PreviewWorkspaceRoute role="COACH" />}>
            <Route index element={<CoachDashboardPage isPreview />} />
            <Route path="profile" element={<ProfilePage isPreview />} />
            <Route path="exercises" element={<ExerciseLibraryPage />} />
            <Route path="workouts" element={<CoachWorkoutsPage />} />
            <Route path="workouts/new" element={<WorkoutBuilderPage />} />
          </Route>
          <Route path="/_preview/profile/athlete" element={<ProfilePreviewRoute role="ATHLETE" />} />
          <Route path="/_preview/profile/coach" element={<ProfilePreviewRoute role="COACH" />} />
        </>
      )}
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/dashboard" element={<RequireAuth><DashboardRedirect /></RequireAuth>} />
      <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
      <Route path="/athlete" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteDashboardPage /></RequireAuth>} />
      <Route path="/athlete/workouts" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteWorkoutsPage /></RequireAuth>} />
      <Route path="/athlete/workouts/:workoutId" element={<RequireAuth allowedRoles={['ATHLETE']}><WorkoutExecutionPage /></RequireAuth>} />
      <Route path="/workouts" element={<Navigate to="/athlete/workouts" replace />} />
      <Route path="/workouts/:workoutId" element={<RequireAuth allowedRoles={['ATHLETE']}><WorkoutExecutionPage /></RequireAuth>} />
      <Route path="/coaches" element={<CoachDirectoryPage />} />
      <Route path="/coaches/:coachId" element={<CoachProfilePage />} />
      <Route path="/admin" element={<RequireAuth allowedRoles={['ADMIN']}><AdminDashboardPage /></RequireAuth>} />
      <Route path="/coach" element={<RequireAuth allowedRoles={['COACH']}><CoachDashboardPage /></RequireAuth>} />
      <Route path="/coach/exercises" element={<RequireAuth allowedRoles={['COACH']}><ExerciseLibraryPage /></RequireAuth>} />
      <Route path="/coach/workouts" element={<RequireAuth allowedRoles={['COACH']}><CoachWorkoutsPage /></RequireAuth>} />
      <Route path="/coach/workouts/new" element={<RequireAuth allowedRoles={['COACH']}><WorkoutBuilderPage /></RequireAuth>} />
      <Route path="/account-suspended" element={<AccountSuspendedPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
export default AppRouter
