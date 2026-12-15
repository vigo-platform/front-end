import type { ReactNode } from 'react'
import PublicNavbar from '../../landing/components/PublicNavbar'
import { useAuth } from '../../auth/context/auth-context'


interface CoachPublicLayoutProps {
  children: ReactNode
  title: string
}

function CoachPublicLayout({ children, title }: CoachPublicLayoutProps) {
  const { isPreview, isAuthenticated, user } = useAuth()
  const homePath = isPreview
    ? '/_preview/athlete'
    : !isAuthenticated
      ? '/'
      : user?.role === 'COACH'
        ? '/coach'
        : user?.role === 'ADMIN'
          ? '/admin'
          : '/athlete'
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/coaches'
  return (
    <div className="min-h-screen bg-page text-fg">
      <PublicNavbar homePath={homePath} dashboardPath={isAuthenticated ? homePath : undefined} />
      <main className="px-4 py-7 sm:px-6 sm:py-10">
        <div className="mx-auto w-full max-w-6xl">
          <p className="sr-only">{title}</p>
          {children}
        </div>
      </main>
    </div>
  )
}

export default CoachPublicLayout
