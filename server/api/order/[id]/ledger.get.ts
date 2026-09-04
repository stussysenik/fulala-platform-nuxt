// GET /api/order/:id/ledger — tamper-evident ledger trail for one order.
import { getDb } from '../../../utils/db.ts'

export default defineEventHandler(event => {
  const id = event.context.params?.id
  if (!id) throw createError({ statusCode: 400, message: 'missing id' })
  return getDb()
    .prepare(
      `SELECT id, orderId, type, status, tender, amount, note, actor, at, hash FROM order_ledger WHERE orderId = ? ORDER BY at`,
    )
    .all(id)
})
