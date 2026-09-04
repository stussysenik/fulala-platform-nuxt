// PUT /api/settings/schedule — persist the menu schedule (settings-backed).
import { updateMenuSchedule } from '../../utils/db.ts'

export default defineEventHandler(async event => {
  const body = (await readBody(event)) as {
    weekNumber?: number
    monthLabel?: string
    year?: number
    startDate?: string
    endDate?: string
  }
  const next = {
    weekNumber: body.weekNumber ?? 1,
    monthLabel: body.monthLabel ?? '',
    year: body.year ?? new Date().getFullYear(),
    startDate: body.startDate ?? '',
    endDate: body.endDate ?? '',
  }
  updateMenuSchedule(next)
  return next
})
