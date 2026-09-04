// GET /api/qr/tables — list active tables with their active QR token (staff)
import { getDb } from '../../utils/db.ts'

export default defineEventHandler(() => {
  const rows = getDb()
    .prepare(
      `SELECT t.id, t.label, t.seats, q.token
     FROM dining_tables t
     LEFT JOIN qr_codes q ON q.tableId = t.id AND q.isActive = 1
     WHERE t.isActive = 1
     GROUP BY t.id ORDER BY t.sortOrder`,
    )
    .all() as { id: string; label: string; seats: number; token: string | null }[]
  return rows
})
