// POST /api/menu/categories — create a new category
import { createCategory, getCurrentActor, recordMenuAudit } from '../../utils/db.ts'
import { parseCreateCategory } from '../../utils/validate.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const input = parseCreateCategory(await readBody(event))
  const cat = createCategory({
    id: crypto.randomUUID(),
    name: input.name,
    displayName: input.displayName,
    displayNameLocal: input.displayNameLocal,
    subtitle: input.subtitle,
    sortOrder: input.sortOrder ?? 0,
    isActive: true,
  })
  await recordMenuAudit({
    actor,
    entityType: 'category',
    entityId: cat.id,
    action: 'create',
    after: cat,
  })
  return { ok: true, category: cat }
})
