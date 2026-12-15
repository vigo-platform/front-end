import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface AuthLayoutProps {
  children: ReactNode
}

function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()

  return (
    <main className="grid min-h-screen grid-cols-1 gap-4 bg-page p-3 sm:gap-5 sm:p-5 lg:grid-cols-2">
      <section className="relative flex min-h-[calc(100vh-24px)] flex-col rounded-2xl border border-border-default bg-surface px-5 py-6 shadow-sm sm:min-h-[calc(100vh-40px)] sm:px-8 sm:py-8 lg:px-11">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="Vigo" className="inline-flex items-center">
            <img src="/vigo-logo.svg" alt="Vigo" className="vigo-logo h-9 w-auto max-w-[112px] object-contain" />
          </Link>
        </header>

        <div className="my-auto flex w-full justify-center py-8 sm:py-12">
          <div className="relative w-full max-w-[460px] overflow-hidden rounded-[24px] border border-border-default bg-surface p-5 shadow-[0_18px_52px_color-mix(in_srgb,var(--foreground)_9%,transparent)] sm:p-8 lg:p-9">
            <div className="mb-6 flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-fg-muted">
              <span className="size-1.5 rounded-full bg-brand" />
              {t("auth.accountLabel")}
            </div>
            {children}
          </div>
        </div>

        <footer className="flex items-center gap-2 text-[11px] text-fg-secondary">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="size-4 shrink-0"
            aria-hidden="true"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
            <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>{t("ui.A shared space for athletes and coaches.")}</span>
        </footer>
      </section>

      <aside
        className="relative flex min-h-[420px] flex-col justify-center overflow-hidden rounded-[18px] border border-border-default bg-page bg-cover bg-center p-7 sm:min-h-[calc(100vh-40px)] sm:p-10"
        style={{ backgroundImage: 'var(--auth-visual-background, none)' }}
      >
        <div className="mx-auto w-full max-w-[520px]">
          <h2 className="mb-3 text-[30px] leading-[1.25] font-bold tracking-[-1px] text-fg">
            {t("ui.Move with")}
            <br />
            {t("ui.purpose.")}
          </h2>
          <p className="text-[13px] leading-relaxed text-fg-secondary">
            {t("ui.Clear plans. Stronger connections.")}
            <br />
            {t("ui.One place to bring your training together.")}
          </p>
        </div>
      </aside>
    </main>
  )
}

export default AuthLayout
