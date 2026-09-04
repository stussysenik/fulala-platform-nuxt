// PUT /api/admin/events/catering/:id — update a catering menu.
import { updateCateringMenu } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'
import { num, str } from '../../../../utils/validate.ts'

export default defineEventHandler(
  handle(async event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    const b = (await readBody(event)) as Record<string, unknown>
    const patch: Record<string, unknown> = {}
    if (b.name !== undefined) patch.name = str(b.name, 'name')
    if (b.description !== undefined)
      patch.description = b.description ? str(b.description, 'description', 1024) : null
    if (b.minOrderAmount !== undefined)
      patch.minOrderAmount = num(b.minOrderAmount, 'minOrderAmount', { min: 0, int: true })
    if (b.deliveryRadius !== undefined)
      patch.deliveryRadius =
        b.deliveryRadius != null
          ? num(b.deliveryRadius, 'deliveryRadius', { min: 0, int: true })
          : null
    if (b.items !== undefined)
      patch.items = Array.isArray(b.items)
        ? (b.items as unknown[]).filter(x => typeof x === 'string')
        : []
    if (b.isActive !== undefined) patch.isActive = Boolean(b.isActive)
    updateCateringMenu(id, patch)
    return { ok: true }
  }),
)
