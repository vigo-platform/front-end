/**
 * Frame a square photo without stretching it. The preferred source region is
 * the first two rows on desktop, and the upper-left four cells on phones.
 * When cover must crop part of that region, centre the available window
 * within it rather than drifting towards the unused bottom or right edge.
 */
export function heroPhotoOffset(width: number, height: number, phone: boolean) {
  const side = Math.max(width, height)
  const priorityWidth = side * (phone ? 2 / 3 : 1)
  const priorityHeight = side * 2 / 3
  const offset = (viewport: number, priority: number) => {
    const crop = Math.max(0, Math.min(side - viewport, (priority - viewport) / 2))
    return crop === 0 ? 0 : -crop
  }

  return { x: offset(width, priorityWidth), y: offset(height, priorityHeight) }
}
