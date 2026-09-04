// PATCH /api/menu/categories/:id — update a category
import {
  getCategoryById,
  getCurrentActor,
  recordMenuAudit,
  updateCategory,
} from '../../../utils/db.ts'
import { parseCreateCategory } from '../../../utils/validate.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const id = getRouterParam(event, 'id')!
  const before = getCategoryById(id)
  const input = parseCreateCategory(await readBody(event))
  updateCategory(id, input)
  const after = getCategoryById(id)
  await recordMenuAudit({
    actor,
    entityType: 'category',
    entityId: id,
    action: 'update',
    before,
    after,
  })
  return { ok: true }
})
