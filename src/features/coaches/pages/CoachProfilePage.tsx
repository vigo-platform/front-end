import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CoachPublicLayout from '../components/CoachPublicLayout'
import { useAuth } from '../../auth/context/auth-context'
import { getAvatarUrl } from '../utils/avatar'
import { coachService } from '../services/coach.service'
import type { CoachProfile } from '../types/coach.types'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner, StatusPill } from '../../../shared/components/ui'

function CoachProfilePage() {
  const { coachId = '' } = useParams()
  const { isPreview } = useAuth()
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/coaches'
  const [coach, setCoach] = useState<CoachProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true

    coachService.getProfile(coachId)
      .then((profile) => {
        if (isActive) setCoach(profile)
      })
      .catch((requestError: unknown) => {
        if (isActive) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load this coach profile.')
        }
      })
      .finally(() => {
        if (isActive) setIsLoading(false)
      })

    return () => {
      isActive = false
    }
  }, [coachId])

  const avatarUrl = getAvatarUrl(coach?.avatar_url)

  return (
    <CoachPublicLayout title="Coach profile">
      <div className="w-full space-y-5">
        <Link
          to={coachesPath}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted transition hover:text-ink"
        >
          <Icon name="arrow-left" size={13} className="rtl:-scale-x-100" />
          Back to coaches
        </Link>

        {isLoading ? (
          <div className="card animate-pulse p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="h-24 w-24 rounded-full bg-soft-gray" />
              <div className="flex-1">
                <div className="h-3 w-24 rounded bg-soft-gray/70" />
                <div className="mt-3 h-6 w-2/3 rounded bg-soft-gray" />
                <div className="mt-3 h-3 w-1/2 rounded bg-soft-gray/70" />
              </div>
            </div>
          </div>
        ) : error || !coach ? (
          <EmptyState
            icon="alert"
            title="Coach profile unavailable"
            description={error || 'This coach profile could not be found.'}
            action={
              <Link to={coachesPath} className="btn btn-dark btn-sm">
                Browse coaches
              </Link>
            }
          />
        ) : (
          <>
            {/* ------------------------------------------------------- Hero */}
            <section className="card-dark overflow-hidden p-6 sm:p-8">
              <div className="relative z-10 flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="h-24 w-24 shrink-0 rounded-full object-cover ring-4 ring-accent/25"
                    />
                  ) : (
                    <span className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-accent text-[30px] font-extrabold text-ink">
                      {coach.display_name.charAt(0).toUpperCase()}
                    </span>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip chip-dark">Vigo coach</span>
                      {coach.status && <StatusPill value={coach.status} />}
                    </div>
                    <h1 className="display mt-3 text-[30px] text-white sm:text-[38px]">
                      {coach.display_name}
                    </h1>
                    {coach.headline && (
                      <p className="mt-1.5 text-[13px] text-white/55">{coach.headline}</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {coach.specialties.map((item) => (
                        <span key={item} className="chip chip-dark">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 lg:min-w-[330px]">
                  {[
                    { label: 'Experience', value: `${coach.experience_years}y` },
                    { label: 'Athletes', value: coach.active_athletes_count ?? '—' },
                    {
                      label: 'From',
                      value:
                        coach.min_plan_price == null
                          ? '—'
                          : new Intl.NumberFormat('en-US', { notation: 'compact' }).format(coach.min_plan_price),
                    },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-[13px] border border-white/10 bg-white/[0.05] p-3">
                      <p className="numeral text-[22px] text-white">{stat.value}</p>
                      <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-white/40">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
              <div className="space-y-4">
                {/* ----------------------------------------------------- About */}
                <section className="card p-6 sm:p-7">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-soft-gray text-ink">
                      <Icon name="user" size={15} />
                    </span>
                    <h2 className="text-[15px] font-extrabold text-ink">About</h2>
                  </div>
                  <p className="mt-4 whitespace-pre-line text-[12.5px] leading-7 text-muted">{coach.bio}</p>
                </section>

                {/* -------------------------------------------- Certifications */}
                {coach.certifications && coach.certifications.length > 0 && (
                  <section className="card p-6 sm:p-7">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-soft-gray text-ink">
                        <Icon name="shield" size={15} />
                      </span>
                      <h2 className="text-[15px] font-extrabold text-ink">Certifications</h2>
                    </div>
                    <ul className="mt-4 space-y-2.5">
                      {coach.certifications.map((certification, index) => (
                        <li
                          key={certification.title + index}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line bg-canvas/40 px-4 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <Icon name="check" size={14} strokeWidth={2.4} className="shrink-0 text-accent-deep" />
                            <div>
                              <p className="text-[12px] font-bold text-ink">{certification.title}</p>
                              {certification.issuer && (
                                <p className="mt-0.5 text-[10.5px] text-muted">{certification.issuer}</p>
                              )}
                            </div>
                          </div>
                          {certification.year && (
                            <span className="text-[10.5px] font-bold text-faint">{certification.year}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              <aside className="space-y-4">
                <section className="card p-5">
                  <p className="eyebrow">Profile</p>
                  <dl className="mt-4 space-y-0">
                    {[
                      { label: 'Experience', value: `${coach.experience_years} years` },
                      { label: 'Active athletes', value: coach.active_athletes_count ?? '—' },
                      {
                        label: 'Starting plan price',
                        value:
                          coach.min_plan_price == null
                            ? 'Not available yet'
                            : new Intl.NumberFormat('en-US').format(coach.min_plan_price) + ' Toman',
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0"
                      >
                        <dt className="text-[10.5px] text-muted">{row.label}</dt>
                        <dd className="text-[11.5px] font-bold text-ink">{row.value}</dd>
                      </div>
                    ))}
                  </dl>

                  {coach.instagram_handle && (
                    <a
                      href={'https://instagram.com/' + coach.instagram_handle}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="btn btn-ghost btn-sm mt-4 w-full"
                    >
                      <Icon name="external" size={13} />
                      @{coach.instagram_handle}
                    </a>
                  )}
                </section>

                <NoticeBanner tone="info" title="Coaching plans are not available yet">
                  The current User service does not expose plan endpoints. This profile uses only the
                  public coach profile API and does not request placeholder plan data.
                </NoticeBanner>
              </aside>
            </div>
          </>
        )}
      </div>
    </CoachPublicLayout>
  )
}

export default CoachProfilePage
