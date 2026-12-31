import { createContext, useContext } from 'react'
import type { NotificationItem } from './types/notification.types'

export interface NotificationStore {
  items: NotificationItem[]
  unread: number
  loading: boolean
  busy: boolean
  error: string
  hasMore: boolean
  refresh: (useRecent?: boolean) => Promise<void>
  loadMore: () => Promise<void>
  read: (id: string) => Promise<void>
  readVisible: () => Promise<void>
}
const noop = async () => {}
export const NotificationContext = createContext<NotificationStore>({
  items: [], unread: 0, loading: false, busy: false, error: '', hasMore: false,
  refresh: noop, loadMore: noop, read: noop, readVisible: noop,
})
export const useNotifications = () => useContext(NotificationContext)
