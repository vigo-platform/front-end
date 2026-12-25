import assert from 'node:assert/strict'
import { createServer } from 'vite'
import i18next from 'i18next'

// Load the complete production resource bundle through the app's Vite SSR module graph.
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
let productionI18n
try {
  ({ default: productionI18n } = await server.ssrLoadModule('/src/i18n.ts'))
} finally {
  await server.close()
}

const languages = ['en', 'fa']
const instance = i18next.createInstance()
await instance.init({
  lng: 'en',
  fallbackLng: false,
  resources: Object.fromEntries(languages.map(language => {
    const translation = productionI18n.getResourceBundle(language, 'translation')
    return [language, {
      translation: translation
    }]
  })),
  interpolation: { escapeValue: false }
})

export function landingTranslation(language, key, options) {
  assert.ok(instance.exists(key, { lng: language }), language + ': ' + key)
  const value = instance.t(key, { ...options, lng: language })
  assert.ok(typeof value === 'string' && value.trim(), language + ': ' + key)
  return value
}
