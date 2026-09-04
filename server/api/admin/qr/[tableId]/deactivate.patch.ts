// PATCH /api/admin/qr/:tableId/deactivate — deactivate a table's active QR.
import { getDb } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const tableId = getRouterParam(event, 'tableId') ?? ''
    const now = Date.now()
    const row = getDb()
      .prepare('SELECT id FROM qr_codes WHERE tableId = ? AND isActive = 1 LIMIT 1')
      .get(tableId) as { id: string } | undefined
    if (!row) return { ok: true, deactivated: false }
    getDb().prepare('UPDATE qr_codes SET isActive = 0, rotatedAt = ? WHERE id = ?').run(now, row.id)
    return { ok: true, deactivated: true, id: row.id }
  }),
)
