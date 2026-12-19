import type { OrderDetails } from '../types/purchase.types'

interface PaymentClient {
  payOrderForTesting: (token: string, orderId: number) => Promise<OrderDetails>
  getOrder: (token: string, orderId: number) => Promise<OrderDetails>
}

/**
 * Settlement is committed before the subscription callback. If the POST
 * response is lost or fails, read the same order before presenting a result.
 * Never create a replacement order or guess whether settlement happened.
 */
export async function settleOrder(client: PaymentClient, token: string, orderId: number): Promise<
  { order: OrderDetails; failed: false } | { order: OrderDetails | null; failed: true; error: unknown }
> {
  try {
    return { order: await client.payOrderForTesting(token, orderId), failed: false }
  } catch (error) {
    try {
      return { order: await client.getOrder(token, orderId), failed: true, error }
    } catch {
      return { order: null, failed: true, error }
    }
  }
}
