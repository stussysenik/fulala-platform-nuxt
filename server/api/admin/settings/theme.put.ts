// PUT /api/admin/settings/theme — persist the active theme (settings key "active_theme").
import { setSetting } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    if (!body || typeof body !== 'object' || !('theme' in body)) {
      throw createError({ statusCode: 400, message: 'theme required' })
    }
    setSetting('active_theme', JSON.stringify(body.theme))
    return { ok: true }
  }),
)
