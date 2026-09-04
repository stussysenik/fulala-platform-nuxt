// DELETE /api/admin/events/packages/:id — remove an event package.
import { deleteEventPackage } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    deleteEventPackage(id)
    return { ok: true }
  }),
)
