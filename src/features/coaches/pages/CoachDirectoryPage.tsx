import AthleteCoachDirectoryPage from './AthleteCoachDirectoryPage'
import PublicCoachingExperience from './PublicCoachingExperience'

export default function CoachDirectoryPage({ workspace = false }: { workspace?: boolean }) {
  return workspace ? <AthleteCoachDirectoryPage /> : <PublicCoachingExperience />
}
