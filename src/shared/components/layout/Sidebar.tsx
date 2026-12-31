import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import SelectionRail from '../ui/SelectionRail'
import { useAuth } from '../../../features/auth/context/auth-context'
import { getNavigationItems } from '../../../app/config/navigation'
import { useTranslation } from 'react-i18next'

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

function Sidebar() {
  const { signOut, user, isPreview } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const navigationItems = getNavigationItems(user?.role, isPreview)
  const workspacePath = isPreview ? `/_preview/${user?.role === 'ADMIN' ? 'admin' : user?.role === 'COACH' ? 'coach' : 'athlete'}` : '/dashboard'
  const displayName = user?.display_name || user?.email || t('workspace.memberName')
  const initials = getInitials(user?.display_name || user?.email || 'V')
  const workspaceLabel = user?.role === 'ADMIN'
    ? t('workspace.admin')
    : user?.role === 'COACH'
      ? t('workspace.coach')
      : user?.role === 'ATHLETE'
        ? t('workspace.athlete')
        : t('workspace.member')

  async function handleLogout() {
    if (isPreview) {
      navigate(workspacePath, { replace: true })
      return
    }
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <aside className="workspace-sidebar hidden min-h-screen w-[252px] shrink-0 flex-col bg-sidebar px-5 py-7 text-sidebar-fg md:sticky md:top-0 md:flex md:h-screen">
      <Link to={isPreview ? workspacePath : '/'} aria-label="Vigo home" className="inline-flex w-fit items-center px-1">
        <img src="/vigo-logo.svg" alt="Vigo" className="h-9 w-auto max-w-[112px] object-contain invert" />
      </Link>

      <div className="mt-8 border-b border-sidebar-fg/10 pb-6">
        <p className="px-1 text-[9px] font-semibold uppercase tracking-[1.8px] text-sidebar-muted">
          {workspaceLabel}
        </p>
      </div>

      <nav aria-label={t('navigation.main')} className="workspace-legacy-nav mt-5 flex flex-col gap-1.5">
        <SelectionRail mode="sidebar" value={pathname} />
        {navigationItems.map((item, index) => (
          <NavLink
            key={item.href}
            to={item.href}
            end={item.href === '/athlete' || item.href === '/coach' || item.href === '/_preview/athlete' || item.href === '/_preview/coach' || item.href === '/admin' || item.href === '/_preview/admin' || item.href.endsWith('/workouts')}
            className={({ isActive }) =>
              [
                'group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[12px] font-semibold transition-colors',
                isActive
                  ? 'bg-sidebar-active text-on-sidebar-active'
                  : 'text-sidebar-muted hover:bg-sidebar-fg/[0.07] hover:text-sidebar-fg',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sidebar-fg/[0.09] text-[9px] font-bold text-sidebar-fg/55">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{t(item.label)}</span>
                {isActive && <span className="ms-auto h-1.5 w-1.5 rounded-full bg-on-sidebar-active" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto border-t border-sidebar-fg/10 pt-5">
        <div className="flex min-w-0 items-center gap-3 px-1">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-fg/15 text-[10px] font-bold text-sidebar-fg">
              {initials || 'V'}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-sidebar-fg">{displayName}</p>
            <p className="mt-0.5 text-[10px] capitalize text-sidebar-muted">
              {user?.role === 'ADMIN' ? t('workspace.administrator') : user?.role === 'COACH' ? t('workspace.coachAccount') : user?.role === 'ATHLETE' ? t('workspace.athleteAccount') : t('workspace.memberRole')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-5 flex w-full items-center justify-between rounded-lg px-2 py-2 text-start text-[11px] font-medium text-sidebar-muted transition hover:bg-sidebar-fg/[0.06] hover:text-sidebar-fg"
        >
          {isPreview ? t('workspace.backToOverview') : t('workspace.signOut')}
          <span aria-hidden="true">↗</span>
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
