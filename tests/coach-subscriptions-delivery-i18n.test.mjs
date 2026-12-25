import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const subscriptions = read('src/features/coaches/components/SubscriptionsPage.tsx')
const delivery = read('src/features/coaches/components/CoachProgramDelivery.tsx')
const dictionary = read('src/i18n.ts')

test('coach subscriptions and delivery use the shared translation function', () => {
  for (const [name, source] of [['subscriptions', subscriptions], ['delivery', delivery]]) {
    assert.match(source, /useTranslation\(\)/, name)
    assert.doesNotMatch(source, /\btr\s*\(/, name)
    assert.doesNotMatch(source, /\(f:\s*string,\s*e:\s*string\)\s*=>\s*fa\s*\?/, name)
  }
  assert.ok(delivery.includes("{ program_revision: s.program_revision }"))
  assert.doesNotMatch(dictionary, /\\{\\{s\\.program_revision\\}\\}/)
})

test('all coach subscription and delivery copy keys exist in both locales', () => {
  for (const [prefix, count] of [['subscriptionsCopy', 73], ['deliveryCopy', 55]]) {
    for (let index = 1; index <= count; index += 1) {
      const key = prefix + String(index).padStart(3, '0')
      const matches = dictionary.match(new RegExp('"' + key + '"\\s*:', 'g')) ?? []
      assert.equal(matches.length, 2, key)
    }
  }
})
