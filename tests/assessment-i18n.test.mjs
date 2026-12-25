import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const page = read('src/features/assessment/pages/AssessmentPage.tsx')
const copy = read('src/features/assessment/copy.ts')

test('assessment workspace labels use the shared translation function', () => {
  for (const key of ['brandLabel', 'coachWorkspace', 'athleteWorkspace']) {
    assert.match(copy, new RegExp('\\b' + key + ':'))
    assert.ok(page.includes(`t('assessment.${key}')`), key)
  }
  assert.doesNotMatch(page, /fa\s*\?\s*['"](?:ویگو|فضای مربی|فضای ورزشکار)/)
})

test('assessment copy defines both Persian and English workspace labels', () => {
  for (const value of ['VIGO', 'COACH WORKSPACE', 'ATHLETE WORKSPACE', 'ویگو', 'فضای مربی', 'فضای ورزشکار']) {
    assert.ok(copy.includes(value), value)
  }
})
