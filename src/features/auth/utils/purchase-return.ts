// Only immutable, internal checkout destinations are accepted from the URL.
// Do not allow arbitrary redirects supplied by an external link.
export function purchaseReturnPath(search: string): string | null {
  const path = new URLSearchParams(search).get('returnTo')
  return path && /^\/(?:(?:athlete\/)?coaches\/[1-9]\d*\/plans\/[1-9]\d*|athlete\/orders(?:\/[1-9]\d*(?:\/assessment)?)?|athlete\/subscriptions)$/.test(path)
    ? path : null
}

export function purchaseAuthUrl(path: '/login' | '/register', returnTo: string | null) {
  return returnTo ? `${path}?${new URLSearchParams({ returnTo })}` : path
}

// Preserve the protected route requested before login, without accepting external redirects.
export function authReturnPath(search: string, state: unknown): string | null {
  const purchasePath = purchaseReturnPath(search)
  if (purchasePath) return purchasePath
  const from = (state as { from?: string | { pathname?: string; search?: string; hash?: string } } | null)?.from
  const path = typeof from === 'string' ? from : from?.pathname ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}` : null
  return path && path.startsWith('/') && !path.startsWith('//') && !path.includes('\\')
    && !Array.from(path).some(character => character.charCodeAt(0) < 32) ? path : null
}
