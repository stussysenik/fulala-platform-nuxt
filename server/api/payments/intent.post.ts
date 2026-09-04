// POST /api/payments/intent — create a Stripe PaymentIntent for an order.
// Body: { orderId: string }
// Returns: { clientSecret: string, publicKey: string } for Stripe Elements.

import { getOrder } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'
import { resolveProvider } from '../../utils/payments/provider.ts'

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    const orderId = body?.orderId as string | undefined
    if (!orderId) throw createError({ statusCode: 400, message: 'orderId required' })

    const order = getOrder(orderId)
    if (!order) throw createError({ statusCode: 404, message: 'order not found' })

    const provider = resolveProvider()
    const result = await provider.createIntent({
      tender: 'stripe',
      amount: order.total,
      orderId: order.id,
      metadata: { dailyNumber: String(order.dailyNumber ?? '') },
    })

    if (!result.ok) throw createError({ statusCode: 500, message: result.error })

    return {
      clientSecret: result.value.clientSecret,
      paymentIntentId: result.value.id,
      amount: result.value.amount,
      provider: provider.name,
    }
  }),
)
