import {
  canonicalUrl,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_ALT_EN,
  DEFAULT_OG_IMAGE_PATH,
  ROBOTS_INDEX,
  toAbsoluteUrl,
} from './site.ts'
import { serializeJsonLd } from './structured-data.ts'

export interface PreloadImageOptions {
  href: string
  srcSet?: string
  sizes?: string
  fetchPriority?: 'high' | 'low' | 'auto'
}

export type WriteSeoOptions = {
  title: string
  description: string
  path: string
  robots?: string
  image?: string | null
  imageAlt?: string | null
  type?: 'website' | 'profile' | 'article'
  jsonLd?: unknown | null
  canonical?: string | null
  preloadImage?: string | PreloadImageOptions | null
}

function upsertMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attr, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

export function writeSeoHead(props: WriteSeoOptions & { locale: string }) {
  const { title, description, path, locale } = props
  const robots = props.robots ?? ROBOTS_INDEX
  const canonicalPath = props.canonical === undefined ? path : props.canonical
  const canonical = canonicalPath === null ? null : canonicalUrl(canonicalPath)
  const pageUrl = canonical ?? canonicalUrl(path)
  const image = toAbsoluteUrl(props.image, DEFAULT_OG_IMAGE)
  const type = props.type ?? 'website'
  const isDefaultImage = image === DEFAULT_OG_IMAGE || image.endsWith(DEFAULT_OG_IMAGE_PATH)
  const defaultImageAlt = locale.startsWith('en') ? DEFAULT_OG_IMAGE_ALT_EN : DEFAULT_OG_IMAGE_ALT
  const imageAlt = props.imageAlt?.trim() || (isDefaultImage ? defaultImageAlt : title)

  document.title = title
  upsertMeta('meta[name="description"]', 'name', 'description', description)
  upsertMeta('meta[name="robots"]', 'name', 'robots', robots)

  let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (canonical) {
    if (!canonicalLink) {
      canonicalLink = document.createElement('link')
      canonicalLink.rel = 'canonical'
      document.head.appendChild(canonicalLink)
    }
    canonicalLink.href = canonical
  } else {
    canonicalLink?.remove()
  }

  const ogLocale = locale.startsWith('en') ? 'en_US' : 'fa_IR'
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', title)
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', description)
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', pageUrl)
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', type)
  upsertMeta('meta[property="og:image"]', 'property', 'og:image', image)
  upsertMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', imageAlt)
  upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Vigo')
  upsertMeta('meta[property="og:locale"]', 'property', 'og:locale', ogLocale)
  upsertMeta('meta[property="og:locale:alternate"]', 'property', 'og:locale:alternate', ogLocale === 'fa_IR' ? 'en_US' : 'fa_IR')
  if (isDefaultImage) {
    upsertMeta('meta[property="og:image:width"]', 'property', 'og:image:width', '1200')
    upsertMeta('meta[property="og:image:height"]', 'property', 'og:image:height', '630')
  } else {
    document.head.querySelector('meta[property="og:image:width"]')?.remove()
    document.head.querySelector('meta[property="og:image:height"]')?.remove()
  }

  upsertMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title)
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description)
  upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', image)
  upsertMeta('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', imageAlt)

  // Reconcile the LCP image preload on every route so the static index.html hero
  // preload never leaks onto pages that use another (or no) LCP image.
  const preloadOptions = props.preloadImage
    ? (typeof props.preloadImage === 'string' ? { href: props.preloadImage } : props.preloadImage)
    : null
  const existingPreloads = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="image"]'))
  if (!preloadOptions) {
    existingPreloads.forEach(el => el.remove())
  } else {
    const wantedSrcSet = preloadOptions.srcSet ?? ''
    const wantedSizes = preloadOptions.sizes ?? ''
    const wantedPriority = preloadOptions.fetchPriority ?? ''
    const match = existingPreloads.find(el =>
      el.getAttribute('href') === preloadOptions.href
      && (el.getAttribute('imagesrcset') ?? '') === wantedSrcSet
      && (el.getAttribute('imagesizes') ?? '') === wantedSizes
      && (el.getAttribute('fetchpriority') ?? '') === wantedPriority,
    )
    existingPreloads.forEach(el => { if (el !== match) el.remove() })
    if (!match) {
      const preload = document.createElement('link')
      preload.rel = 'preload'
      preload.as = 'image'
      preload.href = preloadOptions.href
      if (wantedSrcSet) preload.setAttribute('imagesrcset', wantedSrcSet)
      if (wantedSizes) preload.setAttribute('imagesizes', wantedSizes)
      if (wantedPriority) preload.setAttribute('fetchpriority', wantedPriority)
      preload.setAttribute('data-vigo-preload-image', 'true')
      document.head.appendChild(preload)
    }
  }

  let ldScript = document.getElementById('vigo-jsonld') as HTMLScriptElement | null
  if (props.jsonLd) {
    if (!ldScript) {
      ldScript = document.createElement('script')
      ldScript.id = 'vigo-jsonld'
      ldScript.type = 'application/ld+json'
      document.head.appendChild(ldScript)
    }
    ldScript.textContent = serializeJsonLd(props.jsonLd)
  } else {
    ldScript?.remove()
  }
}
