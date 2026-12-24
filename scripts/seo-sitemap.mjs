const MAX_COACHES = 500

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function normalizeSiteUrl(siteUrl = 'https://vigoapp.ir') {
  return String(siteUrl || 'https://vigoapp.ir').replace(/\/+$/, '')
}

export function toIsoDate(value) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10)
}

export function buildSitemapXml(entries, siteUrl) {
  const base = normalizeSiteUrl(siteUrl)
  const urls = entries
    .map(entry => {
      const loc = entry.path.startsWith('http') ? entry.path : `${base}${entry.path}`
      const lastmod = entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n` : ''
      const changefreq = entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>\n` : ''
      const priority = entry.priority ? `    <priority>${entry.priority}</priority>\n` : ''
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${lastmod}${changefreq}${priority}  </url>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export function buildRobotsTxt(siteUrl) {
  const base = normalizeSiteUrl(siteUrl)
  return [
    'User-agent: *',
    'Allow: /',
    '',
    '# Private workspaces and personal account routes (also guarded by client-side noindex and auth).',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /profile/',
    'Disallow: /athlete/',
    'Disallow: /athlete$',
    'Disallow: /coach/',
    'Disallow: /coach$',
    'Disallow: /admin/',
    'Disallow: /admin$',
    'Disallow: /workouts',
    'Disallow: /_preview/',
    'Disallow: /accept-invitation',
    'Disallow: /register/invitation',
    'Disallow: /account-suspended',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n')
}

export function sitemapEntriesFromCatalog(coaches, plansByCoach) {
  const entries = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/coaches', changefreq: 'daily', priority: '0.9' },
    { path: '/coaches/apply', changefreq: 'monthly', priority: '0.7' },
  ]

  for (const coach of coaches) {
    const id = Number(coach.coachId ?? coach.coach_id)
    if (!Number.isInteger(id) || id <= 0) continue
    entries.push({
      path: `/coaches/${id}`,
      lastmod: toIsoDate(coach.updatedAt ?? coach.updated_at),
      changefreq: 'weekly',
      priority: '0.8',
    })
    const plans = plansByCoach?.get(id) ?? coach.plans ?? []
    for (const plan of plans) {
      const planId = Number(plan.id)
      if (!Number.isInteger(planId) || planId <= 0) continue
      entries.push({ path: `/coaches/${id}/plans/${planId}`, changefreq: 'weekly', priority: '0.7' })
    }
  }
  return entries
}

async function fetchJson(url, timeoutMs = 12000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
    const payload = await response.json()
    return payload?.data ?? payload
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Reads public coach and plan URLs from the public API so sitemap.xml and HTML
 * snapshots include real, canonical coach and plan pages. Never fails the build:
 * returns an empty catalog with a warning when the API is unreachable.
 */
export async function fetchPublicCatalog(apiBase, { maxCoaches = MAX_COACHES, concurrency = 6 } = {}) {
  const base = String(apiBase || 'https://api.vigoapp.ir').replace(/\/+$/, '')
  const coaches = []
  const plansByCoach = new Map()

  try {
    const pageSize = 100
    const first = await fetchJson(`${base}/api/v1/coaches?page=0&size=${pageSize}`)
    const firstItems = Array.isArray(first?.content) ? first.content : []
    coaches.push(...firstItems)
    const totalPages = Math.max(1, Number(first?.totalPages ?? 1))
    for (let page = 1; page < totalPages && coaches.length < maxCoaches; page += 1) {
      const next = await fetchJson(`${base}/api/v1/coaches?page=${page}&size=${pageSize}`)
      coaches.push(...(Array.isArray(next?.content) ? next.content : []))
    }
    const limited = coaches.slice(0, maxCoaches)
    let cursor = 0
    async function worker() {
      while (cursor < limited.length) {
        const item = limited[cursor++]
        const id = Number(item?.coachId ?? item?.coach_id)
        if (!Number.isInteger(id) || id <= 0) continue
        try {
          const card = await fetchJson(`${base}/api/v1/coaches/${id}/card`)
          const plans = Array.isArray(card?.plans) ? card.plans : []
          plansByCoach.set(id, plans)
        } catch (error) {
          plansByCoach.set(id, [])
          console.warn(`[sitemap] Could not read plans for coach ${id}: ${error.message}`)
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, limited.length || 1) }, () => worker()))
    return { coaches: limited, plansByCoach, ok: true }
  } catch (error) {
    console.warn(`[sitemap] Public API unavailable (${error.message}); using static routes only.`)
    return { coaches: [], plansByCoach, ok: false }
  }
}
