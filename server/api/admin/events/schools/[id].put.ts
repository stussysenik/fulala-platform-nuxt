// PUT /api/admin/events/schools/:id — update a school meal.

import type { DayOfWeek } from '../../../../utils/db.ts'
import { updateSchoolMeal } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'
import { num, str } from '../../../../utils/validate.ts'

const DAYS: DayOfWeek[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']

export default defineEventHandler(
  handle(async event => {
    const id = event.context.params?.id
    if (!id) throw createError({ statusCode: 400, message: 'missing id' })
    const b = (await readBody(event)) as Record<string, unknown>
    const patch: Record<string, unknown> = {}
    if (b.year !== undefined) patch.year = num(b.year, 'year', { min: 2024, max: 2030, int: true })
    if (b.weekNumber !== undefined)
      patch.weekNumber = num(b.weekNumber, 'weekNumber', { min: 1, max: 52, int: true })
    if (b.dayOfWeek !== undefined) {
      const dow = str(b.dayOfWeek, 'dayOfWeek') as DayOfWeek
      if (!DAYS.includes(dow)) throw createError({ statusCode: 422, message: 'invalid dayOfWeek' })
      patch.dayOfWeek = dow
    }
    if (b.pricePerMeal !== undefined)
      patch.pricePerMeal = num(b.pricePerMeal, 'pricePerMeal', { min: 0, int: true })
    if (b.items !== undefined)
      patch.items = Array.isArray(b.items)
        ? (b.items as unknown[]).filter(x => typeof x === 'string')
        : []
    if (b.isActive !== undefined) patch.isActive = Boolean(b.isActive)
    updateSchoolMeal(id, patch)
    return { ok: true }
  }),
)
