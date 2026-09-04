// GET /api/admin/settings/theme — load the active theme (settings key "active_theme").
// Falls back to null when no override is stored (caller uses defaultTheme).
import { getSetting } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(() => {
    const raw = getSetting('active_theme')
    const theme = raw ? JSON.parse(raw) : null
    return { ok: true, theme }
  }),
)
