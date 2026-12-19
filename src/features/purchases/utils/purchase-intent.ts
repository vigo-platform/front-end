// Persist an unresolved purchase across reloads. A lost response must not
// cause a new purchase UUID to be generated for the same athlete and plan.
export interface PurchaseIntent {
  key: string
  orderId?: number
}

const memory = new Map<string, PurchaseIntent>()
const storageKey = (userId: string, planId: number) => `vigo.purchase.${userId}.${planId}`

export function readPurchaseIntent(userId: string, planId: number): PurchaseIntent | undefined {
  const name = storageKey(userId, planId)
  try {
    const raw = localStorage.getItem(name)
    if (!raw) return memory.get(name)
    const intent = JSON.parse(raw) as PurchaseIntent
    if (typeof intent.key === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(intent.key)) {
      return intent
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return memory.get(name)
}

function writePurchaseIntent(userId: string, planId: number, intent: PurchaseIntent) {
  const name = storageKey(userId, planId)
  memory.set(name, intent)
  try {
    localStorage.setItem(name, JSON.stringify(intent))
    memory.delete(name)
  } catch { /* Retain the key in memory when storage is unavailable. */ }
}

export function getPurchaseIntent(userId: string, planId: number): PurchaseIntent {
  const existing = readPurchaseIntent(userId, planId)
  if (existing) return existing
  const intent = { key: crypto.randomUUID() }
  writePurchaseIntent(userId, planId, intent)
  return intent
}

export function rememberPurchaseOrder(userId: string, planId: number, key: string, orderId: number) {
  if (readPurchaseIntent(userId, planId)?.key === key) {
    writePurchaseIntent(userId, planId, { key, orderId })
  }
}

// Only clear the intended order, not a newer purchase of the same plan.
export function finishPurchaseIntent(userId: string, planId: number, orderId: number) {
  const name = storageKey(userId, planId)
  if (readPurchaseIntent(userId, planId)?.orderId !== orderId) return
  memory.delete(name)
  try { localStorage.removeItem(name) } catch { /* Storage unavailable. */ }
}
