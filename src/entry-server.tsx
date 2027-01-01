/* eslint-disable react-refresh/only-export-components -- Server-only entry exports the rendering and API helpers, not hot-reloaded components. */
import { renderToString } from 'react-dom/server'
import App from './App'
import { renderSeoHead, type WriteSeoOptions } from './shared/seo/head'
import { SeoCaptureContext } from './shared/seo/seo-capture'
import type { PublicPageData } from './shared/ssr/public-data'
import i18n from './i18n'
import { preloadPublicRoute } from './app/public-routes'

export { normalizeCoachProfile } from './features/coaches/services/coach.service'
export { SITE_URL, getRoutePolicy } from './shared/seo/site'

export async function renderDocument(template: string, location: string, data: PublicPageData) {
  // The canonical public version is Persian; no request-specific i18n mutations on the server.
  if (!i18n.isInitialized) throw new Error('Public translations not initialized')
  await preloadPublicRoute(location)
  let seo: (WriteSeoOptions & { locale: string }) | undefined
  const body = renderToString(
    <SeoCaptureContext.Provider value={props => { seo = props }}>
      <App serverLocation={location} publicData={data} />
    </SeoCaptureContext.Provider>,
  )
  if (!seo || body.includes('Switched to client rendering because the server rendering aborted')) throw new Error('Public route failed to render')
  const head = renderSeoHead(seo)
  const payload = JSON.stringify(data).replace(/</g, '\\u003c')
  if (!template.includes('<div id="root"></div>')) throw new Error('Missing client HTML root')
  return template
    .replace(/<meta\s+name="robots"[^>]*>/i, '')
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace('</head>', () => `${head}\n</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div><script type="application/json" id="vigo-public-data">${payload}</script>`)
}
