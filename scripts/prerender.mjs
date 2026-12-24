import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import {
  buildRobotsTxt,
  buildSitemapXml,
  fetchPublicCatalog,
  sitemapEntriesFromCatalog,
} from './seo-sitemap.mjs'

dotenv.config({ quiet: true })

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const SITE_URL = (process.env.VITE_SITE_URL || 'https://vigoapp.ir').replace(/\/+$/, '')
const API_BASE = (process.env.PRERENDER_API_BASE_URL || process.env.VITE_API_BASE_URL || 'https://api.vigoapp.ir').replace(/\/+$/, '')
const REQUIRED = process.env.PRERENDER_REQUIRED === '1'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function writePublicSeoFiles() {
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemapXml(lastSitemapEntries, SITE_URL), 'utf8')
  fs.writeFileSync(path.join(DIST, 'robots.txt'), buildRobotsTxt(SITE_URL), 'utf8')
  console.log(`[prerender] Wrote sitemap.xml (${lastSitemapEntries.length} URLs) and robots.txt for ${SITE_URL}`)
}

let lastSitemapEntries = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/coaches', changefreq: 'daily', priority: '0.9' },
  { path: '/coaches/apply', changefreq: 'monthly', priority: '0.7' },
]

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
  ].filter(Boolean)

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  for (const name of ['chromium-browser', 'chromium', 'google-chrome', 'google-chrome-stable']) {
    const found = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' })
    const first = found.stdout?.split(/\r?\n/)[0]?.trim()
    if (found.status === 0 && first && fs.existsSync(first)) return first
  }
  return null
}

function startStaticServer(shellHtml) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      if (url.pathname.startsWith('/api/')) {
        const upstream = await fetch(`${API_BASE}${url.pathname}${url.search}`, {
          method: req.method,
          headers: { Accept: req.headers.accept || 'application/json' },
        })
        const body = Buffer.from(await upstream.arrayBuffer())
        res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json' })
        res.end(body)
        return
      }

      let pathname
      try {
        pathname = decodeURIComponent(url.pathname)
      } catch {
        res.writeHead(400)
        res.end('Bad request')
        return
      }
      const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '')
      let filePath = path.join(DIST, safePath)
      if (!filePath.startsWith(DIST)) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html')
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] })
        res.end(shellHtml)
        return
      }
      const ext = path.extname(filePath).toLowerCase()
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
      fs.createReadStream(filePath).pipe(res)
    } catch (error) {
      res.writeHead(502, { 'Content-Type': 'text/plain' })
      res.end(String(error))
    }
  })
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port })
    })
  })
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.nextId = 0
    this.pending = new Map()
    this.listeners = new Map()
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(), { once: true })
      this.ws.addEventListener('error', reject, { once: true })
    })
    this.ws.addEventListener('message', event => {
      const raw = typeof event.data === 'string' ? event.data : String(event.data)
      const message = JSON.parse(raw)
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id)
        this.pending.delete(message.id)
        if (message.error) reject(new Error(`${message.error.message || 'CDP error'}`))
        else resolve(message.result)
      } else if (message.method && this.listeners.has(message.method)) {
        for (const handler of this.listeners.get(message.method)) {
          handler(message.params, message.sessionId)
        }
      }
    })
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set())
    this.listeners.get(method).add(handler)
  }

  async send(method, params = {}, sessionId) {
    await this.ready
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }))
    })
  }

  close() {
    try { this.ws.close() } catch { /* ignore */ }
  }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function readinessExpression(kind) {
  switch (kind) {
    case 'home':
      return `Boolean(document.querySelector('.hero-heading') && document.querySelectorAll('.coach-feature-card').length >= 6)`
    case 'directory':
      return `Boolean(!document.querySelector('.coach-grid[aria-busy="true"]') && !document.querySelector('.api-state.error') && (document.querySelector('.coach-card') || document.querySelector('.api-state:not(.error)')))`
    case 'coach':
      return `Boolean(document.querySelector('.profile-hero h1'))`
    case 'plan':
      return `Boolean(document.querySelector('.coach-plan-banner h1'))`
    case 'apply':
      return `Boolean(document.querySelector('.coach-application h1'))`
    default:
      return `Boolean(document.querySelector('[data-page="not-found"] h1'))`
  }
}

