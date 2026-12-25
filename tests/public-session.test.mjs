import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
const { default: productionI18n } = await server.ssrLoadModule('/src/i18n.ts')
const i18n = createInstance()
await i18n.init({ lng: 'en', resources: productionI18n.store.data, fallbackLng: false, interpolation: { escapeValue: false } })
function render(isAuthenticated, role = 'ATHLETE', path = '/', isInitializing = false) {
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n },
    createElement(ThemeContext.Provider, { value: { theme: 'dark', resolvedTheme: 'dark', setTheme() {} } },
      createElement(AuthContext.Provider, { value: { isAuthenticated, isInitializing, user: isAuthenticated ? { display_name: 'Taha', role, avatar_url: 'https://cdn.example.test/photo.png' } : null } },
        createElement(MemoryRouter, { initialEntries: [path] }, createElement(Landing))))))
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

function mobileMenu(html) {
  const match = html.match(/<dialog([^>]*)>([\s\S]*?)<\/dialog>/)
  assert.ok(match, 'native modal navigation')
  return { attributes: match[1], content: match[2] }
}

test('the mobile navigation has a labeled tile launcher, a closed native modal and the four public destinations', () => {
  const html = render(false)
  const { attributes, content } = mobileMenu(html)
  const id = attributes.match(/ id="([^"]+)"/)?.[1]
  assert.ok(id)
  const button = html.match(/<button[^>]*class="nav-menu"[^>]*>/)?.[0]
  assert.ok(button)
  assert.ok(button.includes(`aria-controls="${id}"`))
  assert.match(button, /aria-expanded="false"/)
  assert.match(button, /aria-haspopup="dialog"/)
  assert.doesNotMatch(attributes, /(?:^|\s)open(?:[=\s]|$)/)
  const headingId = attributes.match(/aria-labelledby="([^"]+)"/)?.[1]
  assert.ok(content.includes(`<h2 id="${headingId}">Vigo menu</h2>`))
  assert.equal((content.match(/class="nav-sheet-link"/g) ?? []).length, 4)
  for (const path of ['/', '/#coaches', '/coaches', '/#how-it-works']) {
    assert.ok(content.includes(`href="${path}"`), path)
  }
  assert.match(content, /class="nav-sheet-close"/)
  assert.match(content, /class="nav-sheet-preferences"/)
  assert.match(content, /href="\/register"/)
  assert.match(content, /href="\/login"/)
})

test('the mobile menu marks the current route and preserves the authenticated state', () => {
  const { content } = mobileMenu(render(true, 'COACH', '/#coaches'))
  assert.match(content, /class="nav-sheet-link" aria-current="page" href="\/#coaches"/)
  assert.equal((content.match(/aria-current="page"/g) ?? []).length, 1)
  assert.match(content, /class="nav-sheet-account" href="\/dashboard"/)
  assert.match(content, /Taha/)
  assert.doesNotMatch(content, /href="\/(login|register)"/)
  assert.doesNotMatch(mobileMenu(render(false, 'ATHLETE', '/', true)).content, /href="\/(login|register|dashboard)"/)
})

test('mobile menu has Persian labels and an independent two-column touch layout with reduced-motion support', async () => {
  await i18n.changeLanguage('fa')
  try {
    const { content } = mobileMenu(render(false))
    for (const label of ['منوی ویگو', 'خانه', 'امکانات مربی', 'یافتن مربی', 'برای ورزشکاران', 'زبان', 'ظاهر']) {
      assert.ok(content.includes(label), label)
    }
  } finally {
    await i18n.changeLanguage('en')
  }
  const css = readFileSync(new URL('../src/features/landing/public.css', import.meta.url), 'utf8')
  assert.match(css, /\.nav-sheet-grid\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
  assert.match(css, /\.public-mobile-menu\s*\{[^}]*max-height: calc\(100dvh[^}]*overscroll-behavior: contain/)
  assert.match(css, /@media \(max-width: 1080px\)[\s\S]*?\.nav-links, \.nav-preferences, \.nav-login \{ display: none; \}/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.public-mobile-menu, \.public-mobile-menu\[open\] \{ transform: none; transition: none; \}/)
})

test('mobile menu uses centered illustrated destinations without link indicators and a 75/25 auth split', () => {
  const { content } = mobileMenu(render(false))
  const tiles = content.match(/<a class="nav-sheet-link"[^>]*>[\s\S]*?<\/a>/g) ?? []
  assert.equal(tiles.length, 4)
  for (const tile of tiles) {
    assert.match(tile, /class="nav-sheet-icon"><svg viewBox="0 0 32 32"/)
    assert.match(tile, /class="nav-sheet-label"/)
    assert.equal((tile.match(/<svg\b/g) ?? []).length, 1)
  }
  assert.doesNotMatch(content, /nav-sheet-arrow|nav-sheet-link-top/)
  const auth = content.match(/<div class="nav-sheet-auth">([\s\S]*?)<\/div>/)?.[1]
  assert.ok(auth)
  assert.doesNotMatch(auth, /<svg/)
  assert.ok(auth.indexOf('href="/register"') < auth.indexOf('href="/login"'))
  const css = readFileSync(new URL('../src/features/landing/public.css', import.meta.url), 'utf8')
  assert.match(css, /\.nav-sheet-auth\s*\{[^}]*grid-template-columns: minmax\(0, 3fr\) minmax\(0, 1fr\)/)
  assert.match(css, /\.nav-sheet-link\s*\{[^}]*justify-content: center;[^}]*align-items: center;[^}]*text-align: center;/)
  assert.match(css, /\.nav-sheet-header h2\s*\{[^}]*text-align: center;/)
  assert.match(css, /@starting-style/)
  assert.match(css, /\.nav-sheet-link:nth-child\(4\) \{ --nav-reveal-delay: 120ms; \}/)
  assert.match(css, /@supports not \(transition-behavior: allow-discrete\)/)
})

test('mobile menu icons keep pure black ink in light mode, even on the selected tile, with a white dark-mode counterpart', () => {
  const css = readFileSync(new URL('../src/features/landing/public.css', import.meta.url), 'utf8')
  assert.match(css, /\.public-nav\s*\{[^}]*--nav-icon-ink: #000;[^}]*--nav-icon-face: linear-gradient/)
  assert.match(css, /\[data-theme='dark'\] \.public-nav\s*\{[^}]*--nav-icon-ink: #fff;/)
  for (const selector of ['.nav-sheet-icon {', ".nav-sheet-link[aria-current='page'] .nav-sheet-icon {"]) {
    const start = css.indexOf(selector)
    assert.ok(start >= 0)
    const rule = css.slice(start, css.indexOf('}', start))
    assert.ok(rule.includes('color: var(--nav-icon-ink);'))
    assert.ok(rule.includes('box-shadow: var(--nav-icon-shadow);'))
  }
})
