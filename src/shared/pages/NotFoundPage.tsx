import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function NotFoundPage() {
  const { i18n } = useTranslation()
  const fa = !i18n.resolvedLanguage?.startsWith('en')

  return (
    <main data-page="not-found" className="flex min-h-screen flex-col items-center justify-center bg-page px-4 py-16 text-fg">
      <section className="w-full max-w-lg rounded-3xl border border-border-default bg-surface p-8 text-center shadow-sm sm:p-10">
        <img src="/vigo-logo.svg" alt="Vigo" className="mx-auto h-9 w-auto" />
        <p className="mt-6 text-sm font-extrabold tracking-widest text-brand" dir="ltr">404</p>
        <h1 className="mt-3 text-2xl font-extrabold leading-snug text-fg sm:text-3xl">
          {fa ? 'صفحه موردنظر پیدا نشد' : 'This page could not be found'}
        </h1>
        <p className="mt-3 text-sm leading-7 text-fg-secondary">
          {fa
            ? 'ممکن است آدرس تغییر کرده باشد یا اشتباه وارد شده باشد. می‌توانید به صفحه اصلی یا فهرست مربیان بروید.'
            : 'The address may have changed or been mistyped. You can continue from the homepage or the coach directory.'}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand transition hover:brightness-110">
            {fa ? 'بازگشت به خانه' : 'Back to home'}
          </Link>
          <Link to="/coaches" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-default bg-surface px-5 py-2.5 text-sm font-bold text-fg transition hover:bg-surface-muted">
            {fa ? 'مشاهده مربیان' : 'Browse coaches'}
          </Link>
        </div>
      </section>
    </main>
  )
}
