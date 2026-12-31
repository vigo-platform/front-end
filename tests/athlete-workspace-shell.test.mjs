import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { default: Shell } = await server.ssrLoadModule('/src/shared/components/layout/AthleteWorkspaceShell.tsx')
const { default: Profile } = await server.ssrLoadModule('/src/features/athlete-workouts/components/AthleteProfilePanel.tsx')
const { NotificationContext } = await server.ssrLoadModule('/src/features/notifications/notification-context.ts')
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { default: i18n } = await server.ssrLoadModule('/src/i18n.ts')

const user = { user_id: 'athlete-1', display_name: 'Athlete', email: 'athlete@example.com', role: 'ATHLETE', status: 'ACTIVE' }
function render({ preview = false, active = 'subscriptions', withProfile = false } = {}) {
  const root = preview ? '/_preview/athlete' : '/athlete'
  return renderToStaticMarkup(h(I18nextProvider, { i18n },
    h(AuthContext.Provider, { value: { user, accessToken: 'token', isPreview: preview, signOut: async () => {} } },
      h(MemoryRouter, { initialEntries: [root + '/subscriptions'] },
        h(NotificationContext.Provider, { value: { items: [], unread: 2, loading: false, busy: false, error: '', hasMore: false } }, h(Shell, { active }, withProfile ? h(Profile, { profile: user, onSave: async () => {}, busy: false }) : h('h1', null, 'Page')))
      )
    )
  ))
}

test('athlete navigation prioritizes subscriptions and programs; logout is always at the bottom, not in the profile', async () => {
  await i18n.changeLanguage('en')
  const markup = render({ active: 'profile', withProfile: true })
  const aside = markup.match(/<aside[\s\S]+?<\/aside>/)?.[0]
  assert.ok(aside)
  assert.ok(aside.indexOf('href="/athlete/subscriptions"') < aside.indexOf('href="/athlete/orders"'))
  assert.match(aside, /aria-current="page"[^>]*href="\/athlete\/profile"/)
  assert.match(aside, /athlete-sidebar-bottom[\s\S]*athlete-sidebar-account[\s\S]*athlete-logout[\s\S]*Sign out/)
  assert.equal((markup.match(/Sign out/g) ?? []).length, 1)
  assert.match(markup, /aria-controls="athlete-workspace-navigation" aria-expanded="false"/)
  assert.doesNotMatch(aside, /href="\/athlete\/notifications"/)
  assert.match(markup, /vg-note-count[^>]*>2</)
  assert.match(markup, /aria-haspopup="dialog"/)
  assert.match(markup, /View all notifications/)
})

test('Persian preview is RTL, retains preview routes and uses safe return instead of real logout', async () => {
  await i18n.changeLanguage('fa')
  const markup = render({ preview: true })
  assert.match(markup, /class="athlete-workspace" dir="rtl"/)
  assert.match(markup, /aria-current="page"[^>]*href="\/_preview\/athlete\/subscriptions"/)
  assert.match(markup, /href="\/_preview\/athlete\/orders"/)
  assert.match(markup, /بازگشت به نمای کلی/)
  assert.doesNotMatch(markup, /خروج از حساب/)
})
