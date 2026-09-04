// DELETE /api/customizer/:id — soft-delete (archive) a menu item
import { archiveMenuItem, getCurrentActor, getMenuItem, recordMenuAudit } from '../../utils/db.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const id = getRouterParam(event, 'id')!
  const before = getMenuItem(id)
  archiveMenuItem(id)
  await recordMenuAudit({ actor, entityType: 'item', entityId: id, action: 'delete', before })
  return { ok: true }
})
