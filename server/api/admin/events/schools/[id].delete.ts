// DELETE /api/admin/events/schools/:id — remove a school meal.
import { deleteSchoolMeal } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    deleteSchoolMeal(id)
    return { ok: true }
  }),
)
