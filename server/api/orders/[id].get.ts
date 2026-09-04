// GET /api/orders/:id — public order status for the live tracker (Milestone D).
// Returns the order with its table label + daily number resolved, plus a collapsed
// payment status. No auth: the order id is the bearer secret (it's a UUID).
import { getDb, getOrder } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = getRouterParam(event, 'id') ?? ''
    const order = getOrder(id)
    if (!order) throw createError({ statusCode: 404, message: 'order not found' })

    // Resolve the table label, if this order is bound to a table session.
    let tableLabel: string | undefined
    if (order.tableSessionId) {
      const session = getDb()
        .prepare('SELECT tableId FROM table_sessions WHERE id = ?')
        .get(order.tableSessionId) as { tableId: string } | undefined
      if (session?.tableId) {
        const table = getDb()
          .prepare('SELECT label FROM dining_tables WHERE id = ?')
          .get(session.tableId) as { label: string } | undefined
        tableLabel = table?.label
      }
    }

    const paid = order.payments.some(p => p.status === 'captured')
    const refunded = order.payments.some(p => p.status === 'refunded')

    return {
      id: order.id,
      status: order.status,
      channel: order.channel,
      dailyNumber: order.dailyNumber,
      dayKey: order.dayKey,
      tableLabel,
      lines: order.lines,
      subtotal: order.subtotal,
      tax: order.tax,
      total: order.total,
      createdAt: order.createdAt,
      paid,
      refunded,
    }
  }),
)
