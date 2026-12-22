import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url))

test('Both site languages use the bundled variable IRANYekanX font, with a system fallback', () => {
  const css = read('src/index.css').toString('utf8')
  const font = read('public/fonts/iranyekanx/IRANYekanXVF.woff2')
  assert.equal(font.subarray(0, 4).toString('ascii'), 'wOF2')
  assert.match(css, /@font-face\s*\{[^}]*font-family: IRANYekanX;[^}]*IRANYekanXVF\.woff2[^}]*font-weight: 100 1000;[^}]*font-display: swap;/)
  assert.match(css, /--font-ui: IRANYekanX, system-ui, sans-serif;/)
  assert.match(read('index.html').toString('utf8'), /rel="preload"[^>]*IRANYekanXVF\.woff2[^>]*as="font"/)
  assert.doesNotMatch(css, /@fontsource-variable/)
  assert.match(read('src/features/landing/public.css').toString('utf8'), /font-family: var\(--font-ui\)/)
  assert.doesNotMatch(read('src/features/coaches/pages/coach-workspace.css').toString('utf8'), /fonts\.googleapis\.com/)
})
