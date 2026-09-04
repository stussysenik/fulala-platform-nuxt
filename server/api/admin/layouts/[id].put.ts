// PUT /api/admin/layouts/:id — update a layout's config.
import { updateLayoutConfig } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    const body = await readBody(event)
    if (!body || typeof body !== 'object')
      throw createError({ statusCode: 400, message: 'config required' })
    updateLayoutConfig(id, body.config ?? body)
    return { ok: true }
  }),
)
