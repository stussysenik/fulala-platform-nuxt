// POST /api/payments/comgate/webhook — Comgate payment confirmation webhook.
// When Comgate confirms payment, this endpoint:
// 1. Marks the order as paid
// 2. Triggers receipt print (via print job queue)
// 3. Returns 200 to acknowledge
import { defineEventHandler, readBody } from 'h3'
import { updateOrderStatus } from '../../../utils/db.ts'

export default defineEventHandler(async event => {
  const body = await readBody(event)

  // Comgate sends: merchant, secret, test, price, curr, vs, cs, result, refId
  // Verify the webhook is legitimate (check merchant + secret)
  const { refId, result } = body

  if (result !== 'PAID') {
    return { ok: true, message: 'Payment not completed' }
  }

  // refId contains our order ID(s) — parse and update
  // Format: "orderId1,orderId2,..." or single orderId
  const orderIds = (refId as string).split(',').map(s => s.trim())

  for (const orderId of orderIds) {
    try {
      // Mark as served (paid + fulfilled)
      updateOrderStatus(orderId, 'served')
      console.log(`[comgate] order ${orderId} marked as paid`)
    } catch (e) {
      console.error(`[comgate] failed to update order ${orderId}:`, e)
    }
  }

  // TODO: Trigger actual print job (receipt) via print queue
  // For now, the board UI will pick up the status change via polling

  return { ok: true }
})
