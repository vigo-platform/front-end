import test from 'node:test'
import assert from 'node:assert/strict'
import { formatPrice } from '../src/shared/utils/money.ts'

test('rial prices display as locally grouped thousands of toman', () => {
  assert.equal(formatPrice(6_500_000, 'IRR', 'fa-IR'), '۶۵۰ هزار')
  assert.equal(formatPrice(35_040_000, 'irr', 'fa'), '۳٬۵۰۴ هزار')
  assert.equal(formatPrice(35_040_000, 'IRR', 'en-US'), '3,504 thousand')
  assert.equal(formatPrice(0, 'IRR', 'fa'), '۰ هزار')
})

test('partial thousands, small amounts, and large aggregated totals never round', () => {
  assert.equal(formatPrice(6_505_000, 'IRR', 'fa'), '۶۵۰٫۵ هزار')
  assert.equal(formatPrice(6_500_010, 'IRR', 'en'), '650.001 thousand')
  assert.equal(formatPrice(1, 'IRR', 'en'), '0.0001 thousand')
  assert.equal(formatPrice('125005', 'IRR', 'en'), '12.5005 thousand')
  assert.equal(formatPrice('90071992547409919', 'IRR', 'en'), '9,007,199,254,740.9919 thousand')
  assert.equal(formatPrice(3504n * 10000n, 'IRR', 'en'), '3,504 thousand')
})

test('other currencies are not divided by 10000 or presented as toman', () => {
  assert.equal(formatPrice(3504, 'USD', 'en'), '3,504 USD')
  assert.equal(formatPrice(12.5, 'EUR', 'fa'), '۱۲٫۵ EUR')
  assert.equal(formatPrice('1234567890123456789.12', 'USD', 'en'), '1,234,567,890,123,456,789.12 USD')
})

test('unavailable and invalid rial amounts are not displayed as zero', () => {
  for (const amount of [null, undefined, '', 'abc', NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER+1]) {
    assert.equal(formatPrice(amount, 'IRR', 'fa'), '—')
  }
})
