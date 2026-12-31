export interface HeaderRailPose {
  left: number
  right: number
  markerLeft: number
  markerRight: number
  chromeScale?: number
  heightScale?: number
}

export interface HeaderRailTransition {
  from: HeaderRailPose
  to: HeaderRailPose
  trackWidth: number
}

const duration = 360
const samples = 60
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const centerOf = ({ left, right }: HeaderRailPose) => (left + right) / 2
const widthOf = ({ left, right }: HeaderRailPose) => right - left
const markerCenterOf = ({ markerLeft, markerRight }: HeaderRailPose) => (markerLeft + markerRight) / 2
const markerWidthOf = ({ markerLeft, markerRight }: HeaderRailPose) => markerRight - markerLeft
const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount
const pulse = (t: number, start: number, end: number) => Math.sin(Math.PI * clamp((t - start) / (end - start), 0, 1)) ** 2

/**
 * A single continuous path: the center glides forward while a stronger, smooth
 * width wave stretches the capsule and lets it settle with one soft recoil.
 * No keyframe has its own easing —
 * the browser interpolates the sampled curve linearly, without stopping at each stage.
 * Only the decorative surfaces transform; the header and its links never move.
 */
export function headerRailFrames({ from, to, trackWidth }: HeaderRailTransition) {
  const startCenter = centerOf(from), endCenter = centerOf(to)
  const startWidth = widthOf(from), endWidth = widthOf(to)
  const startMarkerCenter = markerCenterOf(from), endMarkerCenter = markerCenterOf(to)
  const startMarkerWidth = markerWidthOf(from), endMarkerWidth = markerWidthOf(to)
  const travel = Math.abs(endCenter - startCenter)
  const direction = Math.sign(endCenter - startCenter)
  const amplitude = Math.min(29, Math.min(startWidth, endWidth) * .28, travel * .26)
  const recoilAmplitude = amplitude * .32
  const lag = direction * Math.min(9, travel * .055)
  const chromeWidth = trackWidth + 2 // the decorative border sits one pixel outside the padding box
  const chromeInset = Math.min(3.2, trackWidth * .008, travel * .04)
  const chromeFrom = clamp(from.chromeScale ?? 1, .97, 1)
  const heightFrom = clamp(from.heightScale ?? 1, .94, 1)
  const pill: Keyframe[] = [], marker: Keyframe[] = [], chrome: Keyframe[] = []

  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    // Responsive glide with a longer deceleration, so the recoil happens at
    // the destination instead of bouncing while the surface is still travelling.
    const progress = 1 - (1 - t) ** 3 * (1 + 3 * t)
    const center = lerp(startCenter, endCenter, progress)
    // Overlapping smooth pulses share zero slope at their endpoints. This is
    // deliberately not a collection of separate easing/stop/start stages.
    const stretch = pulse(t, 0, .74)
    const recoil = pulse(t, .61, 1)
    const elastic = amplitude * stretch - recoilAmplitude * recoil
    const width = i === 0 ? startWidth : i === samples ? endWidth :
      clamp(lerp(startWidth, endWidth, progress) + elastic, 1, Math.max(1, 2 * Math.min(center, trackWidth - center)))
    const markerWidth = i === 0 ? startMarkerWidth : i === samples ? endMarkerWidth :
      clamp(lerp(startMarkerWidth, endMarkerWidth, progress) + Math.min(10, amplitude * .38) * stretch - Math.min(3, recoilAmplitude * .35) * recoil, 1, width)
    const markerCenter = i === 0 ? startMarkerCenter : i === samples ? endMarkerCenter :
      clamp(lerp(startMarkerCenter, endMarkerCenter, progress) - lag * Math.sin(Math.PI * t) ** 2,
        center - (width - markerWidth) / 2, center + (width - markerWidth) / 2)
    // Let only the background shell breathe, never the navigation layout. Its
    // inward motion is bounded by the space around the moving capsule.
    const freeSpace = Math.max(0, Math.min(center - width / 2, trackWidth - center - width / 2))
    const inheritedInset = (1 - chromeFrom) * chromeWidth / 2 * (1 - progress)
    const inset = clamp(inheritedInset + chromeInset * pulse(t, 0, .94), 0, Math.min(3.2, freeSpace))
    const chromeScale = i === 0 ? chromeFrom : i === samples ? 1 : 1 - 2 * inset / chromeWidth
    // A very small squash follows the width wave; the capsule stays centered,
    // with no vertical travel or overshoot, and the text never deforms.
    const heightScale = i === 0 ? heightFrom : i === samples ? 1 :
      clamp(1 - .04 * stretch * Math.min(1, amplitude / 18) + (heightFrom - 1) * (1 - progress), .94, 1)
    pill.push({ offset: t, transform: `translate3d(${center - endCenter}px, 0, 0) scaleX(${width / endWidth}) scaleY(${heightScale})` })
    marker.push({ offset: t, transform: `translate3d(${markerCenter - endMarkerCenter}px, 0, 0) scaleX(${markerWidth / endMarkerWidth})` })
    chrome.push({ offset: t, transform: `scaleX(${chromeScale})` })
  }
  return { pill, marker, chrome }
}

