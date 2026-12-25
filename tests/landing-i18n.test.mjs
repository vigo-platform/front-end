import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { slides, coachFeatures, athleteSteps } from '../src/features/landing/data/landingContent.ts'
import { landingTranslation } from './helpers/landing-i18n.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const landingFiles = [
  'src/features/landing/pages/PublicLandingPage.tsx',
  'src/features/landing/components/PublicNavbar.tsx',
  'src/features/landing/components/BrandMark.tsx',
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

test('signed-in greeting retains the original language-specific name behavior', () => {
  const key = 'landing.invite.signedInTitle'
  assert.equal(landingTranslation('en', key, { name: 'Sarina' }), 'Keep moving forward.')
  assert.equal(landingTranslation('fa', key, { name: 'سارینا' }), 'سارینا، مسیرت رو ادامه بده.')
  assert.equal(landingTranslation('fa', key, { name: landingTranslation('fa', 'landing.invite.fallbackName') }), 'دوست عزیز، مسیرت رو ادامه بده.')
})
