import { isPersianLanguage } from '../../utils/language'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'

type Section = 'overview' | 'files' | 'notifications' | 'profile' | 'orders' | 'subscriptions' | 'settings' | 'coaches'

function Pulse() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l2.2-6 4.1 12 2.2-6H21"/></svg>
}

function Glyph({ type }: { type: 'user' | 'bell' | 'file' | 'purchase' | 'settings' | 'coach' }) {
  const paths = {
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19 13.5a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-4v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>,
    bell: <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></>,
    purchase: <><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
    coach: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/></>,
  }
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>
}

export default function AthleteWorkspaceShell({ children, active = 'overview' }: { children: ReactNode; active?: Section }) {
  const { t, i18n } = useTranslation()
  const { isPreview, user } = useAuth()
  const [drawer, setDrawer] = useState(false)
  const isFa = isPersianLanguage(i18n)
  const root = isPreview ? '/_preview/athlete' : '/athlete'
  const nav: { key: Section; to: string; label: string; icon: 'overview' | 'file' | 'bell' | 'user' | 'purchase' | 'settings' | 'coach' }[] = [
    { key: 'overview', to: root, label: 'athleteDashboard.overview', icon: 'overview' },
    { key: 'files', to: root + '/files', label: 'athleteDashboard.myFiles', icon: 'file' },
    { key: 'orders', to: root + '/orders', label: 'navigation.orders', icon: 'purchase' },
    { key: 'subscriptions', to: root + '/subscriptions', label: 'navigation.subscriptions', icon: 'purchase' },
    { key: 'coaches', to: root + '/coaches', label: 'navigation.discoverCoaches', icon: 'coach' },
    { key: 'notifications', to: root + '/notifications', label: 'athleteDashboard.notifications', icon: 'bell' },
    { key: 'profile', to: root + '/profile', label: 'athleteDashboard.profile', icon: 'user' },
    { key: 'settings', to: root + '/settings', label: 'navigation.settings', icon: 'settings' },
  ]

  return (
    <main className="athlete-workspace" dir={isFa ? 'rtl' : 'ltr'}>
      <div className="athlete-shell">
        <aside className={`athlete-sidebar ${drawer ? 'is-open' : ''}`}>
          <div className="athlete-brand">
            <Link to={root} aria-label="Vigo">
              <span className="athlete-brand-mark"><Pulse /></span>
              <span><b>VIGO</b><small>{t('athleteDashboard.brand')}</small></span>
            </Link>
            <button type="button" className="athlete-mobile-close" onClick={() => setDrawer(false)} aria-label={t('athleteDashboard.closeMenu')}>×</button>
          </div>
          <nav aria-label={t('navigation.main')} className="athlete-nav">
            <small>{t('navigation.main')}</small>
            {nav.map(item => (
              <Link key={item.key} to={item.to} aria-current={item.key === active ? 'page' : undefined} onClick={() => setDrawer(false)} className={`athlete-nav-item ${item.key === active ? 'active' : ''}`}>
                <span className="athlete-nav-icon">{item.icon === 'overview' ? <Pulse /> : <Glyph type={item.icon === 'settings' ? 'settings' : item.icon === 'file' ? 'file' : item.icon === 'bell' ? 'bell' : item.icon === 'purchase' ? 'purchase' : item.icon === 'coach' ? 'coach' : 'user'} />}</span>
                <span>{t(item.label)}</span>
              </Link>
            ))}
            <Link to="/" className="athlete-nav-item"><span className="athlete-nav-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg></span><span>{t('athleteDashboard.vigoWebsite')}</span></Link>
          </nav>
          <div className="athlete-sidebar-account">
            {user?.avatar_url ? <img src={user.avatar_url} alt="" /> : <span>{(user?.display_name || user?.email || 'V').slice(0, 1)}</span>}
            <div><b>{user?.display_name || user?.email || t('workspace.memberName')}</b><small>{t('workspace.athleteAccount')}</small></div>
          </div>
        </aside>
        {drawer && <button type="button" className="athlete-backdrop" onClick={() => setDrawer(false)} aria-label={t('athleteDashboard.closeMenu')} />}
        <div className="athlete-main">
          <header className="athlete-topbar">
            <button type="button" className="athlete-menu" onClick={() => setDrawer(true)} aria-label={t('athleteDashboard.openMenu')}>☰</button>
            <div className="athlete-top-actions">
              <Link to={root + '/notifications'} aria-label={t('athleteDashboard.notifications')} className="athlete-top-icon"><Glyph type="bell" /></Link>
              <Link to={root + '/profile'} aria-label={t('athleteDashboard.profile')} className="athlete-top-icon"><Glyph type="user" /></Link>
            </div>
          </header>
          <div className="athlete-content">{children}</div>
          <footer className="athlete-footer"><span>Vigo · {t('athleteDashboard.brand')}</span><span>{t('athleteDashboard.sessionNotice')}</span></footer>
        </div>
      </div>
    </main>
  )
}
