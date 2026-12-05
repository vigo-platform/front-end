import type { IconName } from '../../shared/components/Icon'
import type { UserRole } from '../../features/user/types/user.types'

export interface NavigationItem {
  label: string
  href: string
  icon: IconName
}

const athleteNavigationItems: NavigationItem[] = [
  { label: 'navigation.dashboard', href: '/athlete', icon: 'grid' },
  { label: 'navigation.myWorkouts', href: '/athlete/workouts', icon: 'workout' },
  { label: 'navigation.discoverCoaches', href: '/coaches', icon: 'search' },
  { label: 'navigation.myProfile', href: '/profile', icon: 'user' },
]

const adminNavigationItems: NavigationItem[] = [
  { label: 'navigation.overview', href: '/admin', icon: 'shield' },
  { label: 'navigation.myProfile', href: '/profile', icon: 'user' },
]

const previewAdminNavigationItems: NavigationItem[] = [
  { label: 'navigation.overview', href: '/_preview/admin', icon: 'shield' },
  { label: 'navigation.myProfile', href: '/_preview/admin/profile', icon: 'user' },
]

const coachNavigationItems: NavigationItem[] = [
  { label: 'navigation.overview', href: '/coach', icon: 'grid' },
  { label: 'navigation.exerciseLibrary', href: '/coach/exercises', icon: 'library' },
  { label: 'navigation.myWorkouts', href: '/coach/workouts', icon: 'workout' },
  { label: 'navigation.workoutBuilder', href: '/coach/workouts/new', icon: 'builder' },
  { label: 'navigation.myProfile', href: '/profile', icon: 'user' },
]

const previewAthleteNavigationItems: NavigationItem[] = [
  { label: 'navigation.dashboard', href: '/_preview/athlete', icon: 'grid' },
  { label: 'navigation.myWorkouts', href: '/_preview/athlete/workouts', icon: 'workout' },
  { label: 'navigation.findCoach', href: '/_preview/athlete/coaches', icon: 'search' },
  { label: 'navigation.myProfile', href: '/_preview/athlete/profile', icon: 'user' },
]

const previewCoachNavigationItems: NavigationItem[] = [
  { label: 'navigation.overview', href: '/_preview/coach', icon: 'grid' },
  { label: 'navigation.exerciseLibrary', href: '/_preview/coach/exercises', icon: 'library' },
  { label: 'navigation.myWorkouts', href: '/_preview/coach/workouts', icon: 'workout' },
  { label: 'navigation.workoutBuilder', href: '/_preview/coach/workouts/new', icon: 'builder' },
  { label: 'navigation.myProfile', href: '/_preview/coach/profile', icon: 'user' },
]

export function getNavigationItems(role: UserRole | null | undefined, isPreview = false) {
  if (role === 'ADMIN') return isPreview ? previewAdminNavigationItems : adminNavigationItems
  if (role === 'COACH') return isPreview ? previewCoachNavigationItems : coachNavigationItems
  if (role === 'ATHLETE') return isPreview ? previewAthleteNavigationItems : athleteNavigationItems
  return []
}

/**
 * Workspace roots must match exactly; every nested route keeps its parent active.
 */
export function isExactNavigationHref(href: string) {
  return /^\/(?:_preview\/)?(?:athlete|coach|admin)$/.test(href)
}
