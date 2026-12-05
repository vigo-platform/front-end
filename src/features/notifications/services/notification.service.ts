import { apiRequest } from '../../../shared/api/client'
import type {
  NotificationItem,
  NotificationPage,
  UnreadNotificationCount,
} from '../types/notification.types'

const auth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
})

export const notificationService = {
  async getNotifications(accessToken: string, page = 0, size = 20) {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    return (await apiRequest<NotificationPage>(
      `/api/v1/notification/notifications?${query.toString()}`,
      auth(accessToken),
    )).data
  },

  async getUnreadCount(accessToken: string) {
    return (await apiRequest<UnreadNotificationCount>(
      '/api/v1/notification/notifications/unread-count',
      auth(accessToken),
    )).data
  },

  async markAsRead(accessToken: string, notificationId: number) {
    return (await apiRequest<null>(
      `/api/v1/notification/notifications/${encodeURIComponent(String(notificationId))}/read`,
      { ...auth(accessToken), method: 'PATCH' },
    )).data
  },
}

export type { NotificationItem }
