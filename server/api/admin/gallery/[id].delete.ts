// DELETE /api/admin/gallery/:id — remove a gallery image (staff-only).
import { getDb } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = getRouterParam(event, 'id') ?? ''
    getDb().prepare('DELETE FROM gallery_images WHERE id = ?').run(id)
    return { ok: true }
  }),
)
