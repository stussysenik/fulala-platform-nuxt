// PATCH /api/menu/categories/:id/toggle — toggle category visibility (isActive)
import {
  getCategoryById,
  getCurrentActor,
  recordMenuAudit,
  setCategoryActive,
} from '../../../../utils/db.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)
  const isActive = body.isActive
  if (typeof isActive !== 'boolean') {
    throw createError({ statusCode: 400, message: 'isActive must be a boolean' })
  }
  const before = getCategoryById(id)
  setCategoryActive(id, isActive)
  await recordMenuAudit({
    actor,
    entityType: 'category',
    entityId: id,
    action: 'toggle',
    before: { isActive: before?.isActive },
    after: { isActive },
  })
  return { ok: true }
})
