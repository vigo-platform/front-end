import { useAuth } from '../../../features/auth/context/auth-context'
import AccountAvatar from '../ui/AccountAvatar'
import { NotificationBell } from '../../../features/notifications/components/NotificationCenter'
import { useTranslation } from 'react-i18next'

interface TopBarProps {
  title: string
}

function TopBar({ title }: TopBarProps) {
  const { user, coachProfile } = useAuth()
  const { t } = useTranslation()
  const displayName = (user?.role === 'COACH' ? coachProfile?.display_name : undefined) || user?.display_name || user?.email || t('workspace.memberName')
  const roleLabel = user?.role === 'ADMIN'
    ? t('workspace.administrator')
    : user?.role === 'COACH'
      ? t('workspace.coachAccount')
      : user?.role === 'ATHLETE'
        ? t('workspace.athleteAccount')
        : t('workspace.account')

  return (
    <header className="workspace-legacy-topbar flex min-h-[72px] shrink-0 items-center justify-between gap-4 border-b border-border-default bg-surface-subtle px-5 py-3 sm:px-8 lg:px-10">
      <div className="workspace-title">
        <small>{t('workspace.title')}</small>
        <b key={title}>{t(title)}</b>
      </div>

      <div className="flex items-center gap-3">
        <NotificationBell/>
        <div className="hidden text-right sm:block">
          <p className="max-w-40 truncate text-[10px] font-semibold text-fg">{displayName}</p>
          <p className="mt-0.5 text-[9px] text-fg-muted">{roleLabel}</p>
        </div>
        <AccountAvatar className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full border border-border-default bg-surface-muted text-[10px] font-bold text-fg-secondary" name={displayName} url={(user?.role === 'COACH' ? coachProfile?.avatar_url : undefined) || user?.avatar_url}/>
      </div>
    </header>
  )
}

export default TopBar
