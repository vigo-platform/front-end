import { useTranslation } from 'react-i18next'
import type { OrderDetails } from '../types/purchase.types'
import { getOrderState } from '../utils/order-state'

export default function OrderStatusBadge({ order }: { order: OrderDetails }) {
  const { t } = useTranslation()
  const state = getOrderState(order)
  const tone = state === 'activated' ? 'bg-success-surface text-success-fg' : state === 'cancelled' ? 'bg-danger-surface text-danger-fg' : 'bg-warning-surface text-warning-fg'
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${tone}`}><span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />{t(`orderState.${state}`)}</span>
}
