import type { OrderDetails } from '../types/purchase.types'

export function getOrderState(order: OrderDetails) {
  if (order.status === 'CANCELLED') return 'cancelled'
  if (order.status === 'CREATED') return 'awaitingPayment'
  if (order.status === 'SETTLED') {
    if (order.subscriptionActivationStatus === 'ACTIVATED') return 'activated'
    if (order.subscriptionActivationStatus === 'PENDING') return 'activationPending'
    return 'settled'
  }
  return 'processing'
}

export function canPayOrder(order: OrderDetails) {
  const state = getOrderState(order)
  return state === 'awaitingPayment' || state === 'activationPending'
}

export function formatOrderAmount(amount: number | null, currency: string | null, language: string) {
  if (amount == null || !currency) return '—'
  const fa = language.startsWith('fa')
  return `${new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(amount)} ${currency === 'IRR' && fa ? 'ریال' : currency}`
}
