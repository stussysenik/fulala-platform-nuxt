// DELETE /api/admin/layouts/:id — remove a layout.
import { deleteLayout } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    deleteLayout(id)
    return { ok: true }
  }),
)
