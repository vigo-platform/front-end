import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import i18next from 'i18next'

// Read the actual resource literals without booting the browser-only i18n initialization.
const source = ts.createSourceFile('i18n.ts', readFileSync(new URL('../../src/i18n.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true)
const declaration = source.statements.flatMap(node => ts.isVariableStatement(node) ? [...node.declarationList.declarations] : []).find(node => node.name.getText(source) === 'resources')
const resources = ts.isAsExpression(declaration.initializer) ? declaration.initializer.expression : declaration.initializer
function property(object, name) {
  assert.ok(ts.isObjectLiteralExpression(object), name)
  const entry = object.properties.find(item => ts.isPropertyAssignment(item) && item.name.text === name)
  assert.ok(entry, name)
  return entry.initializer
}
function literalObject(node) {
  if (ts.isStringLiteralLike(node)) return node.text
  assert.ok(ts.isObjectLiteralExpression(node), node.getText(source))
  return Object.fromEntries(node.properties.map(item => {
    assert.ok(ts.isPropertyAssignment(item) && item.name.text)
    return [item.name.text, literalObject(item.initializer)]
  }))
}

const languages = ['en', 'fa']
const instance = i18next.createInstance()
await instance.init({
  lng: 'en',
  fallbackLng: false,
  resources: Object.fromEntries(languages.map(language => {
    const translation = property(property(resources, language), 'translation')
    return [language, {
      translation: Object.fromEntries(['landing', 'language', 'navigation', 'common', 'ui'].map(namespace => [namespace, literalObject(property(translation, namespace))]))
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