function cleanSnapshotHtml(rawHtml, localOrigin) {
  // DOM serialization resolves URLs assigned through JavaScript properties to the
  // temporary local prerender origin. Convert them back to root-relative URLs and
  // strip React Router's live-navigation marker so snapshots are deployable anywhere.
  const escapedOrigin = localOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const cleaned = rawHtml
    .replace(new RegExp(escapedOrigin, 'g'), '')
    .replace(/\sdata-discover="true"/g, '')
  return `<!doctype html>\n${cleaned}\n`
}

function createAppShellHtml(originalHtml) {
  // Keep a neutral SPA shell for auth/private routes that are not prerendered.
  // It must not carry the homepage canonical/title/JSON-LD, otherwise a private
  // URL would initially look like the indexable homepage before React boots.
  let html = originalHtml
  html = html.replace(/\s*<title>[\s\S]*?<\/title>/gi, '')
  html = html.replace(/\s*<meta\s+name="description"[^>]*>/gi, '')
  html = html.replace(/\s*<meta\s+name="robots"[^>]*>/gi, '')
  html = html.replace(/\s*<link\s+rel="canonical"[^>]*>/gi, '')
  html = html.replace(/\s*<meta\s+property="og:[^"]*"[^>]*>/gi, '')
  html = html.replace(/\s*<meta\s+name="twitter:[^"]*"[^>]*>/gi, '')
  html = html.replace(/\s*<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
  html = html.replace(/\s*<link\s+rel="preload"\s+as="image"[^>]*>/gi, '')
  const shellHead = [
    '    <meta name="robots" content="noindex,nofollow" />',
    '    <title>ویگو | Vigo</title>',
  ].join('\n')
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${shellHead}\n  </head>`)
  }
  return html
}

async function renderRoute(client, sessionId, localOrigin, route) {
  const { kind, urlPath } = route
  await client.send('Page.navigate', { url: `${localOrigin}${urlPath}` }, sessionId)
  const deadline = Date.now() + 20000
  const expression = readinessExpression(kind)
  let ready = false

  while (Date.now() < deadline) {
    await sleep(200)
    try {
      const result = await client.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
      }, sessionId)
      if (result?.result?.value === true) {
        ready = true
        break
      }
    } catch {
      // Navigation in progress — keep polling until deadline.
    }
  }

  if (!ready) throw new Error(`Timed out waiting for content on ${urlPath}`)

  // Allow fonts and entrance motion to settle and metadata effects to commit.
  await sleep(1400)

  const result = await client.send('Runtime.evaluate', {
    expression: `(() => ({
      html: document.documentElement.outerHTML,
      title: document.title,
      robots: document.querySelector('meta[name="robots"]')?.content || '',
      canonical: document.querySelector('link[rel="canonical"]')?.href || '',
      pathname: window.location.pathname,
      h1Count: document.querySelectorAll('h1').length,
      lang: document.documentElement.lang,
    }))()`,
    returnByValue: true,
  }, sessionId)

  return result.result.value
}

function outputPathsFor(urlPath) {
  if (urlPath === '/') return [path.join(DIST, 'index.html')]
  const clean = urlPath.replace(/^\/+|\/+$/g, '')
  // `.html` sibling lets nginx serve clean URLs directly via try_files without
  // a directory-index redirect or duplicate `/foo/index.html` files on disk.
  return [path.join(DIST, `${clean}.html`)]
}

function validateIndexableSnapshot(snapshot, urlPath) {
  const expectedCanonical = `${SITE_URL}${urlPath === '/' ? '/' : urlPath}`
  if (snapshot.pathname !== urlPath) {
    throw new Error(`Expected pathname ${urlPath}, got ${snapshot.pathname}`)
  }
  if (snapshot.h1Count !== 1) {
    throw new Error(`Expected exactly one H1, got ${snapshot.h1Count}`)
  }
  if (!snapshot.robots.includes('index') || snapshot.robots.includes('noindex')) {
    throw new Error(`Unexpected robots directive "${snapshot.robots}"`)
  }
  if (snapshot.canonical !== expectedCanonical) {
    throw new Error(`Expected canonical ${expectedCanonical}, got ${snapshot.canonical}`)
  }
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html not found. Run `vite build` before prerendering.')
  }
  const originalShellHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
  const appShellHtml = createAppShellHtml(originalShellHtml)
  fs.writeFileSync(path.join(DIST, 'app-shell.html'), appShellHtml, 'utf8')

  const catalog = await fetchPublicCatalog(API_BASE)
  const catalogSitemapEntries = sitemapEntriesFromCatalog(catalog.coaches, catalog.plansByCoach)
  lastSitemapEntries = catalogSitemapEntries
  writePublicSeoFiles()
  if (!catalog.ok && REQUIRED) {
    throw new Error('Public catalog API is unavailable; refusing a production build with an incomplete sitemap.')
  }

  if (process.env.SKIP_PRERENDER === '1' || process.env.PRERENDER === '0') {
    console.log('[prerender] Skipped because SKIP_PRERENDER=1.')
    return
  }

  const chromePath = findChrome()
  if (!chromePath) {
    const message = '[prerender] Chrome/Chromium binary not found. Set CHROME_PATH to enable HTML snapshots.'
    if (REQUIRED) throw new Error(message)
    console.warn(message)
    return
  }

  const { server, port } = await startStaticServer(appShellHtml)
  const localOrigin = `http://127.0.0.1:${port}`
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vigo-prerender-'))
  const chromeArgs = [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--hide-scrollbars',
    '--mute-audio',
    '--disable-background-networking',
    '--disable-extensions',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    '--window-size=1440,900',
    'about:blank',
  ]

  const chrome = spawn(chromePath, chromeArgs, { stdio: ['ignore', 'pipe', 'pipe'] })
  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = ''
    const timer = setTimeout(() => reject(new Error(`Chrome DevTools endpoint timeout.\n${stderr}`)), 25000)
    chrome.stderr.on('data', chunk => {
      stderr += chunk.toString()
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (match) {
        clearTimeout(timer)
        resolve(match[1])
      }
    })
    chrome.on('exit', code => {
      clearTimeout(timer)
      reject(new Error(`Chrome exited early with code ${code}.\n${stderr}`))
    })
  }).catch(async error => {
    chrome.kill('SIGKILL')
    server.close()
    throw error
  })

  const client = new CdpClient(wsUrl)
  const routes = [
    { kind: 'home', urlPath: '/' },
    { kind: 'directory', urlPath: '/coaches' },
    { kind: 'apply', urlPath: '/coaches/apply' },
    ...catalog.coaches
      .map(coach => Number(coach.coachId ?? coach.coach_id))
      .filter(id => Number.isInteger(id) && id > 0)
      .map(id => ({ kind: 'coach', urlPath: `/coaches/${id}` })),
    ...catalog.coaches.flatMap(coach => {
      const coachId = Number(coach.coachId ?? coach.coach_id)
      if (!Number.isInteger(coachId) || coachId <= 0) return []
      return (catalog.plansByCoach.get(coachId) ?? [])
        .map(plan => Number(plan.id))
        .filter(planId => Number.isInteger(planId) && planId > 0)
        .map(planId => ({ kind: 'plan', urlPath: `/coaches/${coachId}/plans/${planId}` }))
    }),
  ]

  let written = 0
  const renderedPaths = new Set()
  const failures = []

  const apiOrigin = new URL(API_BASE).origin

  async function setupApiInterception(client, sessionId) {
    await client.send('Fetch.enable', { patterns: [{ urlPattern: `${apiOrigin}/*` }] }, sessionId)
  }

  client.on('Fetch.requestPaused', (params, sessionId) => {
    void (async () => {
      try {
        const upstream = await fetch(params.request.url, {
          method: params.request.method === 'OPTIONS' ? 'GET' : params.request.method,
          headers: { Accept: 'application/json' },
          body: params.request.method !== 'GET' && params.request.postData ? params.request.postData : undefined,
        })
        const body = Buffer.from(await upstream.arrayBuffer()).toString('base64')
        const contentType = upstream.headers.get('content-type') || 'application/json'
        await client.send('Fetch.fulfillRequest', {
          requestId: params.requestId,
          responseCode: upstream.status,
          responseHeaders: [
            { name: 'Content-Type', value: contentType },
            { name: 'Access-Control-Allow-Origin', value: '*' },
          ],
          body,
        }, sessionId)
      } catch {
        await client.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'Failed' }, sessionId).catch(() => {})
      }
    })()
  })

  try {
    await client.ready
    const concurrency = 4
    const queue = [...routes]
    const tabSessions = []

    async function worker() {
      const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true })
      tabSessions.push(targetId)
      await client.send('Page.enable', {}, sessionId)
      await client.send('Runtime.enable', {}, sessionId)
      await setupApiInterception(client, sessionId)
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 1440, height: 900, deviceScaleFactor: 1, mobile: false,
      }, sessionId)

      while (queue.length) {
        const route = queue.shift()
        try {
          const snapshot = await renderRoute(client, sessionId, localOrigin, route)
          validateIndexableSnapshot(snapshot, route.urlPath)
          const snapshotHtml = cleanSnapshotHtml(snapshot.html, localOrigin)
          for (const outPath of outputPathsFor(route.urlPath)) {
            fs.mkdirSync(path.dirname(outPath), { recursive: true })
            fs.writeFileSync(outPath, snapshotHtml, 'utf8')
          }
          written += 1
          renderedPaths.add(route.urlPath)
          console.log(`[prerender] ${route.urlPath} → h1=${snapshot.h1Count}, title="${snapshot.title.slice(0, 60)}"`)
        } catch (error) {
          failures.push({ kind: route.kind, message: `${route.urlPath}: ${error.message}` })
          console.warn(`[prerender] Failed ${route.urlPath}: ${error.message}`)
        }
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()))
    for (const targetId of tabSessions) {
      await client.send('Target.closeTarget', { targetId }).catch(() => {})
    }

    // Snapshot the real NotFound page for nginx `error_page 404 /404.html`.
    try {
      const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true })
      await client.send('Page.enable', {}, sessionId)
      await client.send('Runtime.enable', {}, sessionId)
      const notFound = await renderRoute(client, sessionId, localOrigin, { kind: 'not-found', urlPath: '/__vigo_missing_page__' })
      if (notFound.h1Count !== 1 || !notFound.robots.includes('noindex') || notFound.canonical) {
        throw new Error(`Invalid 404 snapshot metadata (h1=${notFound.h1Count}, robots=${notFound.robots}, canonical=${notFound.canonical})`)
      }
      fs.writeFileSync(path.join(DIST, '404.html'), cleanSnapshotHtml(notFound.html, localOrigin), 'utf8')
      await client.send('Target.closeTarget', { targetId }).catch(() => {})
      console.log('[prerender] Wrote dist/404.html and dist/app-shell.html')
    } catch (error) {
      failures.push({ kind: 'not-found', message: `404.html: ${error.message}` })
      console.warn(`[prerender] Could not write 404.html: ${error.message}`)
    }

    // Only advertise URLs that have a verified static HTML snapshot. Newly added
    // coach/plan URLs remain reachable through the SPA fallback until next build.
    const corePaths = new Set(['/', '/coaches', '/coaches/apply'])
    lastSitemapEntries = catalogSitemapEntries.filter(entry => corePaths.has(entry.path) || renderedPaths.has(entry.path))
    writePublicSeoFiles()
  } finally {
    client.close()
    if (process.platform === 'win32' && chrome.pid) {
      spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      chrome.kill('SIGKILL')
    }
    server.close()
    try { fs.rmSync(profileDir, { recursive: true, force: true }) } catch { /* best effort */ }
  }

  console.log(`[prerender] Completed ${written}/${routes.length} HTML snapshots.`)
  const criticalFailures = failures.filter(item => item.kind !== 'coach' && item.kind !== 'plan')
  const dynamicFailureCount = failures.length - criticalFailures.length
  if (dynamicFailureCount && REQUIRED) {
    console.warn(`[prerender] ${dynamicFailureCount} dynamic profile/plan snapshot(s) skipped; nginx will serve their SPA fallback and they are omitted from sitemap.xml.`)
  }
  if (criticalFailures.length && REQUIRED) {
    throw new Error(`Prerender failed for core routes:\n${criticalFailures.map(item => item.message).join('\n')}`)
  }
}

main().catch(error => {
  console.error(`[prerender] ${error.stack || error.message}`)
  process.exit(1)
})
