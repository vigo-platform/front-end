import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context/auth-context'
import Logo from '../../../shared/components/Logo'
import Icon from '../../../shared/components/Icon'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'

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
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <Logo to={homePath} />

          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <Link to={homePath} className="btn btn-ghost btn-sm">
                <Icon name="arrow-left" size={14} className="rtl:-scale-x-100" />
                <span className="hidden sm:inline">Back to dashboard</span>
                <span className="sm:hidden">Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to={coachesPath}
                  className="hidden text-[12.5px] font-semibold text-muted transition hover:text-ink sm:inline"
                >
                  Find a coach
                </Link>
                <Link
                  to="/login"
                  className="text-[12.5px] font-semibold text-ink transition hover:text-moss"
                >
                  Log in
                </Link>
                <Link to="/register" className="btn btn-dark btn-sm">
                  Get started
                </Link>
              </>
            )}
            <span aria-hidden="true" className="hidden h-5 w-px bg-line sm:block" />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="px-4 py-7 sm:px-6 sm:py-9 lg:px-10">
        <div className="mx-auto w-full max-w-[1280px]">
          <p className="sr-only">{title}</p>
          {children}
        </div>
      </main>

      <footer className="mt-6 border-t border-line">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-3 px-5 py-6 sm:flex-row sm:items-center sm:px-8 lg:px-10">
          <p className="flex items-center gap-2 text-[10.5px] text-faint">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-deep" />
            Vigo — a connected training space for coaches and athletes.
          </p>
          <p className="text-[10.5px] text-faint">© {new Date().getFullYear()} Vigo</p>
        </div>
      </footer>
    </div>
  )
}

export default CoachPublicLayout
