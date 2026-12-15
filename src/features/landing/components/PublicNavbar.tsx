import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ArrowIcon from './ArrowIcon'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import ThemeSwitcher from '../../../shared/components/ThemeSwitcher'

interface PublicNavbarProps {
  homePath?: string
  dashboardPath?: string
}

function PublicNavbar({ homePath = '/', dashboardPath }: PublicNavbarProps) {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-30 border-b border-border-default/50 bg-page/80 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[76px] max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        <Link to={homePath} aria-label="Vigo home" className="inline-flex shrink-0 items-center">
          <img src="/vigo-logo.svg" alt="Vigo" className="vigo-logo h-10 w-auto max-w-[132px] object-contain" />
        </Link>

        <nav aria-label={t('ui.Main navigation')} className="hidden items-center gap-5 md:flex">
          {dashboardPath ? (
            <Link to={dashboardPath} className="text-[12px] font-semibold text-fg transition hover:text-success-fg">
              {t('ui.Back to dashboard')}
            </Link>
          ) : (
            <>
              <Link to="/coaches" className="text-[12px] font-semibold text-fg transition hover:text-success-fg">{t('ui.Find a coach')}</Link>
              <Link to="/coaches/apply" className="text-[12px] font-semibold text-fg transition hover:text-success-fg">{t('ui.Apply to become a coach')}</Link>
              <Link to="/login" className="text-[12px] font-semibold text-fg transition hover:text-success-fg">{t('ui.Log in')}</Link>
              <Link to="/register" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-[12px] font-semibold text-on-brand transition hover:bg-brand-hover">
                {t('ui.Get started')} <ArrowIcon />
              </Link>
            </>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <ThemeSwitcher />
          <button
            type="button"
            aria-label={menuOpen ? t('ui.Close navigation menu') : t('ui.Open navigation menu')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(open => !open)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-default text-fg md:hidden"
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label={t('ui.Mobile navigation')} className="border-t border-border-default/60 bg-page/90 px-5 py-4 backdrop-blur-xl md:hidden">
          <div className="flex flex-col gap-4">
            {dashboardPath ? (
              <Link to={dashboardPath} onClick={closeMenu} className="text-sm font-semibold text-fg">{t('ui.Back to dashboard')}</Link>
            ) : (
              <>
                <Link to="/coaches" onClick={closeMenu} className="text-sm font-semibold text-fg">{t('ui.Find a coach')}</Link>
                <Link to="/coaches/apply" onClick={closeMenu} className="text-sm font-semibold text-fg">{t('ui.Apply to become a coach')}</Link>
                <Link to="/login" onClick={closeMenu} className="text-sm font-semibold text-fg">{t('ui.Log in')}</Link>
                <Link to="/register" onClick={closeMenu} className="text-sm font-semibold text-success-fg">{t('ui.Get started')}</Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}

export default PublicNavbar
