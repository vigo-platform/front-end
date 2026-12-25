import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import i18next from 'i18next'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const source = ts.createSourceFile('PublicCoachingExperience.tsx', read('src/features/coaches/pages/PublicCoachingExperience.tsx'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const copy = ts.createSourceFile('i18n.ts', read('src/i18n.ts'), ts.ScriptTarget.Latest, true)
const declaration = copy.statements.flatMap(node => ts.isVariableStatement(node) ? [...node.declarationList.declarations] : []).find(node => node.name.getText(copy) === 'resources')
const resources = ts.isAsExpression(declaration.initializer) ? declaration.initializer.expression : declaration.initializer

function property(object, name) {
  assert.ok(ts.isObjectLiteralExpression(object), name)
  const entry = object.properties.find(item => ts.isPropertyAssignment(item) && item.name.text === name)
  assert.ok(entry, name)
  return entry.initializer
}

function translation(language, key) {
  let value = property(property(resources, language), 'translation')
  for (const part of key.split('.')) value = property(value, part)
  assert.ok(ts.isStringLiteralLike(value), key)
  return value.text
}

function translationKeys(expression) {
  if (ts.isStringLiteralLike(expression)) return [expression.text]
  if (ts.isConditionalExpression(expression)) return [...translationKeys(expression.whenTrue), ...translationKeys(expression.whenFalse)]
  assert.fail('Unexpected translation key expression: ' + expression.getText(source))
}

const calls = []
function visit(node) {
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
    assert.notEqual(node.expression.text, 'tr', 'Legacy bilingual translation call')
    if (node.expression.text === 't') calls.push(node)
  }
  ts.forEachChild(node, visit)
}
visit(source)

test('public coaching copy uses existing translation keys in Persian and English', () => {
  assert.ok(calls.length > 0)
  for (const call of calls) {
    for (const key of translationKeys(call.arguments[0])) {
      assert.match(key, /^[\w]+\.[\w]+$/)
      const en = translation('en', key)
      const fa = translation('fa', key)
      assert.ok(en.trim() || key.endsWith('listSeparator'), key)
      assert.ok(fa.trim() || key.endsWith('listSeparator'), key)
      const placeholders = value => [...value.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(match => match[1]).sort()
      assert.deepEqual(placeholders(en), placeholders(fa), key)
      if (call.arguments.length > 1) assert.ok(ts.isObjectLiteralExpression(call.arguments[1]), key)
      for (const placeholder of placeholders(en)) property(call.arguments[1], placeholder)
    }
  }
})

test('localized counts, durations, discounts and currency preserve formatting', async () => {
  const keys = ['matchCount', 'coachCount', 'saving', 'coachingDays', 'days']
  const instance = i18next.createInstance()
  await instance.init({
    lng: 'en',
    fallbackLng: false,
    resources: Object.fromEntries(['en', 'fa'].map(language => [language, {
      translation: {
        publicCoaches: Object.fromEntries(keys.map(key => [key, translation(language, 'publicCoaches.' + key)])),
        common: { irr: translation(language, 'common.irr') }
      }
    }])),
    interpolation: { escapeValue: false }
  })
  for (const [language, locale] of [['en', 'en-US'], ['fa', 'fa-IR']]) {
    const t = instance.getFixedT(language)
    const value = new Intl.NumberFormat(locale).format(30)
    const percent = new Intl.NumberFormat(locale, { style: 'percent' }).format(0.25)
    const expected = language === 'en'
      ? [value + ' matches', value + ' coaches', 'Save ' + percent, value + ' days of coaching', value + ' days']
      : [value + ' نتیجه', value + ' مربی', percent + ' تخفیف', value + ' روز مربیگری', value + ' روز']
    assert.deepEqual(keys.map(key => t('publicCoaches.' + key, { value: key === 'saving' ? percent : value })), expected)
    assert.equal(t('common.irr'), language === 'en' ? 'IRR' : 'ریال')
  }
})
