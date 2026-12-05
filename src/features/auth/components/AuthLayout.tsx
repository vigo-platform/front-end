import type { ReactNode } from 'react'
import Logo from '../../../shared/components/Logo'
import Icon from '../../../shared/components/Icon'
import LanguageSwitcher from '../../../shared/components/LanguageSwitcher'

interface AuthLayoutProps {
  children: ReactNode
}

const rail = [
  { index: '01', label: 'Plan', detail: 'A coach builds the structure.' },
  { index: '02', label: 'Train', detail: 'You follow it, set by set.' },
  { index: '03', label: 'Progress', detail: 'Both of you see the result.' },
]

function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen bg-paper lg:grid-cols-[minmax(0,1fr)_480px]">
      {/* --------------------------------------------------------- Form side */}
      <section className="relative flex min-h-screen flex-col px-6 py-7 sm:px-11">
        <header className="flex items-center justify-between gap-4">
          <Logo size="md" />
          <LanguageSwitcher />
        </header>

        <div className="flex w-full flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[368px]">{children}</div>
        </div>

        <footer className="flex items-center gap-2 text-[10.5px] text-faint">
          <Icon name="athlete" size={14} />
          <span>A shared space for athletes and coaches.</span>
        </footer>
      </section>

      {/* -------------------------------------------------------- Brand side */}
      <aside className="relative hidden overflow-hidden bg-pitch p-9 text-white lg:flex lg:flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-32 -top-24 h-[380px] w-[380px] rounded-full border-[54px] border-accent/10"
        />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -start-20 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative flex items-center gap-2.5 text-[9.5px] font-extrabold uppercase tracking-[0.2em] text-accent">
          <span className="h-[2px] w-6 bg-accent" />
          Train with clarity
        </div>

        <div className="relative my-auto py-10">
          <div className="relative ps-2">
            <span
              aria-hidden="true"
              className="absolute bottom-3 start-[15px] top-3 w-px border-s border-dashed border-white/15"
            />
            <ul className="space-y-7">
              {rail.map((item) => (
                <li key={item.index} className="relative flex items-start gap-4">
                  <span className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 bg-pitch text-[9px] font-extrabold text-accent">
                    {item.index}
                  </span>
                  <div className="pt-0.5">
                    <p className="text-[13px] font-extrabold tracking-[-0.01em] text-white">{item.label}</p>
                    <p className="mt-1 text-[11.5px] leading-5 text-white/45">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative">
          <h2 className="display text-[34px] text-white">
            Move with
            <br />
            <span className="text-accent">purpose.</span>
          </h2>
          <p className="mt-3 max-w-[280px] text-[12.5px] leading-[1.85] text-white/55">
            Clear plans. Stronger connections. One place to bring your training together.
          </p>

          <div className="mt-10 flex items-center justify-between border-t border-white/10 pt-5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
              Built for your next step
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
              <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
            </span>
          </div>
        </div>
      </aside>
    </main>
  )
}

export default AuthLayout
