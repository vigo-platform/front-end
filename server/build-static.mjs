import { staticPages } from './static-pages.mjs'
import fs from 'node:fs/promises'
import { renderDocument } from '../dist-server/entry-server.js'
import { withPublicAssets } from './public-assets.mjs'

const template = await fs.readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
const manifest = JSON.parse(await fs.readFile(new URL('../dist/.vite/manifest.json', import.meta.url), 'utf8'))
const dir = new URL('../dist-server/static/', import.meta.url)
await fs.mkdir(dir, { recursive: true })
for (const [path, name] of staticPages) {
  const html = await renderDocument(withPublicAssets(template, path, manifest), path, { path, status: 200 })
  if (!/<h1\b/.test(html) || !html.includes('rel="canonical"') || !html.includes('id="vigo-public-data"')) throw new Error(`Invalid static output: ${path}`)
  await fs.writeFile(new URL(name, dir), html)
}
console.log('[seo] Static public pages rendered without Backend or Chromium.')
