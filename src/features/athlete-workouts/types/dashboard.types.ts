import type { UserProfile } from './user.types'
import type { StoredFile, StoredFileDetail } from '../../storage/types/storage.types'
import type { AthleteNotification } from '../services/notification.service'
export interface AthleteDashboardData {
 profile: UserProfile | null
 files: StoredFile[]
 notifications: AthleteNotification[]
 unreadCount: number
 totalFiles: number
}
export type { StoredFile, StoredFileDetail, AthleteNotification }
