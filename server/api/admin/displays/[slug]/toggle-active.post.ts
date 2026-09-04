// POST /api/admin/displays/:slug/toggle-active — flip the display on/off (standby).
import { getTvScreen, setSetting } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const slug = getRouterParam(event, 'slug') ?? ''
    const existing = getTvScreen(slug)
    if (!existing) throw createError({ statusCode: 404, message: 'screen not found' })

    // Read current state, flip it
    const current = (getSetting(`display.active.${slug}`) ?? '1') !== '0'
    setSetting(`display.active.${slug}`, current ? '0' : '1')

    return { ok: true, displayActive: !current }
  }),
)
