import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import { getNavigationItems, isExactNavigationHref } from '../../../app/config/navigation'
import Icon from '../../components/Icon'
import Logo from '../../components/Logo'
import { Avatar } from '../../components/ui'

function Sidebar() {
  const { signOut, user, isPreview } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const navigationItems = getNavigationItems(user?.role, isPreview)
  const workspacePath = isPreview
    ? `/_preview/${user?.role === 'ADMIN' ? 'admin' : user?.role === 'COACH' ? 'coach' : 'athlete'}`
    : '/dashboard'
  const displayName = user?.display_name || user?.email || t('workspace.memberName')

  const workspaceLabel =
    user?.role === 'ADMIN'
      ? t('workspace.admin')
      : user?.role === 'COACH'
        ? t('workspace.coach')
        : user?.role === 'ATHLETE'
          ? t('workspace.athlete')
          : t('workspace.member')

  const roleLabel =
    user?.role === 'ADMIN'
      ? t('workspace.administrator')
      : user?.role === 'COACH'
        ? t('workspace.coachAccount')
        : user?.role === 'ATHLETE'
          ? t('workspace.athleteAccount')
          : t('workspace.memberRole')

  async function handleLogout() {
    if (isPreview) {
      navigate(workspacePath, { replace: true })
      return
    }
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 flex-col overflow-hidden bg-pitch text-white md:flex">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-24 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl"
      />

      <div className="relative flex h-full flex-col px-5 py-6">
        <Logo to={isPreview ? workspacePath : '/'} onDark />

        <div className="mt-7 flex items-center gap-2">
          <span className="h-px flex-1 bg-white/10" />
          <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-white/50">
            {workspaceLabel}
          </span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <nav aria-label={t('navigation.main')} className="mt-6 flex flex-col gap-1">
          {navigationItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={isExactNavigationHref(item.href)}
              className="nav-item group"
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-[8px] transition ${
                      isActive
                        ? 'bg-accent text-ink'
                        : 'bg-white/[0.06] text-white/45 group-hover:text-white/80'
                    }`}
                  >
                    <Icon name={item.icon} size={15} strokeWidth={1.9} />
                  </span>
                  <span className="truncate">{t(item.label)}</span>
                  <Icon
                    name="chevron-right"
                    size={14}
                    className="ms-auto text-white/0 transition group-hover:text-white/25 rtl:-scale-x-100"
                  />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-3 pt-6">
          <div className="rounded-[14px] border border-white/10 bg-white/[0.04] p-3.5">
            <div className="flex items-center gap-2">
              <span className="pulse-dot" />
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-accent">
                {isPreview ? 'Preview mode' : 'Live workspace'}
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-white/50">
              {isPreview
                ? 'Sample data is shown. Changes stay in this browser.'
                : roleLabel}
            </p>
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={displayName} src={user?.avatar_url} size="sm" className="ring-1 ring-white/15" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold text-white">{displayName}</p>
                <p className="mt-0.5 truncate text-[10px] text-white/40">{roleLabel}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <Link
                to={isPreview ? workspacePath + '/profile' : '/profile'}
                className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 text-[10px] font-bold text-white/55 transition hover:border-white/25 hover:text-white"
              >
                <Icon name="user" size={12} />
                {t('navigation.myProfile')}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label={isPreview ? t('workspace.backToOverview') : t('workspace.signOut')}
                title={isPreview ? t('workspace.backToOverview') : t('workspace.signOut')}
                className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/55 transition hover:border-blaze/50 hover:text-blaze"
              >
                <Icon name={isPreview ? 'arrow-left' : 'logout'} size={13} className="rtl:-scale-x-100" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
