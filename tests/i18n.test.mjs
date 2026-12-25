import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
let i18n
try {
  ({ default: i18n } = await server.ssrLoadModule('/src/i18n.ts'))
} finally {
  await server.close()
}

const locales = ['en', 'fa']

function flatten(value, prefix = '', result = {}) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof child === 'string') result[path] = child
    else if (child && typeof child === 'object') flatten(child, path, result)
  }
  return result
}

function placeholders(value) {
  return [...value.matchAll(/{{-?\s*([^},\s]+)[^}]*}}/g)]
    .map(match => match[1]).sort()
}

test('English and Persian resources have identical keys and interpolation variables', () => {
  const en = flatten(i18n.getResourceBundle('en', 'translation'))
  const fa = flatten(i18n.getResourceBundle('fa', 'translation'))
  const enKeys = Object.keys(en).sort()
  const faKeys = Object.keys(fa).sort()
  assert.deepEqual(faKeys.filter(key => !enKeys.includes(key)), [], 'Persian-only keys')
  assert.deepEqual(enKeys.filter(key => !faKeys.includes(key)), [], 'English-only keys')
  const mismatches = enKeys.filter(key =>
    JSON.stringify(placeholders(en[key])) !== JSON.stringify(placeholders(fa[key]))
  )
  assert.deepEqual(mismatches, [], 'Interpolation variables differ')
  const empty = locales.flatMap(locale =>
    Object.entries(locale === 'en' ? en : fa)
      .filter(([, value]) => !value.trim())
      .map(([key]) => `${locale}: ${key}`)
  )
  assert.deepEqual(empty, [], 'Empty translations')
})

test('language switching changes resolved locale and translated output', async () => {
  const original = i18n.language
  try {
    await i18n.changeLanguage('en')
    const english = i18n.t('adminDashboard.settings.light')
    assert.equal(i18n.resolvedLanguage, 'en')
    assert.equal(english, 'Light')
    await i18n.changeLanguage('fa')
    assert.equal(i18n.resolvedLanguage, 'fa')
    assert.notEqual(i18n.t('adminDashboard.settings.light'), english)
  } finally {
    await i18n.changeLanguage(original)
  }
})
