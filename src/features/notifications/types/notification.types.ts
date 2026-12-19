export interface NotificationItem {
  id: string
  title: string
  body: string
  created_at: string
  read_at: string | null
}

export interface NotificationPage {
  items: NotificationItem[]
  page: number
  size: number
}

export interface UnreadNotificationCount {
  unread_count: number
}
