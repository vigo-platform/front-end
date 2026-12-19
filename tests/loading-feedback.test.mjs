import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())

const { default: Button } = await server.ssrLoadModule('/src/shared/components/ui/Button.tsx')
const { default: LoadingButton } = await server.ssrLoadModule('/src/shared/components/feedback/LoadingButton.tsx')
const { default: Spinner } = await server.ssrLoadModule('/src/shared/components/feedback/Spinner.tsx')
const i18n = createInstance()
await i18n.init({ lng: 'en', resources: { en: { translation: { auth: { working: 'Working' } } } } })
function render(Component, props, children) {
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, createElement(Component, props, children)))
}

test('idle submit preserves its label and button semantics', () => {
  const html = render(Button, { type: 'submit' }, 'Save plan')
  assert.match(html, /type="submit"/)
  assert.match(html, /Save plan/)
  assert.doesNotMatch(html, /aria-busy|disabled=""|vigo-spinner/)
})

test('busy submit is disabled and keeps the original accessible label in the layout', () => {
  const html = render(Button, { type: 'submit', loading: true }, 'Save plan')
  assert.match(html, /disabled=""/)
  assert.match(html, /aria-busy="true"/)
  assert.match(html, /class="vigo-button-label">Save plan/)
  assert.match(html, /vigo-button-indicator" aria-hidden="true"/)
  assert.match(html, /vigo-button-rail/)
  assert.doesNotMatch(html, /role="status"/)
})

test('a disabled but idle action does not display a loader', () => {
  const html = render(LoadingButton, { disabled: true }, 'Submit')
  assert.match(html, /disabled=""/)
  assert.doesNotMatch(html, /aria-busy|vigo-spinner/)
})

test('icon actions preserve an explicit accessible name during loading', () => {
  const html = render(LoadingButton, { loading: true, 'aria-label': 'Download file' }, '↓')
  assert.match(html, /aria-label="Download file"/)
  assert.match(html, /aria-busy="true"/)
})

test('standalone spinner announces loading, but embedded spinner is decorative', () => {
  assert.match(render(Spinner, {}), /role="status" aria-label="Working"/)
  const html = render(Spinner, { decorative: true, inheritColor: true })
  assert.match(html, /aria-hidden="true"/)
  assert.doesNotMatch(html, /role="status"|text-brand/)
})
