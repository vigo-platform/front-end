import type { BasicInfo, BasicInfoStatus, BasicInfoResponder } from '../../basic-info/model'
import type { SubscriptionEndReason } from '../../../shared/utils/subscription-end'

export type OrderStatus = 'CREATED' | 'PROCESSING' | 'SETTLED' | 'CANCELLED'
export type SubscriptionActivationStatus = 'PENDING' | 'ACTIVATED' | null

export interface PlanQuote {
  planId: number
  coachId: number
  title: string
  amount: number
  currency: string
  durationDays: number
}

export interface OrderDetails {
  orderId: number
  purchaseReference: number
  athleteId: number
  status: OrderStatus
  plan: PlanQuote
  createdAt: string
  settledAt: string | null
  subscriptionActivationStatus: SubscriptionActivationStatus
}

export interface OrderPage {
  items: OrderDetails[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Subscription {
  basicInfoStatus?: BasicInfoStatus
  basicInfoResponder?: BasicInfoResponder | null
  previewBasicInfo?: BasicInfo

  assessmentStatus?: string
  deliveryStatus?: string
  workflowStatus?: string
  programRevision?: number
  programAssignedAt?: string | null
  publishedServices?: string[]
  requiredServices?: string[]
  sharedFileAvailable?: boolean
  source?: string
  subscriptionId: number
  orderId: number | null
  planId: number
  coachId: number
  planTitle: string
  amount: number | null
  currency: string | null
  durationDays: number | null
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED'
  planArchived: boolean
  startsAt: string | null
  endsAt: string | null
  scheduledEndsAt?: string | null
  endedAt?: string | null
  endReason?: SubscriptionEndReason | null
  createdAt: string
}

export interface SubscriptionPage {
  content: Subscription[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
