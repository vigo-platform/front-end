import { buildSitemapXml, sitemapEntriesFromCatalog, escapeXml, normalizeSiteUrl } from '../scripts/seo-sitemap.mjs'

export async function fetchCatalog(api) {
  const first = await api.directory(0, 100)
  const coaches = [...first.content]
  for (let page = 1; page < first.totalPages; page++) {
    const next = await api.directory(page, 100)
    if (next.totalPages !== first.totalPages || next.totalElements !== first.totalElements) throw new Error('Catalog changed during sitemap generation; retry')
    coaches.push(...next.content)
  }
  const unique = [...new Map(coaches.map(coach => [Number(coach.coachId), coach])).values()]
  if (unique.length !== first.totalElements) throw new Error('Incomplete catalog; retry')
  const plans = new Map()
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(6, unique.length) }, async () => {
    while (cursor < unique.length) {
      const item = unique[cursor++]
      // Do not publish a partial sitemap if an upstream call fails.
      const profile = await api.coach(item.coachId)
      plans.set(Number(item.coachId), profile.plans ?? [])
    }
  }))
  const entries = sitemapEntriesFromCatalog(unique, plans)
  const pages = Math.ceil(first.totalElements / 20)
  for (let page = 2; page <= pages; page++) entries.push({ path: `/coaches?page=${page}` })
  return entries
}

// A short TTL is for sitemap only, not profile HTML. Concurrent crawls share one refresh.
export function createSitemap(api, siteUrl, ttlMs = 60_000) {
  const base = normalizeSiteUrl(siteUrl)
  let cached, expires = 0, pending
  async function entries() {
    if (cached && Date.now() < expires) return cached
    if (!pending) pending = fetchCatalog(api).then(value => {
      cached = value; expires = Date.now() + ttlMs; return value
    }).finally(() => { pending = undefined })
    return pending
  }
  return async function sitemap(part = null) {
    const list = await entries()
    const chunkSize = 40000
    const chunks = Math.ceil(list.length / chunkSize)
    if (part !== null) {
      if (!Number.isSafeInteger(part) || part < 1 || part > chunks || chunks <= 1) return null
      return buildSitemapXml(list.slice((part - 1) * chunkSize, part * chunkSize), base)
    }
    if (chunks <= 1) return buildSitemapXml(list, base)
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Array.from({ length: chunks }, (_, i) => `<sitemap><loc>${escapeXml(`${base}/sitemap-${i + 1}.xml`)}</loc></sitemap>`).join('')}</sitemapindex>`
  }
}
