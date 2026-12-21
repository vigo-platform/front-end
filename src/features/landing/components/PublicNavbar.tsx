import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getAvatarUrl } from '../../coaches/utils/avatar'
import { useAuth } from '../../auth/context/auth-context'
import ArrowIcon from './ArrowIcon'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import ThemeSwitcher from '../../../shared/components/ThemeSwitcher'
import '../public.css'

interface PublicNavbarProps {
  homePath?: string
  dashboardPath?: string
}

function faLabel(language: string | undefined, fa: string, en: string) { return language?.startsWith('fa') ? fa : en }

function PublicNavbar({ homePath = '/', dashboardPath }: PublicNavbarProps) {
  const { t, i18n } = useTranslation()
  const { pathname, hash } = useLocation()
  const { isAuthenticated, isInitializing, user } = useAuth()
  const accountPath = dashboardPath ?? '/dashboard'
  const dashboardLabel = faLabel(i18n.resolvedLanguage, 'داشبورد من', 'My dashboard')
  const fa = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null)
  const avatar = getAvatarUrl(user?.avatar_url)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeMenu = () => setMenuOpen(false)
  const links = [
    ['/', fa ? 'خانه' : 'Home'],
    ['/#coaches', fa ? 'امکانات مربی' : 'Coach tools'],
    ['/coaches', fa ? 'یافتن مربی' : 'Find a coach'],
    ['/#how-it-works', fa ? 'برای ورزشکاران' : 'For athletes'],
  ]
  const active = pathname === '/' && ['#coaches', '#how-it-works'].includes(hash) ? `/${hash}`
    : pathname.startsWith('/coaches/') && pathname !== '/coaches/apply' ? '/coaches' : pathname

  return (
    <header className="public-nav" data-scrolled={scrolled} onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) {
        closeMenu()
        menuButton.current?.focus()
      }
    }}>
      <div className="public-width nav-content">
        <Link to={homePath} onClick={closeMenu} aria-label="Vigo" className="nav-brand">
          <img src="/vigo-logo.svg" alt="Vigo" />
        </Link>
        <nav id="public-links" aria-label={t('ui.Main navigation')} className={menuOpen ? 'is-open' : ''}>
          {links.map(([to, label]) => (
            <Link key={to} to={to} onClick={closeMenu} aria-current={active === to ? 'page' : undefined}>{label}</Link>
          ))}
          {!isAuthenticated && !isInitializing && <Link className="mobile-login" to="/login" onClick={closeMenu}>{t('ui.Log in')}</Link>}
        </nav>
        <div className="nav-actions">
          <div className="nav-preferences">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
          {isAuthenticated ? <div className="nav-account signed-in">
            <Link className="nav-dashboard" to={accountPath} onClick={closeMenu}>
              <span className="nav-user-avatar">{avatar && avatar !== failedAvatar ? <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} /> : (user?.display_name || user?.email || 'V').trim().slice(0, 1).toUpperCase()}<i /></span>
              <span className="nav-user-text"><strong>{user?.display_name || (fa ? 'حساب من' : 'My account')}</strong><small>{dashboardLabel}</small></span>
              <ArrowIcon diagonal />
            </Link>
          </div> : !isInitializing && <div className="nav-account">
            <Link className="nav-login" to="/login">{t('ui.Log in')}</Link>
            <Link className="sport-button" to="/register" onClick={closeMenu}>{t('ui.Get started')} <ArrowIcon diagonal /></Link>
          </div>}
          <button ref={menuButton} type="button" className="nav-menu" aria-controls="public-links" aria-expanded={menuOpen}
            aria-label={menuOpen ? t('ui.Close navigation menu') : t('ui.Open navigation menu')}
            onClick={() => setMenuOpen(open => !open)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d={menuOpen ? 'm6 6 12 12M18 6 6 18' : 'M3 6h18M3 12h18M3 18h18'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  )
}

export default PublicNavbar
