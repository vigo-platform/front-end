import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner } from '../../../shared/components/ui'

function AthleteWorkoutsPage() {
  return (
    <AppShell title="My workouts">
      <div className="mx-auto w-full max-w-[960px] space-y-6">
        <PageHeader
          eyebrow="Athlete space"
          title="My workouts"
          description="Assigned sessions and training results will appear here when the workout backend is available."
          actions={
            <Link to="/coaches" className="btn btn-dark btn-sm">
              <Icon name="search" size={15} />
              Explore coaches
            </Link>
          }
        />

        <section className="card-dark p-6 sm:p-9">
          <div className="relative z-10 max-w-xl">
            <span className="chip chip-dark">
              <span className="pulse-dot" />
              Backend integration pending
            </span>
            <h2 className="display mt-5 text-[26px] leading-[1.12] text-white sm:text-[32px]">
              Workout endpoints
              <br />
              are not available yet.
            </h2>
            <p className="mt-3 text-[12.5px] leading-6 text-white/55">
              The current Vigo backend does not expose endpoints for assigned workouts, workout
              details, or submitting execution results. No sample workouts or browser-only results
              are shown here.
            </p>
            <Link to="/coaches" className="btn btn-primary mt-6">
              Explore coaches
              <Icon name="arrow-right" size={15} className="rtl:-scale-x-100" />
            </Link>
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -end-4 bottom-0 select-none text-[170px] font-black leading-none tracking-[-18px] text-white/[0.04]"
          >
            W
          </span>
        </section>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: 'workout' as const, title: 'Assigned workouts', body: 'Sessions sent by your coach will be listed here.' },
            { icon: 'activity' as const, title: 'Execution log', body: 'Completed sets and loads will be recorded per session.' },
            { icon: 'trend' as const, title: 'Progress', body: 'Volume and consistency trends will build over time.' },
          ].map((item) => (
            <article key={item.title} className="card p-5">
              <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-soft-gray text-ink">
                <Icon name={item.icon} size={16} />
              </span>
              <h3 className="mt-4 text-[13px] font-extrabold text-ink">{item.title}</h3>
              <p className="mt-1.5 text-[11px] leading-[1.8] text-muted">{item.body}</p>
            </article>
          ))}
        </div>

        <EmptyState
          icon="info"
          title="Nothing to show yet"
          description="Once the Workout API is available, your assigned sessions will replace this message."
          action={
            <Link to="/coaches" className="btn btn-ghost btn-sm">
              Find a coach
            </Link>
          }
        />

        <NoticeBanner tone="info">
          This page is intentionally empty: Vigo does not display demo workouts while the workout
          service is not connected.
        </NoticeBanner>
      </div>
    </AppShell>
  )
}

export default AthleteWorkoutsPage
