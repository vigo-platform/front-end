import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transform } from 'lightningcss'
import { glassMenuGeometry, glassMenuWidth, glassLensDeformation, glassItemDeformation } from '../src/features/coaches/components/action-menu-glass.ts'

const viewport = (width, height, left = 0, top = 0) => ({ width, height, left, top })
const anchor = (left, top, size = 38) => ({ left, top, width: size, bottom: top + size })
const layout = (left, top, width, height, natural, dir = 'rtl', ratio = 1) => glassMenuGeometry(anchor(left, top), viewport(width, height), natural, dir, ratio)

test('RTL aligns the left edge with the trigger while LTR aligns the right edge', () => {
  const rtl = layout(300, 100, 900, 800, 280)
  const ltr = layout(300, 100, 900, 800, 280, 'ltr')
  assert.equal(rtl.width, 236)
  assert.equal(rtl.left, 300)
  assert.equal(ltr.left + ltr.width, 338)
  assert.equal(rtl.top, 148)
  assert.equal(rtl.originX, 0)
  assert.equal(ltr.originX, ltr.width)
  assert.equal(rtl.originY, 0)
  assert.equal(ltr.originY, 0)
  assert.equal(rtl.up, false)
  assert.equal(rtl.scroll, false)
})

test('menus near either edge flip/clamp horizontally and open above the bottom rows', () => {
  const left = layout(5, 640, 900, 800, 330, 'rtl')
  const right = layout(857, 640, 900, 800, 330, 'ltr')
  assert.equal(left.up, true)
  assert.equal(left.top + left.height, 630)
  assert.equal(left.left, 32)
  assert.equal(right.left + right.width, 868)
  assert.equal(right.top + right.height, 630)
  assert.equal(left.originX, 0)
  assert.equal(right.originX, right.width)
  assert.equal(left.originY, left.height)
  assert.equal(right.originY, right.height)
})

test('animation follows the actual alignment when the preferred side flips', () => {
  const rtl = layout(700, 100, 900, 800, 280, 'rtl')
  const ltr = layout(170, 100, 900, 800, 280, 'ltr')
  assert.equal(rtl.left + rtl.width, 738)
  assert.equal(rtl.originX, rtl.width)
  assert.equal(ltr.left, 170)
  assert.equal(ltr.originX, 0)
  assert.equal(rtl.originY, 0)
  assert.equal(ltr.originY, 0)
})

test('narrow screens use smaller panels and long lists have bounded, scrollable content', () => {
  assert.equal(glassMenuWidth(320, 2), 211)
  assert.ok(glassMenuWidth(320) < glassMenuWidth(900))
  const result = layout(264, 120, 320, 350, 600, 'rtl', 2)
  assert.equal(result.scroll, true)
  assert.ok(result.height <= 420)
  assert.ok(result.top + result.height <= 350 - 18)
  assert.ok(result.left + result.width <= 320 - 18)
})

test('visual viewport offsets (keyboard or zoom) are included in both placement axes', () => {
  const bounds = viewport(280, 250, 110, 125)
  const result = glassMenuGeometry(anchor(112, 320, 44), bounds, 310, 'rtl', 2.5)
  assert.ok(result.left >= bounds.left + 18)
  assert.ok(result.left + result.width <= bounds.left + bounds.width - 18)
  assert.ok(result.top >= bounds.top + 18)
  assert.ok(result.top + result.height <= bounds.top + bounds.height - 18)
  assert.equal(result.up, true)
  assert.equal(result.scroll, true)
})

test('short landscapes use an in-viewport scrollable fallback instead of extending above or below the screen', () => {
  const result = layout(140, 50, 390, 140, 340, 'rtl', 2)
  assert.equal(result.overlap, true)
  assert.equal(result.scroll, true)
  assert.ok(result.top >= 18)
  assert.ok(result.top + result.height <= 122)
})

test('an offscreen trigger is rejected rather than leaving a floating menu behind', () => {
  assert.equal(layout(-60, 80, 320, 480, 200).visible, false)
  assert.equal(layout(24, 500, 320, 480, 200).visible, false)
})

test('geometry and the reference spring overshoot stay inside the viewport across phone, tablet and desktop sizes', () => {
  for (const width of [210, 280, 320, 360, 375, 390, 430, 768, 1024, 1920]) {
    for (const height of [140, 240, 360, 568, 812, 1080]) {
      for (const dir of ['rtl', 'ltr']) {
        for (const ratio of [1, 1.25, 2, 3]) {
          for (const x of [0, width * .33, width - 38]) {
            for (const y of [0, height * .44, height - 38]) {
              for (const natural of [50, 200, 320, 750]) {
                const r = layout(x, y, width, height, natural, dir, ratio)
                const message = JSON.stringify({ width, height, dir, ratio, x, y, natural, r })
                // The horizontal curve peaks ~6.32%, vertical ~3.15%.
                const sx = .064, sy = .032
                // The original lens is 14px wider than the panel, and
                // selection adds a further 5% scale around its center.
                const overhang = 7 + (r.width + 14) * .025
                assert.ok(r.left - overhang - (r.originX + overhang) * sx >= -.1, message)
                assert.ok(r.left + r.width + overhang + (r.width - r.originX + overhang) * sx <= width + .1, message)
                assert.ok(r.left - r.originX * sx >= -.1, message)
                assert.ok(r.left + r.width + (r.width - r.originX) * sx <= width + .1, message)
                assert.ok(r.top - Math.max(0, r.originY) * sy >= -.1, message)
                assert.ok(r.top + r.height + Math.max(0, r.height - r.originY) * sy <= height + .1, message)
                assert.ok(r.height > 0 && r.width > 0, message)
              }
            }
          }
        }
      }
    }
  }
})

test('the restored reference lens and item deformation keep the original amplitudes', () => {
  const nearly = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10)
  const resting = glassLensDeformation(0, 1)
  assert.deepEqual(resting, { scaleX: 1, scaleY: 1 })
  const stretched = glassLensDeformation(700, 1)
  nearly(stretched.scaleX, .972)
  nearly(stretched.scaleY, 1.07)
  assert.deepEqual(glassLensDeformation(0, 0), { scaleX: .9, scaleY: .9 })
  const center = glassItemDeformation(44, 44, 44, 1)
  nearly(center.scale, 1.09)
  nearly(center.iconScale, 1.12)
  nearly(center.translate, 0)
  const neighbor = glassItemDeformation(88, 44, 44, 1)
  nearly(neighbor.scale, 1)
  nearly(neighbor.translate, 6 * Math.exp(-.7))
})

test('production CSS preserves horizontal and vertical reveal and their separate transitions', () => {
  const filename = 'action-menu.css'
  const code = readFileSync(new URL('../src/features/coaches/components/action-menu.css', import.meta.url))
  const css = Buffer.from(transform({ filename, code, minify: true }).code).toString()
  assert.match(css, /\.vg-glass-panel\[data-open=false\]\{scale:\.17 1\}/)
  assert.match(css, /\.vg-glass-panel\[data-open=true\]\{scale:1(?: 1)?\}/)
  assert.match(css, /\.vg-glass-panel\{[^}]*transition:scale [^}]*transform:scaleY\(\.1\)/)
  assert.match(css, /\.vg-glass-portal\.open \.vg-glass-panel\{[^}]*transition:scale [^}]*transform:scaleY\(1\)/)
})
