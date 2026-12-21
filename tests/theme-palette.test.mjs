import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { slides, coachFeatures } from '../src/features/landing/data/landingContent.ts'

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
    assert.ok(slide.fa.description && slide.en.description)
  }
  assert.equal(new Set(coachFeatures.map(feature => feature.id)).size, coachFeatures.length)
  for (const feature of coachFeatures) {
    assert.ok(feature.fa.title && feature.fa.description && feature.en.title && feature.en.description)
  }
})
