// POST /api/menu/categories/reorder — persist a full category reorder
import {
  getCurrentActor,
  listCategoriesIncludingInactive,
  recordMenuAudit,
  reorderCategories,
} from '../../../utils/db.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const body = await readBody(event)
  const orderedIds = body.orderedIds as string[]
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    throw createError({ statusCode: 400, message: 'orderedIds must be a non-empty array' })
  }
  const before = listCategoriesIncludingInactive().map(c => c.id)
  reorderCategories(orderedIds)
  await recordMenuAudit({
    actor,
    entityType: 'category',
    entityId: '*',
    action: 'reorder',
    before,
    after: orderedIds,
  })
  return { ok: true }
})
