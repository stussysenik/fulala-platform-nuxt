// PATCH /api/admin/displays/:slug — update screen meta / archive toggle.
import { getTvScreen, upsertTvScreen } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const slug = getRouterParam(event, 'slug') ?? ''
    const existing = getTvScreen(slug)
    if (!existing) throw createError({ statusCode: 404, message: 'screen not found' })
    const body = (await readBody(event)) as {
      title?: string
      subtitle?: string | null
      defaultCategory?: string | null
      archived?: boolean
    }
    upsertTvScreen({
      ...existing,
      title: body.title ?? existing.title,
      subtitle: body.subtitle !== undefined ? body.subtitle : existing.subtitle,
      defaultCategory:
        body.defaultCategory !== undefined ? body.defaultCategory : existing.defaultCategory,
      archived: body.archived !== undefined ? body.archived : existing.archived,
    })
    return { ok: true }
  }),
)
