import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { default: Admin } = await server.ssrLoadModule('/src/features/admin/pages/AdminDashboardPage.tsx')
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { ThemeContext } = await server.ssrLoadModule('/src/shared/theme/ThemeContext.ts')
const { default: i18n } = await server.ssrLoadModule('/src/i18n.ts')

function render(query) {
  return renderToStaticMarkup(h(I18nextProvider, { i18n },
    h(ThemeContext.Provider, { value: { theme: 'light', resolvedTheme: 'light', setTheme() {} } },
      h(AuthContext.Provider, { value: { isPreview: true, user: { display_name: 'Admin', role: 'ADMIN' } } },
        h(MemoryRouter, { initialEntries: ['/_preview/admin' + query] }, h(Admin))))))
}

test('admin deep links synchronize the toolbar; notifications are selected only in the topbar', async () => {
  for (const language of ['fa', 'en']) {
    await i18n.changeLanguage(language)
    for (const [query, tab] of [['', 'dashboard'], ['?tab=users', 'users'], ['?page=2&tab=notifications', 'notifications'], ['?tab=settings', 'settings'], ['?tab=unknown', 'dashboard']]) {
      const page = render(query)
      const title = i18n.t('adminDashboard.nav.' + tab)
      const sidebar = page.match(/<aside[\s\S]*?<\/aside>/)?.[0]
      assert.ok(sidebar)
      if (tab === 'notifications') {
        assert.doesNotMatch(sidebar, /aria-current="page"/)
        assert.match(page, /class="vg-note-trigger"[^>]*aria-current="page"/)
      } else {
        assert.equal(sidebar.split('aria-current="page"').length, 2)
        const selected = sidebar.match(/aria-current="page"([\s\S]*?)<\/button>/)?.[1]
        assert.ok(selected?.includes('>' + title + '<'), query)
      }
      assert.ok(page.match(/class="workspace-title"([\s\S]*?)<\/div>/)?.[1].includes('>' + title + '<'))
      assert.match(page, /aria-controls="admin-workspace-navigation" aria-expanded="false"/)
      if (tab === 'dashboard') assert.equal((page.match(/<dl>([\s\S]*?)<\/dl>/)?.[1].match(/<button type="button" aria-label=/g) ?? []).length, 4)
    }
  }
})
