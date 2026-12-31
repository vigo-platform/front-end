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
  type?: string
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

export function resolveSeoHead(props: WriteSeoOptions & { locale: string }) {
  const { title, description, path, locale } = props
  const canonical = props.canonical === null ? null : canonicalUrl(props.canonical ?? path)
  const image = toAbsoluteUrl(props.image, DEFAULT_OG_IMAGE)
  const isDefault = image === DEFAULT_OG_IMAGE || image.endsWith(DEFAULT_OG_IMAGE_PATH)
  const imageAlt = props.imageAlt?.trim() || (isDefault ? (locale === 'en' ? DEFAULT_OG_IMAGE_ALT_EN : DEFAULT_OG_IMAGE_ALT) : title)
  const names: Record<string, string> = {
    description, robots: props.robots ?? ROBOTS_INDEX,
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    'twitter:image': image, 'twitter:image:alt': imageAlt,
  }
  const properties: Record<string, string> = {
    'og:title': title, 'og:description': description, 'og:url': canonical ?? canonicalUrl(path),
    'og:type': props.type ?? 'website', 'og:image': image, 'og:image:alt': imageAlt, 'og:site_name': 'Vigo',
    'og:locale': locale === 'en' ? 'en_US' : 'fa_IR',
    ...(isDefault ? { 'og:image:width': '1200', 'og:image:height': '630' } : {}),
  }
  return { title, canonical, names, properties }
}

const escapeAttribute = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export function renderSeoHead(props: WriteSeoOptions & { locale: string }) {
  const { title, canonical, names, properties } = resolveSeoHead(props)
  const tags = [`<title>${escapeAttribute(title)}</title>`]
  for (const [name, content] of Object.entries(names)) tags.push(`<meta name="${name}" content="${escapeAttribute(content)}">`)
  for (const [name, content] of Object.entries(properties)) tags.push(`<meta property="${name}" content="${escapeAttribute(content)}">`)
  if (canonical) tags.push(`<link rel="canonical" href="${escapeAttribute(canonical)}">`)
  if (props.jsonLd) tags.push(`<script type="application/ld+json" id="vigo-jsonld">${serializeJsonLd(props.jsonLd)}</script>`)
  if (props.preloadImage) {
    const p = typeof props.preloadImage === 'string' ? { href: props.preloadImage } : props.preloadImage
    tags.push(`<link rel="preload" as="image" href="${escapeAttribute(p.href)}"${p.type ? ` type="${escapeAttribute(p.type)}"` : ''}${p.srcSet ? ` imagesrcset="${escapeAttribute(p.srcSet)}"` : ''}${p.sizes ? ` imagesizes="${escapeAttribute(p.sizes)}"` : ''}${p.fetchPriority ? ` fetchpriority="${p.fetchPriority}"` : ''}>`)
  }
  return tags.join('\n')
}

export function writeSeoHead(props: WriteSeoOptions & { locale: string }) {
  const { title, canonical, names, properties } = resolveSeoHead(props)
  document.title = title
  for (const [name, content] of Object.entries(names)) upsertMeta(`meta[name="${name}"]`, 'name', name, content)
  for (const [name, content] of Object.entries(properties)) upsertMeta(`meta[property="${name}"]`, 'property', name, content)
  for (const name of ['og:image:width', 'og:image:height', 'og:locale:alternate']) {
    if (!(name in properties)) document.head.querySelector(`meta[property="${name}"]`)?.remove()
  }
  let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (canonical) {
    if (!canonicalLink) {
      canonicalLink = document.createElement('link')
      canonicalLink.rel = 'canonical'
      document.head.appendChild(canonicalLink)
    }
    canonicalLink.href = canonical
  } else canonicalLink?.remove()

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
      && el.type === (preloadOptions.type ?? '')
      && (el.getAttribute('imagesrcset') ?? '') === wantedSrcSet
      && (el.getAttribute('imagesizes') ?? '') === wantedSizes
      && (el.getAttribute('fetchpriority') ?? '') === wantedPriority,
    )
    existingPreloads.forEach(el => { if (el !== match) el.remove() })
    if (!match) {
      const preload = document.createElement('link')
      preload.rel = 'preload'
      preload.as = 'image'
      if (preloadOptions.type) preload.type = preloadOptions.type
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
