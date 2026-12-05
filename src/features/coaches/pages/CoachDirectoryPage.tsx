import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import CoachPublicLayout from '../components/CoachPublicLayout'
import { useAuth } from '../../auth/context/auth-context'
import { getAvatarUrl } from '../utils/avatar'
import { coachService } from '../services/coach.service'
import type { CoachPage, CoachSearchParams, CoachSort } from '../types/coach.types'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner, StatusPill } from '../../../shared/components/ui'

const pageSize = 12

function formatToman(value: number) {
  return new Intl.NumberFormat('en-US').format(value) + ' Toman'
}

function CoachDirectoryPage() {
  const { isPreview } = useAuth()
  const coachesPath = isPreview ? '/_preview/athlete/coaches' : '/coaches'
  const [page, setPage] = useState<CoachPage | null>(null)
  const [search, setSearch] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<CoachSort>('newest')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isActive = true

    coachService.search({ page: 0, size: pageSize, sort: 'newest' })
      .then((result) => {
        if (isActive) setPage(result)
      })
      .catch((requestError: unknown) => {
        if (isActive) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load coaches.')
        }
      })
      .finally(() => {
        if (isActive) setIsLoading(false)
      })

    return () => {
      isActive = false
    }
  }, [])

  async function loadPage(params: CoachSearchParams) {
    setIsLoading(true)
    setError('')

    try {
      const result = await coachService.search(params)
      setPage(result)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load coaches.')
    } finally {
      setIsLoading(false)
    }
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const params: CoachSearchParams = {
      page: 0,
      size: pageSize,
      sort,
    }

    if (search.trim()) params.q = search.trim()
    if (specialty.trim()) params.specialty = specialty.trim()
    if (minPrice !== '') params.min_price = Number(minPrice)
    if (maxPrice !== '') params.max_price = Number(maxPrice)

    void loadPage(params)
  }

  function changePage(nextPage: number) {
    const params: CoachSearchParams = {
      page: nextPage,
      size: pageSize,
      sort,
    }

    if (search.trim()) params.q = search.trim()
    if (specialty.trim()) params.specialty = specialty.trim()
    if (minPrice !== '') params.min_price = Number(minPrice)
    if (maxPrice !== '') params.max_price = Number(maxPrice)

    void loadPage(params)
  }

  return (
    <CoachPublicLayout title="Discover coaches">
      <div className="w-full space-y-6">
        <PageHeader
          eyebrow="Find your coach"
          title="Discover coaches"
          description="Explore approved coach profiles, compare their specialties, and find a coaching style that fits your goals."
          actions={
            page && !isLoading ? (
              <span className="chip">
                <Icon name="coach" size={12} />
                {new Intl.NumberFormat('en-US').format(page.total_elements)} coaches
              </span>
            ) : null
          }
        />

        {/* ------------------------------------------------------------- Filters */}
        <form onSubmit={handleSearch} className="card p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <label className="lg:col-span-4">
              <span className="label">Name or keyword</span>
              <div className="relative mt-2">
                <Icon
                  name="search"
                  size={15}
                  className="pointer-events-none absolute inset-y-0 start-3 my-auto text-faint"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  maxLength={100}
                  placeholder="Search coaches"
                  className="field ps-9"
                />
              </div>
            </label>

            <label className="lg:col-span-2">
              <span className="label">Specialty</span>
              <input
                value={specialty}
                onChange={(event) => setSpecialty(event.target.value)}
                maxLength={40}
                placeholder="e.g. Strength"
                className="field mt-2"
              />
            </label>

            <label className="lg:col-span-2">
              <span className="label">Min. price (Toman)</span>
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                placeholder="0"
                className="field mt-2"
              />
            </label>

            <label className="lg:col-span-2">
              <span className="label">Max. price (Toman)</span>
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                placeholder="Any"
                className="field mt-2"
              />
            </label>

            <label className="lg:col-span-2">
              <span className="label">Sort by</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as CoachSort)}
                className="field mt-2"
              >
                <option value="newest">Newest</option>
                <option value="experience">Experience</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
              </select>
            </label>

            <div className="flex items-end justify-end sm:col-span-2 lg:col-span-12">
              <button type="submit" className="btn btn-dark w-full lg:w-auto">
                <Icon name="filter" size={15} />
                Search coaches
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div role="alert">
            <NoticeBanner tone="danger" title="Could not load coaches">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => changePage(page?.page ?? 0)}
                className="ms-2 font-bold underline"
              >
                Try again
              </button>
            </NoticeBanner>
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-live="polite">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="card animate-pulse p-5">
                <div className="flex items-center gap-3">
                  <div className="h-14 w-14 rounded-full bg-soft-gray" />
                  <div className="flex-1">
                    <div className="h-3 w-2/3 rounded bg-soft-gray" />
                    <div className="mt-2 h-2.5 w-1/2 rounded bg-soft-gray/70" />
                  </div>
                </div>
                <div className="mt-5 h-2.5 w-full rounded bg-soft-gray/70" />
                <div className="mt-2 h-2.5 w-5/6 rounded bg-soft-gray/70" />
                <div className="mt-6 h-10 w-full rounded-full bg-soft-gray/70" />
              </div>
            ))}
          </div>
        ) : !error && page?.content.length === 0 ? (
          <EmptyState
            icon="search"
            title="No coaches found"
            description="Try changing your search terms or filters."
          />
        ) : !error && page ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold text-muted">
                {new Intl.NumberFormat('en-US').format(page.total_elements)} coaches found
              </p>
              <p className="inline-flex items-center gap-1.5 text-[10.5px] text-faint">
                <Icon name="shield" size={12} />
                Only approved and active coaches are listed.
              </p>
            </div>

            <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {page.content.map((coach) => {
                const avatarUrl = getAvatarUrl(coach.avatar_url)

                return (
                  <article key={coach.coach_id} className="card lift group flex min-h-[290px] flex-col p-5">
                    <div className="flex items-start gap-3.5">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-accent/50"
                        />
                      ) : (
                        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-moss text-[17px] font-extrabold text-accent ring-2 ring-accent/30">
                          {coach.display_name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-[14.5px] font-extrabold text-ink">
                          {coach.display_name}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted">
                          {coach.headline || coach.specialties.join(' · ')}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 line-clamp-3 text-[11.5px] leading-[1.8] text-muted">{coach.bio}</p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {coach.specialties.slice(0, 3).map((item) => (
                        <span key={item} className="chip">
                          {item}
                        </span>
                      ))}
                    </div>

                    <div className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-4">
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">
                          Experience
                        </p>
                        <p className="mt-1 text-[12px] font-bold text-ink">{coach.experience_years} years</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">
                          Starting from
                        </p>
                        <p className="mt-1 text-[12px] font-bold text-ink">
                          {coach.min_plan_price == null ? 'Not listed' : formatToman(coach.min_plan_price)}
                        </p>
                      </div>
                    </div>

                    <Link
                      to={coachesPath + '/' + coach.coach_id}
                      className="btn btn-ghost btn-sm mt-4 w-full group-hover:border-ink group-hover:bg-ink group-hover:text-paper"
                    >
                      View profile
                      <Icon name="arrow-up-right" size={13} />
                    </Link>
                  </article>
                )
              })}
            </section>

            {page.total_pages > 1 && (
              <nav aria-label="Coach directory pages" className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page.page <= 0 || isLoading}
                  onClick={() => changePage(page.page - 1)}
                  className="btn btn-ghost btn-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Icon name="chevron-left" size={14} className="rtl:-scale-x-100" />
                  Previous
                </button>
                <span className="rounded-full border border-line bg-paper px-3.5 py-2 text-[11px] font-bold text-muted">
                  Page {page.page + 1} of {page.total_pages}
                </span>
                <button
                  type="button"
                  disabled={page.page + 1 >= page.total_pages || isLoading}
                  onClick={() => changePage(page.page + 1)}
                  className="btn btn-ghost btn-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <Icon name="chevron-right" size={14} className="rtl:-scale-x-100" />
                </button>
              </nav>
            )}
          </>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5 text-[10.5px] text-faint">
          <StatusPill value="APPROVED" />
          <span>Every profile in this directory is reviewed before it appears.</span>
        </div>
      </div>
    </CoachPublicLayout>
  )
}

export default CoachDirectoryPage
