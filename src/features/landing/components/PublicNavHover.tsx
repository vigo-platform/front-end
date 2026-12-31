import { useLayoutEffect, useRef } from 'react'

/** A single pointer-following surface, separate from the selected navigation tab. */
export default function PublicNavHover() {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const rail = ref.current!
    const group = rail.parentElement!
    const hoverMedia = window.matchMedia('(hover: hover) and (pointer: fine)')
    let target: HTMLAnchorElement | null = null

    const hide = () => {
      target = null
      delete rail.dataset.visible
    }
    const measure = () => {
      if (!target) return
      if (!target.isConnected || !target.offsetWidth || !group.offsetWidth) {
        hide()
        return
      }
      // Use untransformed coordinates so pressing a tab never shifts the hover rail.
      rail.style.setProperty('--hover-x', `${target.offsetLeft}px`)
      rail.style.setProperty('--hover-y', `${target.offsetTop}px`)
      rail.style.setProperty('--hover-w', `${target.offsetWidth}px`)
      rail.style.setProperty('--hover-h', `${target.offsetHeight}px`)
    }
    const follow = (event: PointerEvent) => {
      if (!hoverMedia.matches || event.pointerType === 'touch') return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.parentElement !== group || link === target) return
      // Enter at the hovered tab; only subsequent tabs animate across the track.
      if (target) rail.dataset.tracking = 'true'
      else delete rail.dataset.tracking
      target = link
      measure()
      if (target) rail.dataset.visible = 'true'
    }
    const onMediaChange = () => { if (!hoverMedia.matches) hide() }
    const onPointerDown = (event: PointerEvent) => { if (event.pointerType === 'touch') hide() }

    group.dataset.hoverReady = 'true'
    group.addEventListener('pointerover', follow)
    group.addEventListener('pointerleave', hide)
    group.addEventListener('pointercancel', hide)
    group.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('blur', hide)
    window.addEventListener('resize', measure)
    hoverMedia.addEventListener('change', onMediaChange)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(group)
    group.querySelectorAll('a[href]').forEach(item => observer?.observe(item))

    return () => {
      hide()
      delete group.dataset.hoverReady
      group.removeEventListener('pointerover', follow)
      group.removeEventListener('pointerleave', hide)
      group.removeEventListener('pointercancel', hide)
      group.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('blur', hide)
      window.removeEventListener('resize', measure)
      hoverMedia.removeEventListener('change', onMediaChange)
      observer?.disconnect()
    }
  }, [])

  return <span ref={ref} className="nav-hover-rail" aria-hidden="true" />
}
