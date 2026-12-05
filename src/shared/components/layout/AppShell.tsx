import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import { getNavigationItems, isExactNavigationHref } from '../../../app/config/navigation'
import Icon from '../../components/Icon'

interface AppShellProps {
  children: ReactNode
  title: string
}

function AppShell({ children, title }: AppShellProps) {
  const { user, isPreview } = useAuth()
  const { t } = useTranslation()
  const navigationItems = getNavigationItems(user?.role, isPreview)

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <TopBar title={title} />

        <main className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile tab bar — the workspace stays one thumb away on small screens. */}
      <nav
        aria-label={t('navigation.main')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <div className="flex items-stretch">
          {navigationItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={isExactNavigationHref(item.href)}
              className={({ isActive }) =>
                `group relative flex flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[9px] font-bold transition ${
                  isActive ? 'text-ink' : 'text-faint'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-[9px] transition ${
                      isActive ? 'bg-accent text-ink' : 'bg-transparent'
                    }`}
                  >
                    <Icon name={item.icon} size={17} strokeWidth={1.9} />
                  </span>
                  <span className="w-full truncate text-center leading-tight">{t(item.label)}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export default AppShell
