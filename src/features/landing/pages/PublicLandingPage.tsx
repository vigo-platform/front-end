import { Link } from 'react-router-dom'
import ArrowIcon from '../components/ArrowIcon'
import BrandMark from '../components/BrandMark'
import PublicNavbar from '../components/PublicNavbar'
import { useTranslation } from 'react-i18next'

const features = [
  {
    number: '01',
    title: 'Find the right coach',
    description:
      'Explore coach profiles, compare their specialties, and start a coaching relationship that fits your goals.',
    tag: 'Coach discovery',
    image: '/images/landing/feature-coach-discovery.jpg',
  },
  {
    number: '02',
    title: 'Build structured workouts',
    description:
      'Coaches can organize training with sections, rounds, exercises, and sets in one clear workout builder.',
    tag: 'Workout builder',
    image: '/images/landing/feature-workout-builder.jpg',
  },
  {
    number: '03',
    title: 'Keep training connected',
    description:
      'Athletes follow their assigned workouts and record what they actually completed.',
    tag: 'Workout execution',
    image: '/images/landing/feature-workout-execution.jpg',
  },
  {
    number: '04',
    title: 'Review and give feedback',
    description:
      'Bring planned exercises and completed results into the same coaching workflow.',
    tag: 'Training feedback',
    image: '/images/landing/feature-training-feedback.jpg',
  },
]

const steps = [
  {
    number: '01',
    title: 'Discover',
    description:
      'Athletes explore coach profiles and find a training partner who matches their needs.',
    image: '/images/landing/process-discover.jpg',
  },
  {
    number: '02',
    title: 'Plan',
    description:
      'Coaches create structured workouts and share them with the athletes they work with.',
    image: '/images/landing/process-planning.jpg',
  },
  {
    number: '03',
    title: 'Train',
    description:
      'Athletes follow the plan, record their results, and keep the training process organized.',
    image: '/images/landing/process-training.jpg',
  },
]

