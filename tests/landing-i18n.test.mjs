import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { slides, coachFeatures, athleteSteps } from '../src/features/landing/data/landingContent.ts'
import { landingResources } from '../src/locales/landing.ts'
import { landingTranslation } from './helpers/landing-i18n.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const landingFiles = [
  'src/features/landing/pages/PublicLandingPage.tsx',
  'src/features/landing/components/PublicNavbar.tsx',
  'src/features/landing/components/BrandMark.tsx',
  'src/features/landing/components/PublicFooter.tsx',
  'src/features/landing/components/Questions.tsx',
  'src/features/landing/components/ProgramPreview.tsx',
  'src/features/landing/pages/GuidePage.tsx',
]

test('all landing content and navigation keys exist in both languages', () => {
  const keys = [
    ...slides.flatMap(slide => ['label', 'title', 'emphasis', 'accent', 'description', 'action', 'secondaryAction', 'tab'].map(field => `landing.slides.${slide.id}.${field}`)),
    ...coachFeatures.flatMap(feature => ['title', 'description'].map(field => `landing.coachFeatures.${feature.id}.${field}`)),
    ...athleteSteps.flatMap(step => ['title', 'description'].map(field => `landing.athleteSteps.${step.id}.${field}`)),
  ]
  for (const path of landingFiles) {
    const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    function visit(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't' && ts.isStringLiteralLike(node.arguments[0])) {
        keys.push(node.arguments[0].text)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  for (const key of new Set(keys)) {
    for (const lang of ['fa', 'en']) landingTranslation(lang, key, { name: 'Sarina' })
  }
})

test('dynamic landing content has the same nonempty keys in both locales', () => {
  function paths(object, prefix = '') {
    return Object.entries(object).flatMap(([key, value]) => typeof value === 'string'
      ? [prefix + key]
      : paths(value, prefix + key + '.'))
  }
  const keys = paths(landingResources.fa).sort()
  assert.deepEqual(keys, paths(landingResources.en).sort())
  for (const key of keys) {
    for (const lang of ['fa', 'en']) landingTranslation(lang, key)
  }
})

test('landing renderers do not choose bilingual copy manually', () => {
  for (const path of landingFiles) {
    const source = read(path)
    assert.doesNotMatch(source, /\b(?:fa|lang)\s*\?|\[lang\]|\btr\s*\(/)
    assert.doesNotMatch(source, /[\u0600-\u06ff]/)
  }
  for (const item of [...slides, ...coachFeatures, ...athleteSteps]) {
    assert.equal('fa' in item, false)
    assert.equal('en' in item, false)
  }
})

test('signed-in greeting interpolates the name in both languages', () => {
  const key = 'landing.invite.signedInTitle'
  assert.equal(landingTranslation('en', key, { name: 'Sarina' }), 'Sarina, keep moving forward.')
  assert.equal(landingTranslation('fa', key, { name: 'سارینا' }), 'سارینا، مسیرت رو ادامه بده.')
  assert.equal(landingTranslation('fa', key, { name: landingTranslation('fa', 'landing.invite.fallbackName') }), 'دوست عزیز، مسیرت رو ادامه بده.')
})
