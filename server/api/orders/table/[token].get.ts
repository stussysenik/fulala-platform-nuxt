// GET /api/orders/table/:token — live orders for a table (customer QR view).
// Returns all active orders for the table session with items + status.
// Public — no auth needed (customer scans QR).
import { getOrdersByTableToken } from '../../../utils/db.ts'

export default defineEventHandler(event => {
  const token = getRouterParam(event, 'token')
  if (!token) throw createError({ statusCode: 400, message: 'token required' })

  const orders = getOrdersByTableToken(token)
  return { orders }
})
