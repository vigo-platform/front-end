import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { NotificationContext } = await server.ssrLoadModule('/src/features/notifications/notification-context.ts')
const { NotificationBell, NotificationCenter } = await server.ssrLoadModule('/src/features/notifications/components/NotificationCenter.tsx')
const { notificationService } = await server.ssrLoadModule('/src/features/notifications/services/notification.service.ts')
const { default: i18n } = await server.ssrLoadModule('/src/i18n.ts')

const items = Array.from({ length: 5 }, (_, id) => ({
  id: String(id), title: 'Update ' + id, body: 'Details ' + id, created_at: '2026-12-29T00:00:00Z', read_at: id === 1 ? '2026-12-30T00:00:00Z' : null,
}))

function render(component, role, notifications = items) {
  return renderToStaticMarkup(h(I18nextProvider, { i18n },
    h(AuthContext.Provider, { value: { user: { role } } },
      h(MemoryRouter, null, h(NotificationContext.Provider, { value: {
        items: notifications, unread: notifications.filter(item => !item.read_at).length, hasMore: false, loading: false, busy: false,
      } }, h(component))))))
}

test('the bell shows only three recent summaries while the center keeps every loaded message', async () => {
  for (const language of ['fa', 'en']) {
    await i18n.changeLanguage(language)
    for (const role of ['COACH', 'ATHLETE', 'ADMIN']) {
      const bell = render(NotificationBell, role)
      assert.match(bell, language === 'fa' ? /dir="rtl"/ : /dir="ltr"/)
      assert.match(bell, language === 'fa' ? /مشاهده همه اعلان‌ها/ : /View all notifications/)
      assert.equal((bell.match(/data-compact="true"/g) ?? []).length, 3)
      assert.equal((bell.match(/class="vg-note-read"/g) ?? []).length, 2)
      assert.doesNotMatch(bell, /Update 3|Update 4/)
      assert.equal((render(NotificationCenter, role).match(/data-compact="false"/g) ?? []).length, 5)
      const empty = render(NotificationBell, role, [])
      assert.match(empty, /vg-note-empty/)
      assert.doesNotMatch(empty, /vg-note-count/)
    }
  }
})

test('notification API maps both timestamp formats and accepts an empty PATCH response', async () => {
  const previous = globalThis.fetch
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(init.headers.get('Authorization'), 'Bearer mock')
      if (init.method === 'PATCH') {
        assert.match(url, /notifications\/a%2Fb\/read$/)
        return new Response(null, { status: 204 })
      }
      if (url.endsWith('unread-count')) return Response.json({ success: true, data: { unreadCount: 1 } })
      assert.match(url, /notifications\?page=1&size=2$/)
      const { id, title, body, created_at, read_at } = items[1]
      return Response.json({ success: true, data: { items: [items[0], { id, title, body, createdAt: created_at, readAt: read_at }] } })
    }
    assert.deepEqual((await notificationService.getNotifications('mock', 1, 2)).items, items.slice(0, 2))
    assert.equal((await notificationService.getUnreadCount('mock')).unread_count, 1)
    await notificationService.markAsRead('mock', 'a/b')
  } finally { globalThis.fetch = previous }
})
