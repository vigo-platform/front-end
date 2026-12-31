import { useEffect, useRef } from 'react'

/** Keep the day's position in the strip without scrolling the whole workspace. */
export function useStripSelection(value: number, length: number) {
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = strip.current
    const active = node?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!node || !active) return
    const area = node.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.left < area.left || item.right > area.right) {
      node.scrollBy({ left: item.left - (area.left + (area.width - item.width) / 2), behavior: 'instant' })
    }
  }, [value, length])
  return strip
}
