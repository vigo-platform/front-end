import PublicCoachingExperience from './PublicCoachingExperience'

export default function CoachProfilePage({ workspace = false }: { workspace?: boolean }) {
  return <PublicCoachingExperience workspace={workspace} />
}
