// POST /api/menu — create a new menu item
import { createMenuItem, getCurrentActor, recordMenuAudit } from '../utils/db.ts'
import { parseCreateMenuItem } from '../utils/validate.ts'

export default defineEventHandler(async event => {
  const actor = await getCurrentActor(event)
  const input = parseCreateMenuItem(await readBody(event))
  const item = createMenuItem({
    id: crypto.randomUUID(),
    name: input.name,
    price: input.price,
    categoryId: input.categoryId,
    isAvailable: input.isAvailable ?? true,
    sortOrder: input.sortOrder ?? 0,
    description: input.description,
    imageUrl: input.imageUrl,
    nameLocal: input.nameLocal,
    nameChinese: input.nameChinese,
    signatureEmoji: input.signatureEmoji,
    quantity: input.quantity,
    isSweet: input.isSweet,
    isFeatured: input.isFeatured,
    isGlutenFree: input.isGlutenFree,
    allergens: input.allergens,
    dietaryTags: input.dietaryTags,
    portionGrams: input.portionGrams,
    servingSize: input.servingSize,
  })
  await recordMenuAudit({
    actor,
    entityType: 'item',
    entityId: item.id,
    action: 'create',
    after: item,
  })
  return { ok: true, item }
})
