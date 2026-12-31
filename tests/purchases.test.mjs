import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { getOrderState, canPayOrder, formatOrderAmount } from '../src/features/purchases/utils/order-state.ts'
import { subscriptionPhase, publishedProgramServices, subscriptionSource } from '../src/features/purchases/utils/subscription-workflow.ts'
import { getPurchaseIntent, readPurchaseIntent, rememberPurchaseOrder, finishPurchaseIntent } from '../src/features/purchases/utils/purchase-intent.ts'
import { purchaseAuthUrl, purchaseReturnPath } from '../src/features/auth/utils/purchase-return.ts'

// Use the actual purchase service while replacing ONLY the HTTP client. This
// makes the endpoint and body assertions repeatable without production access.
const calls = []
let answer
globalThis.__purchaseTestRequest = (url, options) => {
  calls.push({ url, options })
  return Promise.resolve(answer)
}
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '../../../shared/api/client' && context.parentURL?.endsWith('/purchase.service.ts')) {
      return { url: 'test:purchase-http', shortCircuit: true }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url === 'test:purchase-http') {
      return { format: 'module', shortCircuit: true, source: `
        export class ApiError extends Error {
          constructor(message, code, status, data) {
            super(message ?? code); Object.assign(this, { code, status, data })
          }
        }
        export function apiRequest(url, options) { return globalThis.__purchaseTestRequest(url, options) }
      ` }
    }
    return next(url, context)
  },
})
const { purchaseService } = await import('../src/features/purchases/services/purchase.service.ts')
hooks.deregister()

let storage
beforeEach(() => {
  storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
  })
  calls.length = 0
})

const created = {
  orderId: 4, purchaseReference: 5, athleteId: 9, status: 'CREATED',
  plan: { planId: 2, coachId: 2, title: 'الماس', amount: 20000000, currency: 'IRR', durationDays: 30 },
  createdAt: '2026-12-19T13:41:25.383560Z', settledAt: null, subscriptionActivationStatus: null,
}
const pending = { ...created, status: 'SETTLED', settledAt: '2026-12-19T13:44:24.648539Z', subscriptionActivationStatus: 'PENDING' }
const settled = { ...pending, subscriptionActivationStatus: 'ACTIVATED' }
const success = data => ({ success: true, code: 'SUCCESS', data })

test('subscription phases separate ownership, assessment, delivery and access', () => {
  const now=Date.parse('2026-12-24T00:00:00Z')
  const base={status:'ACTIVE', startsAt:'2026-12-01', endsAt:'2027-01-01', orderId:null, source:'COACH_ASSIGNED', requiredServices:['NUTRITION']}
  assert.equal(subscriptionPhase({...base,assessmentStatus:'REQUIRED'},now),'assessment')
  assert.equal(subscriptionPhase({...base,assessmentStatus:'SCOPE_UNAVAILABLE'},now),'assessmentUnavailable')
  assert.equal(subscriptionPhase({...base,assessmentStatus:'NOT_REQUIRED'},now),'preparing')
  assert.equal(subscriptionPhase({...base,startsAt:'2026-12-30'},now),'scheduled')
  const delivered={...base,workflowStatus:'DELIVERED',programRevision:1,publishedServices:['NUTRITION','NUTRITION']}
  assert.deepEqual(publishedProgramServices(delivered,now),['NUTRITION'])
  assert.deepEqual(publishedProgramServices({...delivered,publishedServices:[]},now),[])
  assert.deepEqual(publishedProgramServices({...delivered,status:'CANCELLED'},now),[])
  assert.deepEqual(publishedProgramServices({...delivered,endsAt:'2026-12-23'},now),[])
  const partial={...base,workflowStatus:'READY_TO_PUBLISH',deliveryStatus:'WAITING_FOR_PROGRAM',programRevision:2,publishedServices:['NUTRITION'],requiredServices:['WORKOUT','NUTRITION']}
  assert.equal(subscriptionPhase(partial,now),'preparing')
  assert.deepEqual(publishedProgramServices(partial,now),['NUTRITION'])
  const complete={...partial,workflowStatus:'DELIVERED',deliveryStatus:'DELIVERED',publishedServices:['NUTRITION','WORKOUT']}
  assert.equal(subscriptionPhase(complete,now),'delivered')
  assert.deepEqual(publishedProgramServices(complete,now),['NUTRITION','WORKOUT'])
  assert.equal(subscriptionSource(base,key=>key),'athleteSubscriptions.coachSource')
  assert.equal(subscriptionSource({...base,source:'LEGACY'},key=>key),'athleteSubscriptions.legacySource')
  assert.equal(subscriptionSource({...base,source:'SITE_PURCHASE'},key=>key),'athleteSubscriptions.onlineSource')
})

