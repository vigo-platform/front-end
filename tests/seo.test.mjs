import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import {
  SITE_URL,
  canonicalUrl,
  coachMetaDescription,
  getRoutePolicy,
  metaDescription,
  planMetaDescription,
  normalizePathname,
  toAbsoluteUrl,
} from '../src/shared/seo/site.ts'
import {
  coachProfileJsonLd,
  directoryJsonLd,
  organizationJsonLd,
  planServiceJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from '../src/shared/seo/structured-data.ts'
import { getHeroImageSources, HERO_LCP_PRELOAD } from '../src/features/landing/data/heroImages.ts'
import { buildRobotsTxt, buildSitemapXml, sitemapEntriesFromCatalog } from '../scripts/seo-sitemap.mjs'

const read = rel => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8')

function pngSize(rel) {
  const buf = readFileSync(new URL(`../${rel}`, import.meta.url))
  assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG')
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
}

test('public routes are indexable with clean self-referencing canonicals', () => {
  for (const [path, expectedCanonical] of [
    ['/', '/'],
    ['/coaches', '/coaches'],
    ['/coaches/apply', '/coaches/apply'],
    ['/coaches/2', '/coaches/2'],
    ['/coaches/2/plans/3', '/coaches/2/plans/3'],
    ['/coaches/2/?utm_source=campaign&ref=nav', '/coaches/2'],
  ]) {
    const policy = getRoutePolicy(path)
    assert.equal(policy.indexable, true, path)
    assert.equal(canonicalUrl(policy.canonicalPath), `${SITE_URL}${expectedCanonical}`)
  }
})

test('private workspaces and authentication screens are non-indexable', () => {
  for (const path of [
    '/dashboard', '/profile', '/athlete', '/athlete/orders/12', '/athlete/coaches/2',
    '/coach', '/coach/plans', '/coach/workouts/new', '/admin', '/admin/orders',
    '/login', '/register', '/forgot-password', '/register/invitation', '/accept-invitation',
    '/account-suspended', '/_preview/coach', '/_preview/athlete',
  ]) {
    assert.equal(getRoutePolicy(path).indexable, false, path)
  }
  assert.equal(getRoutePolicy('/coach').canonicalPath, '/coach')
  assert.equal(getRoutePolicy('/coaches').indexable, true, '/coach prefix must never block /coaches')
})

test('invalid or unknown URLs resolve to non-indexable 404 policies rather than home', () => {
  for (const path of ['/this-page-does-not-exist', '/coaches/abc', '/coaches/2/plans/nope', '/coaches/2/plans']) {
    const policy = getRoutePolicy(path)
    assert.equal(policy.kind, 'not-found')
    assert.equal(policy.indexable, false)
    assert.equal(policy.canonicalPath, null)
  }
})

test('canonical and meta description helpers normalize URLs and user copy', () => {
  assert.equal(normalizePathname('/coaches//2/?page=1#top'), '/coaches/2')
  assert.equal(normalizePathname('/index.html'), '/')
  assert.equal(canonicalUrl('/index.html'), `${SITE_URL}/`)
  assert.equal(toAbsoluteUrl('https://cdn.example.com/a.png'), 'https://cdn.example.com/a.png')
  assert.equal(toAbsoluteUrl('/images/x.webp'), `${SITE_URL}/images/x.webp`)
  assert.equal(toAbsoluteUrl(null), `${SITE_URL}/images/og/vigo-og.jpg`)
  const desc = metaDescription('سلام\nدنیا   تست\n' + 'کلمه '.repeat(80))
  assert.ok(desc.length <= 158)
  assert.ok(!desc.includes('\n'))

  const shortBio = coachMetaDescription({ display_name: 'سارا', headline: 'مربی', bio: 'تست' }, true)
  assert.ok(shortBio.length >= 50 && shortBio.length <= 158 && shortBio.includes('سارا'))
  const shortPlan = planMetaDescription({ title: 'پایه', summary: 'تمرین' }, true)
  assert.ok(shortPlan.length >= 40 && shortPlan.length <= 158 && shortPlan.includes('پایه'))
})

test('JSON-LD builders emit valid, absolute, XSS-safe structured data without fake ratings', () => {
  assert.equal(organizationJsonLd()['@type'], 'Organization')
  assert.equal(websiteJsonLd()['@type'], 'WebSite')

  const profile = coachProfileJsonLd({
    coach_id: '2',
    display_name: 'علی رادمان',
    headline: 'مربی بدنسازی',
    bio: 'بیوگرافی مربی',
    specialties: ['بدنسازی'],
    avatar_url: 'https://cdn.example.com/2.png',
    instagram_handle: '@coach.test',
  }, true)
  assert.equal(profile[0]['@type'], 'ProfilePage')
  assert.equal(profile[0].mainEntity['@type'], 'Person')
  assert.equal(profile[0].mainEntity.sameAs[0], 'https://www.instagram.com/coach.test')
  assert.equal(profile[1]['@type'], 'BreadcrumbList')
  assert.equal(profile[0].mainEntity.aggregateRating, undefined)

  const plan = planServiceJsonLd({ title: 'پلن طلایی', summary: 'برای همه', price: 20000000, currency: 'IRR', duration_days: 60, id: 3 }, 3, 'علی', '2', true)
  assert.equal(plan[0]['@type'], 'Service')
  assert.equal(plan[0].offers.price, 20000000)
  assert.equal(plan[0].offers.priceCurrency, 'IRR')
  assert.equal(plan[0].offers.priceSpecification, undefined)

  const dir = directoryJsonLd([{ coachId: 2, displayName: 'علی' }], true)
  assert.equal(dir[0]['@type'], 'CollectionPage')
  assert.equal(dir[0].mainEntity.itemListElement[0].url, `${SITE_URL}/coaches/2`)

  const escaped = serializeJsonLd({ bio: '</script><script>alert(1)</script>' })
  assert.ok(!escaped.includes('</script>'))
  assert.equal(JSON.parse(escaped).bio, '</script><script>alert(1)</script>')

  const graph = JSON.parse(serializeJsonLd([organizationJsonLd(), websiteJsonLd()]))
  assert.equal(graph['@context'], 'https://schema.org')
  assert.equal(graph['@graph'].length, 2)
  assert.ok(graph['@graph'].every(node => node['@type'] && !node['@context']))

  const relativeAvatar = coachProfileJsonLd({ coach_id: '2', display_name: 'مربی', avatar_url: '/api/files/1.png' }, true)
  assert.equal(relativeAvatar[0].mainEntity.image, `${SITE_URL}/api/files/1.png`)
})

test('sitemap and robots outputs use absolute URLs and never disallow public coach pages', () => {
  const entries = sitemapEntriesFromCatalog(
    [{ coachId: 2, displayName: 'علی & رادمان', updatedAt: '2026-11-21T15:52:23Z' }],
    new Map([[2, [{ id: 3, title: 'پلن طلایی' }]]]),
  )
  const xml = buildSitemapXml(entries, 'https://vigoapp.ir/')
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
  assert.ok(xml.includes(`<loc>${SITE_URL}/coaches/2</loc>`))
  assert.ok(xml.includes(`<loc>${SITE_URL}/coaches/2/plans/3</loc>`))
  assert.ok(xml.includes('<lastmod>2026-11-21</lastmod>'))
  assert.ok(!xml.includes('login'))

  const robots = buildRobotsTxt('https://vigoapp.ir')
  assert.ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`))
  assert.ok(!/\nDisallow: \/coach\n/.test(robots), 'robots must not block /coaches')
})

test('index.html references real brand icons, absolute OG metadata and aligned LCP preload', () => {
  const html = read('index.html')
  assert.match(html, /rel="preload"[^>]*IRANYekanXVF\.woff2[^>]*as="font"/)
  assert.match(html, /rel="icon" type="image\/svg\+xml" href="\/favicon\.svg"/)
  assert.match(html, /rel="apple-touch-icon"[^>]*href="\/apple-touch-icon\.png"/)
  assert.match(html, /rel="canonical" href="https:\/\/vigoapp\.ir\/"/)
  assert.ok(html.includes(`property="og:image" content="${SITE_URL}/images/og/vigo-og.jpg"`))
  assert.ok(html.includes(`name="twitter:image" content="${SITE_URL}/images/og/vigo-og.jpg"`))
  assert.ok(html.includes(HERO_LCP_PRELOAD.imagesrcset))
  assert.ok(html.includes(HERO_LCP_PRELOAD.imagesizes))

  assert.deepEqual(pngSize('public/apple-touch-icon.png'), [180, 180])
  assert.deepEqual(pngSize('public/icon-192.png'), [192, 192])
  assert.deepEqual(pngSize('public/icon-512.png'), [512, 512])
  for (const asset of ['favicon.ico', 'favicon.svg', 'favicon-32x32.png', 'images/og/vigo-og.jpg', 'site.webmanifest']) {
    assert.ok(existsSync(new URL(`../public/${asset}`, import.meta.url)), asset)
  }
  const manifest = JSON.parse(read('public/site.webmanifest'))
  assert.equal(manifest.icons.length, 2)

  const sources = getHeroImageSources('/landing-hero.webp')
  assert.ok(sources.srcSet.includes('640w') && sources.srcSet.includes('1600w'))
})

test('router and public headings follow SEO rules (no soft-404 redirect to home, single H1)', () => {
  const router = read('src/app/router.tsx')
  assert.match(router, /<Route path="\*" element={<NotFoundPage \/>} \/>/)
  assert.doesNotMatch(router, /<Route path="\*" element={<Navigate/)

  const apply = read('src/features/coaches/pages/CoachApplicationPage.tsx')
  assert.match(apply, /<h1 className="mt-3 text-3xl font-bold/)
  assert.doesNotMatch(apply, /<h2 className="mt-3 text-3xl font-bold/)

  const notFound = read('src/shared/pages/NotFoundPage.tsx')
  assert.doesNotMatch(notFound, /<Seo/, '404 head tags have a single owner in RouteSeoDefaults')
  const routeDefaults = read('src/shared/seo/RouteSeoDefaults.tsx')
  assert.match(routeDefaults, /canonical=\{null\}[\s\S]*?robots=\{ROBOTS_NOINDEX\}/)
})

test('malformed coach URLs and failed detail fetches never publish indexable canonical pages', () => {
  const experience = read('src/features/coaches/pages/PublicCoachingExperience.tsx')
  assert.match(experience, /getRoutePolicy\(pathname\)\.kind === 'not-found'/)
  assert.match(experience, /invalidPublicRoute\) return <NotFoundPage \/>/)
  assert.match(experience, /detailFailed\s*\?\s*ROBOTS_NOINDEX_FOLLOW\s*:\s*ROBOTS_INDEX/)
  assert.match(experience, /function ErrorPanel[\s\S]*?<h1/)
  assert.doesNotMatch(experience, /function ErrorPanel[\s\S]*?<h2/)

  assert.equal(getRoutePolicy('/coaches/02').canonicalPath, '/coaches/02')
  assert.equal(normalizePathname('/coaches//02/'), '/coaches/02')
})

test('prerender, verifier and nginx config agree on clean URLs and non-soft-404 behavior', () => {
  assert.equal(read('public/robots.txt'), buildRobotsTxt(SITE_URL))

  const nginx = read('nginx.conf')
  assert.match(nginx, /location = \/index\.html \{\s*return 301 \/;/)
  assert.match(nginx, /location = \/coaches\.html \{\s*return 301 \/coaches;/)
  assert.ok(nginx.includes('location ~ ^(/coaches/[0-9]+(?:/plans/[0-9]+)?)\\.html$'))
  assert.match(nginx, /try_files \/coaches\.html \/app-shell\.html;/)
  assert.match(nginx, /error_page 404 \/404\.html;/)
  assert.doesNotMatch(nginx, /try_files \$uri \$uri\.html \$uri\//)

  const prerender = read('scripts/prerender.mjs')
  assert.doesNotMatch(prerender, /coach-inner \[role="alert"\]/)
  assert.match(prerender, /validateIndexableSnapshot\(snapshot, route\.urlPath\)/)
  assert.match(prerender, /catalogSitemapEntries\.filter\(entry => corePaths\.has\(entry\.path\) \|\| renderedPaths\.has\(entry\.path\)\)/)

  const pkg = JSON.parse(read('package.json'))
  assert.match(pkg.scripts.build, /verify-seo-build\.mjs/)
  assert.match(pkg.scripts['build:spa'], /^tsc -b && vite build$/)
})
