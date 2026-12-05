import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { previewCoachPlans, previewCoachRelations } from '../../auth/data/dashboard-preview'
import { loadWorkoutDraft } from '../services/workout-draft.service'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { Avatar, EmptyState, SectionTitle, StatTile } from '../../../shared/components/ui'

interface CoachDashboardPageProps {
  isPreview?: boolean
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date)
}

function CoachDashboardPage({ isPreview = false }: CoachDashboardPageProps) {
  const { user, isPreview: previewContext } = useAuth()
  const preview = isPreview || previewContext
  const coachPath = preview ? '/_preview/coach' : '/coach'
  const firstName = user?.display_name?.trim().split(/\s+/)[0] || 'Coach'
  const draft = loadWorkoutDraft()
  const activeAthletes = preview ? previewCoachRelations.filter((item) => item.status === 'ACTIVE') : []
  const activePlans = preview ? previewCoachPlans.filter((item) => item.status === 'ACTIVE') : []
  const totalSets = draft.exercises.reduce((total, item) => total + item.sets, 0)

  return (
    <AppShell title="Overview">
      <div className="mx-auto w-full max-w-[1280px] space-y-7">
        <PageHeader
          eyebrow="Coach workspace"
          title={
            <>
              Welcome back, <span className="hl">{firstName}</span>.
            </>
          }
          description="Your athletes, coaching plans and content workspace — in one place."
          actions={
            <>
              <span className="chip chip-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {user?.status || 'Status unavailable'}
              </span>
              <Link to={coachPath + '/exercises'} className="btn btn-ghost btn-sm">
                <Icon name="library" size={15} />
                Library
              </Link>
              <Link to={coachPath + '/workouts/new'} className="btn btn-primary btn-sm">
                <Icon name="plus" size={15} strokeWidth={2.2} />
                New workout
              </Link>
            </>
          }
        />

        {/* -------------------------------------------------------- Scoreboard */}
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Active athletes"
            value={preview ? String(activeAthletes.length).padStart(2, '0') : '—'}
            caption="Coach relationships"
            icon="athlete"
            tone="accent"
          />
          <StatTile
            label="Active plans"
            value={preview ? String(activePlans.length).padStart(2, '0') : '—'}
            caption="Published coaching plans"
            icon="layers"
          />
          <StatTile
            label="Workout draft"
            value={draft.exercises.length.toString().padStart(2, '0')}
            caption={`${totalSets} total sets in this browser`}
            icon="draft"
          />
          <StatTile
            label="Account role"
            value={<span className="text-[26px] leading-tight">Coach</span>}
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
          <div className="relative z-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div>
              <span className="chip chip-dark">
                <span className="pulse-dot" />
                Your coaching workspace
              </span>
              <h2 className="display mt-5 max-w-lg text-[30px] leading-[1.08] text-white sm:text-[38px]">
                Build a better plan
                <br />
                for <span className="text-accent">every athlete</span>.
              </h2>
              <p className="mt-3 max-w-md text-[12.5px] leading-6 text-white/55">
                Organise your exercise resources and prepare structured workout drafts for your
                coaching workflow.
              </p>
              <Link to={coachPath + '/workouts/new'} className="btn btn-primary mt-6 group">
                Create workout draft
                <Icon
                  name="arrow-right"
                  size={15}
                  className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100"
                />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: 'Exercises', value: draft.exercises.length, icon: 'dumbbell' as const },
                { label: 'Sets', value: totalSets, icon: 'activity' as const },
                { label: 'Saved', value: draft.updated_at ? 'Yes' : 'No', icon: 'check' as const },
              ].map((item) => (
                <div key={item.label} className="rounded-[13px] border border-white/10 bg-white/[0.05] p-3">
                  <Icon name={item.icon} size={15} className="text-accent" />
                  <p className="numeral mt-4 text-[22px] text-white">{item.value}</p>
                  <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-white/40">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------- Athletes & plans */}
        <section className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          <article className="card p-5 sm:p-6">
            <SectionTitle
              eyebrow="Relationships"
              title="Your athletes"
              action={
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-faint">
                  {preview ? `${activeAthletes.length} active` : 'Not connected'}
                </span>
              }
            />

            {preview ? (
              <ul className="mt-5 divide-y divide-line/70">
                {activeAthletes.map((relation) => (
                  <li key={relation.relation_id} className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
                    <Avatar name={relation.athlete_name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-bold text-ink">{relation.athlete_name}</p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">{relation.plan_title}</p>
                    </div>
                    <span className="chip chip-lime">Active</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-5">
                <EmptyState
                  icon="athlete"
                  title="Athlete relationships will appear here"
                  description="The current backend does not expose coach–athlete relationship endpoints."
                />
              </div>
            )}
          </article>

          <article className="card p-5 sm:p-6">
            <SectionTitle
              eyebrow="Published content"
              title="Your plans"
              action={
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-faint">
                  {preview ? `${activePlans.length} active` : 'Not connected'}
                </span>
              }
            />

            {preview ? (
              <ul className="mt-5 space-y-3">
                {activePlans.map((plan) => (
                  <li key={plan.plan_id} className="rounded-[14px] border border-line bg-canvas/50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[12.5px] font-bold text-ink">{plan.title}</h3>
                      <span className="chip chip-lime">{plan.status}</span>
                    </div>
                    <p className="mt-1.5 text-[10.5px] leading-5 text-muted">{plan.description}</p>
                    <p className="mt-3 flex items-center gap-2 text-[10.5px] font-bold text-moss">
                      <Icon name="calendar" size={12} />
                      {plan.duration_days} days
                      <span aria-hidden="true" className="text-line">·</span>
                      {new Intl.NumberFormat('en-US').format(plan.price)} Toman
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-5">
                <EmptyState
                  icon="layers"
                  title="Your published plans will appear here"
                  description="The current backend does not expose coach plan endpoints."
                />
              </div>
            )}
          </article>
        </section>

        {/* ------------------------------------------------------------- Tools */}
        <section>
          <SectionTitle eyebrow="Workspace tools" title="Create and organise" />
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {[
              {
                to: coachPath + '/exercises',
                index: '01',
                icon: 'library' as const,
                title: 'Exercise library',
                description: 'Browse the movement catalogue and add exercises to your draft.',
                cta: 'Open library',
              },
              {
                to: coachPath + '/workouts/new',
                index: '02',
                icon: 'builder' as const,
                title: 'Workout builder',
                description: 'Arrange exercises, sets, reps and rest periods in a local draft.',
                cta: 'Build a workout',
              },
              {
                to: coachPath + '/workouts',
                index: '03',
                icon: 'draft' as const,
                title: 'My workouts',
                description: 'Continue editing workout drafts saved in this browser.',
                cta: 'View drafts',
              },
            ].map((tool) => (
              <Link key={tool.to} to={tool.to} className="card lift group flex flex-col p-5">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-[11px] bg-soft-gray text-ink transition group-hover:bg-accent">
                    <Icon name={tool.icon} size={18} />
                  </span>
                  <span className="text-[10px] font-extrabold tracking-[0.14em] text-faint">{tool.index}</span>
                </div>
                <h3 className="mt-6 text-[14.5px] font-extrabold text-ink">{tool.title}</h3>
                <p className="mt-1.5 text-[11.5px] leading-[1.8] text-muted">{tool.description}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-moss transition group-hover:gap-2.5">
                  {tool.cta}
                  <Icon name="arrow-right" size={12} className="rtl:-scale-x-100" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* ----------------------------------------------------------- Account */}
        <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar name={user?.display_name || 'Coach'} src={user?.avatar_url} size="md" />
            <div className="min-w-0">
              <p className="eyebrow">Account</p>
              <h2 className="mt-1.5 truncate text-[15px] font-extrabold text-ink">
                {user?.display_name || 'Coach profile'}
              </h2>
              <p className="mt-0.5 truncate text-[11px] text-muted">
                {user?.email || 'Email not available'} · {user?.phone || 'No phone number'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="chip chip-lime">{user?.status || 'Status unavailable'}</span>
            <Link to={preview ? coachPath + '/profile' : '/profile'} className="btn btn-ghost btn-sm">
              Edit profile
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  )
}

export default CoachDashboardPage
