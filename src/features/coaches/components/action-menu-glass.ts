// The two displacement maps from the supplied glass-menu reference. Chromium
// supports URL-based backdrop filters; other engines retain the original blur fallback.
const namespace = 'http://www.w3.org/2000/svg'
function addFilter(id: string, canvas: HTMLCanvasElement, scale: number) {
  if (document.getElementById(id)) return
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'; svg.style.pointerEvents = 'none'
  const filter = document.createElementNS(namespace, 'filter')
  filter.id = id
  for (const [key, val] of Object.entries({ x: '0', y: '0', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' })) filter.setAttribute(key, val)
  const image = document.createElementNS(namespace, 'feImage')
  for (const [key, val] of Object.entries({ href: canvas.toDataURL(), x: '0', y: '0', width: String(canvas.width), height: String(canvas.height), result: 'm' })) image.setAttribute(key, val)
  const displacement = document.createElementNS(namespace, 'feDisplacementMap')
  for (const [key, val] of Object.entries({ in: 'SourceGraphic', in2: 'm', scale: String(scale), xChannelSelector: 'R', yChannelSelector: 'B' })) displacement.setAttribute(key, val)
  filter.append(image, displacement); svg.append(filter); document.body.append(svg)
}

function panelMap(id: string, w: number, h: number) {
  if (document.getElementById(id)) return
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const g = c.getContext('2d')
  if (!g) return
  const ramp = (x: number, y: number, color: string) => {
    const gradient = g.createLinearGradient(0, 0, x, y)
    gradient.addColorStop(0, '#000'); gradient.addColorStop(1, color)
    g.fillStyle = gradient; g.fillRect(0, 0, w, h)
  }
  ramp(w, 0, '#f00'); g.globalCompositeOperation = 'difference'; ramp(0, h, '#00f')
  g.globalCompositeOperation = 'source-over'; g.filter = 'blur(10px)'; g.fillStyle = '#808080'
  const pad = Math.min(15, (w - 1) / 2, (h - 1) / 2)
  g.beginPath(); g.roundRect(pad, pad, w - pad * 2, h - pad * 2, 18); g.fill()
  addFilter(id, c, -64)
}

function lensMap(id: string, w: number, h: number) {
  if (document.getElementById(id)) return
  const r = Math.min(21, w / 2, h / 2), band = 14, depth = 9
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const g = c.getContext('2d')
  if (!g) return
  const image = g.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + .5 - w / 2, py = y + .5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r
    const corner = qx > 0 && qy > 0, len = Math.hypot(qx, qy), dist = r - (corner ? len : Math.max(qx, qy))
    const m = Math.max(0, 1 - Math.max(0, dist) / band) ** 1.4 * 127
    const nx = corner ? qx / len : Number(qx > qy), ny = corner ? qy / len : Number(qx <= qy)
    image.data.set([128 - Math.sign(px) * nx * m, 128, 128 - Math.sign(py) * ny * m, 255], (y * w + x) * 4)
  }
  g.putImageData(image, 0, 0); addFilter(id, c, depth * 2)
}

function supportsRefraction() {
  const data = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData
  return !!data?.brands.some(b => b.brand === 'Chromium') && !window.matchMedia('(prefers-reduced-transparency: reduce)').matches
}

export function createGlassLensFilter(width: number, height: number) {
  if (!supportsRefraction() || width < 32 || height < 32) return undefined
  const w = Math.round(width), h = Math.round(height)
  const id = `tdm-lens-${w}-${h}`
  try { lensMap(id, w, h); return document.getElementById(id) ? id : undefined }
  catch { return undefined }
}

export function createGlassFilters(width: number, height: number) {
  if (!supportsRefraction() || width < 32 || height < 32) return undefined
  const w = Math.round(width), h = Math.round(height)
  const id = `tdm-lg-${w}-${h}`
  try { panelMap(id, w, h); return document.getElementById(id) ? id : undefined }
  catch { return undefined }
}

/** Exact deformation coefficients from the reference; longer items keep
 * their own measured centers/height instead of assuming seven fixed rows. */
export function glassLensDeformation(velocity: number, opacity: number) {
  const base = .9 + .1 * opacity, jelly = Math.min(Math.abs(velocity) / 7000, .07)
  return { scaleX: base * (1 - jelly * .4), scaleY: base * (1 + jelly) }
}

export function glassItemDeformation(center: number, y: number, itemHeight: number, opacity: number) {
  const q = (center - y) / Math.max(1, itemHeight), a = Math.min(Math.abs(q), 1)
  const wave = (Math.cos(Math.PI * a) + 1) * opacity
  return { scale: 1 + wave * .045, translate: q * Math.exp(-q * q * .7) * 6 * opacity, iconScale: 1 + wave * .06 }
}

/** Coordinates are in the same CSS-pixel space as getBoundingClientRect(). */
export type GlassViewport = { left: number; top: number; width: number; height: number }
type GlassAnchor = Pick<DOMRect, 'left' | 'width' | 'top' | 'bottom'>
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)))
// The reference lens extends 7px beyond the panel and scales to 1.05
// when picked. Include both that overhang and the opening spring in the
// horizontal clearance, without reducing the panel more than necessary.
const gutter = (extent: number, clearance = 18) => Math.min(clearance, Math.max(0, (extent - 1) / 2))
const horizontalGutter = (width: number) => gutter(width, 32)

