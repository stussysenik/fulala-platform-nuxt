// POST /api/admin/settings/presets — save a named theme preset (append to "theme_presets").
import { getSetting, setSetting } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

interface PresetRow {
  name: string
  theme: unknown
}

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    const name = body && typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) throw createError({ statusCode: 400, message: 'name required' })
    const raw = getSetting('theme_presets')
    const presets: PresetRow[] = raw ? JSON.parse(raw) : []
    const idx = presets.findIndex(p => p.name === name)
    const row: PresetRow = { name, theme: body.theme }
    if (idx >= 0) presets[idx] = row
    else presets.push(row)
    setSetting('theme_presets', JSON.stringify(presets))
    return { ok: true }
  }),
)
