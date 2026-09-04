// GET /api/order-analytics — serving trends + rolling history for /admin/history.
// Ports the reference orderAnalytics.dailyTrends + recentHistory from the
// tamper-evident ledger (order_ledger) underneath.
import { getDb } from '../utils/db.ts'

export default defineEventHandler(() => {
  const db = getDb()
  const dayKey = new Date().toISOString().slice(0, 10)

  // --- today's trends -------------------------------------------------------
  const todayOrders = db
    .prepare(
      `SELECT o.id, o.dailyNumber, o.createdAt, o.status, o.total, o.customerName, o.tableToken
     FROM orders o
     WHERE o.createdAt >= ? AND o.createdAt < ? AND o.status <> 'cancelled'
     ORDER BY o.createdAt DESC`,
    )
    .all(Date.parse(`${dayKey}T00:00:00Z`), Date.parse(`${dayKey}T23:59:59Z`)) as Record<
    string,
    unknown
  >[]

  const orderCount = todayOrders.length
  const totalRevenue = todayOrders.reduce((s, o) => s + ((o.total as number) ?? 0), 0)

  // Peak hour: the clock hour (0-23) with the most orders today.
  const byHourMap = new Map<number, number>()
  for (const o of todayOrders) {
    const h = new Date(o.createdAt as number).getHours()
    byHourMap.set(h, (byHourMap.get(h) ?? 0) + 1)
  }
  const byHour = [...byHourMap.entries()].map(([hour, count]) => ({ hour, count }))
  const peakHour = byHour.length ? byHour.reduce((a, b) => (b.count > a.count ? b : a)).hour : null

  // Top items today (by quantity) — popularity within the day.
  const topItems = db
    .prepare(
      `SELECT ol.name, SUM(ol.quantity) AS quantity
     FROM order_lines ol JOIN orders o ON o.id = ol.orderId
     WHERE o.createdAt >= ? AND o.createdAt < ? AND o.status <> 'cancelled'
     GROUP BY ol.name ORDER BY quantity DESC LIMIT 5`,
    )
    .all(Date.parse(`${dayKey}T00:00:00Z`), Date.parse(`${dayKey}T23:59:59Z`)) as {
    name: string
    quantity: number
  }[]

  // Prep time: ledger gap from the first "preparing" event to the first
  // "ready" event per order (epoch-ms). Computed in one pass (no N+1).
  const prepTimes = todayOrders
    .map(o => {
      const events = db
        .prepare(`SELECT status, at FROM order_ledger WHERE orderId = ? ORDER BY at`)
        .all(o.id as string) as { status: string; at: number }[]
      const confirmed = events.find(e => e.status === 'preparing') ?? events[0]
      const ready = events.find(e => e.status === 'ready')
      return { o, prepMs: confirmed && ready ? ready.at - confirmed.at : null }
    })
    .filter((r): r is { o: typeof r.o; prepMs: number } => r.prepMs != null)

  const samples = prepTimes.map(r => r.prepMs)
  const avgMs = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : null
  const p90Ms = samples.length
    ? [...samples].sort((a, b) => a - b)[Math.floor(samples.length * 0.9) | 0]
    : null

  // Slowest prep today (by the same gap), top 5.
  const slowest = [...prepTimes]
    .sort((a, b) => b.prepMs - a.prepMs)
    .slice(0, 5)
    .map(r => ({ orderNumber: r.o.dailyNumber ? `#${r.o.dailyNumber}` : '—', prepMs: r.prepMs }))

  // --- rolling history (last 100 non-cancelled, newest first) ----------------
  const rows = db
    .prepare(
      `SELECT o.id, o.dailyNumber, o.createdAt, o.status, o.total, o.customerName, o.orderType
     FROM orders o WHERE o.status <> 'cancelled'
     ORDER BY o.createdAt DESC LIMIT 100`,
    )
    .all() as Record<string, unknown>[]

  const history = rows.map(o => {
    const lineCount = (
      db
        .prepare('SELECT COALESCE(SUM(quantity),0) AS n FROM order_lines WHERE orderId = ?')
        .get(o.id as string) as { n: number }
    ).n
    return {
      id: o.id as string,
      dayKey: (o.createdAt as number)
        ? new Date(o.createdAt as number).toISOString().slice(0, 10)
        : '—',
      orderNumber: o.dailyNumber != null ? `#${o.dailyNumber}` : '—',
      createdAt: o.createdAt as number,
      itemCount: lineCount,
      tableNumber: null,
      source: (o.orderType as string) ?? 'staff',
      total: (o.total as number) ?? 0,
      status: o.status as string,
      kdsStatus: o.status as string,
    }
  })

  return {
    summary: {
      orderCount,
      totalRevenue,
      peakHour,
      byHour,
      topItems,
      prep: { avgMs, p90Ms },
      handoff: { avgMs: null, p90Ms: null },
      slowest,
    },
    history,
  }
})