export function glassMenuWidth(viewportWidth: number, devicePixelRatio = 1) {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1
  const preferred = viewportWidth <= 480 ? clamp(viewportWidth * .66, 208, 236) : 236
  return Math.max(1, Math.floor(Math.min(preferred, viewportWidth - 2 * horizontalGutter(viewportWidth)) * ratio) / ratio)
}

/** Edge-aligned floating geometry, measured before animation. The reserved
 * viewport gutter accommodates the small spring overshoot in both axes. */
export function glassMenuGeometry(rect: GlassAnchor, viewport: GlassViewport, naturalHeight: number, direction: 'rtl' | 'ltr', devicePixelRatio = 1) {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1
  const snap = (n: number) => Math.round(n * ratio) / ratio
  const width = glassMenuWidth(viewport.width, ratio)
  const gx = horizontalGutter(viewport.width), gy = gutter(viewport.height)
  const minX = viewport.left + gx, maxX = viewport.left + viewport.width - gx - width
  const minY = viewport.top + gy, maxY = viewport.top + viewport.height - gy
  const right = rect.left + rect.width
  const centerX = rect.left + rect.width / 2, centerY = (rect.top + rect.bottom) / 2
  const visible = right > viewport.left && rect.left < viewport.left + viewport.width && rect.bottom > viewport.top && rect.top < viewport.top + viewport.height
  const preferred = direction === 'rtl' ? rect.left : right - width
  const opposite = direction === 'rtl' ? right - width : rect.left
  const fits = (x: number) => x >= minX && x <= maxX
  const left = clamp(snap(fits(preferred) ? preferred : fits(opposite) ? opposite : preferred), minX, maxX)
  const gap = 10
  const belowTop = Math.max(minY, rect.bottom + gap)
  const aboveBottom = Math.min(maxY, rect.top - gap)
  const below = Math.max(0, maxY - belowTop), above = Math.max(0, aboveBottom - minY)
  const desired = Math.max(1, Math.min(420, naturalHeight))
  const up = below < desired && above > below
  const available = up ? above : below
  // A short landscape/keyboard viewport may have no room on either side.
  // In that case use the available viewport instead of drawing off screen.
  const overlap = available < Math.min(desired, 76)
  const room = overlap ? maxY - minY : available
  const maxHeight = Math.max(1, Math.floor(Math.min(420, room) * ratio) / ratio)
  const height = Math.min(desired, maxHeight)
  const top = clamp(snap(overlap ? centerY - height / 2 : up ? aboveBottom - height : belowTop), minY, maxY - height)
  // Scale from the panel edge facing the trigger, not from the trigger center.
  // Use the resolved alignment (including viewport flips/clamps) on both axes.
  const travel = width - rect.width
  const originX = travel > 0 ? width * clamp((rect.left - left) / travel, 0, 1) : clamp(centerX - left, 0, width)
  const originY = overlap ? clamp(centerY - top, 0, height) : up ? height : 0
  return { visible, width, left, top, height, maxHeight, up, overlap, scroll: naturalHeight > height + .5, originX, originY }
}
