import { staticPages } from './static-pages.mjs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import fs from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createGzip, gzipSync } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { renderDocument, normalizeCoachProfile, getRoutePolicy, SITE_URL } from '../dist-server/entry-server.js'
import { createPublicApi } from './public-api.mjs'
import { createSitemap } from './sitemap.mjs'
import { buildRobotsTxt } from '../scripts/seo-sitemap.mjs'
import { withPublicAssets } from './public-assets.mjs'

const ROOT = fileURLToPath(new URL('../dist/', import.meta.url))
const shell = await fs.readFile(path.join(ROOT, 'index.html'), 'utf8')
const manifest = JSON.parse(await fs.readFile(path.join(ROOT, '.vite/manifest.json'), 'utf8'))
const staticHtml = new Map()
for (const [pathname, filename] of staticPages) {
  staticHtml.set(pathname, await fs.readFile(new URL('../dist-server/static/' + filename, import.meta.url), 'utf8'))
}
const apiBase = process.env.SSR_API_BASE_URL || 'http://gateway:8080'
const gateway = new URL(process.env.GATEWAY_URL || 'http://gateway:8080')
const api = createPublicApi(apiBase, normalizeCoachProfile)
const sitemap = createSitemap(api, SITE_URL, Number(process.env.SITEMAP_TTL_MS ?? 60_000))
const types = { '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.ico':'image/x-icon', '.woff':'font/woff', '.woff2':'font/woff2', '.webmanifest':'application/manifest+json', '.json':'application/json', '.txt':'text/plain', '.xml':'application/xml', '.avif':'image/avif' }
const compressible = type => /^(text\/|application\/(?:json|xml|manifest)|image\/svg)/.test(type)
const acceptsGzip = req => /(?:^|,)\s*gzip\s*(?:;q=(?!0(?:\.0*)?(?:,|$))[^,]+)?(?:,|$)/i.test(req.headers['accept-encoding'] || '')
const baseHeaders = { 'X-Content-Type-Options': 'nosniff' }
function send(req, res, status, body, type = 'text/html; charset=utf-8', cache = 'no-store', extra = {}) {
  const raw = Buffer.from(body)
  const gzip = raw.length >= 1024 && compressible(type) && acceptsGzip(req)
  const content = gzip ? gzipSync(raw) : raw
  res.writeHead(status, { ...baseHeaders, 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': content.length,
    ...(compressible(type) ? { Vary: 'Accept-Encoding' } : {}), ...(gzip ? { 'Content-Encoding': 'gzip' } : {}), ...extra })
  res.end(req.method === 'HEAD' ? undefined : content)
}
function redirect(res, location) { res.writeHead(301, { ...baseHeaders, Location: location, 'Cache-Control':'no-cache' }); res.end() }
const hop = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade'])
function filtered(headers) {
  const dynamic = new Set(String(headers.connection || '').toLowerCase().split(',').map(s => s.trim()))
  return Object.fromEntries(Object.entries(headers).filter(([key]) => !hop.has(key.toLowerCase()) && !dynamic.has(key.toLowerCase())))
}
// Preserve the existing /api/ gateway contract, including streamed uploads/downloads.
function proxyApi(req, res) {
  const transport = gateway.protocol === 'https:' ? https : http
  const headers = filtered(req.headers)
  headers.host = req.headers.host || gateway.host
  headers['x-forwarded-for'] = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ')
  headers['x-real-ip'] = req.socket.remoteAddress || ''
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'http'
  const upstream = transport.request({ protocol:gateway.protocol, hostname:gateway.hostname, port:gateway.port, path:req.url, method:req.method, headers }, response => {
    res.writeHead(response.statusCode || 502, filtered(response.headers))
    response.pipe(res)
    response.on('error', () => res.destroy())
  })
  upstream.on('error', () => { if (!res.headersSent) send(req,res,502,'Gateway unavailable','text/plain; charset=utf-8'); else res.destroy() })
  req.on('aborted', () => upstream.destroy())
  res.on('close', () => { if (!res.writableEnded) upstream.destroy() })
  req.pipe(upstream)
}
function cleanPublicPath(pathname) {
  let value = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/'
  if (value === '/index.html') return '/'
  if (value.endsWith('.html') && staticPages.has(value.slice(0, -5))) return value.slice(0, -5)
  if (/^\/coaches(?:\/apply|\/\d+(?:\/plans\/\d+)?)?\.html$/.test(value)) value = value.slice(0,-5)
  const match = /^\/coaches\/(\d+)(?:\/plans\/(\d+))?$/.exec(value)
  if (match) {
    if (![match[1], ...(match[2] ? [match[2]] : [])].every(id => Number.isSafeInteger(Number(id)) && Number(id) > 0)) return null
    return `/coaches/${Number(match[1])}${match[2] ? `/plans/${Number(match[2])}` : ''}`
  }
  return staticPages.has(value) || value === '/coaches' ? value : null
}
async function staticFile(req, res, pathname) {
  let decoded
  try { decoded = decodeURIComponent(pathname) } catch { return false }
  if (decoded.includes('\\') || decoded.includes('\0') || /(?:^|\/)\./.test(decoded)) return false
  const file = path.resolve(ROOT, '.' + decoded)
  if (!file.startsWith(path.resolve(ROOT) + path.sep) || path.extname(file) === '.html') return false
  let stat
  try { stat = await fs.stat(file) } catch { return false }
  if (!stat.isFile()) return false
  const type = types[path.extname(file).toLowerCase()] || 'application/octet-stream'
  const cache = pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : pathname.startsWith('/images/') || pathname.startsWith('/fonts/') ? 'public, max-age=604800' : 'public, max-age=3600'
  const gzip = stat.size >= 1024 && compressible(type) && acceptsGzip(req)
  res.writeHead(200, { ...baseHeaders, 'Content-Type': type, 'Cache-Control': cache,
    ...(compressible(type) ? { Vary:'Accept-Encoding' } : {}), ...(gzip ? { 'Content-Encoding':'gzip' } : { 'Content-Length':stat.size }) })
  if (req.method === 'HEAD') res.end()
  else if (gzip) await pipeline(createReadStream(file), createGzip(), res)
  else await pipeline(createReadStream(file), res)
  return true
}
const missing = 'Page not found.'
const unavailable = 'Public information is temporarily unavailable.'
async function publicPage(req,res,url,canonical) {
  const data = { path: canonical, status: 200 }
  if (staticHtml.has(canonical)) return send(req,res,200,staticHtml.get(canonical),'text/html; charset=utf-8','no-cache')
  let location = canonical
  try {
    if (canonical === '/coaches') {
      const raw = url.searchParams.get('page')
      if (raw !== null && (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw)))) throw Object.assign(new Error(missing), { status: 404 })
      const number = Number(raw || 1)
      if (raw === '1') { url.searchParams.delete('page'); return redirect(res, canonical + url.search) }
      if (number > 1) location += `?page=${number}`
      data.path = location
      data.directory = await api.directory(number - 1)
    } else {
      const [,id,plan] = /^\/coaches\/(\d+)(?:\/plans\/(\d+))?$/.exec(canonical)
      if (plan) [data.coach, data.plan] = await Promise.all([api.coach(id), api.plan(id,plan)])
      else data.coach = await api.coach(id)
    }
  } catch (error) {
    data.status = error.status === 404 ? 404 : 503
    data.error = data.status === 404 ? missing : unavailable
    if (data.status === 503) console.warn('[ssr]', canonical, error.message)
  }
  send(req,res,data.status,await renderDocument(withPublicAssets(shell, location, manifest), location, data), 'text/html; charset=utf-8','no-store',data.status === 503 ? { 'Retry-After':'60' } : {})
}
const server = http.createServer(async (req,res) => {
  try {
    if (!req.url?.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) return send(req,res,400,'Bad request','text/plain')
    const url = new URL(req.url,'http://localhost')
    if (url.pathname.startsWith('/api/')) return proxyApi(req,res)
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(req,res,405,'Method not allowed','text/plain','no-store',{ Allow:'GET, HEAD' })
    if (url.pathname === '/robots.txt') return send(req,res,200,buildRobotsTxt(SITE_URL),'text/plain; charset=utf-8','public, max-age=3600')
    const sitemapMatch = /^\/sitemap(?:-(\d+))?\.xml$/.exec(url.pathname)
    if (sitemapMatch) {
      try {
        const xml = await sitemap(sitemapMatch[1] ? Number(sitemapMatch[1]) : null)
        return send(req,res,xml ? 200 : 404,xml || 'Not found',xml ? 'application/xml; charset=utf-8' : 'text/plain','no-cache')
      } catch (error) { console.warn('[sitemap]',error.message); return send(req,res,503,'Sitemap temporarily unavailable','text/plain','no-store',{ 'Retry-After':'60' }) }
    }
    const canonical = cleanPublicPath(url.pathname)
    if (canonical) {
      if (canonical !== url.pathname) return redirect(res,canonical + url.search)
      return await publicPage(req,res,url,canonical)
    }
    if (await staticFile(req,res,url.pathname)) return
    if (/^\/(assets|fonts|images)\//.test(url.pathname)) return send(req,res,404,'Not found','text/plain; charset=utf-8','no-store',{'X-Robots-Tag':'noindex'})
    const policy = getRoutePolicy(url.pathname)
    if (policy.kind === 'auth' || policy.kind === 'private') return send(req,res,200,shell,'text/html; charset=utf-8','no-store',{'X-Robots-Tag':'noindex'})
    // Unknown URLs and malformed coach IDs receive an actual HTTP 404.
    const location = url.pathname
    return send(req,res,404,await renderDocument(withPublicAssets(shell, location, manifest),location,{path:location,status:404}), 'text/html; charset=utf-8','no-store',{'X-Robots-Tag':'noindex'})
  } catch (error) {
    console.error('[server]',error.message)
    if (!res.headersSent) send(req,res,503,'Service temporarily unavailable','text/plain; charset=utf-8','no-store',{ 'Retry-After':'60' })
    else res.destroy()
  }
})
const port = Number(process.env.PORT || 8080)
server.listen(port,'0.0.0.0',()=>console.log(`[vigo] Frontend listening on ${server.address().port}`))
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>process.exit(0)))
