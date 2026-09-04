// POST /api/admin/events/packages — create an event package.
import { createEventPackage } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'
import { num, str } from '../../../utils/validate.ts'

export default defineEventHandler(
  handle(async event => {
    const b = (await readBody(event)) as Record<string, unknown>
    const pkg = createEventPackage({
      name: str(b.name, 'name'),
      description: b.description ? str(b.description, 'description', 1024) : null,
      minGuests: num(b.minGuests ?? 10, 'minGuests', { min: 1, int: true }),
      maxGuests: num(b.maxGuests ?? 50, 'maxGuests', { min: 1, int: true }),
      pricePerPerson: num(b.pricePerPerson ?? 0, 'pricePerPerson', { min: 0, int: true }),
      depositRequired: num(b.depositRequired ?? 0, 'depositRequired', { min: 0, int: true }),
      includedItems: Array.isArray(b.includedItems)
        ? (b.includedItems as unknown[]).filter(x => typeof x === 'string')
        : [],
      isActive: b.isActive !== false,
    })
    return pkg
  }),
)
