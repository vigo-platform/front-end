export type PublicDestination = '/' | '/#coaches' | '/#how-it-works' | '/coaches'

export function destinationFor(pathname: string, hash = ''): PublicDestination {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/for-coaches' || path === '/coaches/apply') return '/#coaches'
  if (path === '/for-athletes') return '/#how-it-works'
  if (path === '/coaches' || path.startsWith('/coaches/')) return '/coaches'
  if (path === '/') {
    if (hash === '#product' || hash === '#coaches') return '/#coaches'
    if (hash === '#athletes' || hash === '#how-it-works') return '/#how-it-works'
  }
  return '/'
}

export function visibleDestination(top: number, height: number, sections: { id: string; top: number }[]): PublicDestination {
  if (top < 24) return '/'
  const line = Math.min(280, Math.max(108, height * .32))
  return destinationFor('/', '#' + sections.findLast(section => section.top <= line)?.id)
}

// Accumulate intentional travel, so slow trackpad input works and bounce at the edges is ignored.
export function headerMovement(previous: { y: number; travel: number; hidden: boolean }, y: number) {
  const delta = y - previous.y
  const travel = (previous.travel * delta < 0 ? 0 : previous.travel) + delta
  const hidden = y > 108 && (previous.hidden ? travel > -9 : travel >= 38)
  return { y, travel: y <= 24 ? 0 : travel, hidden }
}

export function swipeStep(dx: number, dy: number, rtl: boolean) {
  if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0
  return (dx > 0) === rtl ? 1 : -1
}
