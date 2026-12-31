export interface PagerPose {
  left: number
  right: number
}

const center = (pose: PagerPose) => (pose.left + pose.right) / 2
const width = (pose: PagerPose) => pose.right - pose.left
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const pulse = (t: number, start: number, end: number) =>
  Math.sin(Math.PI * clamp((t - start) / (end - start), 0, 1)) ** 2

export const HERO_PAGER_DURATION = 320

export type HeroGelState = { x: number[]; v: number[] }

/** Independently spring the leading and trailing edges. Keep the current
 * velocities across retargets, including clicks in the opposite direction. */
export function stepHeroGel(s: HeroGelState, goal: number[], front: number, seconds: number) {
  for (let left = seconds; left > 0; left -= 1 / 240) {
    const dt = Math.min(left, 1 / 240)
    goal.forEach((end, i) => {
      const [k, c] = i === front ? [520, 36] : [300, 29]
      s.v[i] += (k * (end - s.x[i]) - c * s.v[i]) * dt
      s.x[i] += s.v[i] * dt
    })
  }
}

/** The clip stays within the rail, even mid-flight or during a reversal. */
export function heroGelGeometry(s: HeroGelState, goal: number[], trackWidth: number, phone: boolean) {
  const base = Math.max(1, goal[1] - goal[0])
  const speed = Math.tanh((s.v[0] + s.v[1]) / (base * 18))
  const boost = Math.abs(speed) * base * .18
  const middle = (s.x[0] + s.x[1]) / 2 - speed * boost * .35
  const width = Math.min(trackWidth, base * (phone ? 1.65 : 2.15), Math.max(base * .7, s.x[1] - s.x[0] + boost))
  const left = Math.max(0, Math.min(middle - width / 2, trackWidth - width))
  const stretch = Math.max(0, width / base - 1)
  const squash = Math.min(phone ? 1 : 5, stretch * (phone ? 1.2 : 5.5))
  return { left, width, right: Math.max(0, trackWidth - left - width), squash, glint: 50 + speed * 36 }
}

/**
 * The individual CSS translate already places the indicator at its target.
 * Frames supply only a relative transform, ending at identity. The first
 * frame reproduces the previous composited pose exactly, even mid-flight.
 */
export function heroPagerFrames(from: PagerPose, to: PagerPose, trackWidth: number): Keyframe[] {
  const start = center(from)
  const target = center(to)
  const startWidth = width(from)
  const targetWidth = width(to)
  const amplitude = Math.min(12, targetWidth * .12, Math.abs(target - start) * .14)
  const samples = 32
  return Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples
    // A continuous glide with a very small stretch and one soft settling pulse.
    // Endpoints and the first derivative of the pulses are zero.
    const progress = 1 - (1 - t) ** 3 * (1 + 3 * t)
    const x = i === samples ? target : lerp(start, target, progress)
    const elastic = amplitude * (pulse(t, 0, .74) - .2 * pulse(t, .66, 1))
    const maxWidth = 2 * Math.min(x, trackWidth - x)
    const w = i === 0 ? startWidth : i === samples ? targetWidth :
      clamp(lerp(startWidth, targetWidth, progress) + elastic, 1, Math.max(1, maxWidth))
    return {
      offset: t,
      transform: `translate3d(${x - target}px, 0, 0) scaleX(${w / targetWidth})`,
    }
  })
}
