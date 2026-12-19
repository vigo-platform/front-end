import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { default: Landing } = await server.ssrLoadModule('/src/features/landing/pages/PublicLandingPage.tsx')
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { ThemeContext } = await server.ssrLoadModule('/src/shared/theme/ThemeContext.ts')
const i18n = createInstance()
await i18n.init({ lng: 'en', resources: { en: { translation: {} } } })
function render(isAuthenticated, role = 'ATHLETE') {
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n },
    createElement(ThemeContext.Provider, { value: { theme: 'dark', resolvedTheme: 'dark', setTheme() {} } },
      createElement(AuthContext.Provider, { value: { isAuthenticated, isInitializing: false, user: isAuthenticated ? { display_name: 'Taha', role, avatar_url: 'https://cdn.example.test/photo.png' } : null } },
        createElement(MemoryRouter, null, createElement(Landing))))))
}

test('signed in visitors still see the landing site, with a dashboard entry instead of login or registration', () => {
  for (const role of ['ATHLETE', 'COACH', 'ADMIN']) {
    const html = render(true, role)
    assert.match(html, /Train smarter/)
    assert.match(html, /href="\/dashboard"/)
    assert.match(html, /Taha/)
    assert.match(html, /https:\/\/cdn.example.test\/photo.png/)
    assert.doesNotMatch(html, /href="\/(login|register|coaches\/apply)"/)
  }
})
test('anonymous visitors keep registration and login links', () => {
  const html = render(false)
  assert.match(html, /href="\/login"/)
  assert.match(html, /href="\/register"/)
  assert.doesNotMatch(html, /href="\/dashboard"/)
})
