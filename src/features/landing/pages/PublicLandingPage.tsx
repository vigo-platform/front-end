import { useState } from 'react'
import { Link } from 'react-router-dom'
import ArrowIcon from '../components/ArrowIcon'
import WorkoutPreview from '../components/WorkoutPreview'
import Logo from '../../../shared/components/Logo'
import Icon, { type IconName } from '../../../shared/components/Icon'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'

const navigation = [
  { label: 'Product', href: '#product' },
  { label: 'For athletes', href: '#athletes' },
  { label: 'For coaches', href: '#coaches' },
  { label: 'How it works', href: '#how-it-works' },
]

const tracks: Array<{
  id: string
  index: string
  audience: string
  title: string
  description: string
  icon: IconName
  points: string[]
  cta: string
}> = [
  {
    id: 'athletes',
    index: '01',
    audience: 'For athletes',
    title: 'Own your routine.',
    description:
      'Find a coach who understands your goals, follow the plan you were given, and record what you actually did — set by set.',
    icon: 'athlete',
    points: ['Browse verified coach profiles', 'Follow assigned workouts', 'Log results and feedback'],
    cta: 'Join as an athlete',
  },
  {
    id: 'coaches',
    index: '02',
    audience: 'For coaches',
    title: 'Coach with clarity.',
    description:
      'Present your coaching identity, build structured workouts from a movement library, and review the work your athletes complete.',
    icon: 'coach',
    points: ['Publish a professional profile', 'Build workouts with sections & sets', 'Review athlete results'],
    cta: 'Join as a coach',
  },
]

const steps = [
  {
    number: '01',
    title: 'Discover',
    description:
      'Athletes explore coach profiles, compare specialties and experience, and find a training partner who fits their goals.',
    icon: 'search' as IconName,
  },
  {
    number: '02',
    title: 'Plan',
    description:
      'Coaches organise exercises into structured workouts with clear sets, reps and rest — then share them with their athletes.',
    icon: 'builder' as IconName,
  },
  {
    number: '03',
    title: 'Train',
    description:
      'Athletes follow the plan, record completed sets, and keep every session in one connected training history.',
    icon: 'workout' as IconName,
  },
]

const features: Array<{ number: string; tag: string; title: string; description: string; icon: IconName }> = [
  {
    number: '01',
    tag: 'Coach discovery',
    title: 'Find the right coach',
    description: 'Compare specialties, experience and focus areas before you commit to a coaching relationship.',
    icon: 'search',
  },
  {
    number: '02',
    tag: 'Workout builder',
    title: 'Build structured workouts',
    description: 'Turn a movement library into a plan with sections, rounds, exercises and sets.',
    icon: 'layers',
  },
  {
    number: '03',
    tag: 'Workout execution',
    title: 'Keep training connected',
    description: 'Athletes follow assigned workouts and record what they actually completed.',
    icon: 'activity',
  },
  {
    number: '04',
    tag: 'Training feedback',
    title: 'Review and give feedback',
    description: 'Bring planned exercises and completed results into the same coaching workflow.',
    icon: 'target',
  },
]

function PublicLandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <main className="relative overflow-hidden bg-canvas text-ink">
      {/* ------------------------------------------------------------- Header */}
      <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-10">
          <Logo size="md" />

          <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group relative text-[12.5px] font-semibold text-muted transition hover:text-ink"
              >
                {item.label}
                <span className="absolute -bottom-1.5 start-0 h-px w-full origin-left scale-x-0 bg-ink transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <LanguageSwitcher />
            <span aria-hidden="true" className="h-5 w-px bg-line" />
            <Link
              to="/coaches"
              className="text-[12.5px] font-semibold text-muted transition hover:text-ink"
            >
              Find a coach
            </Link>
            <Link
              to="/login"
              className="text-[12.5px] font-semibold text-ink transition hover:text-moss"
            >
              Log in
            </Link>
            <Link to="/register" className="btn btn-dark btn-sm group">
              Get started
              <ArrowIcon className="transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100" />
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <LanguageSwitcher />
            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-full border border-border bg-paper text-ink"
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={18} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav aria-label="Mobile navigation" className="border-t border-line bg-paper px-5 py-5 md:hidden">
            <div className="flex flex-col">
              {navigation.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="flex items-center justify-between border-b border-line py-3 text-[13px] font-semibold text-ink"
                >
                  {item.label}
                  <Icon name="arrow-up-right" size={14} className="text-faint" />
                </a>
              ))}
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <Link to="/register" onClick={closeMenu} className="btn btn-primary w-full">
                Get started <ArrowIcon className="rtl:-scale-x-100" />
              </Link>
              <Link to="/login" onClick={closeMenu} className="btn btn-ghost w-full">
                Log in
              </Link>
              <Link to="/coaches" onClick={closeMenu} className="py-2 text-center text-[12px] font-semibold text-muted">
                Browse coaches
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* --------------------------------------------------------------- Hero */}
      <section className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-40 -top-24 h-[560px] w-[560px] rounded-full bg-accent/25 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 end-0 hidden w-[46%] track-lines opacity-[0.35] lg:block"
        />

        <div className="relative mx-auto grid max-w-[1280px] items-center gap-16 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:px-10 lg:pb-28 lg:pt-24">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-paper/80 py-1.5 pe-3.5 ps-2.5 backdrop-blur">
              <span className="pulse-dot" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-moss">
                A better way to train together
              </span>
            </div>

            <h1 className="display mt-7 text-[clamp(38px,4.9vw,60px)] text-ink">
              Better coaching.
              <br />
              Smarter <span className="hl">training.</span>
              <br />
              <span className="text-outline">Stronger progress.</span>
            </h1>

            <p className="lede mt-7 max-w-[500px] text-[15.5px]">
              Vigo brings coaches and athletes into one connected space — from finding the right
              coach to planning, completing and reviewing every workout.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/register" className="btn btn-primary btn-lg group">
                Start your journey
                <ArrowIcon className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100" />
              </Link>
              <a href="#how-it-works" className="btn btn-ghost btn-lg group">
                Explore how it works
                <ArrowIcon diagonal className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>

            <dl className="mt-11 grid max-w-[520px] grid-cols-3 gap-4 border-t border-line pt-6">
              {[
                { value: '01', label: 'Shared workspace' },
                { value: '02', label: 'Distinct roles' },
                { value: '03', label: 'Clear next step' },
              ].map((item) => (
                <div key={item.value}>
                  <dt className="numeral text-[22px] text-ink">{item.value}</dt>
                  <dd className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                    {item.label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative z-10 lg:ps-4">
            <WorkoutPreview />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Marquee */}
      <div aria-hidden="true" className="marquee overflow-hidden border-y border-line bg-ink py-3.5">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center">
              {['Plan', 'Train', 'Review', 'Progress', 'Connect', 'Repeat'].map((word) => (
                <span key={`${copy}-${word}`} className="flex items-center">
                  <span className="px-6 text-[12px] font-extrabold uppercase tracking-[0.28em] text-white/80">
                    {word}
                  </span>
                  <span className="h-1.5 w-1.5 rotate-45 bg-accent" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------ Product */}
      <section id="product" className="relative bg-pitch py-20 text-white sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-lines opacity-30" />
        <div className="relative mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="eyebrow text-accent">One platform, two perspectives</p>
              <h2 className="display mt-5 max-w-[420px] text-[clamp(32px,4.4vw,52px)] text-white">
                Your training, connected.
              </h2>
              <p className="mt-5 max-w-[380px] text-[13.5px] leading-[1.9] text-white/55">
                Less time managing scattered information. More clarity around the work that happens
                between coach and athlete.
              </p>

              <div className="mt-8 flex flex-wrap gap-2">
                {['Profiles', 'Workouts', 'Execution', 'Feedback'].map((item) => (
                  <span key={item} className="chip chip-dark">
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {tracks.map((track) => (
                <article
                  key={track.id}
                  id={track.id}
                  className="group relative flex scroll-mt-28 flex-col overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.045] p-6 transition duration-300 hover:border-accent/40 hover:bg-white/[0.07] sm:p-7"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-[13px] bg-accent text-ink">
                      <Icon name={track.icon} size={21} strokeWidth={1.9} />
                    </span>
                    <span className="numeral text-[34px] text-white/10 transition group-hover:text-accent/25">
                      {track.index}
                    </span>
                  </div>

                  <p className="mt-7 text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-accent">
                    {track.audience}
                  </p>
                  <h3 className="mt-2.5 text-[24px] font-extrabold tracking-[-0.03em] text-white">
                    {track.title}
                  </h3>
                  <p className="mt-3 text-[12.5px] leading-[1.85] text-white/55">{track.description}</p>

                  <ul className="mt-5 space-y-2 border-t border-white/10 pt-4">
                    {track.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-[11.5px] text-white/65">
                        <Icon name="check" size={13} strokeWidth={2.4} className="mt-0.5 shrink-0 text-accent" />
                        {point}
                      </li>
                    ))}
                  </ul>

                  <Link
                    to="/register"
                    className="mt-6 inline-flex items-center gap-2 text-[11.5px] font-extrabold text-white transition hover:text-accent"
                  >
                    {track.cta}
                    <ArrowIcon className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- How it works */}
      <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-[560px]">
              <p className="eyebrow text-moss">A simple training cycle</p>
              <h2 className="display mt-5 text-[clamp(32px,4.4vw,52px)]">
                From first connection
                <br />
                to every rep.
              </h2>
            </div>
            <p className="max-w-[340px] text-[13px] leading-[1.9] text-muted">
              Keep the coaching journey in sequence, with a shared place for the plan and the work
              completed along the way.
            </p>
          </div>

          <div className="relative mt-14">
            <div className="relative grid gap-4 md:grid-cols-3 md:gap-6">
              {steps.map((step) => (
                <article key={step.number} className="card lift group relative p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="grid h-[52px] w-[52px] place-items-center rounded-[15px] border border-ink bg-ink text-accent transition duration-300 group-hover:bg-accent group-hover:text-ink">
                      <Icon name={step.icon} size={21} strokeWidth={1.9} />
                    </span>
                    <span className="numeral text-[15px] tracking-[0.1em] text-faint">{step.number}</span>
                  </div>
                  <h3 className="mt-7 text-[20px] font-extrabold tracking-[-0.02em]">{step.title}</h3>
                  <p className="mt-2.5 text-[12.5px] leading-[1.85] text-muted">{step.description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- Features */}
      <section className="border-y border-line bg-paper/60 py-20 sm:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-[560px]">
              <p className="eyebrow text-moss">The essentials, together</p>
              <h2 className="display mt-5 text-[clamp(32px,4.4vw,52px)]">
                Everything around
                <br />
                the workout.
              </h2>
            </div>
            <p className="max-w-[340px] text-[13px] leading-[1.9] text-muted">
              Purpose-built tools for the everyday workflow of bodybuilding coaches and athletes.
            </p>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="card lift group flex min-h-[260px] flex-col p-5 sm:p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-[11px] bg-soft-gray text-ink transition group-hover:bg-accent">
                    <Icon name={feature.icon} size={18} strokeWidth={1.8} />
                  </span>
                  <span className="text-[10px] font-extrabold tracking-[0.14em] text-faint">
                    {feature.number}
                  </span>
                </div>
                <div className="mt-auto pt-10">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-moss/70">
                    {feature.tag}
                  </p>
                  <h3 className="mt-2 text-[16.5px] font-extrabold tracking-[-0.015em]">{feature.title}</h3>
                  <p className="mt-2 text-[11.5px] leading-[1.8] text-muted">{feature.description}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted transition group-hover:text-ink">
                  Learn more
                  <ArrowIcon diagonal className="h-3 w-3" />
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- CTA */}
      <section className="px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="relative mx-auto max-w-[1280px] overflow-hidden rounded-[28px] bg-accent px-6 py-14 sm:px-12 sm:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 track-lines opacity-30" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-24 h-72 w-72 rounded-full border-[36px] border-ink/[0.06]"
          />
          <div className="relative flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
            <div className="max-w-[680px]">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink/60">
                Make your next move
              </p>
              <h2 className="display mt-4 text-[clamp(30px,4.6vw,54px)] text-ink">
                Your training. Your coach.
                <br />
                One connected experience.
              </h2>
              <p className="mt-4 max-w-[440px] text-[13px] leading-[1.85] text-ink/70">
                Bring more structure to the way you coach and the way you train. Start building your
                Vigo experience.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
              <Link to="/register" className="btn btn-dark btn-lg group">
                Get started with Vigo
                <ArrowIcon className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100" />
              </Link>
              <Link
                to="/coaches"
                className="btn btn-lg border-ink/25 bg-transparent text-ink hover:border-ink hover:bg-ink/5"
              >
                Browse coaches
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- Footer */}
      <footer className="border-t border-line">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 lg:px-10">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Logo size="md" />
              <p className="mt-4 max-w-[280px] text-[12px] leading-[1.9] text-muted">
                A connected training space for bodybuilding coaches and athletes.
              </p>
            </div>

            <div>
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-faint">Explore</p>
              <ul className="mt-4 space-y-2.5">
                {navigation.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className="text-[12px] font-semibold text-muted transition hover:text-ink">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-faint">Account</p>
              <ul className="mt-4 space-y-2.5">
                <li>
                  <Link to="/login" className="text-[12px] font-semibold text-muted transition hover:text-ink">
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="text-[12px] font-semibold text-muted transition hover:text-ink">
                    Create an account
                  </Link>
                </li>
                <li>
                  <Link to="/coaches" className="text-[12px] font-semibold text-muted transition hover:text-ink">
                    Find a coach
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 sm:flex-row sm:items-center">
            <p className="text-[10.5px] text-faint">© {new Date().getFullYear()} Vigo. All rights reserved.</p>
            <p className="flex items-center gap-2 text-[10.5px] text-faint">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-deep" />
              Built for your next step.
            </p>
          </div>
        </div>
      </footer>
    </main>
  )
}

export default PublicLandingPage
