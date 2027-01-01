import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getAvatarUrl } from '../../coaches/utils/avatar'
import { useAuth } from '../../auth/context/auth-context'
import SelectionRail from '../../../shared/components/ui/SelectionRail'
import PublicNavHover from './PublicNavHover'
import { usePublicNavigation } from './usePublicNavigation'
import ArrowIcon from './ArrowIcon'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import ThemeSwitcher from '../../../shared/components/ThemeSwitcher'
import '../public.css'

interface PublicNavbarProps {
  homePath?: string
  dashboardPath?: string
}

const mobileQuery = '(max-width: 1080px)'

type NavigationIconName = 'home' | 'coach' | 'find' | 'athlete'

/** One visual family: soft filled details, rounded contours, and no link arrows. */
function NavigationIcon({ name }: { name: NavigationIconName }) {
  const drawings = {
    home: <>
      <path d="M7 14.5 16 6.5l9 8v9.25A2.25 2.25 0 0 1 22.75 26H9.25A2.25 2.25 0 0 1 7 23.75Z" fill="currentColor" fillOpacity=".075" stroke="none" />
      <path d="m4.5 16.5 11.5-10L27.5 16.5M7 14.5v9.25A2.25 2.25 0 0 0 9.25 26h13.5A2.25 2.25 0 0 0 25 23.75V14.5M13 26v-7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v7" />
    </>,
    coach: <>
      <rect x="7" y="6" width="18" height="22" rx="3.5" fill="currentColor" fillOpacity=".06" stroke="none" />
      <path d="M11.5 6h-1A3.5 3.5 0 0 0 7 9.5v15a3.5 3.5 0 0 0 3.5 3.5h11a3.5 3.5 0 0 0 3.5-3.5v-15A3.5 3.5 0 0 0 21.5 6h-1" />
      <rect x="11.5" y="3.5" width="9" height="5.5" rx="2.25" fill="currentColor" fillOpacity=".12" />
      <path d="M11 22v-4m5 4v-9m5 9v-6" strokeWidth="2.5" />
      <path d="M11 24.5h10" />
    </>,
    find: <>
      <circle cx="13.5" cy="13.5" r="9" fill="currentColor" fillOpacity=".06" />
      <circle cx="13.5" cy="11.5" r="2.8" fill="currentColor" fillOpacity=".12" />
      <path d="M8.8 18c.9-2 2.5-3 4.7-3s3.8 1 4.7 3M20 20l6.5 6.5" />
    </>,
    athlete: <>
      <circle cx="21.4" cy="6.8" r="3" fill="currentColor" fillOpacity=".12" />
      <path d="m6 13.5 4.5 2 5-4 4.6 3.4 3.4 4.1 4.5-2M19.7 14.6l-5.3 7.1L9 26H4.5M14.4 21.7l6.4 2.5-.7 5" />
      <path d="M4.5 9.5H10M3.5 19.5h5" />
    </>,
  }
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[name]}</svg>
}

