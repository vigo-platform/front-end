import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import Icon from '../../../shared/components/Icon'
import { NoticeBanner } from '../../../shared/components/ui'

function WorkoutExecutionPage() {
  return (
    <AppShell title="Workout unavailable">
      <div className="mx-auto w-full max-w-[820px] space-y-6">
        <Link
          to="/athlete/workouts"
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted transition hover:text-ink"
        >
          <Icon name="arrow-left" size={13} className="rtl:-scale-x-100" />
          Back to my workouts
        </Link>

        <section className="card overflow-hidden">
          <div className="relative border-b border-line bg-canvas/50 p-6 sm:p-8">
            <p className="eyebrow">Athlete space</p>
            <h1 className="display mt-3 text-[28px] text-ink sm:text-[34px]">
              Workout execution is not available yet
            </h1>
            <p className="mt-2 max-w-xl text-[13px] leading-6 text-muted">
              This route is kept for the future integration with the workout service.
            </p>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -end-2 top-2 select-none text-[110px] font-black leading-none tracking-[-12px] text-ink/[0.04]"
            >
              W
            </span>
          </div>

          <div className="space-y-4 p-6 sm:p-8">
            <NoticeBanner tone="info" title="Why this page is empty">
              The backend does not currently provide workout detail or result-submission endpoints,
              so this screen does not load demo data or save local results.
            </NoticeBanner>

            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                { label: 'Workout details', value: 'Pending API' },
                { label: 'Set logging', value: 'Pending API' },
                { label: 'Result submission', value: 'Pending API' },
                { label: 'Coach feedback', value: 'Pending API' },
              ].map((item) => (
                <div key={item.label} className="rounded-[12px] border border-line bg-canvas/40 px-3.5 py-3">
                  <dt className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
                    {item.label}
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-2 text-[12px] font-bold text-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-blaze" />
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <Link to="/athlete/workouts" className="btn btn-dark btn-sm">
              <Icon name="arrow-left" size={14} className="rtl:-scale-x-100" />
              Back to my workouts
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  )
}

export default WorkoutExecutionPage
