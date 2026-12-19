export const SLIDE_DURATION = 7000

export interface SlideClock {
  index: number
  remaining: number
}

export function resetSlideClock(clock: SlideClock, index: number) {
  if (clock.index !== index) {
    clock.index = index
    clock.remaining = SLIDE_DURATION
  }
}

/**
 * Use the same animation-frame clock for the visible progress and slide
 * transition. A suspended countdown retains precisely its last painted value.
 */
export function startSlideCountdown(
  clock: SlideClock,
  advance: () => void,
  showProgress: (progress: number) => void,
  runtime: {
    now: () => number
    requestFrame: (callback: (timestamp: number) => void) => number
    cancelFrame: (frame: number) => void
  },
) {
  const started = runtime.now()
  const initialRemaining = clock.remaining
  let finished = false
  let frame: number

  const paint = (timestamp: number) => {
    if (finished) return
    clock.remaining = Math.max(0, initialRemaining - Math.max(0, timestamp - started))
    showProgress(1 - clock.remaining / SLIDE_DURATION)

    if (clock.remaining === 0) {
      finished = true
      advance()
    } else {
      frame = runtime.requestFrame(paint)
    }
  }

  showProgress(1 - initialRemaining / SLIDE_DURATION)
  frame = runtime.requestFrame(paint)

  return () => {
    if (finished) return
    finished = true
    runtime.cancelFrame(frame)
  }
}

export function moveSlide(index: number, count: number, direction = 1) {
  return (index + direction + count) % count
}
