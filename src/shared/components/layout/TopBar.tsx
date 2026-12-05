import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import LanguageSwitcher from '../LanguageSwitcher'
import ThemeSwitcher from '../ThemeSwitcher'

interface TopBarProps {
  title: string
  workspaceLabel: string
}

function TopBar({ title, workspaceLabel }: TopBarProps) {
  const { user, isPreview, signOut } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const displayName = user?.display_name || user?.email

  async function handleLogout() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <header className="flex min-h-15 shrink-0 items-center justify-between gap-3 border-b border-border-default bg-surface px-4 py-2 sm:px-6 md:px-7 lg:px-9">
      <p className="min-w-0 text-sm font-semibold">
        <span className="hidden text-fg-muted lg:inline">{workspaceLabel}<span aria-hidden="true" className="mx-2">/</span></span>
        {t(title)}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {displayName && <bdi className="me-2 hidden max-w-40 truncate text-sm text-fg-secondary sm:block">{displayName}</bdi>}
        <LanguageSwitcher />
        <ThemeSwitcher />
        {!isPreview && (
          <button
            type="button"
            title={t('workspace.signOut')}
            aria-label={t('workspace.signOut')}
            onClick={() => void handleLogout()}
            className="grid size-10 place-items-center rounded-full border border-border-default text-fg-secondary hover:bg-surface-muted hover:text-fg"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px] rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
            </svg>
          </button>
        )}
      </div>
    </header>
  )
}

export default TopBar