test('subscription lookup is athlete-scoped and searches later active and past pages without guessing an endpoint', async t => {
  const original=purchaseService.listSubscriptions
  const pages=[]
  t.after(()=>{purchaseService.listSubscriptions=original})
  purchaseService.listSubscriptions=async (token,active,page,size,signal)=>{
    pages.push({token,active,page,size,signal})
    return {page,totalPages:active?2:1,content:active?[{subscriptionId:10+page,orderId:100+page}]:[{subscriptionId:99,orderId:77}]}
  }
  const signal=new AbortController().signal
  assert.equal((await purchaseService.findSubscription('token','subscriptionId',11,signal)).subscriptionId,11)
  assert.deepEqual(pages.map(p=>[p.active,p.page]),[[true,0],[true,1]])
  pages.length=0
  assert.equal((await purchaseService.findSubscription('token','orderId',77,signal)).subscriptionId,99)
  assert.deepEqual(pages.map(p=>[p.active,p.page]),[[true,0],[true,1],[false,0]])
  assert.ok(pages.every(p=>p.token==='token'&&p.signal===signal&&p.size===100))
  assert.equal(await purchaseService.findSubscription('token','subscriptionId',123,signal),null)
  const aborted=new AbortController(); aborted.abort()
  await assert.rejects(purchaseService.findSubscription('token','subscriptionId',11,aborted.signal),{name:'AbortError'})
})

test('create purchase sends the exact idempotency key and bearer header; uses the returned ID', async () => {
  answer = success({ orderId: 4 })
  const { key } = getPurchaseIntent('9', 2)
  const basicInfo={ageYears:28,heightCm:178.5,weightKg:75.2}
  assert.deepEqual(await purchaseService.createPurchase('token', 2, key, basicInfo), { orderId: 4 })
  assert.deepEqual(calls, [{ url: '/api/v1/users/me/plans/2/purchase', options: {
    headers: { Authorization: 'Bearer token' }, cache: 'no-store', method: 'POST', body: { idempotencyKey: key, basicInfo },
  } }])
})

test('purchase key stays stable across retries and is scoped to the athlete and plan', () => {
  const intent = getPurchaseIntent('9', 2)
  assert.equal(getPurchaseIntent('9', 2).key, intent.key)
  assert.notEqual(getPurchaseIntent('9', 3).key, intent.key)
  assert.notEqual(getPurchaseIntent('10', 2).key, intent.key)
  rememberPurchaseOrder('9', 2, intent.key, 4)
  assert.deepEqual(readPurchaseIntent('9', 2), { key: intent.key, orderId: 4 })
  finishPurchaseIntent('9', 2, 5)
  assert.equal(readPurchaseIntent('9', 2).orderId, 4)
  finishPurchaseIntent('9', 2, 4)
  assert.notEqual(getPurchaseIntent('9', 2).key, intent.key)
})

test('only CREATED and SETTLED/PENDING can invoke fake payment', () => {
  for (const [order, expected, payable] of [
    [created, 'awaitingPayment', true],
    [pending, 'activationPending', true],
    [settled, 'activated', false],
    [{ ...created, status: 'CANCELLED' }, 'cancelled', false],
    [{ ...created, status: 'PROCESSING' }, 'processing', false],
    [{ ...settled, subscriptionActivationStatus: null }, 'settled', false],
  ]) {
    assert.equal(getOrderState(order), expected)
    assert.equal(canPayOrder(order), payable)
  }
})

test('order quote and list use documented endpoints, status and pagination', async () => {
  answer = success(created)
  assert.deepEqual(await purchaseService.getOrder('token', 4), created)
  assert.equal(calls[0].url, '/api/v1/orders/4')
  assert.equal(calls[0].options.cache, 'no-store')
  answer = success({ items: [created], page: 0, size: 20, totalElements: 1, totalPages: 1 })
  assert.equal((await purchaseService.listOrders('token', 0, 20, { status: 'CREATED', title: 'الماس' })).items[0].orderId, 4)
  const url = new URL(calls[1].url, 'https://example.test')
  assert.equal(url.pathname, '/api/v1/orders')
  assert.equal(url.searchParams.get('page'), '0')
  assert.equal(url.searchParams.get('size'), '20')
  assert.equal(url.searchParams.get('status'), 'CREATED')
  assert.equal(url.searchParams.get('title'), 'الماس')
})

