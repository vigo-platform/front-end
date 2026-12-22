import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { readFile } from 'node:fs/promises'

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
  plugins: [{
    name: 'test-language', enforce: 'pre',
    resolveId(id) { if (id.endsWith('/i18n')) return '\0test-i18n' },
    load(id) { if (id === '\0test-i18n') return "export default {resolvedLanguage:'fa'}" },
  }],
})
after(() => server.close())
const { default: Workspace } = await server.ssrLoadModule('/src/features/coaches/pages/CoachWorkspacePage.tsx')
const { default: Assessment } = await server.ssrLoadModule('/src/features/assessment/pages/AssessmentPage.tsx')
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { ThemeContext } = await server.ssrLoadModule('/src/shared/theme/ThemeContext.ts')
const i18n = createInstance()
await i18n.init({ lng: 'fa', resources: { fa: { translation: {} } } })

function render(path) {
  return renderToStaticMarkup(h(I18nextProvider, { i18n },
    h(ThemeContext.Provider, { value: { theme: 'light', resolvedTheme: 'light', setTheme() {} } },
      h(AuthContext.Provider, { value: { accessToken: 'test', isPreview: true } },
        h(MemoryRouter, { initialEntries: [path] },
          h(Routes, null,
            h(Route, { path: '/coach', element: h(Workspace, { isPreview: true }) },
              h(Route, { path: 'plans', element: h('div') }),
              h(Route, { path: 'plans/new', element: h('div') }),
              h(Route, { path: 'subscriptions/:subscriptionId/assessment', element: h(Assessment, { mode: 'coach' }) }),
            )
          )
        )
      )
    )
  ))
}

test('direct coach assessment renders in the same shell and selects subscriptions navigation', async () => {
  const page = render('/coach/subscriptions/4/assessment')
  assert.equal((page.match(/class="cw-sidebar /g) ?? []).length, 1)
  assert.match(page, /aria-current="page"[^>]*>.*?coachWorkspace\.pageNames\.subscriptions/)
  assert.match(page, /class="cw-content".*?assessment\.title/)
  assert.match(page, /href="\/coach\/subscriptions"/)
  assert.doesNotMatch(page, /cw-subnav/)
  const source = await readFile(new URL('../src/app/router.tsx', import.meta.url), 'utf8')
  assert.match(source, /<Route path="\/coach" element=.*?CoachWorkspacePage.*?>[\s\S]*?<Route path="subscriptions\/:subscriptionId\/assessment"/)
  assert.match(source, /<Navigate to="\/coach\/plans\?view=archived" replace/)
})

test('current and archived plans use one sidebar entry and distinct tabs with counts', () => {
  const current = render('/coach/plans')
  const archived = render('/coach/plans?view=archived')
  for (const page of [current, archived]) {
    const aside = page.match(/<aside[^>]* class="cw-sidebar [\s\S]*?<\/aside>/)?.[0]
    assert.ok(aside)
    assert.equal((aside.match(/coachWorkspace\.pageNames\.plans/g) ?? []).length, 1)
    assert.doesNotMatch(aside, /cw-subnav|archivedItems|create_plan/)
    assert.match(page, /cw-plans-tabs/)
    assert.match(page, /coachWorkspace\.copy\.create_a_new_plan/)
  }
  assert.match(current, /aria-pressed="true"[^>]*>.*?پلن‌های جاری.*?۲/)
  assert.match(current, /فیتنس حرفه‌ای/)
  assert.doesNotMatch(current, /تغذیه و فرم‌دهی/)
  assert.match(archived, /aria-pressed="true"[^>]*>.*?archivedItems.*?۱/)
  assert.match(archived, /تغذیه و فرم‌دهی/)
  assert.doesNotMatch(archived, /فیتنس حرفه‌ای/)
  assert.match(archived, /coachWorkspace\.copy\.restore/)
})

test('the create form still highlights the unified plans item', () => {
  const page = render('/coach/plans/new')
  assert.match(page, /aria-current="page"[^>]*>.*?coachWorkspace\.pageNames\.plans/)
  assert.match(page, /مشخصات پلن/)
  assert.doesNotMatch(page, /cw-subnav/)
})

test('assessment back link preserves a known coach workspace destination and rejects external destinations', () => {
  const pathname = '/coach/subscriptions/4/assessment'
  const fromDelivery = render({ pathname, state: { assessmentReturnTo: '/coach/delivery?subscriptionId=4' } })
  assert.match(fromDelivery, /href="\/coach\/delivery\?subscriptionId=4"/)
  const unsafe = render({ pathname, state: { assessmentReturnTo: '//example.com' } })
  assert.match(unsafe, /href="\/coach\/subscriptions"/)
  assert.doesNotMatch(unsafe, /href="\/\/example.com"/)
})
