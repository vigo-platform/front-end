import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import ThemeSwitcher from '../../../shared/components/ThemeSwitcher'

type Section = 'overview' | 'files' | 'notifications' | 'profile'
function Glyph({ name, className = 'h-4 w-4' }: { name: 'user' | 'bell' | 'moon' | 'pulse'; className?: string }) {
  const paths = {
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></>,
    moon: <path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z"/>,
    pulse: <path d="M3 12h4l2.2-6 4.1 12 2.2-6H21"/>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>
}
export default function AthleteWorkspaceShell({ children, active = 'overview' }: { children: ReactNode; active?: Section }) {
  const { t, i18n } = useTranslation()
  const { isPreview } = useAuth()
  const root = isPreview ? '/_preview/athlete' : '/athlete'
  const nav: { key: Section; to: string; label: string }[] = [
    { key: 'overview', to: root, label: 'athleteDashboard.overview' },
    { key: 'files', to: root + '/files', label: 'athleteDashboard.myFiles' },
    { key: 'notifications', to: root + '/notifications', label: 'athleteDashboard.notifications' },
    { key: 'profile', to: root + '/profile', label: 'athleteDashboard.profile' },
  ]
  return <main className="athlete-workspace min-h-screen bg-page px-2 py-2 text-fg sm:px-4 sm:py-4">
    <div className="mx-auto flex min-h-[calc(100vh-1rem)] max-w-[1600px] flex-col overflow-hidden rounded-[24px] border border-border-default bg-surface-subtle px-4 sm:min-h-[calc(100vh-2rem)] sm:px-7">
      <header className="flex min-h-[62px] flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-border-default py-3">
        <Link to={root} className="order-1 flex items-center gap-2 text-sm font-bold text-fg" aria-label="Vigo">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand text-on-brand"><Glyph name="pulse" className="h-5 w-5"/></span>
          <span>Vigo <span className="hidden sm:inline">/ {t('athleteDashboard.brand')}</span></span>
        </Link>
        <nav aria-label={t('navigation.main')} className="order-3 flex w-full items-center justify-center gap-4 overflow-x-auto sm:order-2 sm:w-auto sm:gap-7">
          {nav.map(item => <Link key={item.key} to={item.to} aria-current={item.key === active ? 'page' : undefined} className={'whitespace-nowrap border-b-2 px-0.5 py-2 text-[11px] transition-colors ' + (item.key === active ? 'border-brand font-bold text-fg' : 'border-transparent text-fg-secondary hover:text-fg')}>{t(item.label)}</Link>)}
        </nav>
        <div className="order-2 flex items-center gap-2 sm:order-3">
          <Link to={root + '/profile'} aria-label={t('athleteDashboard.profile')} className="workspace-icon"><Glyph name="user"/></Link>
          <Link to={root + '/notifications'} aria-label={t('athleteDashboard.notifications')} className="workspace-icon"><Glyph name="bell"/></Link>
          <ThemeSwitcher />
          <button type="button" onClick={() => void i18n.changeLanguage(i18n.resolvedLanguage?.startsWith('fa') ? 'en' : 'fa')} className="rounded-full border border-border-default px-3 py-2 text-[10px] font-semibold text-fg">{i18n.resolvedLanguage?.startsWith('fa') ? 'English' : 'فارسی'}</button>
        </div>
      </header>
      <div className="flex-1 py-5 sm:py-6">{children}</div>
      <footer className="flex flex-col justify-between gap-2 border-t border-border-default py-4 text-[10px] text-fg-muted sm:flex-row"><span>Vigo · {t('athleteDashboard.brand')}</span><span>{t('athleteDashboard.sessionNotice')}</span></footer>
    </div>
  </main>
}