test('fake payment is a bodyless POST using the same order ID for activation retries', async () => {
  answer = success(pending)
  assert.equal(getOrderState(await purchaseService.payOrderForTesting('token', 4)), 'activationPending')
  answer = success(settled)
  assert.equal(getOrderState(await purchaseService.payOrderForTesting('token', 4)), 'activated')
  assert.equal(calls.length, 2)
  for (const call of calls) {
    assert.equal(call.url, '/api/v1/orders/4/fake-payment')
    assert.equal(call.options.method, 'POST')
    assert.equal(call.options.body, undefined)
  }
})

test('subscriptions use content (not items) and active filter', async () => {
  answer = success({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
  await purchaseService.listSubscriptions('token', true)
  await purchaseService.listSubscriptions('token', false)
  assert.equal(calls[0].url, '/api/v1/users/me/subscriptions?active=true&page=0&size=20')
  assert.equal(calls[1].url, '/api/v1/users/me/subscriptions?active=false&page=0&size=20')
})

test('unexpected successful responses never create a checkout with invalid data', async () => {
  for (const malformed of [null, { success: false, data: null }, success({ orderId: 0 }), success({ orderId: '4' })]) {
    answer = malformed
    await assert.rejects(purchaseService.createPurchase('token', 2, 'key', {ageYears:28,heightCm:178.5,weightKg:75.2}))
  }
  answer = success({ ...created, orderId: 12 })
  await assert.rejects(purchaseService.getOrder('token', 4))
  answer = success({ ...created, plan: null })
  await assert.rejects(purchaseService.getOrder('token', 4))
})

test('order amounts display exact thousands of toman without modifying the original currency', () => {
  assert.equal(formatOrderAmount(20000000, 'IRR', 'en-US'), '2,000 thousand')
  assert.equal(formatOrderAmount(20000000, 'IRR', 'fa-IR'), '۲٬۰۰۰ هزار')
  assert.equal(formatOrderAmount(35040000, 'IRR', 'fa'), '۳٬۵۰۴ هزار')
  assert.equal(formatOrderAmount(12.5, 'USD', 'en'), '12.5 USD')
  assert.equal(formatOrderAmount(null, 'IRR', 'fa'), '—')
})

test('login return URLs accept only local checkout routes', () => {
  const path = '/coaches/2/plans/2'
  assert.equal(purchaseReturnPath(purchaseAuthUrl('/login', path).split('?')[1]), path)
  assert.equal(purchaseReturnPath('?returnTo=%2Fathlete%2Forders%2F4'), '/athlete/orders/4')
  for (const unsafe of ['https://example.test','//example.test','/admin/orders/4','/coaches/2/plans/2?x=y','/athlete/orders/0']) {
    assert.equal(purchaseReturnPath(new URLSearchParams({ returnTo: unsafe }).toString()), null)
  }
})

test('503 after settlement is reconciled via GET and retry keeps the original order ID', async () => {
  const { settleOrder } = await import('../src/features/purchases/utils/settle-order.ts')
  const error = Object.assign(new Error('pending'), { status: 503, code: 'SUBSCRIPTION_ACTIVATION_PENDING' })
  const requests = []
  let activationAttempt = 0
  const client = {
    async payOrderForTesting(token, id) {
      requests.push(['POST', token, id])
      if (++activationAttempt === 1) throw error
      return settled
    },
    async getOrder(token, id) {
      requests.push(['GET', token, id])
      return pending
    },
  }
  assert.deepEqual(await settleOrder(client, 'token', 4), { order: pending, failed: true, error })
  assert.deepEqual(await settleOrder(client, 'token', 4), { order: settled, failed: false })
  assert.deepEqual(requests, [['POST', 'token', 4], ['GET', 'token', 4], ['POST', 'token', 4]])
})

test('lost payment response may still be fully activated; if GET also fails, status remains unknown', async () => {
  const { settleOrder } = await import('../src/features/purchases/utils/settle-order.ts')
  const error = new TypeError('Network unavailable')
  const client = { payOrderForTesting: async () => { throw error }, getOrder: async () => settled }
  assert.deepEqual(await settleOrder(client, 'token', 4), { order: settled, failed: true, error })
  client.getOrder = async () => { throw error }
  assert.deepEqual(await settleOrder(client, 'token', 4), { order: null, failed: true, error })
})
