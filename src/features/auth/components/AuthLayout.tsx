import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface AuthLayoutProps {
  children: ReactNode
}

function AuthLayout({ children }: AuthLayoutProps) {
  const { t, i18n } = useTranslation()
  const isPersian = i18n.resolvedLanguage?.startsWith('fa') ?? false

  return (
    <main className="auth-redesign min-h-screen">
      <section className="auth-redesign__form-side">
        <header className="auth-redesign__header">
          <Link to="/" aria-label="Vigo" className="auth-redesign__logo">
            <img src="/vigo-logo.svg" alt="Vigo" className="vigo-logo" />
          </Link>
          <Link to="/" className="auth-redesign__back">{isPersian ? 'بازگشت به خانه' : 'Back to home'}</Link>
        </header>

        <div className="auth-redesign__content">
          <div className="auth-redesign__eyebrow"><span /> VIGO / YOUR JOURNEY</div>
          <div className="auth-redesign__card">
            {children}
          </div>
          <p className="auth-redesign__footnote">{isPersian ? 'فضایی مشترک برای ورزشکاران و مربیان.' : 'A shared space for athletes and coaches.'}</p>
        </div>
      </section>

      <aside className="auth-redesign__visual" aria-label="Vigo">
        <div className="auth-redesign__visual-image" />
        <div className="auth-redesign__visual-overlay" />
        <div className="auth-redesign__visual-copy">
          <span>VIGO / YOUR JOURNEY</span>
          <h2>{isPersian ? <>بخشی از یک<br /><b>تغییر واقعی</b> باش.</> : <>Be a part of<br />something <b>stronger.</b></>}</h2>
          <p>{isPersian ? 'با برنامه‌ای متناسب با خودت، مسیر پیشرفت را شروع کن.' : 'Find your rhythm. Build your strength. Keep moving forward.'}</p>
        </div>
        <div className="auth-redesign__visual-mark">V.</div>
      </aside>
    </main>
  )
}

export default AuthLayout