function PublicLandingPage() {
  const { t } = useTranslation()
  return (
    <main className="overflow-x-clip bg-page text-fg">
      <PublicNavbar />

      <section className="landing-hero relative flex min-h-[calc(100svh-76px)] items-center overflow-hidden text-white">
        <div className="mx-auto w-full max-w-[1240px] px-5 py-24 sm:px-8 sm:py-28 lg:px-10">
          <div className="max-w-[680px]">
            <p className="mb-6 text-[11px] font-semibold uppercase tracking-[2px] text-white/75">
              {t("ui.A better way to train together")}
            </p>

            <h1 className="max-w-[650px] text-[clamp(44px,6.2vw,78px)] leading-[1.06] font-extrabold tracking-[-3px]">
              {t("ui.Better coaching.")}
              <br />
              {t("ui.Smarter training.")}
              <br />
              <span className="text-brand">{t("ui.Stronger progress.")}</span>
            </h1>

            <p className="mt-7 max-w-[510px] text-[15px] leading-[1.9] text-white/80 sm:text-[17px]">
              {t('ui.Vigo brings coaches and athletes into one connected space — from finding the right coach to planning, completing, and reviewing every workout.')}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex h-[54px] items-center justify-center gap-3 rounded-full bg-brand px-7 text-[13px] font-bold text-on-brand transition hover:-translate-y-0.5 hover:bg-brand-hover"
              >
                {t("ui.Start your journey")} <ArrowIcon />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-[54px] items-center justify-center gap-2 rounded-full border border-white/40 px-7 text-[13px] font-semibold text-white transition hover:border-white hover:bg-white/10"
              >
                {t("ui.Explore how it works")} <ArrowIcon diagonal />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="bg-sidebar py-20 text-sidebar-fg sm:py-24">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[2px] text-brand">{t("ui.One platform, two perspectives")}</p>
              <h2 className="mt-5 max-w-[430px] text-[36px] leading-[1.13] font-bold tracking-[-1.8px] sm:text-[48px]">
                {t("ui.Your training, connected.")}
              </h2>
              <p className="mt-5 max-w-[390px] text-[13px] leading-[1.9] text-white/75">
                {t('ui.Less time managing scattered information. More clarity around the work that happens between coach and athlete.')}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <article id="athletes" className="rounded-[24px] border border-sidebar-fg/10 bg-surface/[0.06] p-7 sm:p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-fg">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                    <circle cx="12" cy="7" r="3" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M5 20c.5-3.5 2.8-5.5 7-5.5s6.5 2 7 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </div>
                <p className="mt-7 text-[10px] font-bold uppercase tracking-[1.7px] text-brand">{t("ui.For athletes")}</p>
                <h3 className="mt-3 text-[22px] font-bold tracking-[-0.7px]">{t("ui.Own your routine.")}</h3>
                <p className="mt-3 text-[12px] leading-[1.9] text-sidebar-muted">
                  {t('ui.Discover coaches, connect with the right one, follow your assigned workouts, and record your training results.')}
                </p>
                <Link to="/register" className="mt-7 inline-flex items-center gap-2 text-[11px] font-semibold text-brand hover:gap-3">
                  {t("ui.Join as an athlete")} <ArrowIcon />
                </Link>
              </article>

              <article id="coaches" className="rounded-[24px] border border-sidebar-fg/10 bg-surface/[0.06] p-7 sm:p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface/10 text-brand">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                    <path d="M4 19h16M6 16V8m6 8V5m6 11v-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                    <path d="M4 8h4m2-3h4m2 6h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                </div>
                <p className="mt-7 text-[10px] font-bold uppercase tracking-[1.7px] text-brand">{t("ui.For coaches")}</p>
                <h3 className="mt-3 text-[22px] font-bold tracking-[-0.7px]">{t("ui.Coach with clarity.")}</h3>
                <p className="mt-3 text-[12px] leading-[1.9] text-sidebar-muted">
                  {t('ui.Present your coaching profile, organize exercises into structured workouts, and review what your athletes complete.')}
                </p>
                <Link to="/coaches/apply" className="mt-7 inline-flex items-center gap-2 text-[11px] font-semibold text-brand hover:gap-3">
                  {t("ui.Apply to become a coach")} <ArrowIcon />
                </Link>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20 sm:py-28">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[620px] text-center">
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-success-fg">{t("ui.A simple training cycle")}</p>
            <h2 className="mt-4 text-[36px] leading-tight font-bold tracking-[-1.8px] sm:text-[48px]">
              {t("ui.From first connection to every rep.")}
            </h2>
            <p className="mt-5 text-[13px] leading-[1.9] text-fg-secondary">
              {t('ui.Keep the coaching journey in sequence, with a shared place for the plan and the work completed along the way.')}
            </p>
          </div>

          <div className="relative mt-16 grid gap-5 md:grid-cols-3">
            <div className="absolute left-[16.5%] right-[16.5%] top-8 hidden border-t border-dashed border-border-strong md:block" />
            {steps.map((step) => (
              <article
                key={step.number}
                className="relative isolate overflow-hidden rounded-[24px] border border-border-default bg-cover bg-center p-7 text-white sm:p-8"
                style={{ backgroundImage: `linear-gradient(180deg, rgba(10, 15, 20, 0.48), rgba(10, 15, 20, 0.88)), url("${step.image}")` }}
              >
                <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border-[6px] border-white/20 bg-brand text-[14px] font-extrabold text-on-brand">
                  {step.number}
                </div>
                <h3 className="mt-7 text-[20px] font-bold tracking-[-0.6px]">{t('ui.' + step.title)}</h3>
                <p className="mt-3 text-[12px] leading-[1.9] text-white/80">{t('ui.' + step.description)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface-muted py-20 sm:py-24">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-7 md:flex-row md:items-end">
            <div className="max-w-[600px]">
              <p className="text-[10px] font-bold uppercase tracking-[2px] text-success-fg">{t("ui.The essentials, together")}</p>
              <h2 className="mt-4 text-[36px] leading-tight font-bold tracking-[-1.8px] sm:text-[48px]">
                {t("ui.Everything around the workout.")}
              </h2>
            </div>
            <p className="max-w-[350px] text-[12px] leading-[1.9] text-fg-secondary">
              {t('ui.Purpose-built tools for the everyday workflow of bodybuilding coaches and athletes.')}
            </p>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="group relative isolate flex min-h-[280px] flex-col overflow-hidden rounded-[22px] border border-border-default bg-cover bg-center p-6 text-white transition hover:-translate-y-1 hover:shadow-[0_18px_45px_rgba(35,42,23,0.18)]"
                style={{ backgroundImage: `linear-gradient(180deg, rgba(10, 15, 20, 0.38), rgba(10, 15, 20, 0.9)), url("${feature.image}")` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-[1px] text-white/75">{feature.number}</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition group-hover:bg-brand group-hover:text-fg">
                    <ArrowIcon diagonal />
                  </span>
                </div>
                <div className="mt-auto pt-10">
                  <p className="text-[9px] font-bold uppercase tracking-[1.2px] text-brand">{t('ui.' + feature.tag)}</p>
                  <h3 className="mt-2 text-[17px] font-bold tracking-[-0.4px]">{t('ui.' + feature.title)}</h3>
                  <p className="mt-3 text-[11px] leading-[1.85] text-white/80">{t('ui.' + feature.description)}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 sm:py-28 lg:px-10">
        <div
          className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[30px] bg-cover bg-center px-7 py-14 text-center text-white sm:px-12 sm:py-20"
          style={{ backgroundImage: 'linear-gradient(90deg, rgba(8, 13, 18, 0.82), rgba(8, 13, 18, 0.58)), url("/images/landing/connected-training-experience.jpg")' }}
        >
          <div className="pointer-events-none absolute -left-20 -top-36 h-80 w-80 rounded-full bg-brand-hover/15 blur-[80px]" />
          <div className="pointer-events-none absolute -bottom-40 -right-20 h-80 w-80 rounded-full bg-brand-hover/10 blur-[80px]" />
          <div className="relative mx-auto max-w-[680px]">
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-brand">{t("ui.Make your next move")}</p>
            <h2 className="mt-5 text-[36px] leading-[1.12] font-bold tracking-[-1.8px] sm:text-[52px]">
              {t("ui.Your training. Your coach. One connected experience.")}
            </h2>
            <p className="mx-auto mt-5 max-w-[480px] text-[12px] leading-[1.9] text-sidebar-muted">
              {t('ui.Bring more structure to the way you coach and the way you train. Start building your Vigo experience.')}
            </p>
            <Link to="/register" className="mt-8 inline-flex h-[52px] items-center gap-3 rounded-full bg-brand px-7 text-[12px] font-bold text-on-brand transition hover:-translate-y-0.5 hover:bg-brand-hover">
              {t("ui.Get started with Vigo")} <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border-default bg-page">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 py-9 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
          <div>
            <BrandMark />
            <p className="mt-3 max-w-[270px] text-[10px] leading-[1.8] text-fg-muted">
              {t("ui.A connected training space for bodybuilding coaches and athletes.")}
            </p>
          </div>
          <nav aria-label={t("ui.Footer navigation")} className="flex flex-wrap gap-x-6 gap-y-3">
            <a href="#product" className="text-[10px] font-medium text-fg-secondary hover:text-fg">{t("ui.Product")}</a>
            <a href="#athletes" className="text-[10px] font-medium text-fg-secondary hover:text-fg">{t("ui.Athletes")}</a>
            <a href="#coaches" className="text-[10px] font-medium text-fg-secondary hover:text-fg">{t("ui.Coaches")}</a>
            <a href="#how-it-works" className="text-[10px] font-medium text-fg-secondary hover:text-fg">{t("ui.How it works")}</a>
            <Link to="/login" className="text-[10px] font-medium text-fg-secondary hover:text-fg">{t("ui.Log in")}</Link>
          </nav>
          <p className="text-[10px] text-fg-muted">© {new Date().getFullYear()} Vigo. {t('ui.All rights reserved.')}</p>
        </div>
      </footer>
    </main>
  )
}

export default PublicLandingPage