/** Read actual composited bounds before changing the underlying destination. */
export function readHeaderRailPose(rail: HTMLElement): HeaderRailPose | undefined {
  const pill = rail.querySelector<HTMLElement>('.header-selection-pill')
  const marker = rail.querySelector<HTMLElement>('.header-selection-marker')
  if (!pill || !marker || !rail.offsetWidth || !pill.offsetWidth) return
  const bounds = rail.getBoundingClientRect()
  if (!bounds.width) return
  const ratio = rail.offsetWidth / bounds.width
  const relative = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect()
    return { left: (rect.left - bounds.left) * ratio, right: (rect.right - bounds.left) * ratio }
  }
  const face = relative(pill), accent = relative(marker)
  const chrome = rail.parentElement?.querySelector<HTMLElement>('.nav-track-surface')
  const chromeScale = chrome?.offsetWidth ? chrome.getBoundingClientRect().width * ratio / chrome.offsetWidth : undefined
  const heightScale = pill.offsetHeight && bounds.height && rail.offsetHeight
    ? pill.getBoundingClientRect().height * rail.offsetHeight / bounds.height / pill.offsetHeight : undefined
  return { ...face, markerLeft: accent.left, markerRight: accent.right,
    ...(chromeScale !== undefined && { chromeScale }), ...(heightScale !== undefined && { heightScale }) }
}

export function remainingHeaderRailMotion(animations: Animation[]): number | undefined {
  const active = animations.find(animation => animation.playState === 'running' || animation.pending)
  if (!active) return
  const elapsed = typeof active.currentTime === 'number' ? active.currentTime : 0
  const total = active.effect?.getTiming().duration
  return Math.max(130, (typeof total === 'number' ? total : duration) - elapsed)
}

export function playHeaderRailMotion(rail: HTMLElement, transition: HeaderRailTransition, previous: Animation[], durationMs = duration) {
  previous.forEach(animation => animation.cancel())
  const pill = rail.querySelector<HTMLElement>('.header-selection-pill')
  const marker = rail.querySelector<HTMLElement>('.header-selection-marker')
  const chrome = rail.parentElement?.querySelector<HTMLElement>('.nav-track-surface')
  if (!pill || !marker || typeof pill.animate !== 'function' || typeof marker.animate !== 'function') return []
  const frames = headerRailFrames(transition)
  const options: KeyframeAnimationOptions = { duration: durationMs, easing: 'linear', fill: 'backwards' }
  const animations = [pill.animate(frames.pill, options), marker.animate(frames.marker, options)]
  if (chrome && typeof chrome.animate === 'function') animations.push(chrome.animate(frames.chrome, options))
  return animations
}
