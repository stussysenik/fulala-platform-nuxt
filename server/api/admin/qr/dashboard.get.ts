// GET /api/admin/qr/dashboard — floors with tables, QR codes, AND order analytics.
// Powers the area-first QR management view: pick a floor → see its tables'
// QR codes alongside current + past order activity for that area.
import { getDb } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

interface TableQr {
  id: string
  label: string
  seats: number
  status: string
  token: string | null
  url: string | null
}
interface OrderSummary {
  id: string
  dailyNumber: number | null
  status: string
  total: number
  createdAt: number
  dueAt: number
  itemCount: number
  tableLabel: string
}
interface FloorDashboard {
  id: string
  name: string
  level: string | null
  sortOrder: number
  tables: TableQr[]
  activeOrders: OrderSummary[]
  pastOrders: OrderSummary[]
  stats: {
    tableCount: number
    activeCount: number
    pastCount: number
    revenueToday: number
    seats: number
  }
}

export default defineEventHandler(
  handle(() => {
    const db = getDb()
    const _now = Date.now()
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)
    const dayStart = startOfDay.getTime()

    // --- floors + tables + QR codes ----------------------------------------
    const floors = db
      .prepare('SELECT * FROM floor_plans WHERE isActive = 1 ORDER BY sortOrder')
      .all() as { id: string; name: string; level: string | null; sortOrder: number }[]

    const tables = db
      .prepare('SELECT * FROM dining_tables WHERE isActive = 1 ORDER BY sortOrder')
      .all() as {
      id: string
      floorId: string | null
      label: string
      seats: number
      status: string
      sortOrder: number
    }[]

    const codes = db
      .prepare('SELECT id, tableId, token, url FROM qr_codes WHERE isActive = 1')
      .all() as { id: string; tableId: string; token: string; url: string | null }[]

    const qrByTable = new Map(codes.map(c => [c.tableId, c]))

    // --- orders joined to tables via QR token ------------------------------
    // Active = confirmed/preparing/ready. Past = served/collected today.
    const activeOrders = db
      .prepare(`
    SELECT o.id, o.dailyNumber, o.status, o.total, o.createdAt, o.dueAt, t.label AS tableLabel,
           (SELECT COALESCE(SUM(quantity),0) FROM order_lines WHERE orderId = o.id) AS itemCount
    FROM orders o
    LEFT JOIN qr_codes q ON q.token = o.tableToken
    LEFT JOIN dining_tables t ON t.id = q.tableId
    WHERE o.status IN ('confirmed','preparing','ready')
    ORDER BY o.dueAt ASC
  `)
      .all() as Record<string, unknown>[]

    const pastOrders = db
      .prepare(`
    SELECT o.id, o.dailyNumber, o.status, o.total, o.createdAt, o.dueAt, t.label AS tableLabel,
           (SELECT COALESCE(SUM(quantity),0) FROM order_lines WHERE orderId = o.id) AS itemCount
    FROM orders o
    LEFT JOIN qr_codes q ON q.token = o.tableToken
    LEFT JOIN dining_tables t ON t.id = q.tableId
    WHERE o.status IN ('served','collected') AND o.createdAt >= ?
    ORDER BY o.createdAt DESC
    LIMIT 50
  `)
      .all(dayStart) as Record<string, unknown>[]

    // Index orders by floor via tableId
    const _tableIdToFloor = new Map(tables.map(t => [t.id, t.floorId]))
    const activeByFloor = new Map<string, OrderSummary[]>()
    const pastByFloor = new Map<string, OrderSummary[]>()

    const mapOrder = (r: Record<string, unknown>): OrderSummary => ({
      id: r.id as string,
      dailyNumber: r.dailyNumber as number | null,
      status: r.status as string,
      total: r.total as number,
      createdAt: r.createdAt as number,
      dueAt: r.dueAt as number,
      itemCount: r.itemCount as number,
      tableLabel: (r.tableLabel as string) ?? '—',
    })

    for (const o of activeOrders) {
      const tableLabel = o.tableLabel as string
      // Find which floor this table belongs to
      const table = tables.find(t => t.label === tableLabel)
      const floorId = table?.floorId ?? 'unassigned'
      const arr = activeByFloor.get(floorId) ?? []
      arr.push(mapOrder(o))
      activeByFloor.set(floorId, arr)
    }

    for (const o of pastOrders) {
      const tableLabel = o.tableLabel as string
      const table = tables.find(t => t.label === tableLabel)
      const floorId = table?.floorId ?? 'unassigned'
      const arr = pastByFloor.get(floorId) ?? []
      arr.push(mapOrder(o))
      pastByFloor.set(floorId, arr)
    }

    // --- assemble floor dashboards -----------------------------------------
    const result: FloorDashboard[] = floors.map(f => {
      const floorTables = tables.filter(t => t.floorId === f.id)
      const tbls: TableQr[] = floorTables.map(t => {
        const qr = qrByTable.get(t.id)
        return {
          id: t.id,
          label: t.label,
          seats: t.seats,
          status: t.status,
          token: qr?.token ?? null,
          url: qr?.url ?? null,
        }
      })
      const active = activeByFloor.get(f.id) ?? []
      const past = pastByFloor.get(f.id) ?? []
      const revenueToday = past.reduce((s, o) => s + o.total, 0)

      return {
        id: f.id,
        name: f.name,
        level: f.level,
        sortOrder: f.sortOrder,
        tables: tbls,
        activeOrders: active,
        pastOrders: past,
        stats: {
          tableCount: tbls.length,
          activeCount: active.length,
          pastCount: past.length,
          revenueToday,
          seats: tbls.reduce((s, t) => s + t.seats, 0),
        },
      }
    })

    // Unassigned tables (no floorId)
    const unassignedTables = tables.filter(t => !t.floorId)
    if (unassignedTables.length > 0) {
      const tbls: TableQr[] = unassignedTables.map(t => {
        const qr = qrByTable.get(t.id)
        return {
          id: t.id,
          label: t.label,
          seats: t.seats,
          status: t.status,
          token: qr?.token ?? null,
          url: qr?.url ?? null,
        }
      })
      const active = activeByFloor.get('unassigned') ?? []
      const past = pastByFloor.get('unassigned') ?? []
      result.push({
        id: 'unassigned',
        name: 'Unassigned',
        level: null,
        sortOrder: 999,
        tables: tbls,
        activeOrders: active,
        pastOrders: past,
        stats: {
          tableCount: tbls.length,
          activeCount: active.length,
          pastCount: past.length,
          revenueToday: past.reduce((s, o) => s + o.total, 0),
          seats: tbls.reduce((s, t) => s + t.seats, 0),
        },
      })
    }

    return result
  }),
)
