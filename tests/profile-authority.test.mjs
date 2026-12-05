import test from 'node:test'
import assert from 'node:assert/strict'
import { readProfileAuthority, successfulProfileData } from '../src/features/athlete-workouts/types/profile-authority.ts'

const profile = { userId: 42, role: 'COACH', status: 'ACTIVE' }
const legacy = { user_id: '12345678-1234-1234-1234-123456789abc', role: 'ATHLETE', status: 'ACTIVE' }
const decode = data => readProfileAuthority(successfulProfileData({ success: true, data }))

test('current numeric DTO maps to canonical UI identity', () => assert.equal(decode(profile).userId, '42'))
test('legacy schema UUID remains distinct from current numeric ID', () => assert.equal(decode(legacy).userId, legacy.user_id))
test('all three explicit roles are preserved, not defaulted', () => {
  for (const role of ['ATHLETE', 'COACH', 'ADMIN']) assert.equal(decode({ ...profile, role }).role, role)
})
test('suspended state is not converted to active', () => assert.equal(decode({ ...profile, status: 'SUSPENDED' }).status, 'SUSPENDED'))
test('missing role fails closed', () => assert.throws(() => decode({ ...profile, role: undefined })))
test('missing status fails closed', () => assert.throws(() => decode({ ...profile, status: undefined })))
test('unknown, differently cased or non-string roles fail closed', () => {
  for (const role of ['UNKNOWN', 'coach', '', null, [], 1]) assert.throws(() => decode({ ...profile, role }))
})
test('unknown or non-string status fails closed', () => {
  for (const status of ['PENDING', 'active', '', null, 1]) assert.throws(() => decode({ ...profile, status }))
})
test('missing identity fails closed', () => assert.throws(() => decode({ role: 'COACH', status: 'ACTIVE' })))
test('ambiguous dual identity fails closed', () => assert.throws(() => decode({ ...profile, user_id: legacy.user_id })))
test('lossy, invalid or coerced numeric identifiers are refused', () => {
  for (const userId of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, '42', null]) assert.throws(() => decode({ ...profile, userId }))
})
test('invalid legacy identifiers are refused', () => {
  for (const user_id of [42, '42', '', 'not-a-uuid', null]) assert.throws(() => decode({ ...legacy, user_id }))
})
test('false or non-boolean success cannot authorize a profile', () => {
  for (const success of [false, 'true', 1, null, undefined]) assert.throws(() => successfulProfileData({ success, data: profile }))
})
test('missing or malformed envelope is rejected', () => {
  for (const envelope of [null, [], {}, { success: true }]) assert.throws(() => successfulProfileData(envelope))
})
test('malformed data cannot become an active athlete', () => {
  for (const data of [null, [], {}, 'profile', 42]) assert.throws(() => decode(data))
})
