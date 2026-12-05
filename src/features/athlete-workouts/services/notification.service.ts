import { apiRequest } from '../../../shared/api/client'

export interface AthleteNotification {
  id: string
  title: string
  body: string
  created_at: string
  read_at: string | null
}

interface NotificationPage {
  items: AthleteNotification[]
  page: number
  size: number
}

interface UnreadCount {
  unread_count: number
}

const auth = (accessToken: string) => ({ headers: { Authorization: `Bearer ${accessToken}` } })

export const notificationService = {
  async list(accessToken: string, page = 0, size = 20) {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    return (await apiRequest<NotificationPage>(`/api/v1/notification/notifications?${query}`, auth(accessToken))).data
  },
  async unreadCount(accessToken: string) {
    const result = (await apiRequest<UnreadCount>('/api/v1/notification/notifications/unread-count', auth(accessToken))).data
    return result.unread_count ?? 0
  },
  async markRead(accessToken: string, id: string) {
    return (await apiRequest<null>(`/api/v1/notification/notifications/${encodeURIComponent(id)}/read`, {
      ...auth(accessToken),
      method: 'PATCH',
    })).data
  },
}
