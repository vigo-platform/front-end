import { useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { useNotifications } from '../notification-context'
import type { NotificationItem } from '../types/notification.types'
import { dateLocale, formatDateValue, parseDisplayDate } from '../../../shared/utils/date'
import Spinner from '../../../shared/components/feedback/Spinner'
import './notification-center.css'

const copy = {
  fa: { title: 'اعلان‌ها', recent: 'اعلان‌های اخیر', unread: 'خوانده‌نشده', all: 'همه اعلان‌ها', empty: 'اعلان جدیدی ندارید', emptyUnread: 'همه اعلان‌های این بخش خوانده شده‌اند.', close: 'بستن', read: 'علامت‌گذاری به‌عنوان خوانده‌شده', readVisible: 'خواندن اعلان‌های نمایش‌داده‌شده', refresh: 'به‌روزرسانی', more: 'نمایش اعلان‌های بیشتر', view: 'مشاهده همه اعلان‌ها' },
  en: { title: 'Notifications', recent: 'Recent notifications', unread: 'Unread', all: 'All notifications', empty: 'No notifications yet', emptyUnread: 'You’re caught up on these notifications.', close: 'Close', read: 'Mark as read', readVisible: 'Mark displayed notifications as read', refresh: 'Refresh', more: 'Load more notifications', view: 'View all notifications' },
}
function useCopy() {
  const { i18n } = useTranslation()
  const fa = i18n.language.startsWith('fa')
  return { copy: copy[fa ? 'fa' : 'en'], fa, number: (value: number) => value.toLocaleString(fa ? 'fa-IR' : 'en-US') }
}
function NoteIcon({ name = 'bell' }: { name?: 'bell' | 'check' | 'close' | 'arrow' | 'refresh' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'bell' ? <path d="M18 9a6 6 0 0 0-12 0c0 5-1 6-3 8h18c-2-2-3-3-3-8ZM10 21h4"/> : name === 'check' ? <path d="m5 12 4 4L19 6"/> : name === 'close' ? <path d="m6 6 12 12M18 6 6 18"/> : name === 'refresh' ? <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/> : <path d="M4 12h15m-6-6 6 6-6 6"/>}
  </svg>
}
function shortTime(value: string, now: number, fa: boolean) {
  const date = parseDisplayDate(value)
  if (!date) return '—'
  const minutes = Math.max(0, Math.floor((now - date.getTime()) / 60000))
  if (minutes < 1) return fa ? 'همین حالا' : 'Now'
  if (minutes < 1440) {
    const amount = minutes < 60 ? minutes : Math.floor(minutes / 60)
    return new Intl.RelativeTimeFormat(dateLocale(fa), { style: 'narrow' })
      .format(-amount, minutes < 60 ? 'minute' : 'hour')
  }
  return new Intl.DateTimeFormat(dateLocale(fa), { month: 'short', day: 'numeric' }).format(date)
}

function NoteRow({ item, now }: { item: NotificationItem; now?: number }) {
  const { copy, fa } = useCopy()
  const { read, busy, loading } = useNotifications()
  const compact = now !== undefined
  const fullTime = formatDateValue(item.created_at, fa, { dateStyle: 'medium', timeStyle: 'short' })
  return <article className="vg-note-row" data-unread={!item.read_at} data-compact={compact}>
    {!compact && <span className="vg-note-symbol"><NoteIcon/>{!item.read_at && <i/>}</span>}
    <div className="vg-note-text">
      <strong dir="auto">{item.title}</strong>
      <p dir="auto">{item.body}</p>
      <time dateTime={item.created_at} title={fullTime}>{compact ? shortTime(item.created_at, now, fa) : fullTime}</time>
    </div>
    {!item.read_at && <button className="vg-note-read" type="button" disabled={busy || loading}
      onClick={() => void read(item.id)} title={copy.read} aria-label={copy.read + ' · ' + item.title}>
      <NoteIcon name="check"/>
    </button>}
  </article>
}
function Empty({ unread = false }: { unread?: boolean }) {
  const { copy } = useCopy()
  return <div className="vg-note-empty"><span><NoteIcon name={unread ? 'check' : 'bell'}/></span><b>{unread ? copy.emptyUnread : copy.empty}</b></div>
}
function Status() {
  const { error, loading, items, refresh } = useNotifications()
  const { copy } = useCopy()
  if (error) return <div className="vg-note-error" role="alert"><span>{error}</span><button type="button" onClick={() => void refresh()} disabled={loading}>{copy.refresh}</button></div>
  if (loading && !items.length) return <div className="vg-note-empty" role="status"><Spinner size="md"/></div>
  return null
}

export function NotificationBell({ onViewAll, active = false }: { onViewAll?: () => void; active?: boolean }) {
  const { copy, fa, number } = useCopy()
  const { items, unread, refresh, loading, error } = useNotifications()
  const { user, isPreview } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const pressedBackdrop = useRef(false)
  const id = useId()
  const titleId = useId()
  const role = user?.role?.toLowerCase() || 'athlete'
  const root = (isPreview ? '/_preview/' : '/') + role
  const destination = role === 'admin' ? root + '?tab=notifications' : root + '/notifications'

  function position() {
    const rect = trigger.current?.getBoundingClientRect()
    const el = dialog.current
    if (!rect || !el) return
    const width = el.offsetWidth
    const anchor = rect.left + rect.width / 2
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, anchor - width / 2))
    el.style.setProperty('--note-origin', anchor - left + 'px')
    el.style.setProperty('--note-left', left + 'px')
    el.style.setProperty('--note-top', Math.max(12, rect.bottom + 8) + 'px')
  }
  function show() {
    const el = dialog.current
    if (!el || el.open) return
    pressedBackdrop.current = false
    el.showModal()
    const list = el.querySelector('.vg-note-list')
    if (list) list.scrollTop = 0
    position()
    setNow(Date.now())
    setOpen(true)
    void refresh(!error)
  }
  function close() {
    dialog.current?.close()
    setOpen(false)
  }
  useEffect(() => { dialog.current?.close() }, [location.key])
  useEffect(() => {
    if (!open) return
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open])

  return <>
    <button ref={trigger} type="button" className="vg-note-trigger" data-active={active || open} aria-label={copy.title + (unread ? ' · ' + number(unread) + ' ' + copy.unread : '')} aria-current={active ? 'page' : undefined} aria-controls={id} aria-expanded={open} aria-haspopup="dialog" onClick={show}><NoteIcon/>{unread > 0 && <span dir="ltr" className="vg-note-count">{unread > 99 ? number(99) + '+' : number(unread)}</span>}</button>
    <dialog ref={dialog} id={id} aria-labelledby={titleId} className="vg-note-dialog" dir={fa ? 'rtl' : 'ltr'}
      onCancel={event => { event.preventDefault(); close() }}
      onClose={() => setOpen(dialog.current?.open ?? false)}
      onPointerDown={event => { pressedBackdrop.current = event.target === event.currentTarget }}
      onClick={event => { if (pressedBackdrop.current && event.target === event.currentTarget) close(); pressedBackdrop.current = false }}>
      <div className="vg-note-sheet">
        <header className="vg-note-heading">
          <h2 id={titleId}>{copy.recent}</h2>
          {unread > 0 && <span>{number(unread)} {copy.unread}</span>}
          <button autoFocus type="button" className="vg-note-close" onClick={close} aria-label={copy.close}><NoteIcon name="close"/></button>
        </header>
        <div className="vg-note-list">
          <Status/>
          {items.slice(0, 3).map(item => <NoteRow key={item.id} item={item} now={now}/>)}
          {!items.length && !loading && !error && <Empty/>}
        </div>
        <footer className="vg-note-footer"><button type="button" onClick={() => { close(); if (onViewAll) onViewAll(); else navigate(destination) }}>{copy.view}<NoteIcon name="arrow"/></button></footer>
      </div>
    </dialog>
  </>
}

