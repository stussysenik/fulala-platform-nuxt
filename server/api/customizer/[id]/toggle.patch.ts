// PATCH /api/customizer/:id/toggle — toggle an item's availability
import { getCurrentActor, getMenuItem, recordMenuAudit, updateMenuItem } from '../../../utils/db.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const id = getRouterParam(event, 'id')!
  const item = getMenuItem(id)
  if (!item) throw createError({ statusCode: 404, message: 'Item not found' })
  const next = !item.isAvailable
  updateMenuItem(id, { isAvailable: next })
  await recordMenuAudit({
    actor,
    entityType: 'item',
    entityId: id,
    action: 'toggle',
    before: { isAvailable: item.isAvailable },
    after: { isAvailable: next },
  })
  return { ok: true, isAvailable: next }
})
