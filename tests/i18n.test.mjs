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
  const namespaces = Object.keys(i18n.store.data.en).sort()
  assert.deepEqual(Object.keys(i18n.store.data.fa).sort(), namespaces)
  const en = flatten(i18n.store.data.en)
  const fa = flatten(i18n.store.data.fa)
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

test('coach and shared UI keys are translated in both languages without fallback', () => {
  for (const locale of locales) {
    for (const namespace of ['coachUi', 'sharedUi']) {
      const keys = Object.keys(flatten(i18n.getResourceBundle(locale, 'translation')[namespace], namespace))
      for (const key of keys) {
        const value = i18n.getResource(locale, 'translation', key)
        assert.equal(typeof value, 'string', `${locale}: ${key}`)
        assert.notEqual(i18n.t(key, { lng: locale }), key)
      }
    }
  }
})

test('workflow status, service and known backend error keys resolve directly in both languages', async () => {
  for (const locale of locales) {
    for (const code of ['WORKOUT', 'NUTRITION', 'SUPPLEMENT', 'WAITING_FOR_ASSESSMENT', 'WAITING_FOR_PROGRAM', 'PROGRAM_DRAFT', 'READY_TO_PUBLISH', 'DELIVERED', 'ACTIVE', 'EXPIRED', 'SUBSCRIPTION_OVERLAP', 'PROGRAM_REVISION_CONFLICT']) {
      const key = 'coachUi.program.' + code
      assert.equal(typeof i18n.getResource(locale, 'translation', key), 'string', `${locale}: ${key}`)
    }
  }
})
