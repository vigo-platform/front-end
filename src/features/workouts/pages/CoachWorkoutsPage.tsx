import { Link } from 'react-router-dom'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { loadWorkoutDraft } from '../services/workout-draft.service'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { EmptyState, NoticeBanner } from '../../../shared/components/ui'

function CoachWorkoutsPage() {
  const { isPreview } = useAuth()
  const coachPath = isPreview ? '/_preview/coach' : '/coach'
  const draft = loadWorkoutDraft()
  const hasSavedDraft = Boolean(draft.updated_at)
  const totalSets = draft.exercises.reduce((total, item) => total + item.sets, 0)

  return (
    <AppShell title="My workouts">
      <div className="mx-auto w-full max-w-[1080px] space-y-6">
        <PageHeader
          backTo={{ href: coachPath, label: 'Coach workspace' }}
          eyebrow="Drafts"
          title="My workouts"
          description="Review the workout draft saved in this browser."
          actions={
            <Link to={coachPath + '/workouts/new'} className="btn btn-primary btn-sm">
              <Icon name="plus" size={15} strokeWidth={2.2} />
              Create workout
            </Link>
          }
        />

        {hasSavedDraft ? (
          <article className="card overflow-hidden">
            <div className="relative flex items-start justify-between gap-4 border-b border-line bg-canvas/50 p-5 sm:p-6">
              <div className="min-w-0">
                <span className="chip chip-lime">Draft</span>
                <h2 className="display mt-4 truncate text-[26px] text-ink sm:text-[32px]">
                  {draft.title || 'Untitled workout'}
                </h2>
                {draft.description && (
                  <p className="mt-2 max-w-xl text-[12.5px] leading-6 text-muted">{draft.description}</p>
                )}
              </div>
              <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-[14px] bg-ink text-accent sm:grid">
                <Icon name="draft" size={22} />
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x divide-line border-b border-line rtl:divide-x-reverse">
              {[
                { label: 'Exercises', value: draft.exercises.length },
                { label: 'Total sets', value: totalSets },
                {
                  label: 'Last saved',
                  value: draft.updated_at
                    ? new Date(draft.updated_at as string).toLocaleDateString()
                    : '—',
                },
              ].map((item) => (
                <div key={item.label} className="px-4 py-4 sm:px-6">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-faint">
                    {item.label}
                  </p>
                  <p className="numeral mt-2 text-[24px] text-ink">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
              <p className="text-[11px] text-muted">
                Updated {new Date(draft.updated_at as string).toLocaleString()}
              </p>
              <Link to={coachPath + '/workouts/new'} className="btn btn-dark btn-sm group">
                Continue editing
                <Icon
                  name="arrow-right"
                  size={14}
                  className="transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100"
                />
              </Link>
            </div>
          </article>
        ) : (
          <EmptyState
            icon="draft"
            title="No saved workouts yet"
            description="Create a workout and save it as a draft to see it here."
            action={
              <Link to={coachPath + '/workouts/new'} className="btn btn-primary btn-sm">
                <Icon name="plus" size={15} strokeWidth={2.2} />
                Start building
              </Link>
            }
          />
        )}

        <NoticeBanner tone="info">
          Drafts are stored in this browser only. Publishing and sharing workouts with athletes
          require the backend Workout API, which is not included in the current contracts.
        </NoticeBanner>
      </div>
    </AppShell>
  )
}

export default CoachWorkoutsPage
