import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './i18n'
import './index.css'
import App from './App.tsx'
import type { PublicPageData } from './shared/ssr/public-data'

const container = document.getElementById('root')!
const payload = document.getElementById('vigo-public-data')
let publicData: PublicPageData | null = null
if (payload?.textContent) {
  try { publicData = JSON.parse(payload.textContent) as PublicPageData } catch { /* Fall back to CSR for invalid payload. */ }
}
const app = <StrictMode><App publicData={publicData} /></StrictMode>
if (publicData) hydrateRoot(container, app)
else createRoot(container).render(app)