export function NotificationCenter() {
  const { items, unread, loading, busy, error, hasMore, loadMore, readVisible, refresh } = useNotifications()
  const { copy, number } = useCopy()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const visible = filter === 'all' ? items : items.filter(item => !item.read_at)
  return <section className="vg-note-center">
    <div className="vg-note-toolbar">
      <div className="vg-note-filter" role="group" aria-label={copy.title}>
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{copy.all}</button>
        <button type="button" aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')}>{copy.unread} <span>{number(unread)}</span></button>
      </div>
      <div className="vg-note-actions">
        <button type="button" disabled={loading || busy} onClick={() => void refresh()} aria-label={copy.refresh} title={copy.refresh}><NoteIcon name="refresh"/></button>
        <button type="button" disabled={loading || busy || !items.some(item => !item.read_at)} onClick={() => void readVisible()}><NoteIcon name="check"/>{copy.readVisible}</button>
      </div>
    </div>
    <Status/>
    {visible.map(item => <NoteRow key={item.id} item={item}/>)}
    {!visible.length && !loading && !error && <Empty unread={filter === 'unread'}/>}
    {hasMore && <div className="vg-note-more"><button type="button" disabled={loading || busy} onClick={() => void loadMore()}>{loading ? <Spinner size="sm"/> : copy.more}</button></div>}
  </section>
}
