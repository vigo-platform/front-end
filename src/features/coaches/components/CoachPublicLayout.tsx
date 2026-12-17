import type { ReactNode } from 'react'
import PublicNavbar from '../../landing/components/PublicNavbar'
import { useAuth } from '../../auth/context/auth-context'


interface CoachPublicLayoutProps {
  children: ReactNode
  title: string
  wide?: boolean
}

function CoachPublicLayout({ children, title, wide = false }: CoachPublicLayoutProps) {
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
  return (
    <div className="coach-public-design min-h-screen bg-page text-fg">
      <PublicNavbar homePath={homePath} dashboardPath={isAuthenticated ? homePath : undefined} />
      <div className={wide ? 'w-full' : 'px-4 pt-6 pb-5 sm:px-7 sm:pt-8'}>
        <div className={wide ? 'w-full' : 'mx-auto w-full max-w-[1224px]'}>
          <p className="sr-only">{title}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

export default CoachPublicLayout
