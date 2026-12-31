import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/context/auth-context'
import { getUserErrorMessage } from '../../shared/api/user-error'
import { notificationService } from './services/notification.service'
import { NotificationContext } from './notification-context'
import type { NotificationItem } from './types/notification.types'

const SIZE = 20
const order = (items: NotificationItem[]) => [...items].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))

export default function NotificationsProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const { accessToken, user, isPreview } = useAuth()
  const { t, i18n } = useTranslation()
  const [items, setItems] = useState<NotificationItem[]>(() => isPreview ? [
    { id: 'preview-1', title: '', body: '', created_at: new Date().toISOString(), read_at: null },
    { id: 'preview-2', title: '', body: '', created_at: new Date(Date.now() - 86400000).toISOString(), read_at: new Date().toISOString() },
  ] : [])
  const [unread, setUnread] = useState(isPreview ? 1 : 0)
  const [loading, setLoading] = useState(enabled && !!accessToken && !!user && !isPreview)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const page = useRef(0)
  const lastRefresh = useRef(0)
  const pending = useRef(false)
  const live = useRef(false)
  const ready = enabled && !!accessToken && !!user && !isPreview

  useEffect(() => { live.current = true; return () => { live.current = false } }, [])

  const fetchPage = useCallback(async (nextPage: number) => {
    if (!ready || !accessToken || pending.current) return
    pending.current = true
    setLoading(true)
    setError('')
    try {
      const [list, count] = await Promise.allSettled([
        notificationService.getNotifications(accessToken, nextPage, SIZE),
        notificationService.getUnreadCount(accessToken),
      ])
      if (!live.current) return
      if (nextPage === 0) lastRefresh.current = list.status === 'fulfilled' && count.status === 'fulfilled' ? Date.now() : 0
      if (list.status === 'fulfilled') {
        const batch = list.value.items ?? []
        const replace = nextPage === 0 && page.current === 0
        setItems(old => order([...new Map([...(replace ? [] : old), ...batch].map(item => [item.id, item])).values()]))
        if (nextPage > 0 || replace) setHasMore(batch.length === SIZE)
        page.current = Math.max(page.current, nextPage)
      } else setError(getUserErrorMessage(list.reason, t, 'errors.loadData'))
      if (count.status === 'fulfilled') setUnread(count.value.unread_count ?? 0)
      else if (list.status === 'fulfilled') setError(getUserErrorMessage(count.reason, t, 'errors.loadData'))
    } finally {
      pending.current = false
      if (live.current) setLoading(false)
    }
  }, [accessToken, ready, t])

  const refresh = useCallback(async (useRecent = false) => {
    // Opening the bell again should leave the read buttons immediately usable.
    if (useRecent && Date.now() - lastRefresh.current < 10000) return
    await fetchPage(0)
  }, [fetchPage])
  const loadMore = useCallback(() => fetchPage(page.current + 1), [fetchPage])

  useEffect(() => {
    if (!ready) return
    void refresh()
    const onFocus = () => { if (!document.hidden) void refresh(true) }
    const timer = window.setInterval(onFocus, 60000)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus) }
  }, [ready, refresh])

  const mark = async (ids: string[]) => {
    if (pending.current || !ids.length || (!ready && !isPreview)) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const results = await Promise.allSettled(ids.map(id => isPreview ? Promise.resolve() : notificationService.markAsRead(accessToken!, id)))
      if (!live.current) return
      const success = new Set(ids.filter((_, index) => results[index].status === 'fulfilled'))
      const timestamp = new Date().toISOString()
      setItems(old => old.map(item => success.has(item.id) ? { ...item, read_at: item.read_at || timestamp } : item))
      setUnread(old => Math.max(0, old - success.size))
      const failure = results.find(result => result.status === 'rejected')
      if (failure?.status === 'rejected') setError(getUserErrorMessage(failure.reason, t, 'errors.action'))
      if (!isPreview && accessToken) {
        try {
          const count = await notificationService.getUnreadCount(accessToken)
          if (live.current) setUnread(count.unread_count ?? 0)
        } catch { /* Keep the count of confirmed reads until the next refresh. */ }
      }
    } finally {
      pending.current = false
      if (live.current) setBusy(false)
    }
  }

  const fa = i18n.language.startsWith('fa')
  const demo = user?.role === 'COACH'
    ? (fa ? [['اشتراک جدید', 'یک ورزشکار پلن شما را تهیه کرد.'], ['برنامه تحویل داده شد', 'آخرین نسخه برنامه شاگرد با موفقیت منتشر شد.']] : [['New subscription', 'An athlete purchased your plan.'], ['Program delivered', 'The latest program revision was published.']])
    : user?.role === 'ADMIN'
      ? (fa ? [['درخواست مربیگری جدید', 'یک درخواست جدید آماده بررسی است.'], ['حساب کاربری جدید', 'یک کاربر جدید به ویگو پیوست.']] : [['New coach application', 'A new application is ready for review.'], ['New account', 'A new user joined Vigo.']])
      : [[t('athleteDashboard.previewNotificationOneTitle'), t('athleteDashboard.previewNotificationOneBody')], [t('athleteDashboard.previewNotificationTwoTitle'), t('athleteDashboard.previewNotificationTwoBody')]]
  const visible = isPreview ? items.map((item, index) => ({ ...item, title: demo[index][0], body: demo[index][1] })) : items
  return <NotificationContext.Provider value={{
    items: visible, unread, loading, busy, error, hasMore, refresh, loadMore,
    read: id => mark(items.filter(item => item.id === id && !item.read_at).map(item => item.id)),
    readVisible: () => mark(items.filter(item => !item.read_at).map(item => item.id)),
  }}>{children}</NotificationContext.Provider>
}
