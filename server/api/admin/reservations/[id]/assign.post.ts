// POST /api/admin/reservations/:id/assign — assign (or unassign) a table.
// Body.tableId empty → unassign (clears any held table).
import { assignTable, getDb, getReservation } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = getRouterParam(event, 'id') ?? ''
    const body = (await readBody(event)) as { tableId?: string }
    const tableId = body.tableId?.trim() ?? ''
    if (!tableId) {
      const r = getReservation(id)
      if (!r) throw createError({ statusCode: 404, message: 'reservation not found' })
      getDb()
        .prepare('UPDATE reservations SET tableId = NULL, updatedAt = ? WHERE id = ?')
        .run(Date.now(), id)
      return { ok: true, id, tableId: null }
    }
    assignTable(id, tableId)
    return { ok: true, id, tableId }
  }),
)
