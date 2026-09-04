// POST /api/admin/layouts/:id/activate — make a layout active for its page type.
import { setActiveLayout } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    setActiveLayout(id)
    return { ok: true }
  }),
)
