// POST /api/admin/events/catering — create a catering menu.
import { createCateringMenu } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'
import { num, str } from '../../../utils/validate.ts'

export default defineEventHandler(
  handle(async event => {
    const b = (await readBody(event)) as Record<string, unknown>
    const menu = createCateringMenu({
      name: str(b.name, 'name'),
      description: b.description ? str(b.description, 'description', 1024) : null,
      minOrderAmount: num(b.minOrderAmount ?? 0, 'minOrderAmount', { min: 0, int: true }),
      deliveryRadius:
        b.deliveryRadius != null
          ? num(b.deliveryRadius, 'deliveryRadius', { min: 0, int: true })
          : null,
      items: Array.isArray(b.items)
        ? (b.items as unknown[]).filter(x => typeof x === 'string')
        : [],
      isActive: b.isActive !== false,
    })
    return menu
  }),
)
