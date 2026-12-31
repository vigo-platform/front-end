import { lazy, Suspense, useRef } from 'react'
import { AthleteSelectionContext } from '../shared/components/layout/athlete-navigation'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { purchaseReturnPath } from '../features/auth/utils/purchase-return'
import RequireAuth from '../features/auth/components/RequireAuth'
import { useAuth } from '../features/auth/context/auth-context'
import { useTranslation } from 'react-i18next'
import Spinner from '../shared/components/feedback/Spinner'
import PreviewWorkspaceRoute from '../features/auth/components/PreviewWorkspaceRoute'
import RouteLoadingFallback from '../shared/components/feedback/RouteLoadingFallback'
import NotificationsProvider from '../features/notifications/NotificationsProvider'
import NotFoundPage from '../shared/pages/NotFoundPage'

// Keep route screens in separate chunks and download each screen only when needed.
const CoachWorkspacePage = lazy(() => import('../features/coaches/pages/CoachWorkspacePage'))
const AcceptInvitationPage = lazy(() => import('../features/athlete-management/AcceptInvitationPage'))
const ExerciseLibraryPage = lazy(() => import('../features/workouts/pages/ExerciseLibraryPage'))
const WorkoutBuilderPage = lazy(() => import('../features/workouts/pages/WorkoutBuilderPage'))
const CoachWorkoutsPage = lazy(() => import('../features/workouts/pages/CoachWorkoutsPage'))
const AthleteDashboardPage = lazy(() => import('../features/athlete-workouts/pages/AthleteDashboardPage'))
import CoachDirectoryPage from '../features/coaches/pages/CoachDirectoryPage'
import CoachProfilePage from '../features/coaches/pages/CoachProfilePage'
import CoachPlanDetailPage from '../features/coaches/pages/CoachPlanDetailPage'
import CoachApplicationPage from '../features/coaches/pages/CoachApplicationPage'
import GuidePage from '../features/landing/pages/GuidePage'
import PublicLandingPage from '../features/landing/pages/PublicLandingPage'
const LoginPage = lazy(() => import('../features/auth/pages/LoginPage'))
const RegisterPage = lazy(() => import('../features/auth/pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('../features/auth/pages/ForgotPasswordPage'))
const AdminDashboardPage = lazy(() => import('../features/admin/pages/AdminDashboardPage'))
const AthleteSubscriptionDetailPage = lazy(() => import('../features/purchases/pages/AthleteSubscriptionDetailPage'))
const PurchaseHistoryPage = lazy(() => import('../features/purchases/pages/PurchaseHistoryPage'))
const OrderCheckoutPage = lazy(() => import('../features/purchases/pages/OrderCheckoutPage'))
const AssessmentPage = lazy(() => import('../features/assessment/pages/AssessmentPage'))

function PublicOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth()
  const returnTo = purchaseReturnPath(useLocation().search)
  if (isInitializing) return <main className="flex min-h-screen items-center justify-center bg-page"><Spinner size="lg" className="text-brand-hover" /></main>
  return isAuthenticated ? <Navigate to={returnTo ?? "/dashboard"} replace /> : children
}

function AccountSuspendedPage() {
  const { t } = useTranslation()
  return (
    <main className="flex min-h-screen items-center justify-center bg-page p-6">
      <section className="w-full max-w-md rounded-2xl border border-border-default bg-surface p-8 text-center">
        <h1 className="text-xl font-semibold text-fg">{t('errors.suspended')}</h1>
        <p className="mt-3 text-sm leading-6 text-fg-secondary">{t('errors.suspendedDescription')}</p>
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
  const athleteSelection = useRef<string | null>(null)
  const { user } = useAuth()
  const { pathname } = useLocation()
  const workspace = /^\/(athlete|coach|admin)(?:\/|$)/.test(pathname)
  return (
    <AthleteSelectionContext.Provider value={athleteSelection}>
      <Suspense fallback={<RouteLoadingFallback />}>
        <NotificationsProvider key={user?.user_id ?? 'guest'} enabled={workspace}><RouteScreens /></NotificationsProvider>
      </Suspense>
    </AthleteSelectionContext.Provider>
  )
}

function RouteScreens() {
  return (
      <Routes>
        <Route path="/" element={<PublicLandingPage />}>
          <Route path="for-coaches" element={<GuidePage audience="coach" />} />
          <Route path="for-athletes" element={<GuidePage audience="athlete" />} />
          <Route path="coaches" element={<CoachDirectoryPage />} />
          <Route path="coaches/:coachId" element={<CoachProfilePage />} />
          <Route path="coaches/:coachId/plans/:planId" element={<CoachPlanDetailPage />} />
          <Route path="coaches/apply" element={<CoachApplicationPage />} />
        </Route>
        {import.meta.env.DEV && (
          <>
            <Route path="/_preview/athlete" element={<PreviewWorkspaceRoute role="ATHLETE" />}>
              <Route index element={<AthleteDashboardPage isPreview />} />
              <Route path="files" element={<AthleteDashboardPage isPreview />} />
              <Route path="notifications" element={<AthleteDashboardPage isPreview />} />
              <Route path="profile" element={<AthleteDashboardPage isPreview />} />
              <Route path="settings" element={<AthleteDashboardPage isPreview />} />
              <Route path="orders" element={<PurchaseHistoryPage view="orders" />} />
              <Route path="subscriptions" element={<PurchaseHistoryPage view="subscriptions" />} />
              <Route path="subscriptions/:subscriptionId" element={<AthleteSubscriptionDetailPage />} />
              <Route path="workouts" element={<Navigate to="/_preview/athlete" replace />} />
              <Route path="workouts/:workoutId" element={<Navigate to="/_preview/athlete" replace />} />
              <Route path="coaches" element={<CoachDirectoryPage workspace />} />
              <Route path="coaches/:coachId" element={<CoachProfilePage workspace />} />
              <Route path="coaches/:coachId/plans/:planId" element={<CoachPlanDetailPage workspace />} />
            </Route>
            <Route path="/_preview/admin" element={<PreviewWorkspaceRoute role="ADMIN" />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="profile" element={<Navigate to="/_preview/admin" replace />} />
              <Route path="orders" element={<PurchaseHistoryPage admin />} />
            </Route>
            <Route path="/_preview/coach" element={<PreviewWorkspaceRoute role="COACH" />}>
              <Route element={<CoachWorkspacePage isPreview />}>
                <Route index element={<></>} />
                <Route path="profile" element={<></>} />
                <Route path="athletes" element={<></>} />
                <Route path="plans" element={<></>} />
                <Route path="plans/new" element={<></>} />
                <Route path="subscriptions" element={<></>} />
                <Route path="delivery" element={<></>} />
                <Route path="files" element={<></>} />
                <Route path="notifications" element={<></>} />
                <Route path="settings" element={<></>} />
              </Route>
              <Route path="plans/archived" element={<Navigate to="/_preview/coach/plans?view=archived" replace />} />
              <Route path="exercises" element={<ExerciseLibraryPage />} />
              <Route path="workouts" element={<CoachWorkoutsPage />} />
              <Route path="workouts/new" element={<WorkoutBuilderPage />} />
            </Route>
          </>
        )}
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/register/invitation" element={<AcceptInvitationPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
        <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
        <Route path="/dashboard" element={<RequireAuth><DashboardRedirect /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><DashboardRedirect /></RequireAuth>} />
        <Route path="/athlete" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteDashboardPage /></RequireAuth>} />
        <Route path="/athlete/profile" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteDashboardPage /></RequireAuth>} />
        <Route path="/athlete/settings" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteDashboardPage /></RequireAuth>} />
        <Route path="/athlete/notifications" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteDashboardPage /></RequireAuth>} />
        <Route path="/athlete/coaches" element={<RequireAuth allowedRoles={['ATHLETE']}><CoachDirectoryPage workspace /></RequireAuth>} />
        <Route path="/athlete/coaches/:coachId" element={<RequireAuth allowedRoles={['ATHLETE']}><CoachProfilePage workspace /></RequireAuth>} />
        <Route path="/athlete/coaches/:coachId/plans/:planId" element={<RequireAuth allowedRoles={['ATHLETE']}><CoachPlanDetailPage workspace /></RequireAuth>} />
        <Route path="/athlete/files" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteDashboardPage /></RequireAuth>} />
        <Route path="/athlete/purchases" element={<RequireAuth allowedRoles={['ATHLETE']}><Navigate to="/athlete/orders" replace /></RequireAuth>} />
        <Route path="/athlete/orders" element={<RequireAuth allowedRoles={['ATHLETE']}><PurchaseHistoryPage view="orders" /></RequireAuth>} />
        <Route path="/athlete/subscriptions" element={<RequireAuth allowedRoles={['ATHLETE']}><PurchaseHistoryPage view="subscriptions" /></RequireAuth>} />
        <Route path="/athlete/subscriptions/:subscriptionId" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteSubscriptionDetailPage /></RequireAuth>} />
        <Route path="/athlete/subscriptions/from-order/:orderId" element={<RequireAuth allowedRoles={['ATHLETE']}><AthleteSubscriptionDetailPage /></RequireAuth>} />
        <Route path="/athlete/orders/:orderId" element={<RequireAuth allowedRoles={['ATHLETE']}><OrderCheckoutPage /></RequireAuth>} />
        <Route path="/athlete/subscriptions/:subscriptionId/assessment" element={<RequireAuth allowedRoles={['ATHLETE']}><AssessmentPage mode="athlete" /></RequireAuth>} />
        <Route path="/athlete/orders/:orderId/assessment" element={<RequireAuth allowedRoles={['ATHLETE']}><AssessmentPage mode="athlete" /></RequireAuth>} />
        <Route path="/workouts" element={<Navigate to="/athlete" replace />} />
        <Route path="/workouts/:workoutId" element={<RequireAuth allowedRoles={['ATHLETE']}><Navigate to="/athlete" replace /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth allowedRoles={['ADMIN']}><AdminDashboardPage /></RequireAuth>} />
        <Route path="/admin/orders" element={<RequireAuth allowedRoles={['ADMIN']}><PurchaseHistoryPage admin /></RequireAuth>} />
        <Route path="/admin/orders/:orderId" element={<RequireAuth allowedRoles={['ADMIN']}><OrderCheckoutPage admin /></RequireAuth>} />
        <Route path="/coach" element={<RequireAuth allowedRoles={['COACH']}><CoachWorkspacePage /></RequireAuth>}>
          <Route index element={<></>} />
          <Route path="profile" element={<></>} />
          <Route path="plans" element={<></>} />
          <Route path="plans/new" element={<></>} />
          <Route path="athletes" element={<></>} />
          <Route path="finance" element={<></>} />
          <Route path="catalog" element={<></>} />
          <Route path="subscriptions" element={<></>} />
          <Route path="subscriptions/:subscriptionId/assessment" element={
            <Suspense fallback={<div className="flex min-h-48 items-center justify-center"><Spinner size="lg" /></div>}>
              <AssessmentPage mode="coach" />
            </Suspense>
          } />
          <Route path="delivery" element={<></>} />
          <Route path="files" element={<></>} />
          <Route path="notifications" element={<></>} />
          <Route path="settings" element={<></>} />
        </Route>
        <Route path="/coach/plans/archived" element={<RequireAuth allowedRoles={['COACH']}><Navigate to="/coach/plans?view=archived" replace /></RequireAuth>} />
        <Route path="/coach/exercises" element={<RequireAuth allowedRoles={['COACH']}><ExerciseLibraryPage /></RequireAuth>} />
        <Route path="/coach/workouts" element={<RequireAuth allowedRoles={['COACH']}><CoachWorkoutsPage /></RequireAuth>} />
        <Route path="/coach/workouts/new" element={<RequireAuth allowedRoles={['COACH']}><WorkoutBuilderPage /></RequireAuth>} />
        <Route path="/account-suspended" element={<AccountSuspendedPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
  )
}

export default AppRouter
