import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import { getNavigationItems } from '../../../app/config/navigation'
import Sidebar, { WorkspaceNavigation } from './Sidebar'
import TopBar from './TopBar'

interface AppShellProps {
  children: ReactNode
  title: string
}

function AppShell({ children, title }: AppShellProps) {
  const { user, isPreview } = useAuth()
  const { t } = useTranslation()
  const navigationItems = getNavigationItems(user?.role, isPreview)
  const workspaceLabel = user?.role === 'ADMIN'
    ? t('workspace.admin')
    : user?.role === 'COACH'
      ? t('workspace.coach')
      : t('workspace.athlete')

  return (
    <div className="flex min-h-dvh flex-col bg-page text-fg md:flex-row">
      <Sidebar items={navigationItems} label={workspaceLabel} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={title} workspaceLabel={workspaceLabel} />
        <WorkspaceNavigation items={navigationItems} mobile />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-7 lg:px-9 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}

export default AppShell
