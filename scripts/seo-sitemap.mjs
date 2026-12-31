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
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${lastmod}  </url>`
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
    { path: '/for-coaches', changefreq: 'monthly', priority: '0.8' },
    { path: '/for-athletes', changefreq: 'monthly', priority: '0.8' },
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
  return [...new Map(entries.map(entry => [entry.path, entry])).values()]
}
