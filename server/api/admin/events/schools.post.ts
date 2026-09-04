// POST /api/admin/events/schools — create a school meal. Rejects duplicate
// (year, week, day) like the reference.

import type { DayOfWeek } from '../../../utils/db.ts'
import { createSchoolMeal, listSchoolMeals } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'
import { num, str } from '../../../utils/validate.ts'

const DAYS: DayOfWeek[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']

export default defineEventHandler(
  handle(async event => {
    const b = (await readBody(event)) as Record<string, unknown>
    const year = num(b.year ?? new Date().getFullYear(), 'year', {
      min: 2024,
      max: 2030,
      int: true,
    })
    const weekNumber = num(b.weekNumber ?? 1, 'weekNumber', { min: 1, max: 52, int: true })
    const dayOfWeek = str(b.dayOfWeek, 'dayOfWeek') as DayOfWeek
    if (!DAYS.includes(dayOfWeek))
      throw createError({ statusCode: 422, message: 'invalid dayOfWeek' })

    const dup = listSchoolMeals().find(
      m => m.year === year && m.weekNumber === weekNumber && m.dayOfWeek === dayOfWeek,
    )
    if (dup)
      throw createError({
        statusCode: 409,
        message: `A meal for ${dayOfWeek} in week ${weekNumber}, ${year} already exists`,
      })

    const meal = createSchoolMeal({
      weekNumber,
      year,
      dayOfWeek,
      pricePerMeal: num(b.pricePerMeal ?? 0, 'pricePerMeal', { min: 0, int: true }),
      items: Array.isArray(b.items)
        ? (b.items as unknown[]).filter(x => typeof x === 'string')
        : [],
      isActive: b.isActive !== false,
    })
    return meal
  }),
)
