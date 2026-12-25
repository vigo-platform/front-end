import assert from 'node:assert/strict'
import { createServer } from 'vite'
import i18next from 'i18next'

// Load the production landing resource through the same module graph as the app.
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
let landingResources
try {
  ({ landingResources } = await server.ssrLoadModule('/src/locales/landing.ts'))
} finally {
  await server.close()
}

const languages = ['en', 'fa']
const instance = i18next.createInstance()
await instance.init({
  lng: 'en',
  fallbackLng: false,
  resources: Object.fromEntries(languages.map(language => {
    const translation = landingResources[language]
    return [language, {
      translation: Object.fromEntries(['landing', 'language', 'navigation', 'common', 'ui'].map(namespace => [namespace, translation[namespace] ?? {}]))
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