function PublicNavbar({ homePath = '/', dashboardPath }: PublicNavbarProps) {
  const { t } = useTranslation()
  const { key, pathname } = useLocation()
  const { isAuthenticated, isInitializing, user, coachProfile } = useAuth()
  const accountPath = dashboardPath ?? '/dashboard'
  const dashboardLabel = t('landing.nav.dashboard')
  const name = (user?.role === 'COACH' ? coachProfile?.display_name : undefined) || user?.display_name || t('landing.nav.account')
  const [menuOpen, setMenuOpen] = useState(false)
  const { active, scrolled, hidden } = usePublicNavigation()
  const menuDialog = useRef<HTMLDialogElement>(null)
  const menuId = useId()
  const titleId = useId()
  const backdropPressed = useRef(false)

  // Close on browser back/forward and on crossing into the desktop layout.
  useEffect(() => {
    menuDialog.current?.close()
  }, [key])

  useEffect(() => {
    const media = window.matchMedia(mobileQuery)
    const update = () => { if (!media.matches) menuDialog.current?.close() }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const root = document.documentElement
    const body = document.body
    const previousRootOverflow = root.style.overflow
    const previousBodyOverflow = body.style.overflow
    root.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    return () => {
      root.style.overflow = previousRootOverflow
      body.style.overflow = previousBodyOverflow
    }
  }, [menuOpen])

  const openMenu = () => {
    const dialog = menuDialog.current
    if (!dialog || dialog.open || !window.matchMedia(mobileQuery).matches) return
    backdropPressed.current = false
    dialog.showModal()
    dialog.scrollTop = 0
    setMenuOpen(true)
  }

  const closeMenu = () => {
    menuDialog.current?.close()
    setMenuOpen(false)
  }

  const [failedAvatar, setFailedAvatar] = useState<string | null>(null)
  const avatar = getAvatarUrl((user?.role === 'COACH' ? coachProfile?.avatar_url : undefined) || user?.avatar_url)
  const accountAvatar = () => (
    <span className="nav-user-avatar">
      {avatar && avatar !== failedAvatar
        ? <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} />
        : (name || user?.email || 'V').trim().slice(0, 1).toUpperCase()}
      <i />
    </span>
  )

  const links: { to: string; label: string; icon: NavigationIconName }[] = [
    { to: '/', label: t('landing.nav.home'), icon: 'home' },
    { to: '/#coaches', label: t('landing.nav.coachTools'), icon: 'coach' },
    { to: '/coaches', label: t('landing.nav.findCoach'), icon: 'find' },
    { to: '/#how-it-works', label: t('landing.athletes'), icon: 'athlete' },
  ]
  const guides = [
    { to: '/for-coaches', label: t('landing.guide.coach.label') },
    { to: '/for-athletes', label: t('landing.guide.athlete.label') },
  ]
  const currentGuide = guides.find(guide => guide.to === pathname.replace(/\/+$/, ''))
  const currentLabel = currentGuide?.label ?? links.find(link => link.to === active)?.label ?? t('landing.nav.home')

  return (
    <header className="public-nav" data-scrolled={scrolled} data-hidden={hidden && !menuOpen}>
      <div className="public-width nav-content">
        <Link to={homePath} onClick={closeMenu} aria-label={t('landing.nav.brandHome')} className="nav-brand">
          <img src="/vigo-logo.svg" alt="Vigo" />
        </Link>
        <nav className="nav-links" aria-label={t('ui.Main navigation')}>
          <span className="nav-track-surface" aria-hidden="true" />
          {links.map(({ to, label, icon }) => (
            <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>
              <span className="nav-link-icon"><NavigationIcon name={icon} /></span>
              <span>{label}</span>
            </Link>
          ))}
          <PublicNavHover />
          <SelectionRail mode="header" value={active} />
        </nav>
        <div className="nav-actions">
          <div className="nav-preferences">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
          {isAuthenticated ? <div className="nav-account signed-in">
            <Link className="nav-dashboard" to={accountPath} aria-label={dashboardLabel}>
              {accountAvatar()}
              <span className="nav-user-text"><strong>{name}</strong><small className="nav-dashboard-full">{dashboardLabel}</small><small className="nav-dashboard-short">{t('navigation.dashboard')}</small></span>
              <ArrowIcon diagonal />
            </Link>
          </div> : <div className="nav-account" data-initializing={isInitializing || undefined}>
            <Link className="nav-login" to="/login">{t('common.signIn')}</Link>
            <Link className="sport-button" to="/register">{t('ui.Get started')} <ArrowIcon diagonal /></Link>
          </div>}
          {isInitializing && !isAuthenticated && <span className="nav-session-pending" role="status">{t('ui.Restoring your session...')}</span>}
          <button type="button" className="nav-menu" aria-controls={menuId} aria-expanded={menuOpen}
            aria-haspopup="dialog" aria-label={t('ui.Open navigation menu') + ' · ' + currentLabel} onClick={openMenu}>
            <span className="nav-menu-bars" aria-hidden="true"><i /><i /><i /></span>
            <span className="nav-menu-current" key={currentLabel}>{currentLabel}</span>
          </button>
        </div>
      </div>

      <dialog ref={menuDialog} id={menuId} aria-labelledby={titleId} className="public-mobile-menu"
        onCancel={event => { event.preventDefault(); closeMenu() }}
        onClose={() => setMenuOpen(menuDialog.current?.open ?? false)}
        onPointerDown={event => { backdropPressed.current = event.target === event.currentTarget }}
        onClick={event => {
          if (backdropPressed.current && event.target === event.currentTarget) closeMenu()
          backdropPressed.current = false
        }}>
        <div className="nav-sheet">
          <div className="nav-sheet-header">
            <h2 id={titleId}>{t('landing.nav.menuTitle')}</h2>
            <button type="button" className="nav-sheet-close" aria-label={t('ui.Close navigation menu')} onClick={closeMenu}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>
            </button>
          </div>
          <nav className="nav-sheet-grid" aria-label={t('ui.Main navigation')}>
            {links.map(({ to, label, icon }) => (
              <Link key={to} to={to} className="nav-sheet-link" aria-current={!currentGuide && active === to ? 'page' : undefined} onClick={closeMenu}>
                <span className="nav-sheet-icon"><NavigationIcon name={icon} /></span>
                <span className="nav-sheet-label">{label}</span>
              </Link>
            ))}
          </nav>

          <div className="nav-sheet-guides">
            {guides.map(({ to, label }) => (
              <Link key={to} to={to} aria-current={currentGuide?.to === to ? 'page' : undefined} onClick={closeMenu}>{label}</Link>
            ))}
          </div>
          {isAuthenticated ? (
            <Link className="nav-sheet-account" to={accountPath} onClick={closeMenu}>
              {accountAvatar()}
              <span className="nav-sheet-account-text"><strong>{dashboardLabel}</strong><small>{name}</small></span>
            </Link>
          ) : (
            <div className="nav-sheet-auth" data-initializing={isInitializing || undefined}>
              <Link to="/register" className="sport-button" onClick={closeMenu}>{t('ui.Get started')}</Link>
              <Link to="/login" className="nav-sheet-login" onClick={closeMenu}>{t('common.signIn')}</Link>
            </div>
          )}
          {isInitializing && !isAuthenticated && <span className="nav-session-pending nav-sheet-pending" role="status">{t('ui.Restoring your session...')}</span>}

          <div className="nav-sheet-preferences">
            <div className="nav-sheet-preference">
              <span>{t('language.switch')}</span>
              <LanguageSwitcher />
            </div>
            <div className="nav-sheet-preference">
              <span>{t('landing.nav.theme')}</span>
              <ThemeSwitcher />
            </div>
          </div>
        </div>
      </dialog>
    </header>
  )
}

export default PublicNavbar
