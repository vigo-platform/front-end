import test from 'node:test'
import assert from 'node:assert/strict'
import { toLatinKeyboard, codeEdit, isCompleteOtp, normalizeCode, pasteCode, shouldCompleteCode } from '../src/shared/utils/verification-code.ts'

test('Persian, Arabic and ASCII digits normalize without dropping leading zero', () => {
  assert.equal(normalizeCode('۰١2۳٤۵'), '012345')
  assert.equal(normalizeCode('کد: ۰۱۲-۳۴۵'), '012345')
  assert.equal(normalizeCode('123456789'), '123456')
  assert.equal(normalizeCode('letters'), '')
})

test('OTP requires exactly six ASCII digits', () => {
  assert.equal(isCompleteOtp('012345'), true)
  for (const invalid of ['01234', '0123456', '۰۱۲۳۴۵', '12A345', ' 123456']) {
    assert.equal(isCompleteOtp(invalid), false)
  }
})

test('adding a localized digit advances the caret and deleting goes back', () => {
  assert.deepEqual(codeEdit('۰۱٢', 3, 'insertText'), { value: '012', caret: 3 })
  assert.deepEqual(codeEdit('0123', 4, 'deleteContentBackward'), { value: '0123', caret: 4 })
  assert.deepEqual(codeEdit('01345', 2, 'deleteContentForward'), { value: '01345', caret: 1 })
})

test('full paste replaces the entire previous code; partial paste uses selection', () => {
  assert.deepEqual(pasteCode('789', '۰١۲ ٣۴۵', 1, 1), { value: '012345', caret: 6 })
  assert.deepEqual(pasteCode('013', '٢', 2, 2), { value: '0123', caret: 3 })
  assert.deepEqual(pasteCode('012345', '۹', 2, 3), { value: '019345', caret: 3 })
  assert.deepEqual(pasteCode('01', 'text', 1, 1), { value: '01', caret: 1 })
})

test('auto-submit is triggered only when an actual edit completes the code', () => {
  assert.equal(shouldCompleteCode('01234', '012345'), true)
  assert.equal(shouldCompleteCode('', '012345'), true)
  assert.equal(shouldCompleteCode('012345', '012345'), false)
  assert.equal(shouldCompleteCode('012345', '01234'), false)
  assert.equal(shouldCompleteCode('012345', '012346'), true)
})

test('coach invitation input preserves letters and supports localized digits', () => {
  assert.equal(normalizeCode('jm۰a٣?', 5, true), 'JM0A3')
  assert.deepEqual(pasteCode('ABC', 'j۲m۵d', 2, 2, 5, true), { value: 'J2M5D', caret: 5 })
})

test('Latin-only fields map Persian keyboard positions and preserve ASCII and mixed digits', () => {
  assert.equal(toLatinKeyboard('فثسف۱۲٣@لپشهم.زخپ'), 'test123@gmail.com')
  assert.equal(toLatinKeyboard('Ali.Erfani_۰۱'), 'Ali.Erfani_01')
  assert.equal(normalizeCode('شذز۴٥۶', 6, true), 'ABC456')
  assert.equal(normalizeCode('شذز۴٥۶'), '456')
})
