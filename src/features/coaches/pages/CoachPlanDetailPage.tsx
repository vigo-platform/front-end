import PublicCoachingExperience from './PublicCoachingExperience'

export default function CoachPlanDetailPage({ workspace = false }: { workspace?: boolean }) {
  return <PublicCoachingExperience workspace={workspace} />
}
