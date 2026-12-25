import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const checkout = read('src/features/purchases/pages/OrderCheckoutPage.tsx')
const history = read('src/features/purchases/pages/PurchaseHistoryPage.tsx')
const dictionary = read('src/i18n.ts')

test('purchase checkout actions use translated copy in both languages', () => {
  assert.ok(checkout.includes("t('orderCheckout.viewSubscriptionDetails')"))
  assert.doesNotMatch(checkout, /مشاهده اشتراک و مراحل برنامه|View subscription & program steps/)
  assert.ok(dictionary.includes('"viewSubscriptionDetails": "View subscription & program steps"'))
  assert.ok(dictionary.includes('"viewSubscriptionDetails": "مشاهده اشتراک و مراحل برنامه"'))
})

test('purchase history descriptions use translation keys instead of inline bilingual text', () => {
  assert.ok(history.includes("t('purchaseHistory.onlineOrdersDescription')"))
  assert.ok(history.includes("t('purchaseHistory.subscriptionTrackingDescription')"))
  assert.doesNotMatch(history, /سوابق خرید، پرداخت و فعال‌سازی اشتراک‌های آنلاین شما|Track each subscription’s current status/)
})
