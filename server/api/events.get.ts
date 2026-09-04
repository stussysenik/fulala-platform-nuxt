// GET /api/events — live event stream. Returns the most recent ledger events
// across all orders, enriched with context (order number, table label, human
// description) for the admin activity feed. The pulse of the restaurant.
import { getDb } from '../utils/db.ts'

const LIMIT = 50

// Human-readable descriptions per event type.
function describe(type: string, status?: string, tender?: string, amount?: number): string {
  switch (type) {
    case 'order_created':
      return 'New order placed'
    case 'status_changed':
      return `Order → ${status}`
    case 'cancelled':
      return 'Order cancelled'
    case 'payment_added':
      return `Payment (${tender}) — ${amount} Kč`
    case 'payment_refunded':
      return `Refund (${tender}) — ${amount} Kč`
    default:
      return type
  }
}

// Icon per event type for the feed.
function icon(type: string): string {
  switch (type) {
    case 'order_created':
      return '📝'
    case 'status_changed':
      return '↪'
    case 'cancelled':
      return '✕'
    case 'payment_added':
      return '💳'
    case 'payment_refunded':
      return '↩'
    default:
      return '•'
  }
}

export default defineEventHandler(event => {
  const query = getQuery(event)
  const since = query.since ? Number(query.since) : 0

  const db = getDb()

  // Fetch events newer than `since` epoch-ms (or last LIMIT if no cursor).
  const events = since
    ? (db
        .prepare(
          `SELECT id, orderId, type, status, tender, amount, note, actor, at, hash
         FROM order_ledger WHERE at > ? ORDER BY at DESC LIMIT ${LIMIT}`,
        )
        .all(since) as Record<string, unknown>[])
    : (db
        .prepare(
          `SELECT id, orderId, type, status, tender, amount, note, actor, at, hash
         FROM order_ledger ORDER BY at DESC LIMIT ${LIMIT}`,
        )
        .all() as Record<string, unknown>[])

  // Enrich each event with order context (table label, daily number).
  const enriched = events.map(e => {
    const order = db
      .prepare(
        `SELECT o.dailyNumber, o.dayKey, o.customerName, t.label AS tableLabel
       FROM orders o
       LEFT JOIN table_sessions ts ON ts.id = o.tableSessionId
       LEFT JOIN dining_tables t ON t.id = ts.tableId
       WHERE o.id = ?`,
      )
      .get(e.orderId as string) as
      | {
          dailyNumber: number | null
          dayKey: string | null
          customerName: string | null
          tableLabel: string | null
        }
      | undefined

    return {
      id: e.id,
      orderId: e.orderId,
      type: e.type,
      status: e.status ?? null,
      tender: e.tender ?? null,
      amount: e.amount ?? null,
      note: e.note ?? null,
      actor: e.actor,
      at: e.at,
      hash: e.hash,
      orderNumber: order?.dailyNumber != null ? `#${order.dailyNumber}` : null,
      dayKey: order?.dayKey ?? null,
      tableLabel: order?.tableLabel ?? null,
      customerName: order?.customerName ?? null,
      description: describe(
        e.type as string,
        e.status as string | undefined,
        e.tender as string | undefined,
        e.amount as number | undefined,
      ),
      icon: icon(e.type as string),
    }
  })

  return {
    events: enriched,
    latestAt: events.length ? (events[0].at as number) : since,
  }
})
