const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env

export const SITE_URL = (viteEnv?.VITE_SITE_URL || 'https://vigoapp.ir').replace(/\/+$/, '')
export const DEFAULT_OG_IMAGE_PATH = '/images/og/vigo-og.jpg'
export const DEFAULT_OG_IMAGE = `${SITE_URL}${DEFAULT_OG_IMAGE_PATH}`
export const DEFAULT_OG_IMAGE_ALT = 'ویگو — روی مربیگری تمرکز کن، مدیریت با ویگو'
export const DEFAULT_OG_IMAGE_ALT_EN = 'Vigo — focus on coaching, leave the rest to Vigo'

/** Must stay aligned with the first hero slide and its responsive candidates. */
export const HOME_HERO_PRELOAD = {
  href: '/images/hero/slider-gym-960.avif',
  srcSet: [480, 640, 960, 1440].map(width => `/images/hero/slider-gym-${width}.avif ${width}w`).join(', '),
  // The square image covers the taller dimension on narrow phones, not
  // merely the element width; preload the matching resolution.
  sizes: '(max-width: 900px) max(calc(100vw - clamp(36px, 7vw, 112px)), clamp(540px, min(155vw, 83svh), 730px)), min(calc(100vw - clamp(36px, 7vw, 112px)), 1320px)',
  type: 'image/avif',
  fetchPriority: 'high' as const,
}

export const ROBOTS_INDEX = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
export const ROBOTS_NOINDEX_FOLLOW = 'noindex,follow'
export const ROBOTS_NOINDEX = 'noindex,nofollow'

export type RouteKind =
  | 'home'
  | 'guide'
  | 'directory'
  | 'coach'
  | 'plan'
  | 'coach-apply'
  | 'auth'
  | 'private'
  | 'not-found'

export interface RoutePolicy {
  kind: RouteKind
  indexable: boolean
  canonicalPath: string | null
  coachId?: string
  planId?: string
}

export function normalizePathname(pathname: string): string {
  const withoutHashOrQuery = (pathname || '/').split('#')[0].split('?')[0]
  const withLeadingSlash = withoutHashOrQuery.startsWith('/') ? withoutHashOrQuery : `/${withoutHashOrQuery}`
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/')
  if (collapsed === '/index.html') return '/'
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, '') || '/' : collapsed
}

export function canonicalUrl(pathname: string): string {
  const path = normalizePathname(pathname)
  const page = path === '/coaches' ? new URLSearchParams(pathname.split('?')[1]?.split('#')[0]).get('page') : null
  return `${SITE_URL}${path}${page && /^[1-9]\d*$/.test(page) && Number.isSafeInteger(Number(page)) && Number(page) > 1 ? `?page=${Number(page)}` : ''}`
}

export function toAbsoluteUrl(value?: string | null, fallback = DEFAULT_OG_IMAGE): string {
  const trimmed = value?.trim()
  if (!trimmed) return fallback
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return `${SITE_URL}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`
}

/** Compact user-generated copy into a single-line meta description without stuffing keywords. */
export function metaDescription(value?: string | null, maxLength = 158): string {
  const clean = (value ?? '').replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLength) return clean
  const slice = clean.slice(0, maxLength - 1)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace > Math.floor(maxLength * 0.6) ? slice.slice(0, lastSpace) : slice
  return `${cut.trimEnd()}…`
}

export function coachMetaDescription(coach: { display_name?: string | null; headline?: string | null; bio?: string | null }, fa: boolean): string {
  const name = coach.display_name?.trim() || (fa ? 'مربی ویگو' : 'Vigo coach')
  const headline = coach.headline?.trim() || ''
  const bio = coach.bio?.trim() || ''
  const bioCopy = headline ? `${headline} — ${bio}` : bio
  if (bioCopy.replace(/\s+/g, ' ').trim().length >= 50) return metaDescription(bioCopy)
  const summary = fa
    ? `مشاهده پروفایل، تخصص‌ها، سابقه و پلن‌های تمرینی ${name}${headline ? ` (${headline})` : ''} در ویگو.`
    : `View specialties, experience and coaching plans of ${name}${headline ? ` (${headline})` : ''} on Vigo.`
  return metaDescription(`${bioCopy ? `${bioCopy} — ` : ''}${summary}`)
}

export function planMetaDescription(plan: { title: string; summary?: string | null; description?: string | null }, fa: boolean): string {
  const copy = (plan.summary || plan.description || '').trim()
  if (copy.length >= 50) return metaDescription(copy)
  const summary = fa
    ? `مشخصات، خدمات، مدت و هزینه برنامه مربیگری «${plan.title}» در ویگو.`
    : `Included services, duration and pricing for the ${plan.title} coaching plan on Vigo.`
  return metaDescription(`${copy ? `${copy} — ` : ''}${summary}`)
}

const NOINDEX_FOLLOW_AUTH_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/register/invitation',
  '/accept-invitation',
  '/account-suspended',
])

const PRIVATE_EXACT_PATHS = new Set(['/dashboard', '/profile', '/coach', '/admin', '/athlete'])
const PRIVATE_PREFIXES = ['/dashboard/', '/profile/', '/coach/', '/admin/', '/athlete/', '/workouts/', '/_preview/']
const validId = (id: string) => /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0

export function getRoutePolicy(pathname: string): RoutePolicy {
  const path = normalizePathname(pathname)
  if (path === '/') return { kind: 'home', indexable: true, canonicalPath: '/' }
  if (path === '/for-coaches' || path === '/for-athletes') return { kind: 'guide', indexable: true, canonicalPath: path }
  if (path === '/coaches') return { kind: 'directory', indexable: true, canonicalPath: '/coaches' }
  if (path === '/coaches/apply') return { kind: 'coach-apply', indexable: true, canonicalPath: '/coaches/apply' }

  const planMatch = /^\/coaches\/([^/]+)\/plans\/([^/]+)$/.exec(path)
  if (planMatch) {
    const [, coachId, planId] = planMatch
    const valid = validId(coachId) && validId(planId)
    return valid
      ? { kind: 'plan', indexable: true, canonicalPath: `/coaches/${coachId}/plans/${planId}`, coachId, planId }
      : { kind: 'not-found', indexable: false, canonicalPath: null }
  }

  const coachMatch = /^\/coaches\/([^/]+)$/.exec(path)
  if (coachMatch) {
    const coachId = coachMatch[1]
    return validId(coachId)
      ? { kind: 'coach', indexable: true, canonicalPath: `/coaches/${coachId}`, coachId }
      : { kind: 'not-found', indexable: false, canonicalPath: null }
  }

  if (path.startsWith('/coaches/')) return { kind: 'not-found', indexable: false, canonicalPath: null }
  if (NOINDEX_FOLLOW_AUTH_PATHS.has(path)) {
    return { kind: 'auth', indexable: false, canonicalPath: path }
  }
  if (PRIVATE_EXACT_PATHS.has(path) || PRIVATE_PREFIXES.some(prefix => path === prefix.slice(0, -1) || path.startsWith(prefix))) {
    return { kind: 'private', indexable: false, canonicalPath: path }
  }
  return { kind: 'not-found', indexable: false, canonicalPath: null }
}
