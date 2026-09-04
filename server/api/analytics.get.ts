// GET /api/analytics — popular items + ledger stats (SQLite-backed)
import { getDb } from '../utils/db.ts'

export default defineEventHandler(() => {
  const popular = getDb()
    .prepare(
      `SELECT ol.menuItemId, ol.name AS name,
            SUM(ol.quantity) AS unitsSold, SUM(ol.unitPrice * ol.quantity) AS revenue
     FROM order_lines ol JOIN orders o ON o.id = ol.orderId
     WHERE o.status NOT IN ('cancelled')
     GROUP BY ol.menuItemId, ol.name ORDER BY unitsSold DESC LIMIT 10`,
    )
    .all() as { menuItemId: string; name: string; unitsSold: number; revenue: number }[]

  const stats = getDb()
    .prepare(
      `SELECT COUNT(DISTINCT orderId) AS totalOrders, COUNT(*) AS totalEvents, AVG(cnt) AS avgChainLength
     FROM (SELECT orderId, COUNT(*) AS cnt FROM order_ledger GROUP BY orderId)`,
    )
    .get() as { totalOrders: number; totalEvents: number; avgChainLength: number }

  return { popular, stats: { ...stats, avgChainLength: stats.avgChainLength ?? 0 } }
})
