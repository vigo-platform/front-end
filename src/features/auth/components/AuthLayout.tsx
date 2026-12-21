import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'
import ThemeSwitcher from '../../../shared/components/ThemeSwitcher'
import { HeroContours } from '../../../shared/components/ui/VigoTrace'

interface AuthLayoutProps {
  children: ReactNode
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()

  return (
    <main className="auth-redesign min-h-screen">
      <section className="auth-redesign__form-side">
        <header className="auth-redesign__header">
          <Link to="/" aria-label="Vigo" className="auth-redesign__logo">
            <img src="/vigo-logo.svg" alt="Vigo" className="vigo-logo" />
          </Link>
          <div className="auth-header-actions">
            <div className="auth-header-preferences"><LanguageSwitcher /><ThemeSwitcher /></div>
            <Link to="/" className="auth-redesign__back" aria-label={t('auth.backToHome')}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span>{t('auth.backToHome')}</span>
            </Link>
          </div>
        </header>
        <div className="auth-redesign__content">
          <div className="auth-redesign__card">
            {children}
          </div>
        </div>
      </section>

      <aside className="auth-redesign__visual" aria-hidden="true">
        <div className="auth-redesign__visual-image" />
        <div className="auth-redesign__visual-overlay" />
        <HeroContours className="auth-redesign__contours" />
        <div className="auth-redesign__visual-copy">
          <h2>{t('auth.move')}<br /><b>{t('auth.purpose')}</b></h2>
          <p>{t('auth.sharedSpace')}</p>
        </div>
      </aside>
    </main>
  )
}
