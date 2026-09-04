// GET /api/admin/seating — floors with their tables + active QR codes (staff).
// Powers the visual floor plan and the table/QR management view.
import { getDb } from '../../utils/db.ts'

export default defineEventHandler(() => {
  const floors = getDb()
    .prepare('SELECT * FROM floor_plans WHERE isActive = 1 ORDER BY sortOrder')
    .all() as { id: string; name: string; level: string | null; sortOrder: number }[]

  const tables = getDb()
    .prepare('SELECT * FROM dining_tables WHERE isActive = 1 ORDER BY sortOrder')
    .all() as {
    id: string
    floorId: string | null
    label: string
    seats: number
    status: string
    posX: number | null
    posY: number | null
    sortOrder: number
  }[]

  const codes = getDb()
    .prepare(
      'SELECT id, tableId, token, url, createdAt, rotatedAt FROM qr_codes WHERE isActive = 1',
    )
    .all() as {
    id: string
    tableId: string
    token: string
    url: string | null
    createdAt: number
    rotatedAt: number | null
  }[]

  const qrByTable = new Map(codes.map(c => [c.tableId, c]))
  const tablesByFloor = new Map<string, typeof tables>()

  for (const t of tables) {
    const key = t.floorId ?? 'unassigned'
    const arr = tablesByFloor.get(key) ?? []
    arr.push({ ...t, qr: qrByTable.get(t.id) ?? null })
    tablesByFloor.set(key, arr)
  }

  const result = floors.map(f => ({ ...f, tables: tablesByFloor.get(f.id) ?? [] }))
  const unassigned = tablesByFloor.get('unassigned')
  if (unassigned)
    result.push({
      id: 'unassigned',
      name: 'Unassigned',
      level: null,
      sortOrder: 999,
      tables: unassigned,
    })
  return result
})
