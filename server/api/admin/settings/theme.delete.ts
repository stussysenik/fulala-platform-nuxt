// DELETE /api/admin/settings/theme — reset the active theme (drop the stored override).
import { getDb } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(() => {
    getDb().prepare("DELETE FROM settings WHERE key = 'active_theme'").run()
    return { ok: true }
  }),
)
