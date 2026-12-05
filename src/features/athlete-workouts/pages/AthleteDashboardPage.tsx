import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { coachService } from '../../coaches/services/coach.service'
import { getAvatarUrl } from '../../coaches/utils/avatar'
import type { CoachProfile } from '../../coaches/types/coach.types'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner, SectionTitle, StatTile } from '../../../shared/components/ui'

interface AthleteDashboardPageProps {
  isPreview?: boolean
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date)
}

function AthleteDashboardPage({ isPreview = false }: AthleteDashboardPageProps) {
  const { user } = useAuth()
  const [coaches, setCoaches] = useState<CoachProfile[]>([])
  const [totalCoaches, setTotalCoaches] = useState(0)
  const [isLoadingCoaches, setIsLoadingCoaches] = useState(true)
  const [coachError, setCoachError] = useState('')

  const displayName = user?.display_name?.trim() || 'Athlete'
  const firstName = displayName.split(/\s+/)[0]

  useEffect(() => {
    let active = true

    coachService.search({ page: 0, size: 3, sort: 'newest' })
      .then((page) => {
        if (!active) return
        setCoaches(page.content ?? [])
        setTotalCoaches(page.total_elements ?? 0)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setCoaches([])
        setTotalCoaches(0)
        setCoachError(requestError instanceof Error ? requestError.message : 'Could not load coaches.')
      })
      .finally(() => {
        if (active) setIsLoadingCoaches(false)
      })

    return () => { active = false }
  }, [])

  const uniqueSpecialties = new Set(coaches.flatMap((coach) => coach.specialties ?? [])).size

  return (
    <AppShell title="Overview">
      <div className="mx-auto w-full max-w-[1280px] space-y-7">
        <PageHeader
          eyebrow="Athlete space"
          title={
            <>
              Good morning, <span className="hl">{firstName}</span>.
            </>
          }
          description="Explore verified coaches and keep your Vigo account in shape."
          actions={
            <>
              <span className="chip chip-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {user?.status || 'Status unavailable'}
              </span>
              <Link to="/coaches" className="btn btn-dark btn-sm">
                <Icon name="search" size={15} />
                Find a coach
              </Link>
            </>
          }
        />

        <section className="grid gap-3 sm:grid-cols-3">
          <StatTile
            label="Available coaches"
            value={isLoadingCoaches ? '—' : String(totalCoaches).padStart(2, '0')}
            caption="Approved public profiles"
            icon="coach"
            tone="accent"
          />
          <StatTile
            label="Specialties shown"
            value={isLoadingCoaches ? '—' : String(uniqueSpecialties).padStart(2, '0')}
            caption="Across the coaches loaded"
            icon="target"
          />
          <StatTile
            label="Account type"
            value={<span className="text-[26px] leading-tight">Athlete</span>}
            caption={`Member since ${formatDate(user?.created_at)}`}
            icon="shield"
          />
        </section>

        {/* ------------------------------------------------------- Action panel */}
        <section className="card-dark p-6 sm:p-8">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -end-6 bottom-0 select-none text-[180px] font-black leading-none tracking-[-18px] text-white/[0.04]"
          >
            V
          </span>
          <div className="relative z-10 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div>
              <span className="chip chip-dark">
                <span className="pulse-dot" />
                Your next step
              </span>
              <h2 className="display mt-5 max-w-lg text-[30px] leading-[1.08] text-white sm:text-[38px]">
                Find the coach who
                <br />
                moves you <span className="text-accent">forward</span>.
              </h2>
              <p className="mt-3 max-w-md text-[12.5px] leading-6 text-white/55">
                Browse approved coach profiles and compare their experience and specialties.
              </p>
              <Link to="/coaches" className="btn btn-primary mt-6 group">
                Explore coaches
                <Icon
                  name="arrow-right"
                  size={15}
                  className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100"
                />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: 'Browse', icon: 'search' as const },
                { label: 'Connect', icon: 'athlete' as const },
                { label: 'Train', icon: 'workout' as const },
              ].map((item, index) => (
                <div key={item.label} className="rounded-[13px] border border-white/10 bg-white/[0.05] p-3">
                  <div className="flex items-center justify-between">
                    <Icon name={item.icon} size={15} className="text-accent" />
                    <span className="text-[9px] font-extrabold text-white/25">0{index + 1}</span>
                  </div>
                  <p className="mt-6 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-white/70">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- Marketplace */}
        <section>
          <SectionTitle
            eyebrow="Marketplace"
            title="Discover coaches"
            action={
              <Link
                to="/coaches"
                className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-moss transition hover:gap-2.5"
              >
                View all coaches
                <Icon name="arrow-right" size={12} className="rtl:-scale-x-100" />
              </Link>
            }
          />

          {coachError ? (
            <div className="mt-4" role="alert">
              <NoticeBanner tone="danger" title="Could not load coaches">
                {coachError}
              </NoticeBanner>
            </div>
          ) : isLoadingCoaches ? (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="card animate-pulse p-5">
                  <div className="h-11 w-11 rounded-full bg-soft-gray" />
                  <div className="mt-5 h-3 w-2/3 rounded bg-soft-gray" />
                  <div className="mt-2 h-2.5 w-1/2 rounded bg-soft-gray/70" />
                  <div className="mt-6 h-2.5 w-full rounded bg-soft-gray/70" />
                  <div className="mt-2 h-2.5 w-4/5 rounded bg-soft-gray/70" />
                </div>
              ))}
            </div>
          ) : coaches.length > 0 ? (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {coaches.map((coach) => {
                const avatarUrl = getAvatarUrl(coach.avatar_url)
                return (
                  <article key={coach.coach_id} className="card lift group flex flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-moss text-[13px] font-extrabold text-accent">
                            {coach.display_name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-[13.5px] font-extrabold text-ink">{coach.display_name}</h3>
                          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-moss/80">
                            Verified coach
                          </p>
                        </div>
                      </div>
                      <Icon name="check" size={15} strokeWidth={2.4} className="mt-1 shrink-0 text-accent-deep" />
                    </div>

                    {coach.headline && (
                      <p className="mt-4 line-clamp-2 text-[11.5px] leading-5 text-muted">{coach.headline}</p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(coach.specialties ?? []).slice(0, 3).map((specialty) => (
                        <span key={specialty} className="chip">
                          {specialty}
                        </span>
                      ))}
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-line pt-4">
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-muted">
                        <Icon name="clock" size={12} />
                        {coach.experience_years} years
                      </span>
                      <Link
                        to={'/coaches/' + coach.coach_id}
                        className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-ink transition group-hover:gap-2"
                      >
                        View profile
                        <Icon name="arrow-up-right" size={12} />
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState
                icon="search"
                title="No approved coaches are available yet"
                description="New coach profiles appear here as soon as they are approved."
              />
            </div>
          )}
        </section>

        {/* ----------------------------------------------------------- Account */}
        <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="card p-5 sm:p-6">
            <SectionTitle eyebrow="Account details" title="Your information" />
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                { label: 'Full name', value: user?.display_name || '—' },
                { label: 'Email address', value: user?.email || '—' },
                { label: 'Phone', value: user?.phone || 'Not provided' },
                { label: 'Account status', value: user?.status || '—' },
              ].map((item) => (
                <div key={item.label} className="min-w-0 rounded-[12px] border border-line bg-canvas/40 px-3.5 py-3">
                  <dt className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
                    {item.label}
                  </dt>
                  <dd className="mt-1.5 truncate text-[12px] font-bold text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="card-dark flex flex-col justify-between p-6">
            <div className="relative z-10">
              <p className="eyebrow text-accent">Training activity</p>
              <h2 className="mt-3 text-[21px] font-extrabold leading-[1.15] tracking-[-0.02em] text-white">
                Workout tracking is coming with the backend API.
              </h2>
              <p className="mt-2 text-[11.5px] leading-5 text-white/50">
                Assigned workouts and result submission are not exposed by the current backend yet.
                This dashboard does not show demo workouts.
              </p>
            </div>
            <Link
              to={isPreview ? '/_preview/athlete/workouts' : '/athlete/workouts'}
              className="relative z-10 mt-6 inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 px-3.5 py-2 text-[10px] font-extrabold text-accent transition hover:border-accent/50"
            >
              Workout API status
              <Icon name="arrow-right" size={12} className="rtl:-scale-x-100" />
            </Link>
          </article>
        </section>
      </div>
    </AppShell>
  )
}

export default AthleteDashboardPage
