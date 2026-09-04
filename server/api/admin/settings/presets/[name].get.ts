// GET /api/admin/settings/presets/:name — load one named preset's theme.
import { getSetting } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

interface PresetRow {
  name: string
  theme: unknown
}

export default defineEventHandler(
  handle(event => {
    const name = event.context.params?.name
    const raw = getSetting('theme_presets')
    const presets: PresetRow[] = raw ? JSON.parse(raw) : []
    const found = presets.find(p => p.name === name)
    if (!found) throw createError({ statusCode: 404, message: 'preset not found' })
    return { ok: true, theme: found.theme }
  }),
)
