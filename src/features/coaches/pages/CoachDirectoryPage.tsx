import PublicCoachingExperience from './PublicCoachingExperience'

export default function CoachDirectoryPage({ workspace = false }: { workspace?: boolean }) {
  return <PublicCoachingExperience workspace={workspace} />
}
