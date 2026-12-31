import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { slides, coachFeatures } from '../src/features/landing/data/landingContent.ts'
import { landingTranslation } from './helpers/landing-i18n.mjs'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
function getColors(selector) {
  const block = css.slice(css.indexOf(selector) + selector.length).split('\n}')[0]
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map(match => [match[1], match[2]]))
}
function luminance(color) {
  const channels = color.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16) / 255)
  const linear = channels.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2]
}
for (const [theme, selector] of [['light', ':root {'], ['dark', ":root[data-theme='dark'] {"]]) {
  test(`${theme} theme core text and action colors meet normal-text AA contrast`, () => {
    const colors = getColors(selector)
    const pairs = [
      ...['page', 'surface', 'surface-subtle', 'banner-surface'].flatMap(bg => ['foreground', 'foreground-secondary', 'foreground-muted', 'brand'].map(fg => [fg, bg])),
      ['on-brand', 'brand'], ['on-brand', 'brand-hover'],
      ['success-foreground', 'success-surface'], ['warning-foreground', 'warning-surface'], ['danger-foreground', 'danger-surface'],
      ['sidebar-foreground', 'sidebar'], ['sidebar-muted', 'sidebar'], ['on-sidebar-active', 'sidebar-active'],
    ]
    for (const [foreground, background] of pairs) {
      assert.ok(colors[foreground] && colors[background], `missing ${foreground}/${background}`)
      const values = [luminance(colors[foreground]), luminance(colors[background])].sort((a, b) => b - a)
      const ratio = (values[0] + .05) / (values[1] + .05)
      assert.ok(ratio >= 4.5, `${foreground}/${background}: ${ratio.toFixed(2)}:1`)
    }
  })
}
test('landing content uses local photos and includes both languages', () => {
  assert.equal(slides[0].id, 'coaching')
  for (const slide of slides) {
    assert.ok(existsSync(new URL('../public' + slide.image, import.meta.url)), slide.image)
    for (const lang of ['fa', 'en']) assert.ok(landingTranslation(lang, `landing.slides.${slide.id}.description`))
  }
  assert.equal(new Set(coachFeatures.map(feature => feature.id)).size, coachFeatures.length)
  for (const feature of coachFeatures) {
    for (const lang of ['fa', 'en']) {
      assert.ok(landingTranslation(lang, `landing.coachFeatures.${feature.id}.title`))
      assert.ok(landingTranslation(lang, `landing.coachFeatures.${feature.id}.description`))
    }
  }
})

test('dark navigation and structural surfaces remain neutral while status and brand retain meaning', () => {
  const colors = getColors(":root[data-theme='dark'] {")
  for (const token of ['page', 'surface', 'surface-subtle', 'surface-muted', 'banner-surface',
    'border-default', 'sidebar', 'sidebar-hover', 'navigation-track', 'selection-surface', 'selection-edge']) {
    const channels = colors[token].slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16))
    assert.ok(Math.max(...channels) - Math.min(...channels) <= 16, token + ' must not be a saturated surface')
    assert.ok(channels[1] <= channels[2], token + ' must not have a green color cast')
  }
  assert.ok(luminance(colors['brand']) > luminance(colors['selection-surface']))
  assert.ok((luminance(colors['selection-ink']) + .05) / (luminance(colors['selection-surface']) + .05) >= 4.5)
})
