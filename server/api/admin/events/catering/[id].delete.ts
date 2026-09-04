// DELETE /api/admin/events/catering/:id — remove a catering menu.
import { deleteCateringMenu } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    deleteCateringMenu(id)
    return { ok: true }
  }),
)
