import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import Icon from '../../components/Icon'
import Logo from '../../components/Logo'
import LanguageSwitcher from '../../components/LanguageSwitcher'
import { Avatar } from '../../components/ui'

interface TopBarProps {
  title: string
}

function TopBar({ title }: TopBarProps) {
  const { user, isPreview, signOut } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const displayName = user?.display_name || user?.email || t('workspace.memberName')
  const roleLabel =
    user?.role === 'ADMIN'
      ? t('workspace.administrator')
      : user?.role === 'COACH'
        ? t('workspace.coachAccount')
        : user?.role === 'ATHLETE'
          ? t('workspace.athleteAccount')
          : t('workspace.account')

  const workspacePath = isPreview
    ? `/_preview/${user?.role === 'ADMIN' ? 'admin' : user?.role === 'COACH' ? 'coach' : 'athlete'}`
    : '/dashboard'

  async function handleLogout() {
    if (isPreview) {
      navigate(workspacePath, { replace: true })
      return
    }
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex min-h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas/85 px-4 py-2.5 backdrop-blur-xl sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-4">
        <Logo to={workspacePath} compact size="sm" className="md:hidden" />
        <div className="hidden min-w-0 items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-faint sm:flex">
          <span className="truncate">{t('workspace.title')}</span>
          <span aria-hidden="true" className="text-line">
            /
          </span>
          <span className="truncate text-ink">{t(title)}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <LanguageSwitcher />

        <span aria-hidden="true" className="hidden h-6 w-px bg-line sm:block" />

        <div className="hidden text-end sm:block">
          <p className="max-w-40 truncate text-[11px] font-bold text-ink">{displayName}</p>
          <p className="mt-0.5 text-[9.5px] text-muted">{roleLabel}</p>
        </div>

        <Avatar name={displayName} src={user?.avatar_url} size="sm" className="ring-1 ring-line" />

        <button
          type="button"
          onClick={handleLogout}
          aria-label={isPreview ? t('workspace.backToOverview') : t('workspace.signOut')}
          title={isPreview ? t('workspace.backToOverview') : t('workspace.signOut')}
          className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-ink hover:text-ink md:hidden"
        >
          <Icon name={isPreview ? 'arrow-left' : 'logout'} size={15} className="rtl:-scale-x-100" />
        </button>
      </div>
    </header>
  )
}

export default TopBar
