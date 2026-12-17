import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface AuthLayoutProps {
  children: ReactNode
}

function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()

  return (
    <main className="auth-redesign min-h-screen">
      <section className="auth-redesign__form-side">
        <header className="auth-redesign__header">
          <Link to="/" aria-label="Vigo" className="auth-redesign__logo">
            <img src="/vigo-logo.svg" alt="Vigo" className="vigo-logo" />
          </Link>
          <Link to="/" className="auth-redesign__back">{t('auth.backToHome')}</Link>
        </header>

        <div className="auth-redesign__content">
          <div className="auth-redesign__eyebrow"><span aria-hidden="true" />{t('auth.trainClearly')}</div>
          <div className="auth-redesign__card">
            {children}
          </div>
          <p className="auth-redesign__footnote">{t('auth.sharedSpace')}</p>
        </div>
      </section>

      <aside className="auth-redesign__visual" aria-label="Vigo">
        <div className="auth-redesign__visual-image" />
        <div className="auth-redesign__visual-overlay" />
        <div className="auth-redesign__visual-copy">
          <span>{t('auth.trainClearly')}</span>
          <h2>{t('auth.move')}<br /><b>{t('auth.purpose')}</b></h2>
          <p>{t('auth.onePlace')}</p>
        </div>
        <div className="auth-redesign__visual-mark" aria-hidden="true">V.</div>
      </aside>
    </main>
  )
}
export default AuthLayout
