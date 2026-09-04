// GET /api/admin/settings/presets — list saved theme presets (settings key "theme_presets").
import { getSetting } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

interface PresetRow {
  name: string
  theme: unknown
}

export default defineEventHandler(
  handle(() => {
    const raw = getSetting('theme_presets')
    const presets: PresetRow[] = raw ? JSON.parse(raw) : []
    return presets
  }),
)
