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
await i18n.init({ lng: 'en', resources: { en: { translation: { sample: 'English' } }, fa: { translation: { sample: 'فارسی' } } } })
function render(isAuthenticated, role = 'ATHLETE') {
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n },
    createElement(ThemeContext.Provider, { value: { theme: 'dark', resolvedTheme: 'dark', setTheme() {} } },
      createElement(AuthContext.Provider, { value: { isAuthenticated, isInitializing: false, user: isAuthenticated ? { display_name: 'Taha', role, avatar_url: 'https://cdn.example.test/photo.png' } : null } },
        createElement(MemoryRouter, null, createElement(Landing))))))
}

test('signed in visitors still see the landing site, with a dashboard entry instead of login or registration', () => {
  for (const role of ['ATHLETE', 'COACH', 'ADMIN']) {
    const html = render(true, role)
    assert.match(html, /Focus on coaching/)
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

test('coach tools appear before athlete content, with clear section navigation', () => {
  const html = render(false)
  assert.ok(html.indexOf('id="coaches"') < html.indexOf('id="how-it-works"'))
  assert.match(html, /href="\/#coaches"/)
  assert.match(html, /href="\/coaches\/apply"/)
  for (const title of ['Athlete management', 'Your plans, your pricing', 'Athlete assessment', 'Program delivery', 'Subscription overview', 'Professional coach profile']) {
    assert.ok(html.includes(title), title)
  }
  assert.equal((html.match(/class="coach-feature-card"/g) ?? []).length, 6)
})

test('the carousel uses unique SVG knockout masks and exposes one active accessible heading', () => {
  const html = render(false)
  const masks = [...html.matchAll(/<mask id="([^"]+)"/g)].map(match => match[1])
  assert.equal(masks.length, 3)
  assert.equal(new Set(masks).size, masks.length)
  for (const id of masks) assert.ok(html.includes(`mask="url(#${id})"`))
  assert.equal((html.match(/<h1 /g) ?? []).length, 1)
  assert.match(html, /<h1 class="hero-heading" aria-label="Focus on coaching\. Leave the rest to Vigo\."/)
  assert.equal((html.match(/class="feature-art"/g) ?? []).length, 6)
})

test('Persian slide retains its complete accessible heading and accent phrase', async () => {
  await i18n.changeLanguage('fa')
  try {
    const html = render(false)
    assert.match(html, /aria-label="روی مربیگری تمرکز کن\. مدیریت با ویگو\."/)
    assert.match(html, /class="hero-cutout__measure">با ویگو\.<\/span>/)
  } finally {
    await i18n.changeLanguage('en')
  }
})


test('landing header leaves the logo unadorned and the image uses two restrained contours', () => {
  const html = render(false)
  assert.doesNotMatch(html, /nav-signature/)
  const artwork = html.match(/<svg class="hero-track-art"[\s\S]*?<\/svg>/)?.[0]
  assert.ok(artwork)
  assert.equal((artwork.match(/<path /g) ?? []).length, 2)
})

test('authentication surface exposes the error, wait timer, home and preference controls', async () => {
  const { default: AuthLayout } = await server.ssrLoadModule('/src/features/auth/components/AuthLayout.tsx')
  const { AuthError, AuthSuccess } = await server.ssrLoadModule('/src/features/auth/components/AuthControls.tsx')
  const component = createElement(AuthLayout, null,
    createElement(AuthError, { message: 'Temporary lock', retrySeconds: 72 }),
    createElement(AuthSuccess, { title: 'Done', description: 'Continue to sign in.' }, 'Sign in'))
  const html = renderToStaticMarkup(createElement(I18nextProvider, { i18n },
    createElement(ThemeContext.Provider, { value: { theme: 'light', resolvedTheme: 'light', setTheme() {} } },
      createElement(MemoryRouter, null, component))))
  assert.match(html, /class="auth-header-preferences"/)
  assert.match(html, /class="auth-error" data-kind="wait"/)
  assert.match(html, /role="alert">Temporary lock/)
  assert.match(html, /class="auth-error__retry"/)
  assert.match(html, /class="auth-success__icon"/)
  assert.match(html, /class="auth-redesign__back"/)
  assert.doesNotMatch(html, /auth-redesign__visual-mark/)
})


test('the landing carousel keeps all photos in one filter layer with a single active image', () => {
  const html = render(false)
  const photos = html.match(/<div class="hero-photos">([\s\S]*?)<\/div>/)?.[1]
  assert.ok(photos)
  assert.equal((photos.match(/class="hero-art"/g) ?? []).length, 3)
  assert.equal((photos.match(/class="hero-art" data-active="true"/g) ?? []).length, 1)
})
