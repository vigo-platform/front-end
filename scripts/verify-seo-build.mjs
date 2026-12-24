import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config({ quiet: true })

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const SITE_URL = (process.env.VITE_SITE_URL || 'https://vigoapp.ir').replace(/\/+$/, '')

function fail(message) {
  throw new Error(`[seo-verify] ${message}`)
}

function readDist(rel) {
  const filePath = path.join(DIST, rel)
  if (!fs.existsSync(filePath)) fail(`Missing dist/${rel}`)
  return fs.readFileSync(filePath, 'utf8')
}

function attr(tag, name) {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)
  return match ? match[1] : null
}

function metaContent(html, key) {
  const tag = html.match(new RegExp(`<meta\\b[^>]*(?:name|property)="${key.replace(':', '\\:')}"[^>]*>`, 'i'))?.[0]
    ?? html.match(new RegExp(`<meta\\b[^>]*content="[^"]*"[^>]*(?:name|property)="${key}"[^>]*>`, 'i'))?.[0]
  return tag ? attr(tag, 'content') : null
}

function canonicalHref(html) {
  const tag = html.match(/<link\b[^>]*rel="canonical"[^>]*>/i)?.[0]
    ?? html.match(/<link\b[^>]*rel="canonical"[^>]*>/i)?.[0]
  return tag ? attr(tag, 'href') : null
}

function countH1(html) {
  return (html.match(/<h1\b/gi) || []).length
}

function assertJsonLd(html, label) {
  const scripts = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
  for (const match of scripts) {
    let data
    try {
      data = JSON.parse(match[1])
    } catch {
      fail(`${label} has invalid JSON-LD syntax`)
    }
    const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data]
    if (!nodes.length || nodes.some(node => !node || typeof node !== 'object' || !(node['@type']))) {
      fail(`${label} JSON-LD nodes are missing @type`)
    }
  }
}

function assertNoPrivateSitemapUrl(pathname) {
  const blockedExact = new Set(['/dashboard', '/profile', '/athlete', '/coach', '/admin', '/workouts', '/login', '/register', '/forgot-password'])
  if (blockedExact.has(pathname)) fail(`Private/auth URL in sitemap: ${pathname}`)
  if (/^\/(dashboard|profile|athlete|coach|admin|workouts|_preview)(\/|$)/.test(pathname)) {
    fail(`Private workspace URL in sitemap: ${pathname}`)
  }
}

function assertSnapshot(html, expectedPath, label) {
  if (!html.includes(`lang="fa"`) || !html.includes(`dir="rtl"`)) fail(`${label} missing fa/rtl html attributes`)
  if (countH1(html) !== 1) fail(`${label} must contain exactly one H1, found ${countH1(html)}`)
  if (canonicalHref(html) !== expectedPath) fail(`${label} canonical mismatch: ${canonicalHref(html)} != ${expectedPath}`)
  const robots = metaContent(html, 'robots') || ''
  if (!robots.includes('index') || robots.includes('noindex')) fail(`${label} robots is not indexable: ${robots}`)
  const description = metaContent(html, 'description')
  if (!description || description.length < 40) fail(`${label} meta description missing or too short`)
  const ogImage = metaContent(html, 'og:image')
  if (!ogImage?.startsWith('https://')) fail(`${label} og:image must be absolute, got ${ogImage}`)
  const ogUrl = metaContent(html, 'og:url')
  if (ogUrl !== expectedPath) fail(`${label} og:url mismatch: ${ogUrl} != ${expectedPath}`)
  const images = html.match(/<img\b[^>]*>/gi) || []
  for (const image of images) {
    if (attr(image, 'alt') === null) fail(`${label} has an <img> without alt attribute`)
  }
  assertJsonLd(html, label)
}

const decodeXml = value => value
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')

const indexHtml = readDist('index.html')
assertSnapshot(indexHtml, `${SITE_URL}/`, 'dist/index.html')

const robots = readDist('robots.txt')
if (!robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`)) fail('robots.txt has wrong Sitemap URL')
if (!robots.includes('Disallow: /coach/') || /\nDisallow: \/coach\n/.test(robots)) fail('robots.txt /coach rules would block or expose wrong routes')
if (/Disallow:\s*\/coaches/.test(robots)) fail('robots.txt disallows public /coaches routes')

const sitemap = readDist('sitemap.xml')
if (!sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) fail('sitemap.xml missing XML declaration')
const locs = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map(m => decodeXml(m[1].trim()))
if (!locs.length) fail('sitemap.xml is empty')
if (new Set(locs).size !== locs.length) fail('sitemap.xml contains duplicate URLs')

for (const loc of locs) {
  if (!loc.startsWith(`${SITE_URL}/`)) fail(`Non-canonical sitemap URL: ${loc}`)
  if (loc.includes('?') || loc.includes('#')) fail(`Sitemap URL contains query/hash: ${loc}`)
  const pathname = new URL(loc).pathname
  assertNoPrivateSitemapUrl(pathname)
}

const hasFullPrerender = fs.existsSync(path.join(DIST, '404.html')) && fs.existsSync(path.join(DIST, 'app-shell.html'))
if (hasFullPrerender) {
  for (const loc of locs) {
    const pathname = new URL(loc).pathname
    const relFile = pathname === '/' ? 'index.html' : `${pathname.replace(/^\/+/, '')}.html`
    const snapshotPath = path.join(DIST, relFile)
    if (!fs.existsSync(snapshotPath)) fail(`Sitemap URL ${pathname} has no HTML snapshot (${relFile})`)
    assertSnapshot(fs.readFileSync(snapshotPath, 'utf8'), loc, relFile)
  }

  const notFoundHtml = readDist('404.html')
  if (!(metaContent(notFoundHtml, 'robots') || '').includes('noindex')) fail('404.html must be noindex')
  if (canonicalHref(notFoundHtml)) fail('404.html must not declare a canonical URL')
  if (countH1(notFoundHtml) !== 1 || !notFoundHtml.includes('data-page="not-found"')) fail('404.html missing H1 or NotFound content')

  const shell = readDist('app-shell.html')
  if (!(metaContent(shell, 'robots') || '').includes('noindex')) fail('app-shell.html must be noindex')
  if (canonicalHref(shell) || metaContent(shell, 'og:image')) fail('app-shell.html must not carry homepage canonical/OG tags')
  if (!/<div id="root"><\/div>/.test(shell)) fail('app-shell.html root must be empty before client mount')
  if (/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/i.test(shell)) fail('app-shell.html must not preload the homepage hero image')
}

for (const asset of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest', 'images/og/vigo-og.jpg']) {
  const filePath = path.join(DIST, asset)
  if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) fail(`Missing brand asset dist/${asset}`)
  if (asset.endsWith('.webmanifest')) JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

console.log(`[seo-verify] Verified ${locs.length} sitemap URLs, JSON-LD, canonical/robots tags and brand assets.`)
