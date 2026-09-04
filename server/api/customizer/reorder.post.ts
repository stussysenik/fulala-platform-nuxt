// POST /api/customizer/reorder — persist a full item reorder
import { getCurrentActor, listMenuItems, recordMenuAudit, reorderItems } from '../../utils/db.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const body = await readBody(event)
  const orderedIds = body.orderedIds as string[]
  // Snapshot the prior order (items sorted by their current sortOrder).
  const before = listMenuItems(false).map(i => i.id)
  reorderItems(orderedIds)
  await recordMenuAudit({
    actor,
    entityType: 'item',
    entityId: '*',
    action: 'reorder',
    before,
    after: orderedIds,
  })
  return { ok: true }
})
