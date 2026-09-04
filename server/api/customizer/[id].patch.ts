// PATCH /api/customizer/:id — update a menu item's editable fields
import { getCurrentActor, getMenuItem, recordMenuAudit, updateMenuItem } from '../../utils/db.ts'
import { parseCustomizerPatch } from '../../utils/validate.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const id = getRouterParam(event, 'id')!
  const before = getMenuItem(id)
  const patch = parseCustomizerPatch(await readBody(event))
  updateMenuItem(id, patch)
  const after = getMenuItem(id)
  await recordMenuAudit({
    actor,
    entityType: 'item',
    entityId: id,
    action: 'update',
    before,
    after,
  })
  return { ok: true }
})
