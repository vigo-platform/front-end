import { notificationService as sharedNotificationService } from '../../notifications/services/notification.service'
import type { NotificationItem } from '../../notifications/types/notification.types'

export type AthleteNotification = NotificationItem

export const notificationService = {
  async list(accessToken: string, page = 0, size = 20) {
    return sharedNotificationService.getNotifications(accessToken, page, size)
  },

  async unreadCount(accessToken: string) {
    const result = await sharedNotificationService.getUnreadCount(accessToken)
    return result.unread_count ?? 0
  },

  async markRead(accessToken: string, id: string) {
    return sharedNotificationService.markAsRead(accessToken, id)
  },
}
