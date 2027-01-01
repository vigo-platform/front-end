/* eslint-disable react-refresh/only-export-components -- Shared route preloader is used by both SSR and browser entry. */
import { lazy, type ComponentType } from 'react'

// renderToString requires the matching public route to be available synchronously.
// Preload only that route on the server and before hydrating its HTML in the browser.
// Other public routes become ordinary lazy chunks on client navigation.
function preloadable<P extends object>(importPage: () => Promise<{ default: ComponentType<P> }>) {
  let resolved: ComponentType<P> | undefined
  let pending: ReturnType<typeof importPage> | undefined
  const load = () => pending ??= importPage().then(module => {
    resolved = module.default
    return module
  }).catch(error => { pending = undefined; throw error })
  const LazyPage = lazy(load)
  function Page(props: P) {
    const Component = resolved ?? LazyPage
    return <Component {...props} />
  }
  return { Page, load }
}

const directory = preloadable(() => import('../features/coaches/pages/CoachDirectoryPage'))
const coach = preloadable(() => import('../features/coaches/pages/CoachProfilePage'))
const plan = preloadable(() => import('../features/coaches/pages/CoachPlanDetailPage'))
const application = preloadable(() => import('../features/coaches/pages/CoachApplicationPage'))
const guide = preloadable(() => import('../features/landing/pages/GuidePage'))

export const CoachDirectoryPage = directory.Page
export const CoachProfilePage = coach.Page
export const CoachPlanDetailPage = plan.Page
export const CoachApplicationPage = application.Page
export const GuidePage = guide.Page

export async function preloadPublicRoute(location: string) {
  const path = location.split(/[?#]/)[0].replace(/\/+$/, '')
  if (path === '/for-athletes' || path === '/for-coaches') await guide.load()
  else if (path === '/coaches') await directory.load()
  else if (path === '/coaches/apply') await application.load()
  else if (/^\/coaches\/[^/]+\/plans\/[^/]+$/.test(path)) await plan.load()
  else if (/^\/coaches\/[^/]+$/.test(path)) await coach.load()
}
