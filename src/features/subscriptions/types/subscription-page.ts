export const deliveryStatuses = ['WAITING_FOR_PROGRAM', 'DELIVERED'] as const
export const subscriptionStatuses = ['PENDING_PAYMENT', 'ACTIVE', 'EXPIRED', 'CANCELLED'] as const
export type DeliveryStatus = typeof deliveryStatuses[number]
export type SubscriptionStatus = typeof subscriptionStatuses[number]

export interface CoachSubscription {
  subscription_id: number
  athlete_id: number
  athlete_display_name: string | null
  plan_id: number
  plan_title: string | null
  subscription_status: SubscriptionStatus
  starts_at: string | null
  ends_at: string | null
  delivery_status: DeliveryStatus
  program_revision: number
  program_assigned_at: string | null
}

export interface SubscriptionPage {
  page: number
  size: number
  totalElements: number
  totalPages: number
  content: CoachSubscription[]
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid subscription response')
  return value as Record<string, unknown>
}

function integer(value: unknown, min = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) throw new Error('Invalid subscription integer')
  return value
}

function nullableText(value: unknown): string | null {
  if (value === null || typeof value === 'string') return value
  throw new Error('Invalid subscription text')
}

function nullableDate(value: unknown): string | null {
  const text = nullableText(value)
  if (text !== null && !Number.isFinite(Date.parse(text))) throw new Error('Invalid subscription date')
  return text
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) throw new Error('Invalid subscription status')
  return value as T
}

function parseRow(value: unknown): CoachSubscription {
  const row = record(value)
  return {
    subscription_id: integer(row.subscription_id, 1),
    athlete_id: integer(row.athlete_id, 1),
    athlete_display_name: nullableText(row.athlete_display_name),
    plan_id: integer(row.plan_id, 1),
    plan_title: nullableText(row.plan_title),
    subscription_status: enumValue(row.subscription_status, subscriptionStatuses),
    starts_at: nullableDate(row.starts_at),
    ends_at: nullableDate(row.ends_at),
    delivery_status: enumValue(row.delivery_status, deliveryStatuses),
    program_revision: integer(row.program_revision),
    program_assigned_at: nullableDate(row.program_assigned_at),
  }
}

export function parseSubscriptionPage(value: unknown, requestedPage: number, requestedSize: number): SubscriptionPage {
  const result = record(value)
  const page = integer(result.page)
  const size = integer(result.size, 1)
  if (page !== requestedPage || size !== requestedSize || !Array.isArray(result.content) || result.content.length > size) {
    throw new Error('Invalid subscription pagination')
  }
  const content = result.content.map(parseRow)
  if (new Set(content.map(row => row.subscription_id)).size !== content.length) throw new Error('Duplicate subscription ID')
  return { page, size, totalElements: integer(result.totalElements), totalPages: integer(result.totalPages), content }
}
