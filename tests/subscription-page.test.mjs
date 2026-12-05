import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSubscriptionPage } from '../src/features/subscriptions/types/subscription-page.ts'

const row = {
  subscription_id: 1, athlete_id: 2, athlete_display_name: 'Test athlete',
  plan_id: 3, plan_title: 'Test plan', subscription_status: 'ACTIVE',
  starts_at: '2026-12-01T00:00:00Z', ends_at: '2027-01-01T00:00:00Z',
  delivery_status: 'WAITING_FOR_PROGRAM', program_revision: 0, program_assigned_at: null,
}
const page = (content = [row]) => ({ page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0, content })
const parse = value => parseSubscriptionPage(value, 0, 20)

test('decodes mixed-case API contract', () => assert.deepEqual(parse(page()), page()))
test('accepts empty result without mock fallback', () => assert.deepEqual(parse(page([])), page([])))
test('keeps settlement and delivery independent', () => {
  const expired = { ...row, subscription_status: 'EXPIRED', delivery_status: 'DELIVERED', program_revision: 2, program_assigned_at: '2026-12-02T00:00:00Z' }
  assert.deepEqual(parse(page([expired])).content[0], expired)
})
test('rejects fake revision status', () => assert.throws(() => parse(page([{ ...row, delivery_status: 'NEEDS_REVISION' }]))))
test('rejects wrong pagination names', () => assert.throws(() => parse({ ...page(), totalElements: undefined, total_elements: 1 })))
test('rejects stale page and invalid size', () => {
  assert.throws(() => parse({ ...page(), page: 1 }))
  assert.throws(() => parse({ ...page(), size: 0 }))
})
test('rejects unsafe and duplicate identifiers', () => {
  assert.throws(() => parse(page([{ ...row, subscription_id: Number.MAX_SAFE_INTEGER + 1 }])))
  assert.throws(() => parse(page([row, row])))
})
test('rejects invalid dates and negative revisions', () => {
  assert.throws(() => parse(page([{ ...row, ends_at: 'not a date' }])))
  assert.throws(() => parse(page([{ ...row, program_revision: -1 }])))
})
test('rejects missing/null/malformed response instead of treating it as empty', () => {
  for (const value of [null, {}, { ...page(), content: null }]) assert.throws(() => parse(value))
})
