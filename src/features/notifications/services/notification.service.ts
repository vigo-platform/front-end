import { ApiError, apiRequest } from '../../../shared/api/client'
import type { NotificationItem, NotificationPage, UnreadNotificationCount } from '../types/notification.types'

const auth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
})

const base = '/api/v1/notification/notifications'
type ApiItem = Omit<NotificationItem, 'created_at' | 'read_at'> & {
  created_at?: string
  createdAt?: string
  read_at?: string | null
  readAt?: string | null
}

export const notificationService = {
  async getNotifications(accessToken: string, page = 0, size = 20): Promise<NotificationPage> {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    const response = await apiRequest<{ items: ApiItem[] }>(`${base}?${query}`, auth(accessToken))
    if (!Array.isArray(response?.data?.items)) throw new ApiError(null, 'INVALID_NOTIFICATION_RESPONSE', 502, null)
    const items = response.data.items.map(item => ({
      id: String(item.id),
      title: item.title,
      body: item.body,
      created_at: item.created_at ?? item.createdAt ?? '',
      read_at: item.read_at ?? item.readAt ?? null,
    }))
    return { items, page, size }
  },

  async getUnreadCount(accessToken: string): Promise<UnreadNotificationCount> {
    const response = await apiRequest<{ unread_count?: number; unreadCount?: number }>(base + '/unread-count', auth(accessToken))
    const count = response?.data?.unread_count ?? response?.data?.unreadCount
    if (count == null || !Number.isSafeInteger(count) || count < 0) throw new ApiError(null, 'INVALID_NOTIFICATION_RESPONSE', 502, null)
    return { unread_count: count }
  },

  async markAsRead(accessToken: string, notificationId: string) {
    const response = await apiRequest<null>(
      `${base}/${encodeURIComponent(notificationId)}/read`,
      { ...auth(accessToken), method: 'PATCH' },
    )
    // A successful 204 has no JSON envelope.
    if (response?.success === false) throw new ApiError(response.message, response.code ?? 'UNKNOWN_ERROR', 200, null)
  },
}

export type { NotificationItem }
