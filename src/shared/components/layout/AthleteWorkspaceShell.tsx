import { isPersianLanguage } from '../../utils/language'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import LoadingButton from '../feedback/LoadingButton'
import './athlete-workspace.css'

type Section = 'overview' | 'files' | 'notifications' | 'profile' | 'orders' | 'subscriptions' | 'settings' | 'coaches'

type IconName = 'overview' | 'user' | 'bell' | 'file' | 'purchase' | 'subscription' | 'settings' | 'coach' | 'globe' | 'menu' | 'close' | 'logout'

function Glyph({ type }: { type: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    subscription: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h6m-3-3v6"/></>,
    globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>,
    menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19 13.5a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-4v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>,
    bell: <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></>,
    purchase: <><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
    coach: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/></>,
  }
  return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>
}

function Avatar({ url, name }: { url?: string | null; name: string }) {
  const [failedUrl, setFailedUrl] = useState('')
  return <span className="athlete-avatar">{url && url !== failedUrl
    ? <img src={url} alt="" onError={() => setFailedUrl(url)} />
    : name.trim().slice(0, 1).toUpperCase() || 'V'}</span>
}

export default function AthleteWorkspaceShell({ children, active = 'overview', unread }: { children: ReactNode; active?: Section; unread?: number }) {
  const { t, i18n } = useTranslation()
  const { isPreview, user, signOut } = useAuth()
  const navigate = useNavigate()
  const [drawer, setDrawer] = useState(false)
  const menuRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const isFa = isPersianLanguage(i18n)
  const root = isPreview ? '/_preview/athlete' : '/athlete'
  const displayName = user?.display_name || user?.email || t('workspace.memberName')
  const nav: { key: Section; label: string; icon: IconName }[] = [
    { key: 'overview', label: 'athleteDashboard.overview', icon: 'overview' },
    { key: 'subscriptions', label: 'navigation.subscriptions', icon: 'subscription' },
    { key: 'files', label: 'athleteDashboard.myFiles', icon: 'file' },
    { key: 'orders', label: 'navigation.orders', icon: 'purchase' },
    { key: 'coaches', label: 'navigation.discoverCoaches', icon: 'coach' },
    { key: 'notifications', label: 'athleteDashboard.notifications', icon: 'bell' },
    { key: 'profile', label: 'athleteDashboard.profile', icon: 'user' },
    { key: 'settings', label: 'navigation.settings', icon: 'settings' },
  ]
  const closeDrawer = useCallback(() => {
    setDrawer(false)
    requestAnimationFrame(() => menuRef.current?.focus())
  }, [])
  useEffect(() => {
    if (!drawer) return
    closeRef.current?.focus()
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
      if (event.key === 'Tab') {
        const targets = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)') ?? [])
        const first = targets[0], last = targets.at(-1)
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }
    const desktop = window.matchMedia('(min-width: 761px)')
    const resize = () => { if (desktop.matches) setDrawer(false) }
    window.addEventListener('keydown', escape)
    desktop.addEventListener('change', resize)
    return () => {
      window.removeEventListener('keydown', escape)
      desktop.removeEventListener('change', resize)
    }
  }, [drawer, closeDrawer])

  async function handleSignOut() {
    if (isPreview) {
      closeDrawer()
      navigate(root, { replace: true })
      return
    }
    await signOut()
    navigate('/login', { replace: true })
  }

  const navLink = (item: typeof nav[number]) => (
    <Link key={item.key} to={item.key === 'overview' ? root : root + '/' + item.key}
      aria-current={item.key === active ? 'page' : undefined} onClick={drawer ? closeDrawer : undefined}
      className={`athlete-nav-item ${item.key === active ? 'active' : ''}`}>
      <span className="athlete-nav-icon"><Glyph type={item.icon}/></span>
      <span className="athlete-nav-label">{t(item.label)}</span>
      {item.key === 'notifications' && !!unread && <b className="athlete-nav-count">{unread.toLocaleString(isFa ? 'fa-IR' : 'en-US')}</b>}
    </Link>
  )

  return (
    <div className="athlete-workspace" dir={isFa ? 'rtl' : 'ltr'}>
      <div className="athlete-shell">
        <aside ref={sidebarRef} role={drawer ? "dialog" : undefined} aria-modal={drawer || undefined} aria-label={t('navigation.main')} id="athlete-workspace-navigation" className={`athlete-sidebar ${drawer ? 'is-open' : ''}`}>
          <div className="athlete-brand">
            <Link to={root} onClick={drawer ? closeDrawer : undefined} aria-label="Vigo">
              <span className="athlete-brand-mark"><Glyph type="overview"/></span>
              <span><b>VIGO</b><small>{t('athleteDashboard.brand')}</small></span>
            </Link>
            <button type="button" ref={closeRef} className="athlete-mobile-close" onClick={closeDrawer} aria-label={t('athleteDashboard.closeMenu')}><Glyph type="close"/></button>
          </div>
          <nav aria-label={t('navigation.main')} className="athlete-nav">
            <small>{t('navigation.main')}</small>
            {nav.slice(0, 6).map(navLink)}
            <Link to="/" className="athlete-nav-item" onClick={drawer ? closeDrawer : undefined}><span className="athlete-nav-icon"><Glyph type="globe"/></span><span className="athlete-nav-label">{t('athleteDashboard.vigoWebsite')}</span></Link>
            <small className="athlete-nav-account-label">{t('workspace.account')}</small>
            {nav.slice(6).map(navLink)}
          </nav>
          <div className="athlete-sidebar-bottom">
            <Link to={root + '/profile'} className="athlete-sidebar-account" onClick={drawer ? closeDrawer : undefined}>
              <Avatar url={user?.avatar_url} name={displayName}/>
              <div><b title={displayName}>{displayName}</b><small>{t('workspace.athleteAccount')}</small></div>
            </Link>
            <LoadingButton className="athlete-logout" onAction={handleSignOut}>
              <Glyph type="logout"/><span>{t(isPreview ? 'workspace.backToOverview' : 'workspace.signOut')}</span>
            </LoadingButton>
          </div>
        </aside>
        {drawer && <button type="button" className="athlete-backdrop" tabIndex={-1} onClick={closeDrawer} aria-label={t('athleteDashboard.closeMenu')}/>}
        <div className="athlete-main" inert={drawer}>
          <header className="athlete-topbar">
            <button type="button" ref={menuRef} className="athlete-menu" onClick={() => setDrawer(true)} aria-label={t('athleteDashboard.openMenu')} aria-controls="athlete-workspace-navigation" aria-expanded={drawer}><Glyph type="menu"/></button>
            <div className="athlete-top-title"><small>{t('athleteDashboard.brand')}</small><b>{t(nav.find(item => item.key === active)!.label)}</b></div>
            <div className="athlete-top-actions">
              <Link to={root + '/notifications'} aria-label={t('athleteDashboard.notifications')} className="athlete-top-icon"><Glyph type="bell"/>{!!unread && <span className="athlete-notification-dot"/>}</Link>
              <Link to={root + '/profile'} aria-label={t('athleteDashboard.profile')} className="athlete-top-user"><Avatar name={displayName} url={user?.avatar_url}/><b>{displayName}</b></Link>
            </div>
          </header>
          <main className="athlete-content">{children}<footer className="athlete-footer">Vigo · {t('athleteDashboard.brand')}</footer></main>
        </div>
      </div>
    </div>
  )
}
