import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { createInstance } from 'i18next'
import { sharedUiResources } from '../src/locales/shared-ui.ts'
import { I18nextProvider } from 'react-i18next'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { default: PaginatedContent } = await server.ssrLoadModule('/src/shared/pagination/PaginatedContent.tsx')
const { pageNumbers } = await import('../src/shared/pagination/paged-query.ts')
const { default: Pagination } = await server.ssrLoadModule('/src/shared/pagination/Pagination.tsx')
const i18n = createInstance()
await i18n.init({ lng: 'en', resources: { en: { translation: { sharedUi: sharedUiResources.en } }, fa: { translation: { sharedUi: sharedUiResources.fa } } } })
function render(Component, props, children) {
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, createElement(Component, props, children)))
}

test('all small page counts are visible, and large page windows keep edges and neighbours', () => {
  assert.deepEqual(pageNumbers(0, 4), [0,1,2,3])
  assert.deepEqual(pageNumbers(0, 20), [0,1,2,3,4,'gap-end',19])
  assert.deepEqual(pageNumbers(9, 20), [0,'gap-start',8,9,10,'gap-end',19])
  assert.deepEqual(pageNumbers(19, 20), [0,'gap-start',15,16,17,18,19])
  assert.deepEqual(pageNumbers(0, 0), [])
})

test('page change keeps current rows visible but inert, with loading feedback over the content', () => {
  const html = render(PaginatedContent, { page: 0, pendingPage: 1, hasData: true }, 'Current rows')
  assert.match(html, /data-loading="true"/)
  assert.match(html, /data-committed="true"/)
  assert.match(html, /inert=""/)
  assert.match(html, /Current rows/)
  assert.match(html, /vigo-page-overlay" role="status"/)
  assert.match(html, /Loading page 2/)
})

test('initial skeletons and committed cached pages render without a blocking overlay', () => {
  const initial = render(PaginatedContent, { page: 0, pendingPage: 0, hasData: false }, 'Skeleton')
  assert.match(initial, /aria-busy="true"/)
  assert.doesNotMatch(initial, /vigo-page-overlay|inert=""/)
  const cached = render(PaginatedContent, { page: 2, pendingPage: null, hasData: true }, 'Cached rows')
  assert.match(cached, /data-committed="true"/)
  assert.doesNotMatch(cached, /vigo-page-overlay|inert=""/)
})

test('a requested destination is not the active page and the footer no longer duplicates the loader', () => {
  const html = render(Pagination, { page: 0, totalPages: 4, pendingPage: 1, onPageChange() {} })
  assert.match(html, /aria-label="Page 1" aria-current="page"/)
  assert.match(html, /aria-label="Page 2" disabled="" data-pending="true"/)
  assert.doesNotMatch(html, /vigo-spinner|Loading page/)
})

test('native table mode leaves the header outside the loading overlay; RTL indicator labels are localized', async () => {
  await i18n.changeLanguage('fa')
  const html = render(PaginatedContent, { page: 0, pendingPage: 2, hasData: true, table: true }, 'Rows')
  assert.match(html, /data-table="true"/)
  assert.match(html, /در حال دریافت صفحه ۳/)
  await i18n.changeLanguage('en')
  const css = readFileSync(new URL('../src/shared/pagination/pagination.css', import.meta.url), 'utf8')
  assert.match(css, /\[data-table\] > \.vigo-page-overlay \{ inset-block-start:48px/)
  assert.match(css, /prefers-reduced-motion:reduce/)
})

test('athlete headers and rows use the same fixed track and table layout contract', () => {
  const css = readFileSync(new URL('../src/features/athlete-management/athlete-directory.css', import.meta.url), 'utf8')
  assert.match(css, /\.vigo-directory-head,\.vigo-directory-row \{[^}]*grid-template-columns:var\(--vigo-directory-columns\)/)
  assert.match(css, /--vigo-directory-columns: minmax\(0,/)
  const admin = readFileSync(new URL('../src/features/admin/components/AdminUsersPanel.tsx', import.meta.url), 'utf8')
  assert.match(admin, /table-fixed/)
  assert.match(admin, /<colgroup>/)
  assert.match(admin, /<PaginatedContent/)
})

test('a single-page list shows its item range without redundant navigation controls', () => {
  const html = render(Pagination, { page: 0, totalPages: 1, range: { from: 1, to: 7, total: 7 }, onPageChange() {} })
  assert.match(html, /Showing <bdi dir="ltr">1–7<\/bdi> of <bdi>7<\/bdi>/)
  assert.doesNotMatch(html, /vigo-pagination-controls/)
})
