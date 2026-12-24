import { canonicalUrl, SITE_URL, toAbsoluteUrl } from './site.ts'

const SCHEMA_CONTEXT = 'https://schema.org'

export interface CoachSchemaInput {
  coach_id: string
  display_name: string
  headline?: string | null
  bio?: string | null
  specialties?: string[]
  avatar_url?: string | null
  instagram_handle?: string | null
}

export interface PlanSchemaInput {
  title: string
  summary?: string | null
  description?: string | null
  price?: number | null
  currency?: string | null
  duration_days?: number | null
}

export function organizationJsonLd() {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'ویگو',
    alternateName: 'Vigo',
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/icon-512.png`,
      width: 512,
      height: 512,
    },
  }
}

export function websiteJsonLd() {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: 'ویگو',
    alternateName: 'Vigo',
    inLanguage: 'fa',
    publisher: { '@id': `${SITE_URL}/#organization` },
  }
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  }
}

export function coachProfileJsonLd(coach: CoachSchemaInput, fa = true) {
  const path = `/coaches/${encodeURIComponent(coach.coach_id)}`
  const url = canonicalUrl(path)
  const specialties = (coach.specialties ?? []).filter(Boolean)
  const person: Record<string, unknown> = {
    '@type': 'Person',
    '@id': `${url}#person`,
    name: coach.display_name,
    url,
  }
  if (coach.headline) person.jobTitle = coach.headline
  if (coach.bio) person.description = coach.bio.replace(/\s+/g, ' ').trim().slice(0, 500)
  if (coach.avatar_url) person.image = toAbsoluteUrl(coach.avatar_url)
  if (specialties.length) person.knowsAbout = specialties
  const handle = coach.instagram_handle?.trim().replace(/^@/, '')
  if (handle) person.sameAs = [`https://www.instagram.com/${encodeURIComponent(handle)}`]

  return [
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'ProfilePage',
      url,
      name: `${coach.display_name} | ${fa ? 'پروفایل مربی' : 'Coach profile'}`,
      inLanguage: fa ? 'fa' : 'en',
      mainEntity: person,
      about: { '@id': `${url}#person` },
    },
    breadcrumbJsonLd([
      { name: fa ? 'خانه' : 'Home', path: '/' },
      { name: fa ? 'مربیان' : 'Coaches', path: '/coaches' },
      { name: coach.display_name, path },
    ]),
  ]
}

export function planServiceJsonLd(plan: PlanSchemaInput, planId: number | string, coachName: string | null, coachId: string, fa = true) {
  const path = `/coaches/${encodeURIComponent(coachId)}/plans/${encodeURIComponent(String(planId))}`
  const url = canonicalUrl(path)
  const description = (plan.summary || plan.description || '').replace(/\s+/g, ' ').trim()
  const service: Record<string, unknown> = {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Service',
    name: plan.title,
    url,
    inLanguage: fa ? 'fa' : 'en',
    serviceType: fa ? 'مربیگری و برنامه تمرینی' : 'Coaching and training plan',
  }
  if (coachName) {
    service.provider = {
      '@type': 'Person',
      name: coachName,
      url: canonicalUrl(`/coaches/${coachId}`),
    }
  }
  if (description) service.description = description.slice(0, 500)
  if (plan.duration_days && Number.isFinite(plan.duration_days) && plan.duration_days > 0) {
    service.duration = `P${Math.round(plan.duration_days)}D`
  }
  if (typeof plan.price === 'number' && Number.isFinite(plan.price) && plan.price >= 0) {
    service.offers = {
      '@type': 'Offer',
      url,
      price: plan.price,
      priceCurrency: (plan.currency || 'IRR').toUpperCase(),
      availability: 'https://schema.org/InStock',
    }
  }

  return [
    service,
    breadcrumbJsonLd([
      { name: fa ? 'خانه' : 'Home', path: '/' },
      { name: fa ? 'مربیان' : 'Coaches', path: '/coaches' },
      { name: coachName || (fa ? 'پروفایل مربی' : 'Coach profile'), path: `/coaches/${coachId}` },
      { name: plan.title, path },
    ]),
  ]
}

export function directoryJsonLd(coaches: { coachId: number | string; displayName: string }[], fa = true) {
  return [
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'CollectionPage',
      url: canonicalUrl('/coaches'),
      name: fa ? 'فهرست مربیان ویگو' : 'Vigo coach directory',
      inLanguage: fa ? 'fa' : 'en',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: coaches.length,
        itemListElement: coaches.map((coach, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: coach.displayName,
          url: canonicalUrl(`/coaches/${coach.coachId}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: fa ? 'خانه' : 'Home', path: '/' },
      { name: fa ? 'مربیان' : 'Coaches', path: '/coaches' },
    ]),
  ]
}

export function webPageJsonLd(name: string, description: string, path: string, fa = true) {
  return [
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'WebPage',
      name,
      description,
      url: canonicalUrl(path),
      inLanguage: fa ? 'fa' : 'en',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#organization` },
    },
    breadcrumbJsonLd([
      { name: fa ? 'خانه' : 'Home', path: '/' },
      { name, path },
    ]),
  ]
}

export function serializeJsonLd(data: unknown): string {
  const value = Array.isArray(data)
    ? {
        '@context': SCHEMA_CONTEXT,
        '@graph': data.map(node => node && typeof node === 'object'
          ? Object.fromEntries(Object.entries(node as Record<string, unknown>).filter(([key]) => key !== '@context'))
          : node),
      }
    : data
  return JSON.stringify(value).replace(/</g, '\\u003c')
}
