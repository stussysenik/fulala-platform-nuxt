// PUT /api/admin/events/packages/:id — update an event package.
import { updateEventPackage } from '../../../../utils/db.ts'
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
    if (b.minGuests !== undefined)
      patch.minGuests = num(b.minGuests, 'minGuests', { min: 1, int: true })
    if (b.maxGuests !== undefined)
      patch.maxGuests = num(b.maxGuests, 'maxGuests', { min: 1, int: true })
    if (b.pricePerPerson !== undefined)
      patch.pricePerPerson = num(b.pricePerPerson, 'pricePerPerson', { min: 0, int: true })
    if (b.depositRequired !== undefined)
      patch.depositRequired = num(b.depositRequired, 'depositRequired', { min: 0, int: true })
    if (b.includedItems !== undefined)
      patch.includedItems = Array.isArray(b.includedItems)
        ? (b.includedItems as unknown[]).filter(x => typeof x === 'string')
        : []
    if (b.isActive !== undefined) patch.isActive = Boolean(b.isActive)
    updateEventPackage(id, patch)
    return { ok: true }
  }),
)
